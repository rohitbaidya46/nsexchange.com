import { http, request } from './client';
import type * as T from './types';

/**
 * Typed endpoint map. Every network call in the app goes through this object.
 * Paths mirror the (mocked) OpenAPI spec; see src/mocks/handlers for fixtures.
 */
export const api = {
  system: {
    time: () => http.get<T.ServerTime>('/api/time'),
  },
  waitlist: {
    join: (body: T.WaitlistRequest) => http.post<T.WaitlistResponse>('/api/waitlist', body),
  },
  auth: {
    me: () => http.get<T.User>('/api/me'),
    login: (body: T.LoginRequest) => http.post<T.AuthChallenge>('/api/auth/login', body),
    signup: (body: T.SignupRequest) => http.post<T.AuthChallenge>('/api/auth/signup', body),
    verifyOtp: (body: T.VerifyOtpRequest) => http.post<T.AuthChallenge>('/api/auth/otp/verify', body),
    resendOtp: (challengeId: string) => http.post<{ otpSentTo: string }>('/api/auth/otp/resend', { challengeId }),
    verifyTotp: (body: T.VerifyTotpRequest) => http.post<T.AuthChallenge>('/api/auth/totp/verify', body),
    oauthStart: (provider: T.OAuthProvider, redirect: string) =>
      http.post<T.OAuthStartResponse>(`/api/auth/oauth/${provider}/start`, { redirect }),
    oauthCallback: (provider: T.OAuthProvider, params: Record<string, string>) =>
      http.post<T.AuthChallenge>(`/api/auth/oauth/${provider}/callback`, params),
    betaLogin: (body: T.BetaLoginRequest) => http.post<T.AuthChallenge>('/api/auth/beta', body),
    logout: () => http.post<void>('/api/auth/logout'),
    totpSetup: () => http.post<T.TotpSetup>('/api/auth/2fa/setup'),
    totpEnable: (code: string) => http.post<T.TotpEnableResponse>('/api/auth/2fa/enable', { code }),
    reauth: (body: T.ReauthRequest) => http.post<T.ReauthResponse>('/api/auth/reauth', body),
    sendOtp: (body: T.SendOtpRequest) => http.post<T.SendOtpResponse>('/api/auth/otp/send', body),
  },
  kyc: {
    state: () => http.get<T.KycState>('/api/kyc'),
    verifyPan: (body: T.PanVerifyRequest) => http.post<T.PanVerifyResponse>('/api/kyc/pan', body),
    digilockerStart: () => http.post<T.DigiLockerStartResponse>('/api/kyc/digilocker/start'),
    digilockerComplete: (code: string) => http.post<T.KycState>('/api/kyc/digilocker/complete', { code }),
    submitSecondId: (body: T.SecondIdRequest) => http.post<T.KycState>('/api/kyc/second-id', body),
    upload: (file: File, kind: string) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      return request<T.UploadResponse>('/api/kyc/uploads', { method: 'POST', body: fd });
    },
    livenessSession: () => http.post<T.LivenessSession>('/api/kyc/liveness/session'),
    livenessResult: (sessionId: string) => http.post<T.LivenessResult>('/api/kyc/liveness/result', { sessionId }),
    location: (body: T.LocationConsentRequest) => http.post<T.LocationConsentResponse>('/api/kyc/location', body),
    profile: (body: T.KycProfileRequest) => http.post<T.KycState>('/api/kyc/profile', body),
    pennyDrop: (body: T.PennyDropRequest) => http.post<T.PennyDropResponse>('/api/kyc/bank/penny-drop', body),
    submit: () => http.post<T.KycState>('/api/kyc/submit'),
  },
  market: {
    assets: () => http.get<T.Asset[]>('/api/assets'),
    pairs: () => http.get<T.Pair[]>('/api/pairs'),
    tickers: () => http.get<T.Ticker[]>('/api/tickers'),
    book: (symbol: string) => http.get<T.OrderBook>(`/api/orderbook/${symbol}`),
    trades: (symbol: string) => http.get<T.PublicTrade[]>(`/api/trades/${symbol}`),
    candles: (symbol: string, interval: T.CandleInterval) => http.get<T.Candle[]>(`/api/candles/${symbol}`, { interval }),
    fees: () => http.get<T.FeeSchedule>('/api/fees'),
    favourites: () => http.get<string[]>('/api/favourites'),
    setFavourite: (symbol: string, on: boolean) =>
      on ? http.put<string[]>(`/api/favourites/${symbol}`) : http.del<string[]>(`/api/favourites/${symbol}`),
  },
  orders: {
    open: (symbol?: string) => http.get<T.Order[]>('/api/orders/open', { symbol }),
    history: (symbol?: string) => http.get<T.Page<T.Order>>('/api/orders/history', { symbol }),
    place: (body: T.PlaceOrderRequest) => http.post<T.Order>('/api/orders', body),
    cancel: (id: string) => http.del<T.Order>(`/api/orders/${id}`),
  },
  wallet: {
    balances: () => http.get<T.Balance[]>('/api/wallet/balances'),
    inrDepositDetails: () => http.get<T.InrDepositDetails>('/api/wallet/inr/deposit-details'),
    reportInrDeposit: (body: T.InrDepositReportRequest) => http.post<T.Deposit>('/api/wallet/inr/deposits', body),
    inrWithdrawInfo: () => http.get<T.InrWithdrawInfo>('/api/wallet/inr/withdraw-info'),
    withdrawInr: (body: T.InrWithdrawRequest) => http.post<T.Withdrawal>('/api/wallet/inr/withdrawals', body),
    depositAddress: (asset: string, network: string) =>
      http.get<T.CryptoDepositAddress>(`/api/wallet/crypto/${asset}/address`, { network }),
    withdrawCrypto: (body: T.CryptoWithdrawRequest) => http.post<T.Withdrawal>('/api/wallet/crypto/withdrawals', body),
    uploadProof: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return request<T.UploadResponse>('/api/wallet/ownership-proofs', { method: 'POST', body: fd });
    },
    vasps: () => http.get<T.VaspExchange[]>('/api/travel-rule/vasps'),
    whitelist: () => http.get<T.WhitelistAddress[]>('/api/wallet/whitelist'),
    removeWhitelist: (id: string, reauthToken: string) => http.del<void>(`/api/wallet/whitelist/${id}`, { reauthToken }),
  },
  swap: {
    quote: (body: T.SwapQuoteRequest) => http.post<T.SwapQuote>('/api/swap/quotes', body),
    accept: (quoteId: string) => http.post<T.Swap>(`/api/swap/quotes/${quoteId}/accept`),
  },
  sell: {
    quote: (body: T.SellQuoteRequest) => http.post<T.SellQuote>('/api/sell/quotes', body),
    accept: (quoteId: string, body: T.SellAcceptRequest, reauthToken: string) =>
      http.post<T.SellOrder>(`/api/sell/quotes/${quoteId}/accept`, body, { reauthToken }),
    get: (id: string) => http.get<T.SellOrder>(`/api/sell/orders/${id}`),
  },
  p2p: {
    offers: (q: T.P2pOfferQuery) => http.get<T.P2pOffer[]>('/api/p2p/offers', { ...q }),
    offer: (id: string) => http.get<T.P2pOffer>(`/api/p2p/offers/${id}`),
    merchant: (id: string) => http.get<T.P2pMerchant>(`/api/p2p/merchants/${id}`),
    limits: () => http.get<T.P2pLimits>('/api/p2p/limits'),
    createOrder: (body: T.CreateP2pOrderRequest) => http.post<T.P2pOrder>('/api/p2p/orders', body),
    orders: (q: T.HistoryQuery = {}) => http.get<T.Page<T.P2pOrder>>('/api/p2p/orders', { ...q }),
    order: (id: string) => http.get<T.P2pOrder>(`/api/p2p/orders/${id}`),
    markPaid: (id: string) => http.post<T.P2pOrder>(`/api/p2p/orders/${id}/paid`),
    release: (id: string, reauthToken: string) => http.post<T.P2pOrder>(`/api/p2p/orders/${id}/release`, undefined, { reauthToken }),
    cancel: (id: string) => http.post<T.P2pOrder>(`/api/p2p/orders/${id}/cancel`),
    messages: (id: string) => http.get<T.P2pMessage[]>(`/api/p2p/orders/${id}/messages`),
    sendMessage: (id: string, text: string) => http.post<T.P2pMessage>(`/api/p2p/orders/${id}/messages`, { text }),
    uploadProof: (id: string, file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return request<T.P2pOrder>(`/api/p2p/orders/${id}/proof`, { method: 'POST', body: fd });
    },
    openDispute: (id: string, body: T.OpenDisputeRequest) => http.post<T.P2pOrder>(`/api/p2p/orders/${id}/dispute`, body),
    addEvidence: (id: string, file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return request<T.P2pOrder>(`/api/p2p/orders/${id}/dispute/evidence`, { method: 'POST', body: fd });
    },
  },
  otc: {
    applyAccess: (body: T.OtcAccessRequest) => http.post<T.User>('/api/otc/access', body),
    requests: () => http.get<T.OtcRequest[]>('/api/otc/requests'),
    create: (body: T.OtcRequestBody) => http.post<T.OtcRequest>('/api/otc/requests', body),
  },
  content: {
    announcements: () => http.get<T.Announcement[]>('/api/content/announcements'),
    announcement: (slug: string) => http.get<T.Announcement>(`/api/content/announcements/${slug}`),
    news: () => http.get<T.NewsItem[]>('/api/content/news'),
    newsItem: (slug: string) => http.get<T.NewsItem>(`/api/content/news/${slug}`),
  },
  history: {
    otc: async (q: T.HistoryQuery): Promise<T.Page<T.OtcRequest>> => {
      const all = await http.get<T.OtcRequest[]>('/api/otc/requests');
      const from = q.from ? Date.parse(q.from) : -Infinity;
      const to = q.to ? Date.parse(q.to) + 86_400_000 : Infinity;
      const items = all.filter((r) => Date.parse(r.createdAt) >= from && Date.parse(r.createdAt) < to);
      return { items, nextCursor: null };
    },
    p2p: (q: T.HistoryQuery) => http.get<T.Page<T.P2pOrder>>('/api/p2p/orders', { ...q }),
    swaps: (q: T.HistoryQuery) => http.get<T.Page<T.Swap>>('/api/history/swaps', { ...q }),
    sells: (q: T.HistoryQuery) => http.get<T.Page<T.SellOrder>>('/api/history/sells', { ...q }),
    trades: (q: T.HistoryQuery) => http.get<T.Page<T.TradeFill>>('/api/history/trades', { ...q }),
    deposits: (q: T.HistoryQuery) => http.get<T.Page<T.Deposit>>('/api/history/deposits', { ...q }),
    withdrawals: (q: T.HistoryQuery) => http.get<T.Page<T.Withdrawal>>('/api/history/withdrawals', { ...q }),
    tds: (q: T.HistoryQuery) => http.get<T.Page<T.TdsEntry>>('/api/history/tds', { ...q }),
    exportFile: (kind: T.HistoryKind, format: T.ExportFormat, q: T.HistoryQuery) =>
      request<Response>(`/api/reports/${kind}`, { query: { ...q, format }, raw: true }),
    taxStatement: (fy: string) => request<Response>('/api/reports/tax-statement', { query: { fy }, raw: true }),
  },
  account: {
    bankAccounts: () => http.get<T.BankAccount[]>('/api/account/bank-accounts'),
    upiIds: () => http.get<T.UpiId[]>('/api/account/upi-ids'),
    addUpi: (body: T.AddUpiRequest) => http.post<T.UpiId>('/api/account/upi-ids', body),
    profile: () => http.get<T.Profile>('/api/account/profile'),
    sessions: () => http.get<T.Session[]>('/api/account/sessions'),
    revokeSession: (id: string) => http.del<void>(`/api/account/sessions/${id}`),
    securityEvents: () => http.get<T.SecurityEvent[]>('/api/account/security-events'),
    changePassword: (body: T.ChangePasswordRequest) => http.post<void>('/api/account/password', body),
    apiKeys: () => http.get<T.ApiKey[]>('/api/account/api-keys'),
    createApiKey: (body: T.CreateApiKeyRequest, reauthToken: string) =>
      http.post<T.CreateApiKeyResponse>('/api/account/api-keys', body, { reauthToken }),
    deleteApiKey: (id: string) => http.del<void>(`/api/account/api-keys/${id}`),
    notifications: () => http.get<T.NotificationSettings>('/api/account/notifications'),
    updateNotifications: (body: T.NotificationSettings) => http.put<T.NotificationSettings>('/api/account/notifications', body),
    requestClosure: (body: T.AccountClosureRequest) =>
      http.post<{ requestId: string }>('/api/account/closure', { reason: body.reason }, { reauthToken: body.reauthToken }),
  },
  support: {
    articles: (q?: string) => http.get<T.HelpArticle[]>('/api/support/articles', { q }),
    createTicket: (body: T.TicketRequest) => http.post<T.TicketResponse>('/api/support/tickets', body),
    institutional: (body: T.InstitutionalEnquiry) => http.post<{ ok: true }>('/api/institutional/enquiries', body),
  },
};

export type Api = typeof api;
export * from './client';
