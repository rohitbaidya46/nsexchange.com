# NS Exchange – web app

Frontend for **NS Exchange**, a centralised Indian crypto exchange operated by Nuvsera Technology Pvt Ltd and registered with FIU-IND as a Reporting Entity.

This repository is **only the client**. Matching, wallets, the ledger and all business rules live in the backend. The app talks to it through one typed API client (`src/api`) and one WebSocket (`src/api/ws.ts`). Until the backend is ready, a Mock Service Worker (MSW) layer with realistic fixtures stands in for it.

**Stack:** React 18, TypeScript, Vite, Tailwind with Radix/shadcn-style components, TanStack Query, React Router, Zod, i18next, TradingView Lightweight Charts, native WebSocket, MSW, Vitest and Playwright.

**Monorepo:** `apps/web` (this web app), `apps/mobile` (Flutter app; see [apps/mobile/README.md](apps/mobile/README.md)), `packages/design-tokens` (shared colours, type and logo; run `npm run tokens`), `packages/api-spec` (OpenAPI) and `mocks/` (shared fixtures). The structure, navigation maps and API resource list are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Run every `npm` command below from the repo root; root scripts forward to the web workspace.

---

## Quick start

```bash
npm ci
```

```bash
npm run dev
```

Open http://localhost:5173. In development, mocks are on and Coming soon mode is on, so you'll see the Coming soon page.

To see the full site locally:

```bash
VITE_COMING_SOON=false npm run dev
```

### Mock accounts (dev only)

| What | Value |
| --- | --- |
| Verified trader (KYC approved, 2FA on) | `demo@nsexchange.test` / `Demo@12345` |
| New user (KYC not started, 2FA on) | `new@nsexchange.test` / `Demo@12345` |
| Every OTP and authenticator code | `123456` |
| Closed-beta invite code (`/beta-login`) | `BETA-2027` |

Every login is treated as a new device, so it asks for an OTP and then the authenticator code.

Mock-only shortcuts:
- Waitlist: an email starting with `taken@` returns "already on the list".
- Waitlist: an email at `@noref.test` returns no referral code.
- Waitlist: an email at `@fail.test` returns a server error.
- KYC: a bank account number ending in `0000` fails the penny-drop name match.
- KYC: the status screen has buttons to simulate the reviewer's decision.

The mock database lives in `sessionStorage` (mock mode only), so closing the tab resets it.

---

## Environment variables

All variables are read at **build time** (Vite inlines `VITE_*`). They are public by definition: **never put secrets here.** Defaults are in `.env.example`. `.env.development` and `.env.production` set per-mode values.

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_COMING_SOON` | `true` | While `true`, every public route shows the Coming soon page. The exceptions are `/legal/terms`, `/legal/privacy`, `/legal/risk-disclosure` and the hidden `/beta-login`. Set it to `false` to show the full site immediately. |
| `VITE_LAUNCH_AT` | `2027-02-19T10:00:00+05:30` | Launch instant, in ISO-8601 with an explicit offset. The countdown targets this instant. When it reaches zero, the page swaps to the full site without a reload. |
| `VITE_API_URL` | *(empty)* | API base URL. Leave it empty to call the same origin (`/api/...`), which is the recommended setup behind Cloudflare. |
| `VITE_WS_URL` | `wss://stream.nsexchange.com/ws` | Market and account WebSocket. |
| `VITE_ENABLE_MOCKS` | `true` in dev, `false` in prod | Use MSW fixtures instead of the backend. Builds with this set to `false` contain no mock code and no `mockServiceWorker.js`. |
| `VITE_FIU_REG_NO` | `[RE-ID]` | FIU-IND registration number shown in the footer. |
| `VITE_SUPPORT_EMAIL` | `support@nsexchange.com` | Support contact. |
| `VITE_GRIEVANCE_EMAIL` | `grievance@nsexchange.com` | Grievance officer contact. |
| `VITE_SITE_URL` | `https://nsexchange.com` | Canonical URL for SEO and share links. |
| `VITE_IDLE_TIMEOUT_MIN` | `15` | Inactivity timeout on sensitive pages (wallet, KYC, history, account). |

### How Coming soon mode works

