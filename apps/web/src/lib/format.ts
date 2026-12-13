/** Indian-style number formatting and per-asset crypto precision. */

/** Display decimals by asset. The backend's Asset.displayDecimals wins when present. */
export const ASSET_DECIMALS: Record<string, number> = {
  INR: 2,
  USDT: 2,
  USDC: 2,
  BTC: 8,
  ETH: 6,
  SOL: 4,
  XRP: 2,
  DOGE: 2,
  ADA: 2,
  TRX: 2,
  MATIC: 2,
  POL: 2,
  DOT: 3,
  LTC: 5,
  LINK: 3,
  AVAX: 3,
  SHIB: 0,
  BNB: 5,
};

export function assetDecimals(asset: string, override?: number): number {
  return override ?? ASSET_DECIMALS[asset.toUpperCase()] ?? 6;
}

const inrFormatters = new Map<string, Intl.NumberFormat>();
function inrFmt(min: number, max: number, compact = false) {
  const key = `${min}-${max}-${compact}`;
  let f = inrFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      ...(compact ? { notation: 'compact', compactDisplay: 'short' } : {}),
    });
    inrFormatters.set(key, f);
  }
  return f;
}

function toNum(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** ₹1,00,000.00 */
export function formatINR(value: number | string | null | undefined, decimals = 2): string {
  const n = toNum(value);
  if (n === null) return '—';
  return inrFmt(decimals, decimals).format(n);
}

/** Prices: small INR prices (e.g. SHIB) need more decimals. */
export function formatINRPrice(value: number | string | null | undefined): string {
  const n = toNum(value);
  if (n === null) return '—';
  const abs = Math.abs(n);
  const d = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 8;
  return inrFmt(d, d).format(n);
}

/** ₹1.2 Cr / ₹45.6 L style for volumes (Indian lakh/crore). */
export function formatINRCompact(value: number | string | null | undefined): string {
  const n = toNum(value);
  if (n === null) return '—';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)} L`;
  return formatINR(n, abs >= 1000 ? 0 : 2);
}
function trim(n: number) {
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

/** Indian digit grouping without currency symbol: 1,00,000.12345678 */
export function formatNumber(value: number | string | null | undefined, decimals = 2, minDecimals = decimals): string {
  const n = toNum(value);
  if (n === null) return '—';
  return new Intl.NumberFormat('en-IN', { minimumFractionDigits: minDecimals, maximumFractionDigits: decimals }).format(n);
}

/** Crypto amount at the asset's precision, e.g. "0.00123400 BTC". */
export function formatCrypto(value: number | string | null | undefined, asset: string, opts: { symbol?: boolean; decimals?: number } = {}): string {
  const d = assetDecimals(asset, opts.decimals);
  const s = formatNumber(value, d);
  return opts.symbol === false || s === '—' ? s : `${s} ${asset.toUpperCase()}`;
}

/** Quote-aware price formatting. */
export function formatPrice(value: number | string | null | undefined, quote: string, decimals?: number): string {
  if (quote.toUpperCase() === 'INR' && decimals === undefined) return formatINRPrice(value);
  const n = toNum(value);
  if (n === null) return '—';
  const d = decimals ?? (Math.abs(n) >= 1 ? 2 : Math.abs(n) >= 0.01 ? 4 : 8);
  const s = formatNumber(n, d);
  return quote.toUpperCase() === 'INR' ? `₹${s}` : s;
}

/** +2.35% / -1.20% */
export function formatPercent(value: number | string | null | undefined, decimals = 2, signed = true): string {
  const n = toNum(value);
  if (n === null) return '—';
  const s = Math.abs(n).toFixed(decimals);
  if (!signed) return `${s}%`;
  return `${n > 0 ? '+' : n < 0 ? '-' : ''}${s}%`;
}

/** Floor (never round up) an amount to the given decimals: safe for "max" buttons. */
export function floorTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.floor(value * f + 1e-9) / f;
}
