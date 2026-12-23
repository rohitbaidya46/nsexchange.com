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
  /** OTC desk access: needs KYC plus an approved OTC application. */
  otcAccess: OtcAccess;
  createdAt: ISODate;
}
export type OtcAccess = 'none' | 'pending' | 'approved';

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
  /** Mobile only (requests with X-Client: mobile): bearer tokens once step is "done". Web gets a session cookie instead. */
  tokens?: AuthTokens;
}
export interface AuthTokens {
  /** Short-lived bearer token (about 15 minutes). */
  accessToken: string;
  /** Rotating refresh token; store in the device keystore/keychain only. */
  refreshToken: string;
  accessExpiresAt: ISODate;
}
export interface RefreshTokenRequest {
  refreshToken: string;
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
export interface ResendOtpRequest {
  challengeId: string;
}

export interface TotpEnableRequest {
  /** Current 6-digit code from the authenticator app. */
  code: string;
}

export interface SendP2pMessageRequest {
  /** 1–1000 characters. */
  text: string;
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
/** One wallet: Available + In escrow (P2P) + In orders (spot) = total. */
export interface Balance {
  asset: string;
  available: Decimal;
  inEscrow: Decimal;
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
  purpose: 'withdrawal' | 'inr_withdrawal' | 'sell' | 'p2p_release' | 'api_key' | 'account_closure';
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
export type HistoryKind = 'trades' | 'swaps' | 'sells' | 'p2p' | 'otc' | 'deposits' | 'withdrawals' | 'tds';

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
export type AnnouncementCategory = 'listing' | 'product' | 'maintenance' | 'compliance';
export interface Announcement {
  id: string;
  slug: string;
  category: AnnouncementCategory;
  title: string;
  summary: string;
  /** Plain text; paragraphs separated by blank lines. */
  body: string;
  pinned: boolean;
  publishedAt: ISODate;
}
/** Short market news written by the NS Exchange team. */
export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  assets: string[];
  publishedAt: ISODate;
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

/* ---------------- Config / feature flags ---------------- */
export interface AppConfig {
  comingSoon: boolean;
  launchAt: ISODate;
  /** Hidden products have no UI at launch. */
  features: { spot: boolean; swap: boolean; sell: boolean; p2p: boolean; otc: boolean; futures: false; margin: false; copyTrading: false; bots: false };
  otcMinInr: Decimal;
  swapQuoteTtlSec: number;
  minAppVersion: { ios: string; android: string };
}

/* ---------------- Payment methods ---------------- */
export interface UpiId {
  id: string;
  /** Masked, e.g. "••••7890@okhdfc". */
  vpaMasked: string;
  holderName: string;
  verified: boolean;
}
export interface AddUpiRequest {
  vpa: string;
}

/* ---------------- Swap (instant, locked quote, spread in rate) ---------------- */
export interface SwapQuoteRequest {
  from: string;
  to: string;
  /** Exactly one of amountFrom / amountTo. */
  amountFrom?: Decimal;
  amountTo?: Decimal;
}
export interface SwapQuote {
  id: string;
  from: string;
  to: string;
  amountFrom: Decimal;
  amountTo: Decimal;
  /** Units of `to` per 1 `from`, spread included. */
  rate: Decimal;
  /** Spread built into the rate; Swap has no separate trading fee. */
  spreadPct: Decimal;
  gstInr: Decimal;
  /** Estimated 1% TDS, only when swapping crypto to INR. */
  tdsInr: Decimal;
  expiresAt: ISODate;
}
export interface Swap {
  id: string;
  from: string;
  to: string;
  amountFrom: Decimal;
  amountTo: Decimal;
  rate: Decimal;
  tdsInr: Decimal;
  gstInr: Decimal;
  status: TxStatus;
  createdAt: ISODate;
}

/* ---------------- Sell crypto to bank (IMPS) ---------------- */
export interface SellQuoteRequest {
  asset: string;
  amount: Decimal;
}
export interface SellQuote {
  id: string;
  asset: string;
  amount: Decimal;
  /** "Live NS Exchange rate" in INR per unit, locked until expiresAt. */
  rate: Decimal;
  grossInr: Decimal;
  tdsInr: Decimal;
  feeInr: Decimal;
  gstInr: Decimal;
  netInr: Decimal;
  expiresAt: ISODate;
}
/** Requires X-Reauth-Token (2FA step-up). */
export interface SellAcceptRequest {
  bankAccountId: string;
}
export interface SellOrder extends Omit<SellQuote, 'expiresAt'> {
  status: TxStatus;
  bankAccount: BankAccount;
  /** IMPS reference once paid out. */
  utr: string | null;
  createdAt: ISODate;
}

/* ---------------- P2P (USDT/INR, escrow) ---------------- */
export type P2pSide = 'buy' | 'sell';
export type P2pPaymentMethod = 'upi' | 'imps' | 'neft';
export type P2pOrderStatus = 'pending_payment' | 'paid' | 'released' | 'disputed' | 'cancelled' | 'expired';
export interface P2pMerchant {
  id: string;
  name: string;
  verified: boolean;
  completionRate: Decimal;
  tradeCount30d: number;
  avgReleaseMin: number;
  online: boolean;
  joinedAt: ISODate;
  positiveFeedbackPct: Decimal;
}
export interface P2pOffer {
  id: string;
  /** From the user's point of view: 'buy' means the user buys USDT from the merchant. */
  side: P2pSide;
  asset: 'USDT';
  price: Decimal;
  minInr: Decimal;
  maxInr: Decimal;
  availableQty: Decimal;
  paymentMethods: P2pPaymentMethod[];
  /** Fee taken from the crypto received. */
  feePct: Decimal;
  paymentWindowMin: number;
  merchant: P2pMerchant;
  terms?: string;
}
export interface P2pOfferQuery {
  side: P2pSide;
  amountInr?: Decimal;
  method?: P2pPaymentMethod;
  /** Only this merchant's offers (merchant profile page). */
  merchantId?: string;
}
export interface P2pLimits {
  dailyLimitInr: Decimal;
  usedTodayInr: Decimal;
  perOrderMaxInr: Decimal;
  role: 'user' | 'merchant';
}
export interface CreateP2pOrderRequest {
  offerId: string;
  amountInr: Decimal;
  /** Bank account or UPI id of the user (must be their own, verified). */
  paymentMethodId: string;
}
export interface P2pOrder {
  id: string;
  offer: P2pOffer;
  side: P2pSide;
  amountInr: Decimal;
  qty: Decimal;
  feeQty: Decimal;
  netQty: Decimal;
  /** Estimated 1% TDS on a P2P sell. */
  tdsInr: Decimal;
  status: P2pOrderStatus;
  /** Counterparty payee details shown to the payer (masked except what's needed to pay). */
  payee: { name: string; method: P2pPaymentMethod; vpa?: string; accountLast4?: string; ifsc?: string } | null;
  payByAt: ISODate;
  paidAt: ISODate | null;
  /** The user's own verified account used for this order (pay from on a buy, receive into on a sell). */
  myPaymentMethod: { id: string; method: P2pPaymentMethod; label: string };
  proofUploaded: boolean;
  dispute: P2pDispute | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}
export interface P2pMessage {
  id: string;
  orderId: string;
  from: 'me' | 'counterparty' | 'system' | 'support';
  text: string;
  attachmentUrl?: string;
  at: ISODate;
}
export interface P2pDispute {
  id: string;
  reason: 'not_received' | 'not_released' | 'wrong_amount' | 'third_party_payment' | 'other';
  description: string;
  status: 'open' | 'under_review' | 'resolved_buyer' | 'resolved_seller';
  evidenceCount: number;
  openedAt: ISODate;
}
export interface OpenDisputeRequest {
  reason: P2pDispute['reason'];
  description: string;
}

/* ---------------- OTC desk ---------------- */
export type OtcStatus = 'submitted' | 'in_review' | 'quoted' | 'settled' | 'declined' | 'cancelled';
export interface OtcRequestBody {
  asset: string;
  side: Side;
  amount: Decimal;
  amountCurrency: 'INR' | 'ASSET';
  settlement: 'inr_bank' | 'usdt' | 'wallet';
  contactName: string;
  contactPhone: string;
  notes?: string;
}
export interface OtcAccessRequest {
  expectedMonthlyVolumeInr: Decimal;
  sourceOfFunds: 'business_income' | 'salary_savings' | 'investments' | 'property_sale' | 'other';
  entityType: 'individual' | 'company' | 'family_office';
  notes?: string;
}
export interface OtcRequest extends OtcRequestBody {
  id: string;
  status: OtcStatus;
  createdAt: ISODate;
}

/* ---------------- Notifications ---------------- */
export type NotificationType =
  | 'deposit_credited' | 'order_filled' | 'swap_done' | 'sell_paid' | 'withdrawal_sent'
  | 'p2p_update' | 'kyc_update' | 'security_alert' | 'announcement';
/** Never contains OTPs or balances. */
export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** In-app route, e.g. "/p2p/order/p2po_123". */
  link?: string;
  read: boolean;
  at: ISODate;
}
export interface RegisterDeviceRequest {
  platform: 'ios' | 'android' | 'web';
  fcmToken: string;
  appVersion: string;
}

/* ---------------- WebSocket ---------------- */
export type WsChannel = 'tickers' | `book:${string}` | `trades:${string}` | 'orders' | 'balances' | `p2p:${string}` | 'notifications';
export type WsClientMessage = { op: 'subscribe' | 'unsubscribe'; channels: WsChannel[] } | { op: 'ping' };
export type WsServerMessage =
  | { ch: 'tickers'; data: Ticker[] }
  | { ch: `book:${string}`; data: OrderBook }
  | { ch: `trades:${string}`; data: PublicTrade[] }
  | { ch: 'orders'; data: Order }
  | { ch: 'balances'; data: Balance[] }
  | { ch: `p2p:${string}`; data: { order?: P2pOrder; message?: P2pMessage } }
  | { ch: 'notifications'; data: AppNotification }
  | { op: 'pong' };
