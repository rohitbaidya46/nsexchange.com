# NS Exchange clients: architecture proposal

Two clients, one API contract, one design system. The backend is out of scope: matching, ledger, Fystack custody, the KYC vendor, ZeptoMail, FCM and liquidity all live there. Both apps run fully on mocks.

## 1. Monorepo

```
/
├─ apps/
│  ├─ web/                    React 18 + TS + Vite (live: Coming soon on nsexchange.com)
│  │  ├─ src/{api,app,components,config,features,i18n,lib,mocks,styles}
│  │  └─ tests/{unit,e2e}
│  └─ mobile/                 Flutter (iOS + Android), flavours dev/staging/prod
│     ├─ lib/
│     │  ├─ app/              router (go_router), app shell, flavour config, remote config
│     │  ├─ api/              generated client (openapi-generator dart-dio) + WS client
│     │  ├─ theme/            tokens.g.dart (generated) + ThemeData
│     │  ├─ l10n/             ARB files: app_en.arb, app_hi.arb
│     │  ├─ core/             formatting (₹ lakh/crore, IST), masking, secure storage, biometrics, security
│     │  ├─ mocks/            dio interceptor + fake WS that serve /mocks fixtures
│     │  └─ features/         coming_soon, auth, kyc, home, markets, trade, swap, sell, p2p,
│     │                       otc, wallet, history, account, notifications, help, legal
│     ├─ test/  integration_test/
│     └─ fastlane/
├─ packages/
│  ├─ api-spec/               openapi.yaml (source of truth) + asyncapi.yaml (WebSocket)
│  └─ design-tokens/          tokens.json → web CSS vars, Flutter Dart, TS; logo SVGs
├─ mocks/                     platform-neutral JSON fixtures shared by MSW (web) and Dart mocks
└─ docs/                      ARCHITECTURE.md, store/ (privacy labels, Data safety, listings)
```

- **Workspaces:** npm workspaces cover `apps/web` and `packages/*`. Flutter is managed by `pub`.
- **Generated code:**
  - `npm run tokens` regenerates the token files and fails on WCAG AA contrast failures.
  - `npm run api:gen` (planned) builds the TS types (`openapi-typescript`) and the Dart client from `openapi.yaml`.
  - CI fails if any generated file is out of date.
- **Config flags:**
  - Web reads `VITE_COMING_SOON` and `VITE_LAUNCH_AT` at build time.
  - Mobile reads `COMING_SOON` and `LAUNCH_AT` from Firebase Remote Config, with per-flavour defaults compiled in.
  - Mobile hides futures, margin, copy trading and bots behind `features.*` flags. Those flags have no UI.

## 2. Navigation

### Web (React Router)

| Path | Access | Notes |
| --- | --- | --- |
| `/` | public | Landing in the live-site section order: Hero, NS spot markets, Every way to trade, How P2P works, Live spot markets, Fees, Start in three steps, Mobile app, FAQ, CTA, footer |
| `/markets` | public | INR / USDT tabs, search, sort, favourites, sparklines |
| `/spot/:symbol` | public view, KYC to trade | Chart, book, trades, order form, open orders and history. Replaces `/trade/:symbol`, which redirects here. |
| `/swap` | KYC | Locked quote with a 10–15 s countdown and refresh |
| `/sell` | KYC | Sell crypto to your bank account (IMPS), 2FA |
| `/p2p` · `/p2p/offer/:id` · `/p2p/order/:id` · `/p2p/orders` · `/p2p/merchant/:id` | KYC | Marketplace, escrow order with chat, disputes |
| `/otc` | KYC + OTC flag | Request form and request list |
| `/wallet` · `/wallet/deposit/:asset` · `/wallet/withdraw/:asset` | KYC | One wallet: Available / In escrow / In orders |
| `/history/:tab` | auth | spot, swaps, sell, p2p, otc, deposits, withdrawals, tds, statements |
| `/account/:tab` | auth | profile, kyc, bank-upi, security, sessions, api-keys, notifications, close |
| `/kyc` | auth | Wizard and status screens |
| `/login` · `/signup` · `/auth/2fa-setup` · `/auth/callback/:provider` | — | Email or mobile with OTP, Google, Apple |
| `/help` · `/help/:slug` · `/announcements` · `/news` · `/fees` · `/faq` · `/contact` · `/api` | public | Content pages |
| `/legal/:doc` | public, always | terms, privacy, risk-disclosure, aml-kyc, p2p-terms, fees, grievance |
| `/beta-login` | hidden, noindex | Closed beta while gated |

### Mobile (go_router, bottom tabs)

```
Splash → (COMING_SOON && !beta) ? ComingSoon(+waitlist, invite code) : Auth gate
Auth: Welcome → Login/Signup → OTP → TOTP setup/verify → Biometric opt-in
Tabs:
  Home      ticker, top pairs, CTA, announcements
  Markets   INR | USDT, search, favourites → Spot(symbol)
  Trade     Spot | Swap | Sell to bank | P2P (segmented) → P2P order (chat, proof, release, dispute)
  Wallet    balances → Deposit/Withdraw (INR, crypto + Travel Rule) → History
  Account   profile, KYC, bank & UPI, security, sessions, notifications, help, legal, OTC, language
Modal/global: Notifications centre, KYC gate sheet, Re-auth sheet, Offline banner
Deep links: nsexchange://p2p/order/:id, /wallet, /kyc (also via FCM data payloads)
```

