import type { Asset, BookLevel, Candle, CandleInterval, Network, OrderBook, Pair, PublicTrade, Quote, Ticker } from '@/api/types';

/** Deterministic PRNG so fixtures look the same across reloads/tests. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

export const USDT_INR = 89.5;

const net = (id: string, name: string, o: Partial<Network> = {}): Network => ({
  id,
  name,
  depositEnabled: true,
  withdrawEnabled: true,
  confirmations: 12,
  withdrawFee: '0',
  minWithdraw: '0',
  minDeposit: '0',
  requiresMemo: false,
  etaMinutes: 10,
  ...o,
});

interface Seed {
  symbol: string;
  name: string;
  inr: number;
  dec: number;
  qtyDec: number;
  networks: Network[];
  usdt?: boolean;
}

const EVM = '^0x[a-fA-F0-9]{40}$';
const TRON = '^T[1-9A-HJ-NP-Za-km-z]{33}$';

export const SEEDS: Seed[] = [
  { symbol: 'BTC', name: 'Bitcoin', inr: 8_500_000, dec: 8, qtyDec: 6, usdt: true, networks: [net('BTC', 'Bitcoin', { confirmations: 2, withdrawFee: '0.0002', minWithdraw: '0.0005', minDeposit: '0.0001', addressRegex: '^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$', etaMinutes: 30 })] },
  { symbol: 'ETH', name: 'Ethereum', inr: 320_000, dec: 6, qtyDec: 5, usdt: true, networks: [net('ERC20', 'Ethereum (ERC20)', { confirmations: 12, withdrawFee: '0.0015', minWithdraw: '0.005', minDeposit: '0.001', addressRegex: EVM })] },
  { symbol: 'USDT', name: 'Tether', inr: USDT_INR, dec: 2, qtyDec: 2, networks: [
    net('TRC20', 'Tron (TRC20)', { confirmations: 20, withdrawFee: '1', minWithdraw: '10', minDeposit: '1', addressRegex: TRON, etaMinutes: 3 }),
    net('ERC20', 'Ethereum (ERC20)', { confirmations: 12, withdrawFee: '4', minWithdraw: '20', minDeposit: '5', addressRegex: EVM }),
    net('BEP20', 'BNB Smart Chain (BEP20)', { confirmations: 15, withdrawFee: '0.5', minWithdraw: '10', minDeposit: '1', addressRegex: EVM, etaMinutes: 3 }),
    net('POLYGON', 'Polygon PoS', { confirmations: 128, withdrawFee: '0.8', minWithdraw: '10', minDeposit: '1', addressRegex: EVM, etaMinutes: 5 }),
  ] },
  { symbol: 'SOL', name: 'Solana', inr: 15_500, dec: 4, qtyDec: 3, usdt: true, networks: [net('SOL', 'Solana', { confirmations: 32, withdrawFee: '0.01', minWithdraw: '0.1', minDeposit: '0.01', addressRegex: '^[1-9A-HJ-NP-Za-km-z]{32,44}$', etaMinutes: 2 })] },
  { symbol: 'XRP', name: 'XRP', inr: 215, dec: 2, qtyDec: 1, usdt: true, networks: [net('XRP', 'XRP Ledger', { confirmations: 1, withdrawFee: '0.25', minWithdraw: '20', minDeposit: '10', requiresMemo: true, memoLabel: 'Destination tag', addressRegex: '^r[1-9A-HJ-NP-Za-km-z]{24,34}$', etaMinutes: 2 })] },
  { symbol: 'DOGE', name: 'Dogecoin', inr: 32, dec: 2, qtyDec: 0, usdt: true, networks: [net('DOGE', 'Dogecoin', { confirmations: 40, withdrawFee: '4', minWithdraw: '40', minDeposit: '10', addressRegex: '^D[1-9A-HJ-NP-Za-km-z]{25,34}$', etaMinutes: 40 })] },
  { symbol: 'ADA', name: 'Cardano', inr: 75, dec: 2, qtyDec: 1, networks: [net('ADA', 'Cardano', { confirmations: 15, withdrawFee: '1', minWithdraw: '10', minDeposit: '5', addressRegex: '^addr1[0-9a-z]{50,120}$' })] },
  { symbol: 'TRX', name: 'TRON', inr: 22, dec: 2, qtyDec: 0, networks: [net('TRC20', 'Tron (TRC20)', { confirmations: 20, withdrawFee: '1', minWithdraw: '20', minDeposit: '5', addressRegex: TRON, etaMinutes: 3 })] },
  { symbol: 'POL', name: 'Polygon', inr: 48, dec: 2, qtyDec: 1, networks: [net('POLYGON', 'Polygon PoS', { confirmations: 128, withdrawFee: '0.1', minWithdraw: '5', minDeposit: '1', addressRegex: EVM })] },
  { symbol: 'DOT', name: 'Polkadot', inr: 650, dec: 3, qtyDec: 2, networks: [net('DOT', 'Polkadot', { confirmations: 1, withdrawFee: '0.1', minWithdraw: '2', minDeposit: '1', addressRegex: '^1[1-9A-HJ-NP-Za-km-z]{46,47}$' })] },
  { symbol: 'LTC', name: 'Litecoin', inr: 9_200, dec: 5, qtyDec: 3, networks: [net('LTC', 'Litecoin', { confirmations: 6, withdrawFee: '0.001', minWithdraw: '0.01', minDeposit: '0.001', addressRegex: '^(ltc1|[LM])[a-zA-HJ-NP-Z0-9]{25,62}$' })] },
  { symbol: 'LINK', name: 'Chainlink', inr: 1_850, dec: 3, qtyDec: 2, networks: [net('ERC20', 'Ethereum (ERC20)', { withdrawFee: '0.4', minWithdraw: '1', minDeposit: '0.5', addressRegex: EVM })] },
  { symbol: 'AVAX', name: 'Avalanche', inr: 3_100, dec: 3, qtyDec: 2, networks: [net('AVAXC', 'Avalanche C-Chain', { withdrawFee: '0.01', minWithdraw: '0.1', minDeposit: '0.05', addressRegex: EVM, etaMinutes: 2 })] },
  { symbol: 'SHIB', name: 'Shiba Inu', inr: 0.0021, dec: 0, qtyDec: 0, networks: [net('ERC20', 'Ethereum (ERC20)', { withdrawFee: '350000', minWithdraw: '1000000', minDeposit: '100000', addressRegex: EVM })] },
  { symbol: 'BNB', name: 'BNB', inr: 58_000, dec: 5, qtyDec: 3, usdt: true, networks: [net('BEP20', 'BNB Smart Chain (BEP20)', { confirmations: 15, withdrawFee: '0.0005', minWithdraw: '0.01', minDeposit: '0.001', addressRegex: EVM, etaMinutes: 3 })] },
];

export const ASSETS: Asset[] = SEEDS.map((s) => ({ symbol: s.symbol, name: s.name, displayDecimals: s.dec, networks: s.networks }));

function priceDecimals(p: number) {
  if (p >= 1000) return 2;
  if (p >= 1) return 2;
  if (p >= 0.01) return 4;
  return 6;
}

export const PAIRS: Pair[] = [
  ...SEEDS.filter((s) => s.symbol !== 'INR').map<Pair>((s) => ({
    symbol: `${s.symbol}-INR`,
    base: s.symbol,
    quote: 'INR',
    priceDecimals: priceDecimals(s.inr),
    qtyDecimals: s.qtyDec,
    minQty: (1 / 10 ** s.qtyDec).toFixed(s.qtyDec),
    minNotional: '100',
  })),
  ...SEEDS.filter((s) => s.usdt).map<Pair>((s) => ({
    symbol: `${s.symbol}-USDT`,
    base: s.symbol,
    quote: 'USDT',
    priceDecimals: priceDecimals(s.inr / USDT_INR),
    qtyDecimals: s.qtyDec,
    minQty: (1 / 10 ** s.qtyDec).toFixed(s.qtyDec),
    minNotional: '1',
  })),
];

/* -------------------- live price simulation -------------------- */
interface Sim {
  last: number;
  open24: number;
  high: number;
  low: number;
  vol: number;
  spark: number[];
}
const sims = new Map<string, Sim>();
const rand = mulberry32(42);

