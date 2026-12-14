import type {
  ApiKey, Balance, Deposit, KycState, NotificationSettings, OtcRequest, Order, P2pMessage, P2pOrder, SellOrder, UpiId, SellQuote, Session, Swap, SwapQuote, TdsEntry, TradeFill, User, WhitelistAddress, Withdrawal,
} from '@/api/types';
import { MERCHANT_PAYEE, offers } from './fixtures/p2p';

/**
 * In-memory mock database. Persisted to sessionStorage (mock mode only) so a
 * page reload during development keeps you logged in. Never used in production.
 */
export const DEMO_OTP = '123456';
export const DEMO_TOTP = '123456';
export const BETA_INVITE = 'BETA-2027';

export interface MockUser extends User {
  password: string;
  kyc: KycState;
  balances: Balance[];
  orders: Order[];
  fills: TradeFill[];
  deposits: Deposit[];
  withdrawals: Withdrawal[];
  tds: TdsEntry[];
  swaps: Swap[];
  sells: SellOrder[];
  p2pOrders: P2pOrder[];
  upiIds: (UpiId & { vpa: string })[];
  otcRequests: OtcRequest[];
  favourites: string[];
  apiKeys: ApiKey[];
  whitelist: WhitelistAddress[];
  notifications: NotificationSettings;
  sessions: Session[];
}

interface Challenge {
  id: string;
  userId: string;
  next: 'otp' | 'totp';
  then?: 'totp';
}

interface DbShape {
  users: MockUser[];
  sessionUserId: string | null;
  challenges: Challenge[];
  waitlist: { email: string; code: string }[];
  swapQuotes: (SwapQuote & { userId: string })[];
  sellQuotes: (SellQuote & { userId: string })[];
  reauthTokens: string[];
  p2pMessages: Record<string, P2pMessage[]>;
  /** Simulated counterparty actions: when the merchant pays (on a user sell) or releases (on a user buy). */
  p2pSim: Record<string, { at: number; action: 'merchant_paid' | 'merchant_release' }>;
  pendingTotp: Record<string, string>;
}

const now = Date.now();
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
const DAY = 86_400_000;

const approvedKyc: KycState = {
  status: 'approved',
  steps: { pan: true, secondId: true, selfie: true, location: true, profile: true, bank: true },
  pan: { last4: '234F', nameOnPan: 'ARJUN MEHTA' },
  secondId: { type: 'aadhaar_digilocker', last4: '9012' },
  bank: { id: 'bank_1', bankName: 'HDFC Bank', accountLast4: '4321', ifsc: 'HDFC0001234', holderName: 'ARJUN MEHTA', verified: true },
  submittedAt: iso(20 * DAY),
};

const emptyKyc = (): KycState => ({
  status: 'not_started',
  steps: { pan: false, secondId: false, selfie: false, location: false, profile: false, bank: false },
});

const defaultNotifications = (): NotificationSettings => ({
  loginAlerts: { email: true, sms: true },
  newDeviceAlerts: { email: true, sms: true },
  depositWithdrawal: { email: true, sms: true },
  orderFills: { email: false, push: true },
  productUpdates: { email: false },
});

