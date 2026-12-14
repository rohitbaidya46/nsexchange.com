/**
 * Legal pages. Section bodies are PLACEHOLDERS pending review by counsel:
 * replace `[Legal text to be provided]` blocks with approved wording and bump `updated`.
 */
export interface LegalDoc {
  title: string;
  updated: string; // ISO date
  intro: string;
  sections: { h: string; body: string }[];
}

const TBD = '[Legal text to be provided by Nuvsera Technology Pvt Ltd legal counsel.]';

export const LEGAL_DOCS: Record<string, LegalDoc> = {
  terms: {
    title: 'Terms of Use',
    updated: '2026-12-14',
    intro: 'These Terms govern your use of NS Exchange, operated by Nuvsera Technology Pvt Ltd ("we", "us"). By creating an account you agree to them.',
    sections: [
      { h: '1. Eligibility', body: `You must be an Indian resident aged 18 or over with a valid PAN and complete our KYC. ${TBD}` },
      { h: '2. Your account and security', body: `You are responsible for your login credentials and two-factor authentication. ${TBD}` },
      { h: '3. Trading, fees and taxes', body: `Fees, 18% GST on fees, and 1% TDS on sales of virtual digital assets apply as described on the Fees page. ${TBD}` },
      { h: '4. Deposits and withdrawals', body: `INR deposits are accepted only from your verified bank account. Crypto withdrawals require Travel Rule information. ${TBD}` },
      { h: '5. Prohibited use', body: `You may not use NS Exchange for money laundering, terrorist financing, fraud, sanctions evasion or market manipulation. ${TBD}` },
      { h: '6. Suspension and closure', body: TBD },
      { h: '7. Limitation of liability', body: TBD },
      { h: '8. Governing law and disputes', body: `These Terms are governed by the laws of India. ${TBD}` },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: '2026-12-14',
    intro: 'This policy explains what personal data we collect, why, and your rights under the Digital Personal Data Protection Act, 2023 and other applicable law.',
    sections: [
      { h: '1. Waitlist', body: 'Before launch, if you join the waitlist we collect your name, email and (optionally) mobile number, with your consent, only to send launch updates. You can withdraw consent at any time using the unsubscribe link or by emailing support. On this device we store only a flag that you joined; no personal data is kept in your browser.' },
      { h: '2. Data we collect for accounts', body: `Identity and KYC documents (PAN, a second ID, selfie), bank details, geolocation and IP address at KYC (with your explicit consent), device and login information, and transaction records. ${TBD}` },
      { h: '3. Why we use it', body: `To verify your identity, meet our obligations as an FIU-IND Reporting Entity under the PMLA, prevent fraud, operate your account and comply with tax law. ${TBD}` },
      { h: '4. Sharing', body: `With verification partners, banks, and regulators and law-enforcement agencies where required by law. We do not sell your data. ${TBD}` },
      { h: '5. Retention', body: `KYC and transaction records are retained for at least 5 years after the business relationship ends, as required by the PMLA. ${TBD}` },
      { h: '6. Cookies', body: 'We use strictly necessary cookies for security, login and your preferences (cookie choice, theme). Analytics and marketing cookies are used only if you accept them, and you can reject them at any time.' },
      { h: '7. Your rights and contact', body: `You can request access, correction or erasure (subject to legal retention), and contact our Grievance Officer. ${TBD}` },
    ],
  },
  'risk-disclosure': {
    title: 'Risk Disclosure',
    updated: '2026-12-14',
    intro: 'Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky. Read this before you trade.',
    sections: [
      { h: 'Not regulated', body: 'Crypto assets (virtual digital assets) are not legal tender in India and are not regulated by RBI or SEBI. There is no regulatory recourse for losses. Registration with FIU-IND is for anti-money-laundering compliance only and is not an endorsement.' },
      { h: 'Volatility', body: 'Prices can rise or fall sharply within minutes. Past performance is not a guide to future returns. Only invest money you can afford to lose entirely.' },
      { h: 'Liquidity', body: 'You may not be able to sell when you want, or at the price you expect, especially for smaller assets.' },
      { h: 'Technology and custody', body: 'Blockchains, wallets and exchanges can fail or be attacked. Crypto sent to a wrong address or network is usually lost permanently.' },
      { h: 'Tax', body: 'Gains on virtual digital assets are taxed at 30% under Section 115BBH with no set-off of losses, and 1% TDS applies on sales under Section 194S. Consult a tax adviser.' },
      { h: 'Regulatory change', body: `Laws affecting crypto in India may change and could restrict or prohibit trading. ${TBD}` },
    ],
  },
  'aml-kyc': {
    title: 'AML/KYC Policy',
    updated: '2026-12-14',
    intro: 'Nuvsera Technology Pvt Ltd is registering with FIU-IND as a Reporting Entity under the Prevention of Money-Laundering Act, 2002 and follows the PML (Maintenance of Records) Rules, 2005.',
    sections: [
      { h: 'Customer due diligence', body: `Every customer completes KYC: PAN, a second officially valid document, live selfie, geolocation and IP capture, and penny-drop bank verification. ${TBD}` },
      { h: 'Ongoing monitoring and re-KYC', body: `We monitor transactions and periodically update KYC based on risk. ${TBD}` },
      { h: 'P2P and payments', body: `P2P payments must come from the user's own penny-drop-verified bank account or verified UPI ID. Third-party payments are refused or refunded, and merchants are subject to enhanced due diligence and daily limits. ${TBD}` },
      { h: 'Travel Rule', body: `For crypto transfers we collect originator and beneficiary information, and verify ownership of self-hosted wallets. ${TBD}` },
      { h: 'Reporting', body: `We file reports with FIU-IND as required, including suspicious transaction reports. ${TBD}` },
      { h: 'Record keeping', body: 'Records are kept for at least 5 years after the business relationship ends.' },
    ],
  },
  'p2p-terms': {
    title: 'P2P Terms',
    updated: '2026-12-14',
    intro: 'These terms apply to every P2P order on NS Exchange in addition to the Terms of Use.',
    sections: [
      { h: 'Escrow', body: `When an order opens, the seller's crypto is locked in escrow by NS Exchange and released to the buyer only when the seller confirms payment, or by NS Exchange after a dispute. ${TBD}` },
      { h: 'Payments', body: 'Pay only by UPI, IMPS or NEFT/bank transfer from your own verified bank account or UPI ID, within the payment window shown on the order. Never mention crypto in payment remarks. Cash, cheques and third-party payments are not allowed.' },
      { h: 'Fees', body: 'The fee shown on each offer is taken from the crypto received. An estimated 1% TDS applies when you sell crypto for INR.' },
      { h: 'Limits', body: 'Daily limits apply to users and merchants and are shown on the P2P page before you trade.' },
      { h: 'Disputes and appeals', body: `Either party can open a dispute with evidence (payment proof, bank statement). Our team reviews the chat and evidence and decides how escrow is released. Abuse, chargebacks or fake proof lead to account suspension and reporting. ${TBD}` },
      { h: 'Merchants', body: `Merchants are verified by NS Exchange and must keep a high completion rate. ${TBD}` },
    ],
  },
  'grievance-redressal': {
    title: 'Grievance Redressal',
    updated: '2026-12-14',
    intro: 'We want to resolve problems quickly and fairly. Response timelines below are commitments, not targets.',
    sections: [
      { h: 'Level 1: Support', body: 'Raise a ticket in the Help centre or email support@ns.exchange. We acknowledge within 24 hours and aim to resolve within 3 working days.' },
      { h: 'Level 2: Grievance Officer', body: 'If you are not satisfied, write to our Grievance Officer. We acknowledge within 24 hours and resolve within 15 days of receipt.' },
      { h: 'P2P disputes', body: 'P2P disputes are reviewed within 24 hours of the dispute being opened; complex cases may take up to 7 days.' },
      { h: 'Grievance Officer details', body: `[Name], Nuvsera Technology Pvt Ltd, [Address]. ${TBD}` },
    ],
  },
};
