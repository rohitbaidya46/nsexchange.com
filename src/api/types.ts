/**
 * API models. The OpenAPI spec is "mock for now": these types are the contract
 * the MSW mocks implement. When the backend publishes its spec, generate
 * src/api/schema.d.ts with `openapi-typescript` and re-export from here so the
 * rest of the app keeps importing from '@/api/types'.
 *
 * Conventions: amounts and prices are decimal strings (never floats on the wire);
 * timestamps are ISO-8601 UTC strings; ids are opaque strings.
 */

export type Decimal = string;
export type ISODate = string;

export interface ApiErrorBody {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  retryAfterSec?: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

/* ---------------- Waitlist ---------------- */
export interface WaitlistRequest {
  name: string;
  email: string;
  mobile?: string;
  consent: true;
  referredBy?: string;
}
export interface WaitlistResponse {
  ok: true;
  position?: number;
  referralCode?: string | null;
}

/* ---------------- Server time ---------------- */
export interface ServerTime {
  now: ISODate;
}

/* ---------------- Auth / session ---------------- */
export type KycStatus = 'not_started' | 'in_progress' | 'pending' | 'approved' | 'rejected' | 're_kyc_due';

export interface User {
  id: string;
  name: string | null;
  email: string | null;
  mobile: string | null;
  twoFactorEnabled: boolean;
  kycStatus: KycStatus;
  betaAccess: boolean;
  createdAt: ISODate;
}

export interface LoginRequest {
  identifier: string; // email or +91 mobile
  password: string;
}
export type AuthStep = 'otp' | 'totp' | 'done';
export interface AuthChallenge {
  step: AuthStep;
  challengeId?: string;
  /** Where the OTP was sent, already masked by the server. */
  otpSentTo?: string;
  newDevice?: boolean;
  user?: User;
}
export interface SignupRequest {
  identifier: string;
  password: string;
  acceptTerms: true;
  acceptRisk: true;
}
export interface VerifyOtpRequest {
  challengeId: string;
  code: string;
}
export interface VerifyTotpRequest {
  challengeId: string;
  code: string;
}
export type OAuthProvider = 'google' | 'apple';
export interface OAuthStartResponse {
  redirectUrl: string;
}
export interface BetaLoginRequest {
  email: string;
  inviteCode: string;
}

export interface TotpSetup {
  secret: string;
  otpauthUrl: string;
}
export interface TotpEnableResponse {
  backupCodes: string[];
}
export interface ReauthRequest {
  password?: string;
  totp: string;
  /** e.g. "withdrawal", "api_key_create" */
  purpose: string;
}
export interface ReauthResponse {
  reauthToken: string;
  expiresAt: ISODate;
}

/* ---------------- KYC ---------------- */
export type SecondIdType = 'aadhaar_digilocker' | 'passport' | 'voter_id';
export type IncomeRange = 'below_1l' | '1l_5l' | '5l_10l' | '10l_25l' | '25l_1cr' | 'above_1cr';
export type Occupation = 'salaried' | 'self_employed' | 'business' | 'professional' | 'student' | 'retired' | 'homemaker' | 'other';

export interface KycState {
  status: KycStatus;
  steps: {
    pan: boolean;
    secondId: boolean;
    selfie: boolean;
    location: boolean;
    profile: boolean;
    bank: boolean;
  };
  pan?: { last4: string; nameOnPan: string };
  secondId?: { type: SecondIdType; last4: string };
  bank?: BankAccount;
  rejectionReason?: string;
  reKycDueAt?: ISODate;
  submittedAt?: ISODate;
}
export interface PanVerifyRequest {
  pan: string;
  dob: string; // YYYY-MM-DD
  name: string;
}
export interface PanVerifyResponse {
  valid: boolean;
  nameOnPan: string;
  nameMatch: boolean;
}
export interface DigiLockerStartResponse {
  redirectUrl: string;
}
export interface SecondIdRequest {
  type: Exclude<SecondIdType, 'aadhaar_digilocker'>;
  number: string;
  frontImageId: string;
  backImageId?: string;
}
export interface UploadResponse {
  fileId: string;
}
export interface LivenessSession {
  sessionId: string;
  vendorToken: string;
}
export interface LivenessResult {
  passed: boolean;
  score: number;
  reason?: string;
}
export interface LocationConsentRequest {
  consent: true;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  /** Reason geolocation was unavailable, when lat/lng are null. */
  unavailableReason?: string;
}
export interface LocationConsentResponse {
  ip: string;
  city?: string;
  country?: string;
}
export interface KycProfileRequest {
  occupation: Occupation;
  incomeRange: IncomeRange;
}
export interface BankAccount {
  id: string;
  bankName: string;
  accountLast4: string;
  ifsc: string;
  holderName: string;
  verified: boolean;
}
export interface PennyDropRequest {
  accountNumber: string;
  ifsc: string;
}
export interface PennyDropResponse {
  account: BankAccount;
  nameAtBank: string;
  nameOnPan: string;
  matchScore: number; // 0-100
  matched: boolean;
}

/* ---------------- Market data ---------------- */
export type Quote = 'INR' | 'USDT';
export interface Asset {
  symbol: string;
  name: string;
  displayDecimals: number;
  networks: Network[];
}
export interface Network {
  id: string; // e.g. "ERC20"
  name: string; // "Ethereum (ERC20)"
  depositEnabled: boolean;
  withdrawEnabled: boolean;
  confirmations: number;
  withdrawFee: Decimal;
  minWithdraw: Decimal;
  minDeposit: Decimal;
  requiresMemo: boolean;
  memoLabel?: string;
  addressRegex?: string;
  etaMinutes: number;
}
export interface Pair {
  symbol: string; // "BTC-INR"
  base: string;
  quote: Quote;
  priceDecimals: number;
  qtyDecimals: number;
  minQty: Decimal;
  minNotional: Decimal;
}
export interface Ticker {
  symbol: string;
  last: Decimal;
  change24h: Decimal; // percent
  high24h: Decimal;
  low24h: Decimal;
  volume24h: Decimal; // in quote
  sparkline: number[];
}
export type BookLevel = [price: Decimal, qty: Decimal];
export interface OrderBook {
  symbol: string;
  bids: BookLevel[];
  asks: BookLevel[];
  seq: number;
}
export interface PublicTrade {
  id: string;
  price: Decimal;
  qty: Decimal;
  side: Side;
  ts: ISODate;
}
export type CandleInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1D';
export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/* ---------------- Trading ---------------- */
export type Side = 'buy' | 'sell';
export type OrderType = 'limit' | 'market' | 'stop_limit';
export type OrderStatus = 'open' | 'partially_filled' | 'filled' | 'cancelled' | 'rejected' | 'triggered';
export interface PlaceOrderRequest {
  symbol: string;
  side: Side;
  type: OrderType;
  price?: Decimal;
  stopPrice?: Decimal;
  qty?: Decimal;
  /** Market buys may specify quote amount instead of qty. */
  quoteQty?: Decimal;
  clientOrderId: string;
}
export interface Order {
  id: string;
  clientOrderId: string;
  symbol: string;
  side: Side;
  type: OrderType;
  price: Decimal | null;
  stopPrice: Decimal | null;
  qty: Decimal;
  filledQty: Decimal;
  avgPrice: Decimal | null;
  status: OrderStatus;
  fee: Decimal;
  feeAsset: string;
  tds: Decimal;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface FeeSchedule {
  tiers: FeeTier[];
  gstRate: Decimal; // "0.18"
  tdsRate: Decimal; // "0.01"
  userTier: number;
}
export interface FeeTier {
  tier: number;
  minVolume30dInr: Decimal;
  maker: Decimal; // "0.002"
  taker: Decimal;
}

/* ---------------- Wallet ---------------- */
export interface Balance {
  asset: string;
  available: Decimal;
  inOrders: Decimal;
  inrValue: Decimal;
}
export interface InrDepositDetails {
  beneficiaryName: string;
  virtualAccountNumber: string;
  ifsc: string;
  bankName: string;
  modes: Array<'IMPS' | 'NEFT' | 'RTGS' | 'UPI'>;
  minDeposit: Decimal;
  linkedBank: BankAccount;
}
export interface InrDepositReportRequest {
  utr: string;
  amount: Decimal;
}
export type TxStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'refunded' | 'cancelled';
export interface Deposit {
  id: string;
  asset: string;
  network: string | null;
  amount: Decimal;
  status: TxStatus;
  reference: string; // UTR or tx hash
  confirmations?: number;
  requiredConfirmations?: number;
  createdAt: ISODate;
}
export interface Withdrawal {
  id: string;
  asset: string;
  network: string | null;
  amount: Decimal;
  fee: Decimal;
  tds: Decimal;
  destination: string; // masked bank or address
  status: TxStatus;
  reference: string | null;
  createdAt: ISODate;
}
export interface InrWithdrawInfo {
  fee: Decimal;
  minAmount: Decimal;
  maxDaily: Decimal;
  processingTime: string;
  bank: BankAccount;
}
export interface InrWithdrawRequest {
  amount: Decimal;
  bankAccountId: string;
  totp: string;
  otp: string;
}
export interface CryptoDepositAddress {
  asset: string;
  network: string;
  address: string;
  memo: string | null;
  confirmations: number;
  minDeposit: Decimal;
}
export type TravelRuleDestination =
  | { kind: 'exchange'; exchangeId: string; beneficiaryName: string }
  | { kind: 'self_hosted'; declarationAccepted: true; ownershipProof: OwnershipProof };
export type OwnershipProof =
  | { method: 'signature'; message: string; signature: string }
  | { method: 'screenshot'; fileId: string };
export interface CryptoWithdrawRequest {
  asset: string;
  network: string;
  address: string;
  memo?: string;
  amount: Decimal;
  travelRule: TravelRuleDestination;
  saveToWhitelist?: boolean;
  whitelistLabel?: string;
  totp: string;
  otp: string;
}
export interface VaspExchange {
  id: string;
  name: string;
  country: string;
}
export interface WhitelistAddress {
  id: string;
  asset: string;
  network: string;
  address: string;
  memo: string | null;
  label: string;
  createdAt: ISODate;
}
export interface SendOtpRequest {
  purpose: 'withdrawal' | 'inr_withdrawal' | 'api_key' | 'account_closure';
  channel: 'email' | 'sms';
}
export interface SendOtpResponse {
  sentTo: string;
  expiresInSec: number;
}

/* ---------------- History & reports ---------------- */
export interface TradeFill {
  id: string;
  orderId: string;
  symbol: string;
  side: Side;
  price: Decimal;
  qty: Decimal;
  quoteQty: Decimal;
  fee: Decimal;
  feeAsset: string;
  gst: Decimal;
  tds: Decimal;
  ts: ISODate;
}
export interface TdsEntry {
  id: string;
  ts: ISODate;
  reference: string;
  symbol: string;
  saleValueInr: Decimal;
  tdsInr: Decimal;
  section: '194S';
}
export interface HistoryQuery {
  from?: string;
  to?: string;
  cursor?: string;
}
export type ExportFormat = 'csv' | 'pdf';
export type HistoryKind = 'trades' | 'deposits' | 'withdrawals' | 'tds';

/* ---------------- Account ---------------- */
export interface Session {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  current: boolean;
  lastActiveAt: ISODate;
}
export type ApiPermission = 'read' | 'trade' | 'withdraw';
export interface ApiKey {
  id: string;
  label: string;
  keyPrefix: string;
  permissions: ApiPermission[];
  ipAllowlist: string[];
  createdAt: ISODate;
  lastUsedAt: ISODate | null;
}
export interface CreateApiKeyRequest {
  label: string;
  permissions: ApiPermission[];
  ipAllowlist: string[];
}
export interface CreateApiKeyResponse {
  key: ApiKey;
  apiKey: string;
  apiSecret: string; // shown once
}
export interface NotificationSettings {
  loginAlerts: { email: boolean; sms: boolean };
  newDeviceAlerts: { email: boolean; sms: boolean };
  depositWithdrawal: { email: boolean; sms: boolean };
  orderFills: { email: boolean; push: boolean };
  productUpdates: { email: boolean };
}
export interface Profile {
  name: string;
  email: string | null;
  mobile: string | null;
  panLast4: string | null;
  createdAt: ISODate;
}
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  totp: string;
}
export interface AccountClosureRequest {
  reason: string;
  reauthToken: string;
}
export interface SecurityEvent {
  id: string;
  type: 'login' | 'new_device' | 'password_changed' | '2fa_enabled' | 'api_key_created';
  description: string;
  ip: string;
  location: string;
  ts: ISODate;
}

/* ---------------- Support / institutional ---------------- */
export interface HelpArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  body: string;
}
export interface TicketRequest {
  category: string;
  subject: string;
  message: string;
  email: string;
}
export interface TicketResponse {
  ticketId: string;
}
export interface InstitutionalEnquiry {
  company: string;
  contactName: string;
  email: string;
  type: 'market_maker' | 'institution' | 'broker' | 'other';
  monthlyVolume: string;
  message: string;
}

/* ---------------- WebSocket ---------------- */
export type WsChannel = 'tickers' | `book:${string}` | `trades:${string}` | 'orders' | 'balances';
export type WsClientMessage = { op: 'subscribe' | 'unsubscribe'; channels: WsChannel[] } | { op: 'ping' };
export type WsServerMessage =
  | { ch: 'tickers'; data: Ticker[] }
  | { ch: `book:${string}`; data: OrderBook }
  | { ch: `trades:${string}`; data: PublicTrade[] }
  | { ch: 'orders'; data: Order }
  | { ch: 'balances'; data: Balance[] }
  | { op: 'pong' };
