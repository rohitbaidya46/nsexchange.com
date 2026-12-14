import { delay, http, HttpResponse } from 'msw';
import type { CryptoWithdrawRequest, InrDepositReportRequest, InrWithdrawRequest, Order, PlaceOrderRequest } from '@/api/types';
import { ASSETS, PAIRS, inrPrice, lastPrice } from '../fixtures/market';
import { DEMO_OTP, DEMO_TOTP, db, persist, type MockUser } from '../db';
import { body, err, id, p, requireKyc, withUser } from './util';
import { emitOrder } from './ws';

const TAKER = 0.0025;
const MAKER = 0.002;

export function bal(u: MockUser, asset: string) {
  let b = u.balances.find((x) => x.asset === asset);
  if (!b) {
    b = { asset, available: '0', inEscrow: '0', inOrders: '0', inrValue: '0' };
    u.balances.push(b);
  }
  return b;
}
export const dec = (asset: string) => (asset === 'INR' ? 2 : ASSETS.find((a) => a.symbol === asset)?.displayDecimals ?? 8);
export function add(u: MockUser, asset: string, field: 'available' | 'inEscrow' | 'inOrders', delta: number) {
  const b = bal(u, asset);
  b[field] = Math.max(0, Number(b[field]) + delta).toFixed(dec(asset));
}

export function priced(u: MockUser) {
  return u.balances.map((b) => ({ ...b, inrValue: ((Number(b.available) + Number(b.inEscrow) + Number(b.inOrders)) * inrPrice(b.asset)).toFixed(2) }));
}

function fillOrder(u: MockUser, o: Order, price: number) {
  const [base, quote] = o.symbol.split('-');
  const qty = Number(o.qty);
  const notional = qty * price;
  const feeRate = o.type === 'market' ? TAKER : MAKER;
  const fee = notional * feeRate;
  const gst = fee * 0.18;
  const tds = o.side === 'sell' ? notional * 0.01 : 0;
  if (o.side === 'buy') {
    add(u, base, 'available', qty);
  } else {
    add(u, quote, 'available', notional - fee - gst - tds);
  }
  o.status = 'filled';
  o.filledQty = o.qty;
  o.avgPrice = price.toFixed(PAIRS.find((p) => p.symbol === o.symbol)!.priceDecimals);
  o.fee = (fee + gst).toFixed(2);
  o.feeAsset = quote;
  o.tds = tds.toFixed(2);
  o.updatedAt = new Date().toISOString();
  u.fills.unshift({
    id: id('fil'), orderId: o.id, symbol: o.symbol, side: o.side, price: o.avgPrice, qty: o.qty,
    quoteQty: notional.toFixed(2), fee: fee.toFixed(2), feeAsset: quote, gst: gst.toFixed(2), tds: tds.toFixed(2), ts: o.updatedAt,
  });
  if (tds > 0) {
    const inrSale = quote === 'INR' ? notional : notional * inrPrice('USDT');
    u.tds.unshift({ id: id('tds'), ts: o.updatedAt, reference: `TRD-${o.id.toUpperCase()}`, symbol: o.symbol, saleValueInr: inrSale.toFixed(2), tdsInr: (inrSale * 0.01).toFixed(2), section: '194S' });
  }
}

export const page = <T,>(items: T[]) => HttpResponse.json({ items, nextCursor: null, total: items.length });

export function inRange<T extends { ts?: string; createdAt?: string }>(items: T[], url: string) {
  const sp = new URL(url).searchParams;
  const from = sp.get('from') ? Date.parse(sp.get('from')!) : -Infinity;
  const to = sp.get('to') ? Date.parse(sp.get('to')!) + 86_400_000 : Infinity;
  return items.filter((i) => {
    const t = Date.parse(i.ts ?? i.createdAt ?? '');
    return t >= from && t < to;
  });
}

function checkOtp(b: { totp?: string; otp?: string }) {
  if (b.totp !== DEMO_TOTP) return err(400, 'invalid_totp', 'Incorrect authenticator code.');
  if (b.otp !== DEMO_OTP) return err(400, 'invalid_otp', 'Incorrect email/SMS code.');
  return null;
}

