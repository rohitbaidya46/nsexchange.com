import { Link } from 'react-router-dom';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { useDocumentMeta } from '@/lib/useDocumentMeta';

export const FAQ_GROUPS: { title: string; items: { q: string; a: string }[] }[] = [
  {
    title: 'Getting started',
    items: [
      { q: 'Who can open an account?', a: 'Indian residents aged 18 or over with a PAN, a second ID (Aadhaar via DigiLocker, passport or voter ID) and a bank account in their own name.' },
      { q: 'How long does KYC take?', a: 'Most applications are reviewed within 24 hours. You’ll need your PAN, a second ID, a live selfie, location consent and a penny-drop check of your bank account.' },
      { q: 'Is two-factor authentication required?', a: 'Yes. An authenticator app is mandatory for every account. You’ll set it up straight after your first login, and you’ll need it to log in, withdraw, sell to bank and release P2P escrow.' },
      { q: 'What is Re-KYC?', a: 'We periodically ask you to refresh your KYC details, as required under anti-money-laundering rules. If Re-KYC is due, you’ll see it on the KYC page and some features pause until it’s done.' },
    ],
  },
  {
    title: 'Trading',
    items: [
      { q: 'Which markets can I trade?', a: 'Spot: BTC/INR, ETH/INR, USDT/INR, BTC/USDT and ETH/USDT, with limit, market and stop-limit orders. Swap and Sell to bank support BTC, ETH and USDT.' },
      { q: 'What is the difference between Spot and Swap?', a: 'Spot uses an order book where you set your own price. Swap gives you a locked quote for about 12 seconds; the spread is built into the rate and there’s no separate fee.' },
      { q: 'How does Sell to bank work?', a: 'You sell at the live NS Exchange rate and we send INR by IMPS to your own penny-drop-verified bank account. The receipt shows the gross amount, 1% TDS, the fee, 18% GST on the fee, and the net amount paid.' },
      { q: 'Do you offer futures, margin or leverage?', a: 'No. NS Exchange offers spot trading, swaps, sell to bank, P2P and an OTC desk only.' },
    ],
  },
  {
    title: 'P2P',
    items: [
      { q: 'How does escrow protect me?', a: 'The seller’s USDT is locked in escrow when the order opens. It’s released only when the seller confirms payment, or by our team after a dispute.' },
      { q: 'Can I pay from a friend’s account?', a: 'No. Pay from, and get paid into, an account or UPI ID in your own KYC name. Third-party payments are refunded and can lead to restrictions.' },
      { q: 'What if something goes wrong?', a: 'Open a dispute on the order. The USDT stays in escrow while our team reviews the chat and your evidence. We reply within 24 hours and resolve most disputes within 7 days.' },
      { q: 'Are there P2P limits?', a: 'Yes: a daily limit and a per-order maximum, shown at the top of the P2P page. Fees come out of the crypto you receive.' },
    ],
  },
  {
    title: 'Deposits, withdrawals and tax',
    items: [
      { q: 'How do I deposit INR?', a: 'Use your virtual account details under Wallet → Deposit INR and transfer by IMPS, NEFT or RTGS from your verified bank account. Deposits from other accounts are refunded.' },
      { q: 'Why do you ask where my crypto withdrawal is going?', a: 'Under Travel Rule requirements we record whether an address belongs to another exchange (and the beneficiary) or to your own self-hosted wallet, which needs a declaration and proof of ownership.' },
      { q: 'What taxes apply?', a: '1% TDS under Section 194S is deducted when you sell crypto for INR. 18% GST applies to our fees. Gains are taxed at 30% under Section 115BBH. Download TDS and annual tax statements from History & reports.' },
    ],
  },
];

export default function FaqPage() {
  useDocumentMeta({ title: 'FAQ – NS Exchange', description: 'Answers on accounts, KYC, trading, P2P, deposits, withdrawals and tax at NS Exchange.' });
  return (
    <div className="container max-w-3xl py-8">
      <h1 className="text-3xl font-bold">Frequently asked questions</h1>
      <p className="mt-1 text-muted-foreground">
        Can’t find an answer? Search the <Link to="/help" className="text-primary underline">Help centre</Link> or <Link to="/contact" className="text-primary underline">contact us</Link>.
      </p>
      {FAQ_GROUPS.map((g) => (
        <section key={g.title} className="mt-8" aria-labelledby={`faq-${g.title}`}>
          <h2 id={`faq-${g.title}`} className="text-xl font-semibold">
            {g.title}
          </h2>
          <Accordion type="multiple" className="mt-2">
            {g.items.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger>{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
      <RiskDisclaimer className="mt-8" compact />
    </div>
  );
}