- `LaunchGate` (`src/app/LaunchGate.tsx`) wraps the router. The gate is active when `VITE_COMING_SOON` is true and the launch instant hasn't passed.
- Time comes from one shared, second-aligned clock (`src/lib/clock.ts`). On load it is corrected with the server time from `GET /api/time`, so a wrong device clock can't open the site early.
- The countdown is pure epoch maths. That makes it correct in IST whatever the visitor's timezone, which the tests prove by running in non-Indian timezones.
- The clock ticks every second rather than using one long timer. Browsers cap `setTimeout` at about 24.8 days, and launch is further away than that.
- Closed-beta users who log in at `/beta-login` (and whose account has `betaAccess`) see the full site behind the gate.
- After launch, rebuild with `VITE_COMING_SOON=false`. You should also update the `<title>`, description and OG image in `index.html`, which carry the launch date.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on :5173 |
| `npm run build` | Type-check, then build a production bundle into `dist/` |
| `npm run preview` | Serve `dist/` on :4173 |
| `npm run typecheck` | `tsc -b` |
| `npm test` | Vitest unit tests |
| `npm run e2e` | Playwright smoke tests. Starts two dev servers: :5180 in Coming soon mode and :5181 with the full site. |

---

## Architecture

### Folder structure

```
src/
  api/            Typed API client: client.ts (fetch wrapper, CSRF, errors), index.ts (endpoint map),
                  types.ts (request/response models), queryKeys.ts, ws.ts (MarketSocket)
  app/            Providers, router, LaunchGate, theme, error and 404 pages
  components/
    ui/           Design-system primitives (Radix + Tailwind, shadcn-style)
    layout/       Header, footer, cookie consent, connection banner, risk disclaimer
  config/         env.ts (validated env), site.ts (company, legal links, risk line)
  features/       One folder per product area, each owning its pages, hooks and schemas
    coming-soon/  Countdown, waitlist form and schema, server-time sync
    auth/         Login, signup, OTP/2FA, OAuth callback, beta login, guards, idle timeout, re-auth
    kyc/          PAN → DigiLocker/2nd ID → liveness → location → profile → bank → review
    market/       Shared market hooks (tickers, book, trades) and widgets
    landing/  markets/  trade/  wallet/  history/  account/  support/  static/  legal/
  i18n/           i18next setup and locales (en; hi placeholder)
  lib/            IST time, clock, Indian number formatting, masking, CSV, rate limiter, storage
  mocks/          MSW handlers (REST + WebSocket) and fixtures. Dev and tests only.
tests/
  unit/           Vitest + Testing Library
  e2e/            Playwright smoke tests
public/           Static assets, _headers and _redirects for Cloudflare Pages, OG image
```

### Routing map

| Path | Access | Page |
| --- | --- | --- |
| `/` | public | Landing (Coming soon while gated) |
| `/markets` | public | Markets list, live via WebSocket |
| `/trade/:symbol` | public to view; trading needs approved KYC | Chart, order book, trades, order form, orders |
| `/fees`, `/api`, `/support`, `/support/:slug`, `/legal/:doc` | public | Static, help centre and legal pages |
| `/login`, `/signup` | guests only | Auth |
| `/auth/callback/:provider` | public | Google/Apple OAuth return |
| `/auth/2fa-setup` | signed in | Mandatory 2FA enrolment |
| `/kyc` | signed in, idle timeout | KYC wizard and status |
| `/wallet`, `/wallet/deposit/INR`, `/wallet/withdraw/INR`, `/wallet/deposit/:asset`, `/wallet/withdraw/:asset` | signed in, idle timeout, approved KYC for money movement | Wallet |
| `/history`, `/history/:tab` | signed in, idle timeout | Trades, deposits, withdrawals, TDS, statements (CSV/PDF) |
| `/account`, `/account/:tab` | signed in, idle timeout | Profile, security, API keys, notifications, close account |
| `/beta-login` | hidden, `noindex` | Closed-beta login while gated |

All pages are lazy-loaded.

### API client and types

