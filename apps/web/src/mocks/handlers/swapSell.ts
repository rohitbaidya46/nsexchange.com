import { delay, http, HttpResponse } from 'msw';
import type { SellAcceptRequest, SellOrder, SellQuoteRequest, Swap, SwapQuoteRequest, TdsEntry } from '@/api/types';
import { inrPrice } from '../fixtures/market';
import { db, persist, type MockUser } from '../db';
import { body, err, id, p, requireKyc, withUser } from './util';
import { add, bal, dec, inRange, page } from './trading';

/** Swap: spread built into the rate, no separate fee. Sell to bank: explicit fee + GST + TDS. */
export const SWAP_SPREAD = 0.005;
export const QUOTE_TTL_SEC = 12;
export const SELL_FEE = 0.005;
const GST = 0.18;
const TDS = 0.01;
const SWAP_ASSETS = ['INR', 'USDT', 'BTC', 'ETH'];
const SELL_ASSETS = ['USDT', 'BTC', 'ETH'];

const expiry = () => new Date(Date.now() + QUOTE_TTL_SEC * 1000).toISOString();
const fixed = (n: number, asset: string) => n.toFixed(dec(asset));

function tdsEntry(u: MockUser, reference: string, symbol: string, saleInr: number) {
  const e: TdsEntry = { id: id('tds'), ts: new Date().toISOString(), reference, symbol, saleValueInr: saleInr.toFixed(2), tdsInr: (saleInr * TDS).toFixed(2), section: '194S' };
  u.tds.unshift(e);
}

