# NS Exchange mobile app

Flutter app for Android and iOS. It shares the API contract (`packages/api-spec`) and design tokens (`packages/design-tokens`) with the web app.

© NS Exchange · Nuvsera Technology Pvt Ltd

## Run it

Requirements: Flutter 3.50 (Dart 3.14) and Node 20 for the code generators. For devices you also need the Android SDK or Xcode.

```bash
flutter pub get
```

```bash
flutter run --flavor dev -t lib/main_dev.dart
```

The `dev` flavour runs entirely on the **in-app mock backend** (`lib/api/mock`), so no server or network is needed. Demo data:

| What | Value |
| --- | --- |
| Demo account (KYC approved, balances, open orders) | `demo@nsexchange.test` / `Demo@12345` |
| Email/SMS OTP and authenticator (TOTP) code | `123456` |
| Beta invite code (passes the Coming soon gate) | `BETA-2027` |
| Bank account that fails penny-drop (name mismatch) | any number ending in `0000` |
| UPI ID that fails verification | any VPA containing `other` |

On the KYC "under review" screen, mock mode shows buttons to approve, reject or request re-KYC.

### Flavours and settings

| Flavour | Entry point | Backend | App ID suffix |
| --- | --- | --- | --- |
| dev | `lib/main_dev.dart` | mocks (override with `USE_MOCKS=false`) | `.dev` |
| staging | `lib/main_staging.dart` | `api.staging.ns.exchange` | `.staging` |
| prod | `lib/main_prod.dart` | `api.ns.exchange` | — |

Everything else is a `--dart-define` (see `lib/config/env.dart`). Nothing there is secret, because it all ships inside the app.

| Name | Default | Meaning |
| --- | --- | --- |
| `API_URL`, `WS_URL` | per flavour | REST base and WebSocket URL |
| `USE_MOCKS` | `true` in dev only | in-app mock backend |
| `COMING_SOON` | `true` | fallback gate state if `/config` can't be reached |
| `LAUNCH_AT` | `2027-02-19T10:00:00+05:30` | countdown target; the app switches over at zero |
| `CERT_PINS` | empty (no pinning) | comma-separated SPKI SHA-256 pins, required for prod |
| `FIU_REG_NO` | empty | FIU-IND RE-ID; the footer line stays hidden until it is set |
| `IDLE_TIMEOUT_MIN` | `15` | sign out after this many idle minutes |
| `PUSH_ENABLED` | `false` | needs `google-services.json` / `GoogleService-Info.plist` |
| `GOOGLE_SERVER_CLIENT_ID` | empty | Google Sign-In web client ID; empty hides the button |

The server's `/config` response overrides the Coming soon flag, launch time, minimum app version and maintenance mode at runtime.

## Structure

```
lib/
  api/            generated client (api.g.dart, models.g.dart), dio setup, WebSocket, mock backend
  config/         flavours, env, site constants
  core/           formatting (Indian grouping, IST, masking), validators, device security, push
  state/          Riverpod providers: session, remote config, clock, market data, balances
  features/       one folder per area: coming_soon, auth, kyc, home, markets, trade, wallet,
                  swap, sell, p2p, otc, history, account, notifications, content, legal
  ui/             shared widgets (async states, notices, buttons, shell, sparkline)
  l10n/           generated ARB files and the L10n class (do not edit; see below)
  content/        legal pages and FAQ synced from the web app (generated)
android/ ios/     native code: screenshot blocking (FLAG_SECURE / iOS cover), root/jailbreak checks
```

## Generated code

| Output | Source | Regenerate (from the repo root unless noted) |
| --- | --- | --- |
| `lib/api/generated/*` | `packages/api-spec` | `npm run api` |
| `lib/theme/tokens.g.dart` | `packages/design-tokens` | `npm run tokens` |
| `lib/l10n/*` | `l10n/strings.json` (English and Hindi side by side) | in `apps/mobile`: `node tool/l10n.mjs && flutter gen-l10n` |
| `lib/content/static_content.g.dart` | the web app's legal pages and FAQ | in `apps/mobile`: `node --experimental-strip-types tool/sync_static_content.mts` |

CI fails if any generated file is out of date.

To add a string, put `"key": ["English", "हिन्दी"]` in `l10n/strings.json` and regenerate. Placeholders are `{name}` and must appear in both languages. The Hindi legal text is shown in English with a note until a lawyer has reviewed the translation.

## Tests

```bash
flutter test
```

- `test/unit_test.dart`: redirects, market sorting, order maths (fee, 18% GST, 1% TDS), Indian number format, masking, validators, WebSocket backoff, financial years, KYC rules.
- `test/api_contract_test.dart`: the generated client against the mock backend, covering the main endpoints and error mapping.
- `test/compliance_test.dart`: no "guaranteed returns" or "risk-free" wording in either language; the risk warning is present; notification texts never carry codes, amounts or balances.
- `test/app_flows_test.dart`: smoke flows through the real UI on the mock backend:
  - waitlist and the countdown switch
  - sign-up, 2FA and full KYC
  - spot buy and sell
  - Swap and Sell to bank
  - P2P buy, a P2P sell with release, and a dispute
  - crypto withdrawal with the Travel Rule step

The same flows run on a device or emulator:

```bash
flutter test integration_test --flavor dev -t lib/main_dev.dart
```

## Security and compliance

- **Mandatory TOTP 2FA:** the router sends any signed-in user without 2FA to setup first. Every login from a new device needs an OTP.
- **Re-authentication (TOTP, plus password for account closure)** before:
  - withdrawals and Sell to bank
  - P2P release and account closure
  - API keys are created on the web only.
- **Session expiry:** sign-out after 15 idle minutes. There is an optional biometric lock when the app returns from the background.
- **Screenshot blocking** on KYC, 2FA, re-auth and withdrawal review: `FLAG_SECURE` on Android, and a cover view on iOS for screen capture and the app switcher.
- **Device and network:**
  - Root/jailbreak warning, shown once and never used to block.
  - Certificate pinning through `CERT_PINS`.
  - No cleartext traffic, no cloud backup.
- **Data shown:**
  - PAN, Aadhaar, bank and UPI are masked to the last 4.
  - Push and notification texts contain no OTPs, amounts or balances.
- **Risk warning** on the home, trade, swap, P2P and OTC screens and in sign-up. 1% TDS is shown on every sell before you confirm.
- **P2P limits** (₹2,00,000 a day, ₹1,00,000 an order) and the **OTC minimum** (₹25,00,000) come from the server and are shown before ordering.

## Release

Store listings, privacy answers and review notes are in [`docs/store`](../../docs/store/README.md). Fastlane lanes are in [`fastlane/`](fastlane/Fastfile).