- Every call goes through `api` in `src/api/index.ts`. It is grouped by domain: `system`, `waitlist`, `auth`, `kyc`, `market`, `orders`, `wallet`, `history`, `account` and `support`.
- Models live in `src/api/types.ts`. They are written by hand to mirror the OpenAPI spec the backend will publish. When the spec is available, generate types with `openapi-typescript` into `src/api/schema.d.ts` and re-export from `types.ts`, so feature code doesn't change.
- Requests send `credentials: 'include'`. The session is an httpOnly cookie set by the backend, and the frontend never sees a token.
- Mutating requests send `X-CSRF-Token`, read from the `ns_csrf` cookie.
- Withdrawals and API-key creation first call `/api/auth/reauth`, then send the short-lived `X-Reauth-Token`.
- A `401` emits `ns:unauthorized`, which clears the session and sends the user to log in.

WebSocket (`VITE_WS_URL`):
- Client to server: `{op:'subscribe'|'unsubscribe', channels:[...]}` and `{op:'ping'}`.
- Server to client: `{ch, data}` on these channels: `tickers`, `book:SYM`, `trades:SYM`, `orders`, `balances`.
- `MarketSocket` ref-counts subscriptions, reconnects with back-off and a heartbeat, and resubscribes after a reconnect.
- The banner at the top shows when the browser is offline or the socket is reconnecting.

### Data the browser stores

| Where | Key | Why |
| --- | --- | --- |
| localStorage | `ns_waitlist_joined` | The only localStorage key: remembers that this browser joined the waitlist |
| cookie | `ns_consent` | Cookie-consent choice |
| cookie | `ns_theme` | Dark/light preference |
| cookie (set by the backend) | session (httpOnly), `ns_csrf`, `ns_auth_hint` | Auth. `ns_auth_hint` is non-sensitive and only tells the app whether to ask `/api/me`. |

---

## Compliance features (where to find them)

| Rule | Implementation |
| --- | --- |
| Risk disclaimer on Coming soon, landing, trade and signup | `components/layout/RiskDisclaimer.tsx` |
| Deposits, trading and withdrawals blocked until KYC is approved | `features/kyc/KycGate.tsx`, used on trade and wallet pages |
| PAN, Aadhaar and bank numbers masked to the last 4 | `lib/mask.ts`. The virtual account number on INR deposit is masked, with a reveal toggle. |
| 15-minute inactivity timeout on sensitive pages | `features/auth/guards.tsx` (`SensitiveArea`) and `useIdleTimeout.ts` |
| Re-auth before withdrawals and API-key creation | `features/auth/SecurityPrompts.tsx` (2FA plus email/SMS OTP) |
| Cookie consent with "Reject non-essential" | `components/layout/CookieConsent.tsx` |
| 1% TDS (Sec. 194S) on sells, plus GST on fees, shown before confirming | `features/trade/orderMath.ts` and `OrderForm.tsx` |
| Travel Rule details for crypto withdrawals | `features/wallet/CryptoWithdrawPage.tsx` |
| Waitlist collects only name, email, optional mobile and explicit consent | `features/coming-soon/waitlistSchema.ts` |
| No "guaranteed returns", "risk-free" or deposit-tied giveaway wording | Copy review. The waitlist referral only moves people up the list. |

---

## Testing

- **Unit tests (`npm test`).** These cover Indian number formatting, masking, order maths (fees, GST, TDS), Zod form schemas, the waitlist form and the IST countdown. The countdown tests include the gate switching to the full site at exactly zero, with fake timers. They run with `TZ=America/Los_Angeles`.
- **E2E smoke tests (`npm run e2e`).** These cover:
  - waitlist: validation, success, the storage policy, and the swap at launch without a reload, using Playwright's clock;
  - gated routes and the beta login;
  - signup with mandatory 2FA;
  - the full KYC flow, including fake-camera liveness and geolocation;
  - trading: the sell preview with fee, GST and TDS, a market fill, and a resting limit order you can cancel;
  - withdrawals: a Travel Rule withdrawal to an exchange, an own-wallet withdrawal, and INR deposit.
- **Lighthouse.** This was measured on local production builds with Lighthouse 12. Scores are performance / accessibility.

  | Page | Mobile | Desktop |
  | --- | --- | --- |
  | Coming soon | 92 / 100 | 100 / 100 |
  | Landing | 93 / 100 | 100 / 100 |
  | Markets | 91 / 100 | 100 / 100 |

  Markets was measured with mocks on, so it has data. Re-check on the real CDN.

---

## Deploying to GitHub Pages (current)

