export const COMPANY = 'Nuvsera Technology Pvt Ltd';
export const BRAND = 'NS Exchange';
export const RISK_LINE = 'Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky.';

export const SOCIAL_LINKS = [
  { label: 'X (Twitter)', href: 'https://x.com/nsexchange' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/nsexchange' },
  { label: 'Instagram', href: 'https://www.instagram.com/nsexchange' },
  { label: 'Telegram', href: 'https://t.me/nsexchange' },
] as const;

export const LEGAL_LINKS = [
  { to: '/legal/terms', label: 'Terms of Use' },
  { to: '/legal/privacy', label: 'Privacy Policy' },
  { to: '/legal/risk-disclosure', label: 'Risk Disclosure' },
  { to: '/legal/aml-kyc', label: 'AML/KYC Policy' },
  { to: '/legal/p2p-terms', label: 'P2P Terms' },
  { to: '/fees', label: 'Fees' },
  { to: '/legal/grievance-redressal', label: 'Grievance Redressal' },
] as const;

/** Legal pages that stay reachable while the Coming soon gate is on. */
export const COMING_SOON_ALLOWED_PATHS = ['/legal/terms', '/legal/privacy', '/legal/risk-disclosure', '/beta-login'];

/** OTC desk minimum per trade, in INR. Placeholder until the business confirms it. */
export const OTC_MIN_INR = 2_500_000;