export const tradingHandlers = [
  /* ---------- favourites ---------- */
  http.get(p('/api/favourites'), () => withUser((u) => HttpResponse.json(u.favourites))),
  http.put(p('/api/favourites/:symbol'), ({ params }) =>
    withUser((u) => {
      const s = String(params.symbol);
      if (!u.favourites.includes(s)) u.favourites.push(s);
      persist();
      return HttpResponse.json(u.favourites);
    }),
  ),
  http.delete(p('/api/favourites/:symbol'), ({ params }) =>
    withUser((u) => {
      u.favourites = u.favourites.filter((x) => x !== params.symbol);
      persist();
      return HttpResponse.json(u.favourites);
    }),
  ),

  /* ---------- orders ---------- */
  http.get(p('/api/orders/open'), ({ request }) =>
    withUser((u) => {
      const s = new URL(request.url).searchParams.get('symbol');
      return HttpResponse.json(u.orders.filter((o) => ['open', 'partially_filled'].includes(o.status) && (!s || o.symbol === s)));
    }),
  ),
  http.get(p('/api/orders/history'), ({ request }) =>
    withUser((u) => {
      const s = new URL(request.url).searchParams.get('symbol');
      return page(u.orders.filter((o) => !['open', 'partially_filled'].includes(o.status) && (!s || o.symbol === s)));
    }),
  ),
  http.post(p('/api/orders'), async ({ request }) =>
    withUser(async (u) => {
      await delay(250);
      const k = requireKyc(u);
      if (k) return k;
      const b = await body<PlaceOrderRequest>(request);
      const pair = PAIRS.find((x) => x.symbol === b.symbol);
      if (!pair) return err(404, 'unknown_pair', 'Unknown market');
      const last = lastPrice(pair.symbol);
      const price = b.type === 'market' ? last : Number(b.price);
      let qty = Number(b.qty);
      if (b.type === 'market' && b.side === 'buy' && b.quoteQty) qty = Number(b.quoteQty) / last;
      if (!(qty > 0) || !(price > 0)) return err(422, 'invalid_order', 'Enter a valid price and amount.');
      if (qty * price < Number(pair.minNotional)) return err(422, 'min_notional', `Minimum order value is ${pair.minNotional} ${pair.quote}.`);
      const spendAsset = b.side === 'buy' ? pair.quote : pair.base;
      const spend = b.side === 'buy' ? qty * price * (1 + TAKER * 1.18) : qty;
      if (Number(bal(u, spendAsset).available) + 1e-9 < spend) return err(422, 'insufficient_balance', `Insufficient ${spendAsset} balance.`);

      const o: Order = {
        id: id('ord'), clientOrderId: b.clientOrderId, symbol: b.symbol, side: b.side, type: b.type,
        price: b.type === 'market' ? null : Number(b.price).toFixed(pair.priceDecimals),
        stopPrice: b.stopPrice ? Number(b.stopPrice).toFixed(pair.priceDecimals) : null,
        qty: qty.toFixed(pair.qtyDecimals), filledQty: '0', avgPrice: null, status: 'open', fee: '0', feeAsset: pair.quote, tds: '0',
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      add(u, spendAsset, 'available', -spend);
      const marketable = b.type === 'market' || (b.type === 'limit' && ((b.side === 'buy' && price >= last) || (b.side === 'sell' && price <= last)));
      if (marketable) {
        fillOrder(u, o, b.type === 'market' ? last : price);
      } else {
        add(u, spendAsset, 'inOrders', spend);
      }
      u.orders.unshift(o);
      persist();
      emitOrder(o);
      return HttpResponse.json(o, { status: 201 });
    }),
  ),
  http.delete(p('/api/orders/:id'), ({ params }) =>
    withUser((u) => {
      const o = u.orders.find((x) => x.id === params.id);
      if (!o) return err(404, 'not_found', 'Order not found');
      if (o.status !== 'open') return err(409, 'not_open', 'Order is no longer open.');
      const [base, quote] = o.symbol.split('-');
      const spendAsset = o.side === 'buy' ? quote : base;
      const locked = o.side === 'buy' ? Number(o.qty) * Number(o.price) * (1 + TAKER * 1.18) : Number(o.qty);
      add(u, spendAsset, 'inOrders', -locked);
      add(u, spendAsset, 'available', locked);
      o.status = 'cancelled';
      o.updatedAt = new Date().toISOString();
      persist();
      emitOrder(o);
      return HttpResponse.json(o);
    }),
  ),

  /* ---------- wallet ---------- */
  http.get(p('/api/wallet/balances'), () => withUser((u) => HttpResponse.json(priced(u)))),
  http.get(p('/api/wallet/inr/deposit-details'), () =>
    withUser((u) => {
      const k = requireKyc(u);
      if (k) return k;
      return HttpResponse.json({
        beneficiaryName: 'Nuvsera Technology Pvt Ltd',
        virtualAccountNumber: `NSXE${u.id.replace(/\D/g, '').padEnd(10, '7').slice(0, 10)}`,
        ifsc: 'YESB0CMSNOC',
        bankName: 'Yes Bank',
        modes: ['IMPS', 'NEFT', 'RTGS'],
        minDeposit: '100',
        linkedBank: u.kyc.bank,
      });
    }),
  ),
  http.post(p('/api/wallet/inr/deposits'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const b = await body<InrDepositReportRequest>(request);
      if (u.deposits.some((d) => d.reference === b.utr)) return err(409, 'duplicate_utr', 'This UTR has already been submitted.');
      const d = { id: id('dep'), asset: 'INR', network: null, amount: Number(b.amount).toFixed(2), status: 'pending' as const, reference: b.utr, createdAt: new Date().toISOString() };
      u.deposits.unshift(d);
      persist();
      return HttpResponse.json(d, { status: 201 });
    }),
  ),
  http.get(p('/api/wallet/inr/withdraw-info'), () =>
    withUser((u) => {
      const k = requireKyc(u);
      if (k) return k;
      return HttpResponse.json({ fee: '10.00', minAmount: '100.00', maxDaily: '1000000.00', processingTime: 'Usually within 2 hours (IMPS). NEFT on bank working days.', bank: u.kyc.bank });
    }),
  ),
  http.post(p('/api/wallet/inr/withdrawals'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const k = requireKyc(u);
      if (k) return k;
      const b = await body<InrWithdrawRequest>(request);
      const o = checkOtp(b);
      if (o) return o;
      const amt = Number(b.amount);
      if (Number(bal(u, 'INR').available) < amt) return err(422, 'insufficient_balance', 'Insufficient INR balance.');
      add(u, 'INR', 'available', -amt);
      const w = { id: id('wd'), asset: 'INR', network: null, amount: amt.toFixed(2), fee: '10.00', tds: '0', destination: `${u.kyc.bank?.bankName} ••••${u.kyc.bank?.accountLast4}`, status: 'processing' as const, reference: null, createdAt: new Date().toISOString() };
      u.withdrawals.unshift(w);
      persist();
      return HttpResponse.json(w, { status: 201 });
    }),
  ),
  http.get(p('/api/wallet/crypto/:asset/address'), ({ params, request }) =>
    withUser((u) => {
      const k = requireKyc(u);
      if (k) return k;
      const asset = ASSETS.find((a) => a.symbol === params.asset);
      const network = asset?.networks.find((n) => n.id === new URL(request.url).searchParams.get('network'));
      if (!asset || !network) return err(404, 'not_found', 'Unknown asset or network');
      if (!network.depositEnabled) return err(409, 'deposits_suspended', `${asset.symbol} deposits on ${network.name} are temporarily suspended.`);
      const addr: Record<string, string> = {
        BTC: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        TRC20: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf',
        SOL: '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV',
        XRP: 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh',
        DOGE: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
        ADA: 'addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x',
        DOT: '15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5',
        LTC: 'ltc1qg82e3znvz8z0r5t8h0vpw8yq6qx6yy2kq3m2c5',
      };
      return HttpResponse.json({
        asset: asset.symbol,
        network: network.id,
        address: addr[network.id] ?? '0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE',
        memo: network.requiresMemo ? String(100000 + (Number(u.id.replace(/\D/g, '')) || 4242)) : null,
        confirmations: network.confirmations,
        minDeposit: network.minDeposit,
      });
    }),
  ),
  http.post(p('/api/wallet/ownership-proofs'), async () => {
    await delay();
    return withUser(() => HttpResponse.json({ fileId: id('proof') }));
  }),
  http.post(p('/api/wallet/crypto/withdrawals'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const k = requireKyc(u);
      if (k) return k;
      const b = await body<CryptoWithdrawRequest>(request);
      const o = checkOtp(b);
      if (o) return o;
      const network = ASSETS.find((a) => a.symbol === b.asset)?.networks.find((n) => n.id === b.network);
      if (!network) return err(404, 'not_found', 'Unknown network');
      if (!b.travelRule) return err(422, 'travel_rule_required', 'Travel Rule information is required.');
      const amt = Number(b.amount);
      if (Number(bal(u, b.asset).available) < amt) return err(422, 'insufficient_balance', `Insufficient ${b.asset} balance.`);
      add(u, b.asset, 'available', -amt);
      if (b.saveToWhitelist && !u.whitelist.some((w) => w.address === b.address)) {
        u.whitelist.push({ id: id('wl'), asset: b.asset, network: b.network, address: b.address, memo: b.memo ?? null, label: b.whitelistLabel || `${b.asset} address`, createdAt: new Date().toISOString() });
      }
      const w = { id: id('wd'), asset: b.asset, network: b.network, amount: amt.toString(), fee: network.withdrawFee, tds: '0', destination: `${b.address.slice(0, 6)}…${b.address.slice(-4)}`, status: 'pending' as const, reference: null, createdAt: new Date().toISOString() };
      u.withdrawals.unshift(w);
      persist();
      return HttpResponse.json(w, { status: 201 });
    }),
  ),
  http.get(p('/api/wallet/whitelist'), () => withUser((u) => HttpResponse.json(u.whitelist))),
  http.delete(p('/api/wallet/whitelist/:id'), ({ params, request }) =>
    withUser((u) => {
      if (!db.reauthTokens.includes(request.headers.get('X-Reauth-Token') ?? '')) return err(403, 'reauth_required', 'Please confirm with 2FA.');
      u.whitelist = u.whitelist.filter((w) => w.id !== params.id);
      persist();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* ---------- history ---------- */
  http.get(p('/api/history/trades'), ({ request }) => withUser((u) => page(inRange(u.fills, request.url)))),
  http.get(p('/api/history/deposits'), ({ request }) => withUser((u) => page(inRange(u.deposits, request.url)))),
  http.get(p('/api/history/withdrawals'), ({ request }) => withUser((u) => page(inRange(u.withdrawals, request.url)))),
  http.get(p('/api/history/tds'), ({ request }) => withUser((u) => page(inRange(u.tds, request.url)))),
  http.get(p('/api/reports/:kind'), async ({ params, request }) =>
    withUser(async () => {
      await delay();
      const sp = new URL(request.url).searchParams;
      const fy = sp.get('fy');
      const title = params.kind === 'tax-statement' ? `Annual tax statement FY ${fy}` : `${params.kind} report`;
      return new HttpResponse(minimalPdf(title), {
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="nsexchange-${params.kind}${fy ? `-${fy}` : ''}.pdf"` },
      });
    }),
  ),
];

/** A tiny valid one-page PDF so downloads open in mock mode. */
function minimalPdf(text: string): string {
  const safe = text.replace(/[()\\]/g, '');
  const stream = `BT /F1 18 Tf 72 720 Td (NS Exchange - ${safe}) Tj ET BT /F1 11 Tf 72 690 Td (Mock document generated by the MSW mock server.) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}