export const swapSellHandlers = [
  http.post(p('/api/swap/quotes'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      const b = await body<SwapQuoteRequest>(request);
      if (!SWAP_ASSETS.includes(b.from) || !SWAP_ASSETS.includes(b.to) || b.from === b.to) return err(400, 'unsupported_pair', 'This swap pair is not available.');
      await delay(250);
      // Mid rate in units of `to` per `from`, then the spread goes against the user.
      const mid = inrPrice(b.from) / inrPrice(b.to);
      const rate = mid * (1 - SWAP_SPREAD);
      let amountFrom: number, amountTo: number;
      if (b.amountTo) {
        amountTo = Number(b.amountTo);
        amountFrom = amountTo / rate;
      } else {
        amountFrom = Number(b.amountFrom);
        amountTo = amountFrom * rate;
      }
      if (!(amountFrom > 0)) return err(400, 'invalid_amount', 'Enter an amount.', { fieldErrors: { amount: 'Enter an amount.' } });
      const fromInr = amountFrom * inrPrice(b.from);
      if (fromInr < 100) return err(400, 'below_minimum', 'Minimum swap is ₹100.', { fieldErrors: { amount: 'Minimum swap is ₹100.' } });
      if (amountFrom > Number(bal(u, b.from).available)) return err(400, 'insufficient_balance', `Not enough ${b.from} available.`, { fieldErrors: { amount: `Not enough ${b.from} available.` } });
      const spreadInr = fromInr * SWAP_SPREAD;
      const quote = {
        id: id('swq'),
        userId: u.id,
        from: b.from,
        to: b.to,
        amountFrom: fixed(amountFrom, b.from),
        amountTo: fixed(amountTo, b.to),
        rate: rate.toPrecision(10),
        spreadPct: (SWAP_SPREAD * 100).toFixed(2),
        // GST on the spread (the service charge), already included in the rate.
        gstInr: (spreadInr * GST).toFixed(2),
        tdsInr: b.to === 'INR' && b.from !== 'INR' ? (amountTo * TDS).toFixed(2) : '0.00',
        expiresAt: expiry(),
      };
      db.swapQuotes = [quote, ...db.swapQuotes.filter((q) => q.userId !== u.id)];
      const { userId: _u, ...pub } = quote;
      return HttpResponse.json(pub);
    }),
  ),

  http.post(p('/api/swap/quotes/:id/accept'), async ({ params }) =>
    withUser(async (u) => {
      const q = db.swapQuotes.find((x) => x.id === params.id && x.userId === u.id);
      if (!q) return err(404, 'quote_not_found', 'Quote not found. Get a new quote.');
      if (Date.parse(q.expiresAt) < Date.now()) return err(410, 'quote_expired', 'This quote has expired. Refresh to get a new rate.');
      if (Number(q.amountFrom) > Number(bal(u, q.from).available)) return err(400, 'insufficient_balance', `Not enough ${q.from} available.`);
      await delay(400);
      const tds = Number(q.tdsInr);
      add(u, q.from, 'available', -Number(q.amountFrom));
      add(u, q.to, 'available', Number(q.amountTo) - tds);
      const swap: Swap = { id: id('swp'), from: q.from, to: q.to, amountFrom: q.amountFrom, amountTo: (Number(q.amountTo) - tds).toFixed(dec(q.to)), rate: q.rate, tdsInr: q.tdsInr, gstInr: q.gstInr, status: 'completed', createdAt: new Date().toISOString() };
      u.swaps.unshift(swap);
      if (tds > 0) tdsEntry(u, swap.id, `${q.from}-INR (Swap)`, Number(q.amountTo));
      db.swapQuotes = db.swapQuotes.filter((x) => x.id !== q.id);
      persist();
      return HttpResponse.json(swap);
    }),
  ),

  http.post(p('/api/sell/quotes'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      const b = await body<SellQuoteRequest>(request);
      if (!SELL_ASSETS.includes(b.asset)) return err(400, 'unsupported_asset', 'This coin cannot be sold to bank.');
      const amount = Number(b.amount);
      if (!(amount > 0)) return err(400, 'invalid_amount', 'Enter an amount.', { fieldErrors: { amount: 'Enter an amount.' } });
      if (amount > Number(bal(u, b.asset).available)) return err(400, 'insufficient_balance', `Not enough ${b.asset} available.`, { fieldErrors: { amount: `Not enough ${b.asset} available.` } });
      await delay(250);
      const rate = inrPrice(b.asset) * 0.998; // Live NS Exchange rate (bid side)
      const gross = amount * rate;
      if (gross < 500) return err(400, 'below_minimum', 'Minimum sale is ₹500.', { fieldErrors: { amount: 'Minimum sale is ₹500.' } });
      const tds = gross * TDS;
      const fee = gross * SELL_FEE;
      const gst = fee * GST;
      const quote = {
        id: id('slq'),
        userId: u.id,
        asset: b.asset,
        amount: fixed(amount, b.asset),
        rate: rate.toFixed(2),
        grossInr: gross.toFixed(2),
        tdsInr: tds.toFixed(2),
        feeInr: fee.toFixed(2),
        gstInr: gst.toFixed(2),
        netInr: (gross - tds - fee - gst).toFixed(2),
        expiresAt: expiry(),
      };
      db.sellQuotes = [quote, ...db.sellQuotes.filter((q) => q.userId !== u.id)];
      const { userId: _u, ...pub } = quote;
      return HttpResponse.json(pub);
    }),
  ),

  http.post(p('/api/sell/quotes/:id/accept'), async ({ params, request }) =>
    withUser(async (u) => {
      if (!db.reauthTokens.includes(request.headers.get('X-Reauth-Token') ?? '')) return err(403, 'reauth_required', 'Please confirm with 2FA.');
      const q = db.sellQuotes.find((x) => x.id === params.id && x.userId === u.id);
      if (!q) return err(404, 'quote_not_found', 'Quote not found. Get a new quote.');
      if (Date.parse(q.expiresAt) < Date.now()) return err(410, 'quote_expired', 'This quote has expired. Refresh to get a new rate.');
      const b = await body<SellAcceptRequest>(request);
      const bank = u.kyc.bank;
      if (!bank?.verified || b.bankAccountId !== bank.id) return err(400, 'bank_not_verified', 'Payouts go only to your own verified bank account.');
      if (Number(q.amount) > Number(bal(u, q.asset).available)) return err(400, 'insufficient_balance', `Not enough ${q.asset} available.`);
      await delay(500);
      add(u, q.asset, 'available', -Number(q.amount));
      const { userId: _u, expiresAt: _e, ...rest } = q;
      const order: SellOrder = {
        ...rest,
        id: id('sel'),
        status: 'completed',
        bankAccount: bank,
        utr: `IMPS${Date.now().toString().slice(-12)}`,
        createdAt: new Date().toISOString(),
      };
      u.sells.unshift(order);
      tdsEntry(u, order.id, `${q.asset}-INR (Sell to bank)`, Number(q.grossInr));
      db.sellQuotes = db.sellQuotes.filter((x) => x.id !== q.id);
      persist();
      return HttpResponse.json(order, { status: 200 });
    }),
  ),

  http.get(p('/api/sell/orders/:id'), ({ params }) =>
    withUser((u) => {
      const o = u.sells.find((x) => x.id === params.id);
      return o ? HttpResponse.json(o) : err(404, 'not_found', 'Sell order not found.');
    }),
  ),

  http.get(p('/api/history/swaps'), ({ request }) => withUser((u) => page(inRange(u.swaps, request.url)))),
  http.get(p('/api/history/sells'), ({ request }) => withUser((u) => page(inRange(u.sells, request.url)))),
];
