import { describe, expect, it } from 'vitest';
import { previewOrder, qtyForPercent, validateOrder } from '@/features/trade/orderMath';

const base = { feeRate: 0.0025, gstRate: 0.18, tdsRate: 0.01 };

describe('order preview', () => {
  it('adds fee and GST to buys, with no TDS', () => {
    const p = previewOrder({ ...base, side: 'buy', type: 'limit', price: 8_500_000, qty: 0.01 });
    expect(p).toEqual({ notional: 85_000, fee: 212.5, gst: 38.25, tds: 0, total: 85_250.75 });
  });

  it('deducts fee, GST and 1% TDS from sells', () => {
    const p = previewOrder({ ...base, side: 'sell', type: 'market', price: 15_500, qty: 2 });
    expect(p.notional).toBe(31_000);
    expect(p.fee).toBe(77.5);
    expect(p.gst).toBe(13.95);
    expect(p.tds).toBe(310);
    expect(p.total).toBe(30_598.55);
  });
});

describe('percent of balance', () => {
  it('reserves fee + GST on buys and floors to qty precision', () => {
    const q = qtyForPercent({ side: 'buy', percent: 100, available: 100_000, price: 8_500_000, feeRate: 0.0025, gstRate: 0.18, qtyDecimals: 6 });
    expect(q).toBe(0.01173);
    expect(q * 8_500_000 * (1 + 0.0025 * 1.18)).toBeLessThanOrEqual(100_000);
  });
  it('uses base balance on sells', () => {
    expect(qtyForPercent({ side: 'sell', percent: 50, available: 1.23456, price: 1, feeRate: 0, gstRate: 0, qtyDecimals: 3 })).toBe(0.617);
  });
  it('returns 0 for empty balances', () => {
    expect(qtyForPercent({ side: 'buy', percent: 25, available: 0, price: 10, feeRate: 0, gstRate: 0, qtyDecimals: 2 })).toBe(0);
  });
});

describe('order validation', () => {
  const v = { side: 'buy' as const, type: 'limit' as const, price: 100, lastPrice: 100, qty: 2, minQty: 0.1, minNotional: 100, available: 1000, feeRate: 0.0025, gstRate: 0.18, quote: 'INR', base: 'XRP' };
  it('accepts a valid order', () => expect(validateOrder(v)).toEqual({}));
  it('requires price and amount', () => {
    expect(validateOrder({ ...v, price: 0, qty: 0 })).toMatchObject({ price: 'Enter a price.', qty: 'Enter an amount.' });
  });
  it('enforces minimum notional and balance', () => {
    expect(validateOrder({ ...v, qty: 0.5 }).qty).toMatch(/Minimum order value is 100 INR/);
    expect(validateOrder({ ...v, qty: 10, available: 500 }).qty).toBe('Insufficient INR balance.');
    expect(validateOrder({ ...v, side: 'sell', qty: 3, available: 2 }).qty).toBe('Insufficient XRP balance.');
  });
  it('checks stop direction', () => {
    expect(validateOrder({ ...v, type: 'stop_limit', stopPrice: 90 }).stopPrice).toMatch(/above the last price/);
    expect(validateOrder({ ...v, type: 'stop_limit', side: 'sell', stopPrice: 110 }).stopPrice).toMatch(/below the last price/);
  });
});
