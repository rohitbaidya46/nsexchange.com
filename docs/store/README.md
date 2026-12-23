# Store readiness

What the Google Play Console and App Store Connect will ask for, answered from what the app actually does. Re-check every answer against the production backend before submitting. Items marked **[confirm]** need a decision or a document from Nuvsera.

App icon sources: `packages/design-tokens/logo/app-icon.svg` (light) and `app-icon-dark.svg`. Listing text for each language is in `apps/mobile/fastlane/metadata`.

## Identity

| | |
| --- | --- |
| App name | NS Exchange |
| Developer / seller | Nuvsera Technology Pvt Ltd |
| Android package | `com.nuvsera.nsexchange` (`.dev`, `.staging` for test builds) |
| iOS bundle ID | `com.nuvsera.nsexchange` |
| Category | Finance |
| Countries | India only |
| Age rating | 18+ (KYC requires adults; crypto trading) |
| Website | https://nsexchange.com |
| Support email | support@ns.exchange **[confirm the domain: nsexchange.com or ns.exchange]** |
| Privacy policy URL | https://nsexchange.com/legal/privacy |
| Grievance Officer | name, email and address **[confirm before launch]** |
| FIU-IND registration | RE-ID **[not issued yet]**; the app hides the line until `FIU_REG_NO` is set |

## Google Play

### Financial features declaration
- The app offers: cryptocurrency exchange and wallet; peer-to-peer (P2P) trading with escrow; INR deposits and withdrawals to the user's own bank account.
- It does not offer: loans, credit or investment advice.
- Upload proof of FIU-IND registration as a reporting entity when it is issued. Play requires licensing evidence for crypto exchanges in each country you target **[confirm current Play policy for India before submitting]**.

### Data safety
All data is encrypted in transit (TLS with certificate pinning). Users can ask for account deletion in the app (Account → Close account). KYC and transaction records are kept for 5 years after closure, as the PMLA requires, and the policy says so.

| Data type | Collected | Shared | Purpose | Optional |
| --- | --- | --- | --- | --- |
| Name, email, phone | Yes | KYC/verification vendors | Account management, fraud prevention, compliance | No |
| Government ID (PAN, Aadhaar via DigiLocker, passport/Voter ID) | Yes | KYC vendor, regulators on lawful request | Compliance (KYC/AML) | No |
| Photos (ID images, selfie) | Yes | KYC/liveness vendor | Compliance | No |
| Approximate and precise location | Yes, once, during KYC | No | Compliance (where KYC was completed) | Yes (falls back to IP) |
| Financial info: bank account, UPI ID, transactions | Yes | Banking/payout partners | App functionality, compliance | No |
| Device or other IDs (FCM token, device/session info) | Yes | Firebase Cloud Messaging | Notifications, security (sessions, new-device alerts) | Notifications: yes |
| App interactions, crash logs | **[confirm: no analytics SDK is included today]** | | | |

Not collected: contacts, SMS, call logs, calendar, health data, web history.

### Permissions
Camera (KYC), location (KYC, asked in context), biometric, notifications, internet. No SMS read permission: OTPs are typed in, or filled by the keyboard's autofill.

## App Store

### Privacy nutrition label
- **Data linked to the user:**
  - contact info (name, email, phone)
  - identifiers (user ID, device ID)
  - financial info (bank account, UPI, payment and trade history)
  - sensitive info (government ID)
  - photos (ID and selfie)
  - precise location (KYC step only)
- **Tracking:** none. No IDFA and no ATT prompt.
- **Purposes:**
  - all of the above: app functionality
  - government ID, photos, location and financial info: also compliance and fraud prevention

### Review notes (paste into App Review Information)
```
NS Exchange is a crypto exchange for Indian residents operated by Nuvsera Technology Pvt Ltd.
A review account with completed KYC is provided below. Sign-in asks for an email code and an
authenticator (TOTP) code; for the review account both are fixed for the review period.
Email: [review account email]   Password: [review password]   Codes: [fixed codes]
Crypto withdrawals and P2P need real funds and are limited for the review account.
The app does not offer investment advice, margin or derivatives.
```
**[confirm]** Create the review account on production with fixed codes, then disable it after approval.

### Export compliance
`ITSAppUsesNonExemptEncryption = NO`. The app only uses standard HTTPS/TLS.

## Listing rules
- Never say "guaranteed", "risk-free", "safe returns", "best returns" or "profit". `test/compliance_test.dart` checks the in-app copy; review store text by hand.
- Include the risk warning in the full description: "Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky."
- Screenshots must use demo data (mock flavour). Don't show real names, PANs or balances.

## Screenshots
Capture from the dev flavour (mock backend) on a 6.7" iPhone and a 1080×2400 Android phone, in English and Hindi:
1. Home: portfolio, markets preview
2. Markets: INR tab with sparklines
3. Trade BTC/INR: chart, order book, order form
4. Swap quote with the countdown
5. Sell to bank breakdown (TDS, fee, GST)
6. P2P offers list
7. Wallet balances: available, in escrow, in orders
8. Security: 2FA, devices, biometric lock

## Release checklist
- [ ] `CERT_PINS` set for prod (primary and backup SPKI pins)
- [ ] `google-services.json` / `GoogleService-Info.plist` added locally (not committed); `PUSH_ENABLED=true`
- [ ] `GOOGLE_SERVER_CLIENT_ID` set; Sign in with Apple capability enabled in Xcode
- [ ] Android upload key in `android/key.properties` (not committed)
- [ ] iOS distribution certificate and profile, via match or manually
- [ ] Hindi legal text reviewed by counsel
- [ ] `FIU_REG_NO` set once the RE-ID is issued
- [ ] Store listing text checked against the listing rules above
