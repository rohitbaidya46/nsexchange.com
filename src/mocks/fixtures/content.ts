import type { HelpArticle, VaspExchange } from '@/api/types';

export const VASPS: VaspExchange[] = [
  { id: 'coindcx', name: 'CoinDCX', country: 'IN' },
  { id: 'wazirx', name: 'WazirX', country: 'IN' },
  { id: 'coinswitch', name: 'CoinSwitch', country: 'IN' },
  { id: 'zebpay', name: 'ZebPay', country: 'IN' },
  { id: 'mudrex', name: 'Mudrex', country: 'IN' },
  { id: 'giottus', name: 'Giottus', country: 'IN' },
  { id: 'binance', name: 'Binance', country: 'Global' },
  { id: 'coinbase', name: 'Coinbase', country: 'US' },
  { id: 'kraken', name: 'Kraken', country: 'US' },
  { id: 'other', name: 'Other (not listed)', country: '-' },
];

export const ARTICLES: HelpArticle[] = [
  { id: 'a1', slug: 'how-to-complete-kyc', category: 'Account & KYC', title: 'How to complete KYC', summary: 'Documents you need and how long verification takes.', body: 'You need your PAN and one more ID: Aadhaar (via DigiLocker), passport or voter ID. You will also take a live selfie, consent to location capture, and verify a bank account in your own name by penny drop. Most applications are reviewed within 24 hours.' },
  { id: 'a2', slug: 'deposit-inr', category: 'Deposits & withdrawals', title: 'Depositing INR by IMPS/NEFT', summary: 'Use your virtual account and add the UTR.', body: 'Open Wallet → Deposit INR to see your virtual account details. Transfer only from your verified bank account. Third-party deposits are refunded to the source account. After paying, enter the UTR so we can match your deposit faster.' },
  { id: 'a3', slug: 'tds-on-crypto', category: 'Tax', title: 'TDS on crypto sales (Section 194S)', summary: '1% TDS is deducted on sales of virtual digital assets.', body: 'Under Section 194S of the Income-tax Act, 1% TDS is deducted on the sale consideration when you sell crypto. TDS deducted appears in History → TDS and in your annual tax statement, and is reported against your PAN.' },
  { id: 'a4', slug: 'travel-rule', category: 'Deposits & withdrawals', title: 'Why we ask where a withdrawal is going', summary: 'Travel Rule information for crypto withdrawals.', body: 'To comply with FATF Travel Rule requirements and FIU-IND guidelines, we ask whether the destination address belongs to another exchange or to your own self-hosted wallet. For exchanges we record the exchange and beneficiary name; for your own wallet we ask for a declaration and proof of ownership.' },
  { id: 'a5', slug: 'enable-2fa', category: 'Security', title: 'Setting up two-factor authentication', summary: 'Authenticator app 2FA is mandatory.', body: 'After your first login, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or similar), enter the 6-digit code, and store your backup codes somewhere safe and offline.' },
  { id: 'a7', slug: 'reset-password', category: 'Security', title: 'Resetting your password', summary: 'Reset by email/SMS code plus your authenticator.', body: 'Use the reset link on the login screen of the app or email support from your registered address. You will need a one-time code and your authenticator app. For your safety, crypto withdrawals are paused for 24 hours after a password reset.' },
  { id: 'a6', slug: 'fees-explained', category: 'Trading', title: 'Trading fees, GST and TDS explained', summary: 'Maker/taker fees plus 18% GST on fees, and 1% TDS on sells.', body: 'Each trade is charged a maker or taker fee based on your 30-day volume tier. 18% GST is charged on the fee. When you sell crypto, 1% TDS is deducted on the sale value.' },
];