function seedFor(pair: Pair): number {
  const s = SEEDS.find((x) => x.symbol === pair.base)!;
  return pair.quote === 'INR' ? s.inr : s.inr / USDT_INR;
}

function initSim(pair: Pair): Sim {
  const r = mulberry32(hash(pair.symbol));
  const base = seedFor(pair);
  const changePct = (r() - 0.45) * 12; // -5.4% .. +6.6%
  const open24 = base / (1 + changePct / 100);
  // Random walk from open24, then bend it (Brownian bridge) so it ends exactly at `base`.
  const walk: number[] = [open24];
  for (let i = 1; i < 24; i++) walk.push(walk[i - 1] * (1 + (r() - 0.5) * 0.02));
  const drift = base / walk[23];
  const spark = walk.map((v, i) => v * drift ** (i / 23));
  const volUnits = pair.quote === 'INR' ? 5e6 + r() * 5e8 : 5e4 + r() * 5e6;
  return {
    last: base,
    open24,
    high: Math.max(...spark, open24) * 1.004,
    low: Math.min(...spark, open24) * 0.996,
    vol: pair.base === 'BTC' ? volUnits * 8 : volUnits,
    spark,
  };
}

export function getSim(symbol: string): Sim {
  let s = sims.get(symbol);
  if (!s) {
    const pair = PAIRS.find((p) => p.symbol === symbol);
    if (!pair) throw new Error(`unknown pair ${symbol}`);
    s = initSim(pair);
    sims.set(symbol, s);
  }
  return s;
}