function demoUser(): MockUser {
  return {
    id: 'usr_demo',
    name: 'Arjun Mehta',
    email: 'demo@nsexchange.test',
    mobile: '+919876543210',
    password: 'Demo@12345',
    twoFactorEnabled: true,
    kycStatus: 'approved',
    betaAccess: false,
    otcAccess: 'approved',
    createdAt: iso(40 * DAY),
    kyc: structuredClone(approvedKyc),
    balances: [
      { asset: 'INR', available: '250000.00', inEscrow: '0', inOrders: '15000.00', inrValue: '0' },
      { asset: 'BTC', available: '0.04210000', inEscrow: '0', inOrders: '0.00500000', inrValue: '0' },
      { asset: 'ETH', available: '1.250000', inEscrow: '0', inOrders: '0', inrValue: '0' },
      { asset: 'USDT', available: '1520.50', inEscrow: '120.00', inOrders: '0', inrValue: '0' },
    ],
    orders: [
      order('ord_1', 'BTC-INR', 'buy', 'limit', '8300000.00', '0.001800', 'open', iso(2 * 3600_000)),
      order('ord_2', 'BTC-INR', 'sell', 'limit', '8900000.00', '0.005000', 'open', iso(5 * 3600_000)),
      order('ord_3', 'ETH-INR', 'buy', 'limit', '305000.00', '0.10000', 'filled', iso(3 * DAY)),
      order('ord_4', 'ETH-INR', 'sell', 'market', null, '0.10000', 'filled', iso(6 * DAY)),
      order('ord_5', 'BTC-USDT', 'buy', 'limit', '94000.00', '0.001000', 'cancelled', iso(9 * DAY)),
    ],
    fills: [
      fill('fil_1', 'ord_3', 'ETH-INR', 'buy', '305000.00', '0.10000', iso(3 * DAY)),
      fill('fil_2', 'ord_4', 'ETH-INR', 'sell', '304200.00', '0.10000', iso(6 * DAY)),
      fill('fil_3', 'ord_x', 'BTC-INR', 'buy', '8150000.00', '0.010000', iso(12 * DAY)),
      fill('fil_4', 'ord_y', 'BTC-INR', 'sell', '8420000.00', '0.002000', iso(15 * DAY)),
      fill('fil_5', 'ord_z', 'USDT-INR', 'buy', '89.10', '1500.00', iso(18 * DAY)),
    ],
    deposits: [
      { id: 'dep_1', asset: 'INR', network: null, amount: '200000.00', status: 'completed', reference: 'HDFCN52026112345678', createdAt: iso(19 * DAY) },
      { id: 'dep_2', asset: 'INR', network: null, amount: '100000.00', status: 'completed', reference: '432198765432', createdAt: iso(14 * DAY) },
      { id: 'dep_3', asset: 'USDT', network: 'TRC20', amount: '500.00', status: 'completed', reference: '7f3c9a1e2b4d6f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7a8', confirmations: 20, requiredConfirmations: 20, createdAt: iso(8 * DAY) },
      { id: 'dep_4', asset: 'ETH', network: 'ERC20', amount: '0.500000', status: 'processing', reference: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b', confirmations: 7, requiredConfirmations: 12, createdAt: iso(3600_000) },
    ],
    withdrawals: [
      { id: 'wd_1', asset: 'INR', network: null, amount: '25000.00', fee: '10.00', tds: '0', destination: 'HDFC Bank ••••4321', status: 'completed', reference: 'IMPS432112345678', createdAt: iso(10 * DAY) },
      { id: 'wd_2', asset: 'USDT', network: 'TRC20', amount: '100.00', fee: '1.00', tds: '0', destination: 'TQn9Y2…bDnX', status: 'completed', reference: 'a1b2c3d4e5f6…', createdAt: iso(7 * DAY) },
    ],
    tds: [
      tds('tds_1', 'ETH-INR', '30420.00', iso(6 * DAY)),
      tds('tds_2', 'BTC-INR', '16840.00', iso(15 * DAY)),
    ],
    swaps: [],
    sells: [],
    p2pOrders: seedP2pOrders(),
    otcRequests: [],
    upiIds: [{ id: 'upi_1', vpa: 'arjun.mehta@okhdfc', vpaMasked: maskVpa('arjun.mehta@okhdfc'), holderName: 'ARJUN MEHTA', verified: true }],
    favourites: ['BTC-INR', 'ETH-INR', 'USDT-INR'],
    apiKeys: [
      { id: 'key_1', label: 'Trading bot', keyPrefix: 'nsx_live_8f2a', permissions: ['read', 'trade'], ipAllowlist: ['203.0.113.10'], createdAt: iso(25 * DAY), lastUsedAt: iso(3600_000) },
    ],
    whitelist: [
      { id: 'wl_1', asset: 'USDT', network: 'TRC20', address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbDnX', memo: null, label: 'My Ledger', createdAt: iso(20 * DAY) },
    ],
    notifications: defaultNotifications(),
    sessions: [
      { id: 'ses_current', device: 'This device', browser: 'Chrome', ip: '49.36.xx.xx', location: 'Mumbai, IN', current: true, lastActiveAt: iso(0) },
      { id: 'ses_2', device: 'iPhone 15', browser: 'NS Exchange iOS', ip: '106.51.xx.xx', location: 'Bengaluru, IN', current: false, lastActiveAt: iso(2 * DAY) },
    ],
  };
}

function order(id: string, symbol: string, side: 'buy' | 'sell', type: Order['type'], price: string | null, qty: string, status: Order['status'], createdAt: string): Order {
  const filled = status === 'filled';
  return {
    id,
    clientOrderId: `c_${id}`,
    symbol,
    side,
    type,
    price,
    stopPrice: null,
    qty,
    filledQty: filled ? qty : '0',
    avgPrice: filled ? price ?? '15210.00' : null,
    status,
    fee: filled ? '61.00' : '0',
    feeAsset: 'INR',
    tds: filled && side === 'sell' ? '304.20' : '0',
    createdAt,
    updatedAt: createdAt,
  };
}

function fill(id: string, orderId: string, symbol: string, side: 'buy' | 'sell', price: string, qty: string, ts: string): TradeFill {
  const quote = Number(price) * Number(qty);
  const fee = quote * 0.002;
  return {
    id, orderId, symbol, side, price, qty,
    quoteQty: quote.toFixed(2),
    fee: fee.toFixed(2),
    feeAsset: symbol.split('-')[1],
    gst: (fee * 0.18).toFixed(2),
    tds: side === 'sell' ? (quote * 0.01).toFixed(2) : '0.00',
    ts,
  };
}

export function maskVpa(vpa: string): string {
  const [name, handle] = vpa.split('@');
  return `${name.slice(0, 2)}••••${name.length > 4 ? name.slice(-2) : ''}@${handle}`;
}

/** A finished buy and a sell still held in escrow under dispute (the 120 USDT "In escrow"). */
function seedP2pOrders(): P2pOrder[] {
  const all = offers();
  const buy = all.find((o) => o.id === 'off_b1')!;
  const sell = all.find((o) => o.id === 'off_s2')!;
  const bank = { id: 'bank_1', method: 'imps' as const, label: 'HDFC Bank ••••4321' };
  const kp = MERCHANT_PAYEE.mer_kavya;
  return [
    {
      id: 'p2po_seed_dispute', offer: { ...sell, price: '87.40' }, side: 'sell', amountInr: '10488.00', qty: '120.00', feeQty: '0.00', netQty: '120.00', tdsInr: '104.88',
      status: 'disputed', payee: { name: 'ARJUN MEHTA', method: 'imps', accountLast4: '4321', ifsc: 'HDFC0001234' }, payByAt: iso(2 * DAY - 30 * 60_000), paidAt: iso(2 * DAY - 10 * 60_000),
      myPaymentMethod: bank, proofUploaded: true,
      dispute: { id: 'dsp_seed', reason: 'not_received', description: 'Buyer says paid but nothing has reached my HDFC account.', status: 'under_review', evidenceCount: 1, openedAt: iso(2 * DAY - 5 * 60_000) },
      createdAt: iso(2 * DAY - 45 * 60_000), updatedAt: iso(2 * DAY - 5 * 60_000),
    },
    {
      id: 'p2po_seed_done', offer: { ...buy, price: '88.95' }, side: 'buy', amountInr: '8895.00', qty: '100.00', feeQty: '0.20', netQty: '99.80', tdsInr: '0.00',
      status: 'released', payee: { name: kp.name, method: 'upi', vpa: kp.vpa }, payByAt: iso(5 * DAY - 15 * 60_000), paidAt: iso(5 * DAY - 25 * 60_000),
      myPaymentMethod: { id: 'upi_1', method: 'upi', label: maskVpa('arjun.mehta@okhdfc') }, proofUploaded: true, dispute: null,
      createdAt: iso(5 * DAY - 30 * 60_000), updatedAt: iso(5 * DAY - 22 * 60_000),
    },
  ];
}

function tds(id: string, symbol: string, sale: string, ts: string): TdsEntry {
  return { id, ts, reference: `TRD-${id.toUpperCase()}`, symbol, saleValueInr: sale, tdsInr: (Number(sale) * 0.01).toFixed(2), section: '194S' };
}

export function newUser(identifier: string, password: string): MockUser {
  const isEmail = identifier.includes('@');
  const u = demoUser();
  return {
    ...u,
    id: `usr_${Math.random().toString(36).slice(2, 10)}`,
    name: null,
    email: isEmail ? identifier.toLowerCase() : null,
    mobile: isEmail ? null : identifier,
    password,
    twoFactorEnabled: false,
    kycStatus: 'not_started',
    createdAt: new Date().toISOString(),
    kyc: emptyKyc(),
    balances: [{ asset: 'INR', available: '0.00', inEscrow: '0', inOrders: '0.00', inrValue: '0' }],
    orders: [],
    fills: [],
    deposits: [],
    withdrawals: [],
    tds: [],
    swaps: [],
    sells: [],
    p2pOrders: [],
    upiIds: [],
    otcRequests: [],
    otcAccess: 'none',
    favourites: [],
    apiKeys: [],
    whitelist: [],
    notifications: defaultNotifications(),
    sessions: [u.sessions[0]],
  };
}

function initial(): DbShape {
  const fresh = newUser('new@nsexchange.test', 'Demo@12345');
  fresh.id = 'usr_new';
  fresh.twoFactorEnabled = true;
  return { users: [demoUser(), fresh], sessionUserId: null, challenges: [], waitlist: [], swapQuotes: [], sellQuotes: [], reauthTokens: [], p2pMessages: {}, p2pSim: {}, pendingTotp: {} };
}

const KEY = 'ns_mock_db_v5';
function load(): DbShape {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(KEY) : null;
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return initial();
}

export const db: DbShape = load();

export function persist() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* ignore */
  }
}

export function resetDb() {
  Object.assign(db, initial());
  persist();
}

export function currentUser(): MockUser | null {
  return db.users.find((u) => u.id === db.sessionUserId) ?? null;
}

export function publicUser(u: MockUser): User {
  const { id, name, email, mobile, twoFactorEnabled, kycStatus, betaAccess, otcAccess, createdAt } = u;
  return { id, name, email, mobile, twoFactorEnabled, kycStatus: u.kyc.status ?? kycStatus, betaAccess, otcAccess, createdAt };
}

export function createChallenge(userId: string, next: Challenge['next'], then?: Challenge['then']): Challenge {
  const c = { id: `chl_${Math.random().toString(36).slice(2, 10)}`, userId, next, then };
  db.challenges.push(c);
  persist();
  return c;
}

export function setSession(userId: string | null) {
  db.sessionUserId = userId;
  persist();
  if (typeof document !== 'undefined') {
    document.cookie = userId ? 'ns_auth_hint=1; Path=/; SameSite=Lax' : 'ns_auth_hint=; Path=/; Max-Age=0; SameSite=Lax';
  }
}
