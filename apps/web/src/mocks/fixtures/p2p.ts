import type { P2pMerchant, P2pOffer, P2pPaymentMethod, P2pSide } from '@/api/types';
import { inrPrice } from './market';

const DAY = 86_400_000;
const joined = (days: number) => new Date(Date.parse('2026-12-01T00:00:00Z') - days * DAY).toISOString();

export const MERCHANTS: P2pMerchant[] = [
  { id: 'mer_kavya', name: 'KavyaTrades', verified: true, completionRate: '99.2', tradeCount30d: 1843, avgReleaseMin: 2, online: true, joinedAt: joined(420), positiveFeedbackPct: '99.6' },
  { id: 'mer_rupeeswift', name: 'RupeeSwift', verified: true, completionRate: '98.7', tradeCount30d: 1210, avgReleaseMin: 3, online: true, joinedAt: joined(380), positiveFeedbackPct: '99.1' },
  { id: 'mer_desiusdt', name: 'DesiUSDT', verified: true, completionRate: '97.9', tradeCount30d: 654, avgReleaseMin: 4, online: true, joinedAt: joined(250), positiveFeedbackPct: '98.4' },
  { id: 'mer_mumbaiotc', name: 'MumbaiDesk', verified: true, completionRate: '99.5', tradeCount30d: 2311, avgReleaseMin: 1, online: false, joinedAt: joined(510), positiveFeedbackPct: '99.8' },
  { id: 'mer_chaiswap', name: 'ChaiAndCrypto', verified: false, completionRate: '95.4', tradeCount30d: 188, avgReleaseMin: 6, online: true, joinedAt: joined(90), positiveFeedbackPct: '96.9' },
];

/** Payee details a merchant shows to a buyer (visible only inside an order). */
export const MERCHANT_PAYEE: Record<string, { name: string; vpa: string; accountLast4: string; ifsc: string }> = {
  mer_kavya: { name: 'KAVYA ENTERPRISES', vpa: 'kavya.trades@okaxis', accountLast4: '7781', ifsc: 'UTIB0000123' },
  mer_rupeeswift: { name: 'RUPEESWIFT LLP', vpa: 'rupeeswift@okicici', accountLast4: '5512', ifsc: 'ICIC0000456' },
  mer_desiusdt: { name: 'ROHAN DESAI', vpa: 'desiusdt@oksbi', accountLast4: '9034', ifsc: 'SBIN0000789' },
  mer_mumbaiotc: { name: 'MUMBAI DESK PVT LTD', vpa: 'mumbaidesk@okhdfcbank', accountLast4: '2207', ifsc: 'HDFC0000321' },
  mer_chaiswap: { name: 'ANIL KUMAR', vpa: 'chaicrypto@ybl', accountLast4: '6610', ifsc: 'KKBK0000654' },
};

interface OfferSeed {
  id: string;
  merchantId: string;
  side: P2pSide;
  /** Premium (buy) or discount (sell) to the spot USDT/INR price. */
  margin: number;
  min: number;
  max: number;
  qty: number;
  methods: P2pPaymentMethod[];
  window: number;
  terms?: string;
}

const SEEDS: OfferSeed[] = [
  { id: 'off_b1', merchantId: 'mer_kavya', side: 'buy', margin: 0.006, min: 1000, max: 100000, qty: 8500, methods: ['upi', 'imps'], window: 15, terms: 'Pay only from your own account in your KYC name. No third-party payments.' },
  { id: 'off_b2', merchantId: 'mer_rupeeswift', side: 'buy', margin: 0.008, min: 5000, max: 200000, qty: 12000, methods: ['imps', 'neft'], window: 30 },
  { id: 'off_b3', merchantId: 'mer_desiusdt', side: 'buy', margin: 0.01, min: 500, max: 25000, qty: 1800, methods: ['upi'], window: 15 },
  { id: 'off_b4', merchantId: 'mer_mumbaiotc', side: 'buy', margin: 0.005, min: 50000, max: 500000, qty: 40000, methods: ['imps', 'neft'], window: 30 },
  { id: 'off_b5', merchantId: 'mer_chaiswap', side: 'buy', margin: 0.012, min: 500, max: 10000, qty: 600, methods: ['upi'], window: 15 },
  { id: 'off_s1', merchantId: 'mer_kavya', side: 'sell', margin: 0.004, min: 1000, max: 100000, qty: 9000, methods: ['upi', 'imps'], window: 15, terms: 'I pay within 5 minutes to your verified UPI ID or bank account.' },
  { id: 'off_s2', merchantId: 'mer_rupeeswift', side: 'sell', margin: 0.006, min: 2000, max: 150000, qty: 15000, methods: ['imps', 'neft'], window: 30 },
  { id: 'off_s3', merchantId: 'mer_desiusdt', side: 'sell', margin: 0.008, min: 500, max: 30000, qty: 2500, methods: ['upi'], window: 15 },
];

const BUY_FEE_PCT = '0.20';

/** Offers priced off the live USDT/INR mock price. */
export function offers(): P2pOffer[] {
  const spot = inrPrice('USDT') || 88;
  return SEEDS.map((s) => ({
    id: s.id,
    side: s.side,
    asset: 'USDT',
    price: (s.side === 'buy' ? spot * (1 + s.margin) : spot * (1 - s.margin)).toFixed(2),
    minInr: s.min.toFixed(2),
    maxInr: s.max.toFixed(2),
    availableQty: s.qty.toFixed(2),
    paymentMethods: s.methods,
    // Fees come out of the crypto the user receives, so only a buy carries one.
    feePct: s.side === 'buy' ? BUY_FEE_PCT : '0.00',
    paymentWindowMin: s.window,
    merchant: MERCHANTS.find((m) => m.id === s.merchantId)!,
    terms: s.terms,
  }));
}
