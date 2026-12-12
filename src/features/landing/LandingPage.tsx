import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, BadgePercent, Lock, ShieldCheck, Snowflake, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Skeleton } from '@/components/ui/misc';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { formatPercent, formatPrice } from '@/lib/format';
import { useFees, useTickers } from '@/features/market/hooks';
import { ChangeText } from '@/features/market/ChangeText';
import { AssetIcon } from '@/features/market/AssetIcon';

const TOP = ['BTC-INR', 'ETH-INR', 'USDT-INR', 'SOL-INR', 'XRP-INR', 'DOGE-INR', 'BNB-INR', 'ADA-INR'];

const FEATURES = [
  { icon: Banknote, title: 'INR deposits via IMPS/NEFT', body: 'Add rupees from your own verified bank account to your personal virtual account. No third-party payments.' },
  { icon: BadgePercent, title: 'Low, transparent fees', body: 'Simple maker/taker fees that fall as your 30-day volume grows. GST and TDS are shown before you confirm.' },
  { icon: ShieldCheck, title: 'Security first', body: 'Mandatory authenticator-app 2FA, new-device alerts, withdrawal address whitelists and re-authentication for sensitive actions.' },
  { icon: Snowflake, title: 'Cold storage', body: 'Most customer crypto is held offline in cold wallets, with only what is needed for withdrawals kept online.' },
];

const FAQ = [
  { q: 'Who can open an account?', a: 'Indian residents aged 18 or over with a valid PAN, one more government ID (Aadhaar via DigiLocker, passport or voter ID), and a bank account in their own name.' },
  { q: 'Is NS Exchange registered?', a: 'Nuvsera Technology Pvt Ltd is registered with the Financial Intelligence Unit – India (FIU-IND) as a Reporting Entity under the PMLA. This registration is for anti-money-laundering compliance; it is not an endorsement of crypto assets, which remain unregulated in India.' },
  { q: 'How do INR deposits work?', a: 'You get a personal virtual bank account. Transfer by IMPS, NEFT or RTGS only from your verified bank account and enter the UTR. Payments from third-party accounts are refunded to the source.' },
  { q: 'What taxes apply?', a: '1% TDS under Section 194S is deducted when you sell crypto, and 18% GST is charged on trading fees. Gains on virtual digital assets are taxed under Section 115BBH. Download your annual tax statement from History & reports.' },
  { q: 'How are withdrawals protected?', a: 'Every crypto withdrawal needs your authenticator code and an email/SMS code, and asks whether the address belongs to another exchange or your own wallet, as required under the Travel Rule.' },
];

