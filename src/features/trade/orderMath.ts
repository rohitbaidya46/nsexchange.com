import type { OrderType, Side } from '@/api/types';

export interface PreviewInput {
  side: Side;
  type: OrderType;
  price: number; // limit/stop-limit price, or last price for market
  qty: number;
  feeRate: number; // e.g. 0.0025
  gstRate: number; // e.g. 0.18
  tdsRate: number; // e.g. 0.01
}

export interface OrderPreview {
  notional: number;
  fee: number;
  gst: number;
  /** Estimated 1% TDS under Section 194S; only on sells. */
  tds: number;
  /** Buy: total quote spent. Sell: quote received after fee, GST and TDS. */
  total: number;
}

const round = (n: number, d = 2) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

export function previewOrder(i: PreviewInput, quoteDecimals = 2): OrderPreview {
  const notional = i.price * i.qty;
  const fee = notional * i.feeRate;
  const gst = fee * i.gstRate;
  const tds = i.side === 'sell' ? notional * i.tdsRate : 0;
  const total = i.side === 'buy' ? notional + fee + gst : notional - fee - gst - tds;
  return {
    notional: round(notional, quoteDecimals),
    fee: round(fee, quoteDecimals),
    gst: round(gst, quoteDecimals),
    tds: round(tds, quoteDecimals),
    total: round(total, quoteDecimals),
  };
}

/** Quantity purchasable/sellable for a % of available balance, floored to qty precision. */
export function qtyForPercent(opts: { side: Side; percent: number; available: number; price: number; feeRate: number; gstRate: number; qtyDecimals: number }): number {
  const { side, percent, available, price, feeRate, gstRate, qtyDecimals } = opts;
  if (!(available > 0) || !(percent > 0)) return 0;
  const raw = side === 'buy' ? (available * (percent / 100)) / (price * (1 + feeRate * (1 + gstRate))) : available * (percent / 100);
  if (!Number.isFinite(raw)) return 0;
  const f = 10 ** qtyDecimals;
  return Math.floor(raw * f + 1e-9) / f;
}

export interface OrderValidationInput {
  side: Side;
  type: OrderType;
  price: number;
  stopPrice?: number;
  lastPrice: number;
  qty: number;
  minQty: number;
  minNotional: number;
  available: number;
  feeRate: number;
  gstRate: number;
  quote: string;
  base: string;
}

/** Returns field -> message for anything that would be rejected. */
export function validateOrder(i: OrderValidationInput): Record<string, string> {
  const e: Record<string, string> = {};
  if (i.type !== 'market' && !(i.price > 0)) e.price = 'Enter a price.';
  if (i.type === 'stop_limit') {
    if (!(i.stopPrice && i.stopPrice > 0)) e.stopPrice = 'Enter a stop price.';
    else if (i.side === 'buy' && i.stopPrice <= i.lastPrice) e.stopPrice = 'For a buy stop, the stop price must be above the last price.';
    else if (i.side === 'sell' && i.stopPrice >= i.lastPrice) e.stopPrice = 'For a sell stop, the stop price must be below the last price.';
  }
  if (!(i.qty > 0)) e.qty = 'Enter an amount.';
  else if (i.qty < i.minQty) e.qty = `Minimum amount is ${i.minQty} ${i.base}.`;
  const px = i.type === 'market' ? i.lastPrice : i.price;
  if (!e.qty && !e.price && px * i.qty < i.minNotional) e.qty = `Minimum order value is ${i.minNotional} ${i.quote}.`;
  if (!e.qty && !e.price) {
    const need = i.side === 'buy' ? px * i.qty * (1 + i.feeRate * (1 + i.gstRate)) : i.qty;
    if (need > i.available + 1e-9) e.qty = `Insufficient ${i.side === 'buy' ? i.quote : i.base} balance.`;
  }
  return e;
}