`.github/workflows/deploy-pages.yml` deploys on every push to `main`. It builds a production bundle with mocks off and Coming soon mode on. The build reads the path and URL from the Pages settings. With the custom domain (`nsexchange.com`) set, the site is built for `/`. Without it, it's built for `/<repo>/` on `github.io`.

- **Pages source:** in Settings → Pages, Source must be **GitHub Actions**.
- **Configuration:** set any `VITE_*` value as a repository variable (Settings → Secrets and variables → Actions → Variables). Examples: `VITE_API_URL` once the backend exists, `VITE_FIU_REG_NO`, or `VITE_COMING_SOON=false` after launch. Then re-run the workflow.
- **Custom domain:** managed in Settings → Pages. The DNS must point at GitHub Pages, and "Enforce HTTPS" should be on.
- **SPA fallback:** GitHub Pages has no rewrites, so the build copies `index.html` to `404.html` to make deep links work.
- **Limitations:** GitHub Pages ignores `public/_headers`, so the CSP and other security headers don't apply there. It also can't proxy `/api` to the backend. For production with a backend, use Cloudflare Pages as described below, or put Cloudflare in front of Pages.
- **Backend:** until it exists, the waitlist form shows "We couldn't add you right now".

## Deploying to Cloudflare Pages

The build is a static SPA. No server code runs on Cloudflare.

1. **Create a Pages project** connected to this repository. Use these settings:
   - Framework preset: *None*
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Node version: 20 (set `NODE_VERSION=20` if needed)
2. **Set environment variables** under Settings → Environment variables, separately for Production and Preview:
   - `VITE_ENABLE_MOCKS=false`, which is required for production.
   - `VITE_COMING_SOON=true` and `VITE_LAUNCH_AT=2027-02-19T10:00:00+05:30`.
   - `VITE_API_URL` (empty if the API is on the same origin) and `VITE_WS_URL`.
   - `VITE_FIU_REG_NO`, plus the support and grievance emails.

   A Preview deployment with `VITE_ENABLE_MOCKS=true` gives stakeholders a clickable demo with no backend.
3. **Routing and headers** ship in `public/`:
   - `_redirects` sends every path to `index.html` (SPA fallback).
   - `_headers` sets HSTS, the CSP, `X-Frame-Options: DENY`, `noindex` on `/beta-login`, immutable caching for `/assets/*` and `no-cache` for `index.html`.
   - **Edit `connect-src` in the CSP** to match your real API and WebSocket hosts.
4. **API on the same origin (recommended).** Route `nsexchange.com/api/*` to the backend, using a Cloudflare route to the origin or a small Worker proxy. Then `VITE_API_URL` stays empty and cookies stay first-party.
   - If the API is on another origin, the backend must send CORS headers with `Access-Control-Allow-Credentials: true` for the site origin. Session cookies must then be `SameSite=None; Secure`.
5. **Custom domain.** Add `nsexchange.com` and `www` under Custom domains. Enable "Always use HTTPS".
6. **Launch day.** At 10:00 IST on 19 Feb 2027 every open tab switches to the full site on its own.
   - Afterwards, set `VITE_COMING_SOON=false` and redeploy, so new visitors never load the gate.
   - In the same deploy, update the launch-date title and description in `index.html` and the OG image (`scripts/render-og.cjs`).
   - In an emergency you can roll back to a previous deployment in the Pages dashboard.

CI (`.github/workflows/ci.yml`) runs the type-check, unit tests, a production build that verifies no mock code ships, and the Playwright suite on every pull request.

---

## Placeholders to replace before launch

- Brand colours: `src/index.css` (HSL tokens; currently teal primary and indigo accent), `public/favicon.svg` and `og-image.png`.
- `[RE-ID]`: FIU-IND registration number (`VITE_FIU_REG_NO`).
- `[KYC vendor]`: liveness SDK adapter in `src/features/kyc/vendor.ts`.
- Legal text in `src/features/legal/docs.ts`. It is placeholder copy and must be replaced by counsel-approved documents.
- Grievance officer name and contact, social links (`src/config/site.ts`), and the Travel Rule VASP list (served by the backend).
- Hindi translations (`src/i18n/locales/hi.json`). Only the Coming soon page and core layout are wired to i18n keys so far.