export default function LandingPage() {
  useDocumentMeta({
    title: "NS Exchange – India's compliant crypto exchange",
    description: 'Buy and sell crypto with INR on NS Exchange. KYC-verified, registered with FIU-IND as a Reporting Entity, with cold storage for most funds.',
  });
  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" aria-hidden />
        <div className="container relative grid gap-10 py-14 md:py-20 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Trade crypto in rupees, <span className="text-primary">the compliant way</span>
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              NS Exchange is an Indian crypto exchange with INR bank deposits, full KYC, and fees and taxes shown upfront on every trade.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/signup">
                  Create account <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/markets">Explore markets</Link>
              </Button>
            </div>
            <RiskDisclaimer />
          </div>
          <TopMarkets />
        </div>
      </section>

      <LiveTicker />

      <section className="container py-16" aria-labelledby="features-h">
        <h2 id="features-h" className="text-3xl font-bold tracking-tight">
          Built for Indian investors
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <Card className="h-full p-5">
                <f.icon className="h-7 w-7 text-primary" aria-hidden />
                <h3 className="mt-3 font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <FeeSummary />

      <section className="container py-16" aria-labelledby="apps-h">
        <Card className="flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <Smartphone className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h2 id="apps-h" className="text-2xl font-bold">
                NS Exchange on your phone
              </h2>
              <p className="mt-1 text-muted-foreground">Mobile apps for iOS and Android are on the way.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {/* Replace hrefs with store URLs once the apps are published. */}
            <a href="#app-store" aria-disabled="true" className="rounded-lg border bg-background px-4 py-2 text-sm" onClick={(e) => e.preventDefault()}>
              <span className="block text-[10px] uppercase text-muted-foreground">Coming soon on the</span>
              <span className="font-semibold">App Store</span>
            </a>
            <a href="#google-play" aria-disabled="true" className="rounded-lg border bg-background px-4 py-2 text-sm" onClick={(e) => e.preventDefault()}>
              <span className="block text-[10px] uppercase text-muted-foreground">Coming soon on</span>
              <span className="font-semibold">Google Play</span>
            </a>
          </div>
        </Card>
      </section>

      <section className="container max-w-3xl pb-20" aria-labelledby="faq-h">
        <h2 id="faq-h" className="text-3xl font-bold tracking-tight">
          Frequently asked questions
        </h2>
        <Accordion type="single" collapsible className="mt-6">
          {FAQ.map((f, i) => (
            <AccordionItem key={f.q} value={`q${i}`}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </>
  );
}

function TopMarkets() {
  const { data, isLoading, isError } = useTickers();
  const rows = (data ?? []).filter((t) => TOP.slice(0, 5).includes(t.symbol));
  return (
    <Card className="p-2" aria-labelledby="top-h">
      <h2 id="top-h" className="px-3 pb-1 pt-3 text-sm font-semibold text-muted-foreground">
        Popular INR markets
      </h2>
      {isError ? (
        <p className="p-4 text-sm text-muted-foreground">Live prices are unavailable right now.</p>
      ) : (
        <ul>
          {isLoading
            ? TOP.slice(0, 5).map((s) => (
                <li key={s} className="flex items-center gap-3 px-3 py-3">
                  <AssetIcon asset={s.split('-')[0]} />
                  <span className="font-semibold">{s.split('-')[0]}</span>
                  <Skeleton className="ml-auto h-5 w-40" />
                </li>
              ))
            : rows.map((t) => (
                <li key={t.symbol}>
                  <Link to={`/trade/${t.symbol}`} className="flex items-center gap-3 rounded-md px-3 py-3 hover:bg-muted">
                    <AssetIcon asset={t.symbol.split('-')[0]} />
                    <span className="font-semibold">{t.symbol.split('-')[0]}</span>
                    <span className="ml-auto tabular">{formatPrice(t.last, 'INR')}</span>
                    <ChangeText value={t.change24h} className="w-20 text-right" />
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </Card>
  );
}

function LiveTicker() {
  const { data } = useTickers();
  const items = (data ?? []).filter((t) => TOP.includes(t.symbol));
  return (
    <section aria-label="Live market ticker" className="border-b bg-card/50">
      <ul className="container flex gap-6 overflow-x-auto py-3 text-sm [scrollbar-width:none]">
        {items.length === 0
          ? TOP.map((s) => (
              <li key={s} className="flex shrink-0 items-center gap-2">
                <span className="font-semibold">{s.replace('-', '/')}</span>
                <Skeleton className="h-4 w-24" />
              </li>
            ))
          : items.map((t) => (
              <li key={t.symbol} className="flex shrink-0 items-center gap-2">
                <Link to={`/trade/${t.symbol}`} className="font-semibold hover:underline">
                  {t.symbol.replace('-', '/')}
                </Link>
                <span className="tabular">{formatPrice(t.last, 'INR')}</span>
                <ChangeText value={t.change24h} />
              </li>
            ))}
      </ul>
    </section>
  );
}

function FeeSummary() {
  const { data } = useFees();
  const base = data?.tiers[0];
  return (
    <section className="border-y bg-card/40" aria-labelledby="fees-h">
      <div className="container grid gap-8 py-16 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 id="fees-h" className="text-3xl font-bold tracking-tight">
            Fees you can see
          </h2>
          <p className="mt-3 text-muted-foreground">Every order shows the fee, 18% GST on the fee, and 1% TDS on sells before you confirm. No hidden spreads on deposits.</p>
          <Button variant="link" asChild className="mt-2">
            <Link to="/fees">
              See the full fee schedule <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {[
            { k: 'Maker fee', v: base ? formatPercent(Number(base.maker) * 100, 2, false) : null, note: 'from, tier 1' },
            { k: 'Taker fee', v: base ? formatPercent(Number(base.taker) * 100, 2, false) : null, note: 'from, tier 1' },
            { k: 'INR deposits', v: 'Free', note: 'IMPS / NEFT / RTGS' },
            { k: 'INR withdrawals', v: '₹10', note: 'per withdrawal' },
          ].map((x) => (
            <Card key={x.k} className="p-5">
              <dt className="text-sm text-muted-foreground">{x.k}</dt>
              <dd className="mt-1 text-2xl font-bold tabular">{x.v ?? <Skeleton className="h-8 w-20" />}</dd>
              <dd className="text-xs text-muted-foreground">{x.note}</dd>
            </Card>
          ))}
        </dl>
        <p className="flex items-center gap-2 text-xs text-muted-foreground lg:col-span-2">
          <Lock className="h-3.5 w-3.5" aria-hidden /> 18% GST applies on fees. 1% TDS (Section 194S) is deducted on crypto sales.
        </p>
      </div>
    </section>
  );
}