const fix = (n: number, d: number) => n.toFixed(d);

/** Advance every pair's price by one small random step. */
export function stepMarket() {
  for (const pair of PAIRS) {
    const s = getSim(pair.symbol);
    s.last = s.last * (1 + (rand() - 0.5) * 0.0016);
    s.high = Math.max(s.high, s.last);
    s.low = Math.min(s.low, s.last);
    s.vol += s.last * rand() * (pair.quote === 'INR' ? 0.02 : 0.5);
    s.spark[s.spark.length - 1] = s.last;
  }
}

export function getTicker(symbol: string): Ticker {
  const pair = PAIRS.find((p) => p.symbol === symbol)!;
  const s = getSim(symbol);
  return {
    symbol,
    last: fix(s.last, pair.priceDecimals),
    change24h: fix(((s.last - s.open24) / s.open24) * 100, 2),
    high24h: fix(s.high, pair.priceDecimals),
    low24h: fix(s.low, pair.priceDecimals),
    volume24h: fix(s.vol, 2),
    sparkline: s.spark.map((v) => Number(v.toPrecision(6))),
  };
}

export const getTickers = (): Ticker[] => PAIRS.map((p) => getTicker(p.symbol));

export function lastPrice(symbol: string): number {
  return getSim(symbol).last;
}

export function inrPrice(asset: string): number {
  if (asset === 'INR') return 1;
  if (PAIRS.some((p) => p.symbol === `${asset}-INR`)) return lastPrice(`${asset}-INR`);
  return 0;
}

let bookSeq = 1;
export function getBook(symbol: string, depth = 16): OrderBook {
  const pair = PAIRS.find((p) => p.symbol === symbol)!;
  const mid = lastPrice(symbol);
  const tick = Math.max(10 ** -pair.priceDecimals, mid * 0.0002);
  const r = mulberry32(hash(symbol) + Math.floor(Date.now() / 1000));
  const qtyBase = (pair.quote === 'INR' ? 150_000 : 1_500) / mid;
  const lvl = (i: number, side: 1 | -1): BookLevel => [
    fix(mid + side * tick * (i + 0.5 + r() * 0.4), pair.priceDecimals),
    fix(Math.max(10 ** -pair.qtyDecimals, qtyBase * (0.2 + r() * 3) * (1 + i * 0.15)), pair.qtyDecimals),
  ];
  return {
    symbol,
    bids: Array.from({ length: depth }, (_, i) => lvl(i, -1)),
    asks: Array.from({ length: depth }, (_, i) => lvl(i, 1)),
    seq: bookSeq++,
  };
}

let tradeId = 1;
export function makeTrades(symbol: string, n: number): PublicTrade[] {
  const pair = PAIRS.find((p) => p.symbol === symbol)!;
  const mid = lastPrice(symbol);
  const qtyBase = (pair.quote === 'INR' ? 40_000 : 400) / mid;
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => ({
    id: String(tradeId++),
    price: fix(mid * (1 + (rand() - 0.5) * 0.0008), pair.priceDecimals),
    qty: fix(Math.max(10 ** -pair.qtyDecimals, qtyBase * rand() * 2), pair.qtyDecimals),
    side: rand() > 0.5 ? 'buy' : 'sell',
    ts: new Date(now - i * 2300).toISOString(),
  }));
}

const INTERVAL_SEC: Record<CandleInterval, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1D': 86400 };

export function makeCandles(symbol: string, interval: CandleInterval, count = 300): Candle[] {
  const step = INTERVAL_SEC[interval];
  const r = mulberry32(hash(symbol + interval));
  const end = Math.floor(Date.now() / 1000 / step) * step;
  const vol = interval === '1D' ? 0.035 : interval === '4h' ? 0.015 : interval === '1h' ? 0.008 : 0.003;
  // Walk backwards from the live price so the last candle matches the ticker.
  const closes: number[] = [lastPrice(symbol)];
  for (let i = 1; i < count; i++) closes.push(closes[i - 1] / (1 + (r() - 0.5) * 2 * vol));
  closes.reverse();
  return closes.map((close, i) => {
    const open = i === 0 ? close * (1 + (r() - 0.5) * vol) : closes[i - 1];
    const high = Math.max(open, close) * (1 + r() * vol * 0.6);
    const low = Math.min(open, close) * (1 - r() * vol * 0.6);
    return { time: end - (count - 1 - i) * step, open, high, low, close, volume: Math.round(r() * 1000) / 10 };
  });
}

export function quoteOf(symbol: string): Quote {
  return symbol.endsWith('-USDT') ? 'USDT' : 'INR';
}
