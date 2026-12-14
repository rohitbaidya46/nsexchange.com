import { delay, http, HttpResponse } from 'msw';
import type { AddUpiRequest, CreateP2pOrderRequest, OpenDisputeRequest, P2pLimits, P2pMessage, P2pOrder, P2pPaymentMethod, TdsEntry } from '@/api/types';
import { MERCHANTS, MERCHANT_PAYEE, offers } from '../fixtures/p2p';
import { db, maskVpa, persist, type MockUser } from '../db';
import { body, err, id, p, requireKyc, withUser } from './util';
import { add, bal, inRange, page } from './trading';

export const P2P_DAILY_LIMIT = 200_000;
export const P2P_PER_ORDER_MAX = 100_000;
/** Simulated counterparty reaction time in mock mode. */
const SIM_DELAY_MS = 3_000;
const FINAL = ['released', 'cancelled', 'expired'];

const now = () => new Date().toISOString();

function msg(orderId: string, from: P2pMessage['from'], text: string, attachmentUrl?: string): P2pMessage {
  const m: P2pMessage = { id: id('msg'), orderId, from, text, at: now(), ...(attachmentUrl ? { attachmentUrl } : {}) };
  (db.p2pMessages[orderId] ??= []).push(m);
  return m;
}

function usedToday(u: MockUser): number {
  const start = new Date();
  start.setUTCHours(-5, -30, 0, 0); // midnight IST
  if (start.getTime() > Date.now()) start.setUTCDate(start.getUTCDate() - 1);
  return u.p2pOrders.filter((o) => Date.parse(o.createdAt) >= start.getTime() && !['cancelled', 'expired'].includes(o.status)).reduce((s, o) => s + Number(o.amountInr), 0);
}

function limits(u: MockUser): P2pLimits {
  return { dailyLimitInr: P2P_DAILY_LIMIT.toFixed(2), usedTodayInr: usedToday(u).toFixed(2), perOrderMaxInr: P2P_PER_ORDER_MAX.toFixed(2), role: 'user' };
}

/** The user's own verified payment methods, as P2P sees them. */
function myMethods(u: MockUser) {
  const list: { id: string; methods: P2pPaymentMethod[]; label: string; payee: P2pOrder['payee'] }[] = [];
  const b = u.kyc.bank;
  if (b?.verified) list.push({ id: b.id, methods: ['imps', 'neft'], label: `${b.bankName} ••••${b.accountLast4}`, payee: { name: b.holderName, method: 'imps', accountLast4: b.accountLast4, ifsc: b.ifsc } });
  for (const x of u.upiIds.filter((x) => x.verified)) list.push({ id: x.id, methods: ['upi'], label: x.vpaMasked, payee: { name: x.holderName, method: 'upi', vpa: x.vpaMasked } });
  return list;
}

function tdsEntry(u: MockUser, o: P2pOrder) {
  const e: TdsEntry = { id: id('tds'), ts: now(), reference: o.id, symbol: 'USDT-INR (P2P)', saleValueInr: o.amountInr, tdsInr: o.tdsInr, section: '194S' };
  u.tds.unshift(e);
}

/** Advance an order through time: expiry and the simulated merchant's actions. */
function tick(u: MockUser, o: P2pOrder) {
  if (FINAL.includes(o.status)) return;
  const t = Date.now();
  if (o.status === 'pending_payment' && t > Date.parse(o.payByAt)) {
    o.status = 'expired';
    o.updatedAt = now();
    if (o.side === 'sell') {
      add(u, 'USDT', 'inEscrow', -Number(o.qty));
      add(u, 'USDT', 'available', Number(o.qty));
    }
    msg(o.id, 'system', o.side === 'sell' ? 'The buyer did not pay in time. Your USDT has been returned from escrow.' : 'Payment time ran out, so the order expired.');
    delete db.p2pSim[o.id];
    return;
  }
  const sim = db.p2pSim[o.id];
  if (!sim || t < sim.at || o.status === 'disputed') return;
  delete db.p2pSim[o.id];
  if (sim.action === 'merchant_paid' && o.status === 'pending_payment') {
    o.status = 'paid';
    o.paidAt = now();
    o.proofUploaded = true;
    o.updatedAt = now();
    msg(o.id, 'counterparty', `I've paid ${Number(o.amountInr).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })} to ${o.myPaymentMethod.label}. Please check and release.`, 'mock://proof/payment-screenshot.png');
    msg(o.id, 'system', 'The buyer marked the order as paid. Check that the money has reached your own account before you release. Never release on a screenshot alone.');
  }
  if (sim.action === 'merchant_release' && o.status === 'paid') {
    o.status = 'released';
    o.updatedAt = now();
    add(u, 'USDT', 'available', Number(o.netQty));
    msg(o.id, 'system', `The seller released ${o.netQty} USDT from escrow to your wallet.`);
  }
}

