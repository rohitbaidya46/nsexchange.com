/// Fixed product and legal copy shared across screens.
abstract final class Site {
  static const brand = 'NS Exchange';

  /// Keep in step with pubspec.yaml `version`. Compared with /config minAppVersion.
  static const appVersion = '1.0.0';
  static const company = 'Nuvsera Technology Pvt Ltd';
  static const copyright = '© NS Exchange · Nuvsera Technology Pvt Ltd';

  /// OTC desk minimum per trade in INR. Placeholder until the business confirms it.
  static const otcMinInr = 2500000;

  /// P2P limits shown to users (the server enforces the real values).
  static const p2pDailyLimitInr = 200000;
  static const p2pPerOrderMaxInr = 100000;

  /// Swap quote lifetime in seconds (remote config can change it).
  static const swapQuoteTtlSec = 12;

  static const tdsRate = 0.01;
  static const gstRate = 0.18;

  /// Legal pages: slug → English title. Bodies live in lib/content/static_content.g.dart (synced from apps/web).
  static const legalPages = {
    'terms': 'Terms of Use',
    'privacy': 'Privacy Policy',
    'risk-disclosure': 'Risk Disclosure',
    'aml-kyc': 'AML/KYC Policy',
    'p2p-terms': 'P2P Terms',
    'fees': 'Fees',
    'grievance-redressal': 'Grievance Redressal',
  };

  /// Legal pages that stay reachable while the Coming soon gate is on.
  static const comingSoonAllowedLegal = {'terms', 'privacy', 'risk-disclosure'};
}