## 3. OpenAPI resource list (`packages/api-spec/openapi.yaml`)

| Tag | Endpoints |
| --- | --- |
| system | `GET /time`, `GET /config` (flags, launch time, limits), `GET /status` |
| waitlist | `POST /waitlist` |
| auth | `POST /auth/signup`, `/auth/login`, `/auth/otp/{send,verify,resend}`, `/auth/totp/verify`, `/auth/2fa/{setup,enable}`, `/auth/oauth/{google,apple}/{start,callback}`, `/auth/beta`, `/auth/reauth`, `/auth/refresh` (mobile), `/auth/logout`, `GET /me` |
| devices | `POST /devices` (FCM token, platform), `DELETE /devices/{id}` |
| kyc | `GET /kyc`, `POST /kyc/pan`, `/kyc/digilocker/{start,complete}`, `/kyc/second-id`, `/kyc/liveness/{session,result}`, `/kyc/location`, `/kyc/profile`, `/kyc/bank/penny-drop`, `/kyc/upi/verify`, `/kyc/submit` |
| market | `GET /assets`, `/pairs`, `/tickers`, `/orderbook/{symbol}`, `/trades/{symbol}`, `/candles/{symbol}`, `/fees`, `GET/PUT /favourites` |
| spot | `GET/POST /orders`, `DELETE /orders/{id}`, `GET /orders/open`, `GET /orders/history` |
| swap | `POST /swap/quotes` (locked quote with `expiresAt`), `POST /swap/quotes/{id}/accept` |
| sell | `POST /sell/quotes`, `POST /sell/quotes/{id}/accept` (2FA, bankAccountId) |
| p2p | `GET /p2p/offers`, `GET /p2p/offers/{id}`, `POST /p2p/orders`, `GET /p2p/orders[/{id}]`, `POST /p2p/orders/{id}/{paid,release,cancel}`, `GET/POST /p2p/orders/{id}/messages`, `POST /p2p/orders/{id}/proof`, `POST /p2p/orders/{id}/dispute` (+evidence), `GET /p2p/merchants/{id}`, `GET /p2p/limits` |
| otc | `GET/POST /otc/requests`, `GET /otc/requests/{id}` |
| wallet | `GET /wallet/balances` (available, escrow, inOrders, inrValue), `GET /wallet/inr/deposit-details`, `POST /wallet/inr/deposits`, `GET /wallet/inr/withdraw-info`, `POST /wallet/inr/withdrawals`, `GET /wallet/crypto/{asset}/address?network=`, `POST /wallet/crypto/withdrawals`, `POST /wallet/withdrawals/{id}/proof`, `GET /travel-rule/vasps`, `GET/POST/DELETE /wallet/whitelist` |
| payment-methods | `GET/POST/DELETE /account/bank-accounts`, `GET/POST/DELETE /account/upi-ids` |
| history | `GET /history/{trades,swaps,sells,p2p,otc,deposits,withdrawals,tds}`, `POST /history/export` (CSV/PDF), `GET /history/tax-statement?fy=` |
| account | `GET/PATCH /account/profile`, `/account/sessions`, `/account/security-events`, `/account/password`, `/account/api-keys` (web), `/account/notifications`, `POST /account/closure` |
| content | `GET /content/{help,announcements,news,faq}[/{slug}]`, `POST /support/tickets`, `POST /institutional/enquiries` |
| notifications | `GET /notifications`, `POST /notifications/read` |

WebSocket channels (`asyncapi.yaml`):
- Public: `tickers`, `book:{SYM}`, `trades:{SYM}`.
- Private: `orders`, `balances`, `p2p:{orderId}` (status and chat), `notifications`.

Push (FCM) payloads carry only `{type, id}` and a generic title. They never contain OTPs or balances.

## 4. Build order (status)

1. ✅ Coming soon and waitlist (web). Live, with the official logo, #17191F theme, EN/हिंदी switch, and the FIU line hidden until the RE-ID exists.
2. ⏳ `openapi.yaml` and `asyncapi.yaml` written in full, fixtures moved to `/mocks`, and generated TS/Dart clients. Design tokens ✅.
3. Auth, 2FA and KYC: web ✅ (to be aligned with the new spec: UPI verification, re-KYC status); mobile next.
4. Markets and spot. Web ✅ (to be renamed `/spot`, with USDT pairs BTC/USDT and ETH/USDT added).
5. One wallet. Web ✅ (add an In escrow column).
6. Swap and Sell to bank.
7. P2P with escrow, chat and disputes.
8. OTC, history and reports, account (bank/UPI), help, announcements, news, FAQ, contact, legal pages.
9. Push notifications, store assets (`docs/store`), and end-to-end tests on both platforms.

## 5. Open items

- **Live-site styling:** the ns.exchange CSS and fonts couldn't be read from this environment. Tokens come from the official logo and #17191F, and use Inter to match the wordmark. Once the live CSS is available (paste it, or allow the host), reconcile `tokens.json` against it.
- **Missing values:**
  - `[RE-ID]`
  - the KYC vendor
  - the OTC minimum (₹25,00,000 assumed)
  - the beta start date (~19 Jan 2027)
  - the grievance officer's name
  - Hindi copy review by counsel