function tickAll(u: MockUser) {
  u.p2pOrders.forEach((o) => tick(u, o));
  persist();
}

function findOrder(u: MockUser, orderId: unknown) {
  const o = u.p2pOrders.find((x) => x.id === orderId);
  if (o) tick(u, o);
  return o;
}

export const p2pHandlers = [
  http.get(p('/api/p2p/offers'), async ({ request }) => {
    await delay(150);
    const sp = new URL(request.url).searchParams;
    const side = sp.get('side') ?? 'buy';
    const amount = Number(sp.get('amountInr') || 0);
    const method = sp.get('method');
    const merchantId = sp.get('merchantId');
    const list = offers()
      .filter((o) => (merchantId ? o.merchant.id === merchantId : o.side === side))
      .filter((o) => !amount || (amount >= Number(o.minInr) && amount <= Number(o.maxInr)))
      .filter((o) => !method || o.paymentMethods.includes(method as P2pPaymentMethod))
      // Online merchants first, then best price: lowest when buying, highest when selling.
      .sort((a, b) => Number(b.merchant.online) - Number(a.merchant.online) || (a.side === 'buy' ? Number(a.price) - Number(b.price) : Number(b.price) - Number(a.price)));
    return HttpResponse.json(list);
  }),

  http.get(p('/api/p2p/offers/:id'), ({ params }) => {
    const o = offers().find((x) => x.id === params.id);
    return o ? HttpResponse.json(o) : err(404, 'not_found', 'Offer not found.');
  }),

  http.get(p('/api/p2p/merchants/:id'), ({ params }) => {
    const m = MERCHANTS.find((x) => x.id === params.id);
    return m ? HttpResponse.json(m) : err(404, 'not_found', 'Merchant not found.');
  }),

  http.get(p('/api/p2p/limits'), () => withUser((u) => HttpResponse.json(limits(u)))),

  http.post(p('/api/p2p/orders'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      const b = await body<CreateP2pOrderRequest>(request);
      const offer = offers().find((x) => x.id === b.offerId);
      if (!offer) return err(404, 'offer_not_found', 'This offer is no longer available.');
      if (!offer.merchant.online) return err(409, 'merchant_offline', 'This merchant is offline. Pick another offer.');
      const amount = Number(b.amountInr);
      const fe = (m: string) => err(400, 'invalid_amount', m, { fieldErrors: { amountInr: m } });
      if (!(amount > 0)) return fe('Enter an amount in INR.');
      if (amount < Number(offer.minInr) || amount > Number(offer.maxInr)) return fe(`This offer takes ₹${Number(offer.minInr).toLocaleString('en-IN')} to ₹${Number(offer.maxInr).toLocaleString('en-IN')}.`);
      if (amount > P2P_PER_ORDER_MAX) return fe(`The most per order is ₹${P2P_PER_ORDER_MAX.toLocaleString('en-IN')}.`);
      if (usedToday(u) + amount > P2P_DAILY_LIMIT) return fe(`This would go over your daily P2P limit. You have ₹${(P2P_DAILY_LIMIT - usedToday(u)).toLocaleString('en-IN')} left today.`);
      const pm = myMethods(u).find((m) => m.id === b.paymentMethodId);
      if (!pm) return err(400, 'payment_method_not_verified', 'Use one of your own verified bank accounts or UPI IDs.', { fieldErrors: { paymentMethodId: 'Choose your own verified account.' } });
      const method = pm.methods.find((m) => offer.paymentMethods.includes(m));
      if (!method) return err(400, 'payment_method_unsupported', 'This merchant does not accept that payment method.', { fieldErrors: { paymentMethodId: 'This merchant does not accept that payment method.' } });
      const qty = amount / Number(offer.price);
      if (qty > Number(offer.availableQty)) return fe('The merchant does not have that much USDT available.');
      if (offer.side === 'sell' && qty > Number(bal(u, 'USDT').available)) return fe('Not enough USDT available to sell.');
      await delay(300);
      const feeQty = (qty * Number(offer.feePct)) / 100;
      const mp = MERCHANT_PAYEE[offer.merchant.id];
      const o: P2pOrder = {
        id: id('p2po'),
        offer,
        side: offer.side,
        amountInr: amount.toFixed(2),
        qty: qty.toFixed(2),
        feeQty: feeQty.toFixed(2),
        netQty: (qty - feeQty).toFixed(2),
        tdsInr: offer.side === 'sell' ? (amount * 0.01).toFixed(2) : '0.00',
        status: 'pending_payment',
        // On a buy the user pays the merchant; on a sell the merchant pays the user's own account.
        payee: offer.side === 'buy' ? { name: mp.name, method, ...(method === 'upi' ? { vpa: mp.vpa } : { accountLast4: mp.accountLast4, ifsc: mp.ifsc }) } : { ...pm.payee!, method },
        payByAt: new Date(Date.now() + offer.paymentWindowMin * 60_000).toISOString(),
        paidAt: null,
        myPaymentMethod: { id: pm.id, method, label: pm.label },
        proofUploaded: false,
        dispute: null,
        createdAt: now(),
        updatedAt: now(),
      };
      if (o.side === 'sell') {
        add(u, 'USDT', 'available', -qty);
        add(u, 'USDT', 'inEscrow', qty);
        db.p2pSim[o.id] = { at: Date.now() + SIM_DELAY_MS, action: 'merchant_paid' };
        msg(o.id, 'system', `${o.qty} USDT is locked in escrow. The buyer has ${offer.paymentWindowMin} minutes to pay into ${pm.label}. Release only after the money is in your account.`);
      } else {
        msg(o.id, 'system', `${offer.merchant.name}'s USDT is locked in escrow. Pay within ${offer.paymentWindowMin} minutes from your own account (${pm.label}), then tap "I have paid". Never pay to details sent in chat.`);
      }
      u.p2pOrders.unshift(o);
      persist();
      return HttpResponse.json(o, { status: 201 });
    }),
  ),

  http.get(p('/api/p2p/orders'), ({ request }) =>
    withUser((u) => {
      tickAll(u);
      return page(inRange(u.p2pOrders, request.url));
    }),
  ),

  http.get(p('/api/p2p/orders/:id'), ({ params }) =>
    withUser((u) => {
      const o = findOrder(u, params.id);
      persist();
      return o ? HttpResponse.json(o) : err(404, 'not_found', 'Order not found.');
    }),
  ),

  http.post(p('/api/p2p/orders/:id/paid'), ({ params }) =>
    withUser(async (u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      if (o.side !== 'buy' || o.status !== 'pending_payment') return err(409, 'invalid_state', 'This order cannot be marked as paid.');
      await delay(200);
      o.status = 'paid';
      o.paidAt = now();
      o.updatedAt = now();
      msg(o.id, 'system', 'You marked the order as paid. The seller is checking their account and will release the USDT from escrow.');
      db.p2pSim[o.id] = { at: Date.now() + SIM_DELAY_MS, action: 'merchant_release' };
      persist();
      return HttpResponse.json(o);
    }),
  ),

  http.post(p('/api/p2p/orders/:id/release'), ({ params, request }) =>
    withUser(async (u) => {
      if (!db.reauthTokens.includes(request.headers.get('X-Reauth-Token') ?? '')) return err(403, 'reauth_required', 'Please confirm with 2FA.');
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      if (o.side !== 'sell' || o.status !== 'paid') return err(409, 'invalid_state', 'You can release only after the buyer has paid.');
      await delay(300);
      add(u, 'USDT', 'inEscrow', -Number(o.qty));
      o.status = 'released';
      o.updatedAt = now();
      tdsEntry(u, o);
      msg(o.id, 'system', `You released ${o.qty} USDT from escrow to the buyer. ₹${o.tdsInr} TDS applies and appears in your TDS statement.`);
      persist();
      return HttpResponse.json(o);
    }),
  ),

  http.post(p('/api/p2p/orders/:id/cancel'), ({ params }) =>
    withUser((u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      if (o.side !== 'buy' || o.status !== 'pending_payment') return err(409, 'invalid_state', 'Only the buyer can cancel, and only before paying.');
      o.status = 'cancelled';
      o.updatedAt = now();
      delete db.p2pSim[o.id];
      msg(o.id, 'system', 'You cancelled the order. The seller’s USDT has been returned from escrow.');
      persist();
      return HttpResponse.json(o);
    }),
  ),

  http.get(p('/api/p2p/orders/:id/messages'), ({ params }) =>
    withUser((u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      persist();
      return HttpResponse.json(db.p2pMessages[o.id] ?? []);
    }),
  ),

  http.post(p('/api/p2p/orders/:id/messages'), async ({ params, request }) =>
    withUser(async (u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      const b = await body<{ text?: string }>(request);
      const text = (b.text ?? '').trim().slice(0, 1000);
      if (!text) return err(400, 'empty_message', 'Type a message.');
      if (FINAL.includes(o.status)) return err(409, 'chat_closed', 'Chat is closed for this order.');
      const m = msg(o.id, 'me', text);
      msg(o.id, 'counterparty', o.status === 'disputed' ? 'Support is reviewing this. Please share evidence in the dispute.' : 'Okay, noted.');
      persist();
      return HttpResponse.json(m, { status: 201 });
    }),
  ),

  http.post(p('/api/p2p/orders/:id/proof'), async ({ params, request }) =>
    withUser(async (u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      const file = (await request.formData().catch(() => null))?.get('file');
      if (!(file instanceof File)) return err(400, 'file_required', 'Choose a file.');
      if (file.size > 5 * 1024 * 1024) return err(413, 'file_too_large', 'Files must be 5 MB or smaller.');
      o.proofUploaded = true;
      o.updatedAt = now();
      msg(o.id, 'me', `Payment proof: ${file.name}`, `mock://proof/${encodeURIComponent(file.name)}`);
      persist();
      return HttpResponse.json(o);
    }),
  ),

  http.post(p('/api/p2p/orders/:id/dispute'), async ({ params, request }) =>
    withUser(async (u) => {
      const o = findOrder(u, params.id);
      if (!o) return err(404, 'not_found', 'Order not found.');
      if (o.status !== 'paid') return err(409, 'invalid_state', 'You can open a dispute once the order is marked as paid.');
      const b = await body<OpenDisputeRequest>(request);
      if (!b.description || b.description.trim().length < 10) return err(400, 'invalid_description', 'Describe what happened (at least 10 characters).', { fieldErrors: { description: 'Describe what happened (at least 10 characters).' } });
      o.status = 'disputed';
      o.dispute = { id: id('dsp'), reason: b.reason, description: b.description.trim(), status: 'open', evidenceCount: 0, openedAt: now() };
      o.updatedAt = now();
      delete db.p2pSim[o.id];
      msg(o.id, 'system', 'A dispute is open. The USDT stays in escrow until our team decides. We reply within 24 hours and resolve most disputes within 7 days.');
      msg(o.id, 'support', 'Hi, I’m from NS Exchange support. Please upload your bank statement or payment screenshot showing the UTR.');
      persist();
      return HttpResponse.json(o);
    }),
  ),

  http.post(p('/api/p2p/orders/:id/dispute/evidence'), async ({ params, request }) =>
    withUser(async (u) => {
      const o = findOrder(u, params.id);
      if (!o?.dispute) return err(404, 'not_found', 'Dispute not found.');
      const file = (await request.formData().catch(() => null))?.get('file');
      if (!(file instanceof File)) return err(400, 'file_required', 'Choose a file.');
      o.dispute.evidenceCount += 1;
      if (o.dispute.status === 'open') o.dispute.status = 'under_review';
      o.updatedAt = now();
      msg(o.id, 'me', `Evidence: ${file.name}`, `mock://evidence/${encodeURIComponent(file.name)}`);
      persist();
      return HttpResponse.json(o);
    }),
  ),

  // Payment methods (own accounts only)
  http.get(p('/api/account/bank-accounts'), () => withUser((u) => HttpResponse.json(u.kyc.bank ? [u.kyc.bank] : []))),

  http.get(p('/api/account/upi-ids'), () => withUser((u) => HttpResponse.json(u.upiIds.map(({ vpa: _v, ...x }) => x)))),

  http.post(p('/api/account/upi-ids'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      const vpa = ((await body<AddUpiRequest>(request)).vpa ?? '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{2,256}@[a-z]{2,64}$/.test(vpa)) return err(400, 'invalid_vpa', 'Enter a valid UPI ID, like name@bank.', { fieldErrors: { vpa: 'Enter a valid UPI ID, like name@bank.' } });
      if (u.upiIds.some((x) => x.vpa === vpa)) return err(409, 'duplicate', 'You have already added this UPI ID.', { fieldErrors: { vpa: 'You have already added this UPI ID.' } });
      if (u.upiIds.length >= 3) return err(400, 'limit', 'You can add up to 3 UPI IDs.');
      await delay(600);
      // Mock name check: any VPA containing "other" belongs to someone else.
      if (vpa.includes('other'))
        return err(400, 'name_mismatch', 'This UPI ID is registered to a different name. You can add only UPI IDs in your own KYC name.', { fieldErrors: { vpa: 'Registered to a different name.' } });
      const x = { id: id('upi'), vpa, vpaMasked: maskVpa(vpa), holderName: u.kyc.pan?.nameOnPan ?? u.name ?? '', verified: true };
      u.upiIds.push(x);
      persist();
      const { vpa: _v, ...pub } = x;
      return HttpResponse.json(pub, { status: 201 });
    }),
  ),
];
