import { Link } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, BadgeCheck, CandlestickChart, Landmark, Lock, Smartphone, UserCheck, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Skeleton } from '@/components/ui/misc';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { LogoMark } from '@/components/layout/Logo';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { formatPercent, formatPrice } from '@/lib/format';
import { useFees, useTickers } from '@/features/market/hooks';
import { ChangeText } from '@/features/market/ChangeText';
import { AssetIcon } from '@/features/market/AssetIcon';
import { Sparkline } from '@/features/market/Sparkline';
import type { Quote, Ticker } from '@/api/types';

/** Section order mirrors the live site: Hero, NS spot markets, Every way to trade, How P2P works,
 *  Live spot markets, Fees, Start in three steps, Mobile app, FAQ, closing CTA (footer in layout). */
const TOP = ['BTC-INR', 'ETH-INR', 'USDT-INR', 'BTC-USDT', 'ETH-USDT'];
const quoteOf = (s: string) => s.split('-')[1] as Quote;

const PRODUCTS = [
  { icon: CandlestickChart, title: 'Spot', to: '/spot/BTC-INR', body: 'Trade on INR and USDT order books with limit, market and stop-limit orders.' },
  { icon: ArrowLeftRight, title: 'Swap', to: '/swap', body: 'Swap instantly at a locked quote. No separate trading fee: the spread is built into the rate.' },
  { icon: Users, title: 'P2P', to: '/p2p', body: 'Buy or sell USDT with INR from verified merchants, with crypto held in escrow until payment is confirmed.' },
  { icon: Landmark, title: 'Sell to bank', to: '/sell', body: 'Sell crypto at the Live NS Exchange rate and get INR by IMPS in your own verified bank account.' },
];

const P2P_STEPS = [
  { title: 'Pick an offer', body: 'Filter verified merchants by amount and payment method: UPI, IMPS or bank transfer.' },
  { title: 'Crypto goes into escrow', body: "The seller's USDT is locked the moment you open the order, so it can't be sold twice." },
  { title: 'Pay from your own account', body: 'Pay only from your verified bank account or UPI ID, then mark the order as paid.' },
  { title: 'Seller releases', body: 'Once the seller confirms payment, escrow releases the USDT to you. Raise a dispute if anything goes wrong.' },
];

const STEPS = [
  { icon: UserCheck, title: 'Create your account', body: 'Sign up with email or mobile and set up authenticator-app 2FA.' },
  { icon: BadgeCheck, title: 'Complete KYC', body: 'PAN, one more ID, a live selfie and a penny-drop check of your bank account. About 5 minutes.' },
  { icon: Wallet, title: 'Add funds and trade', body: 'Deposit INR from your own bank account, then trade Spot, Swap or P2P from one wallet.' },
];

const FAQ = [
  { q: 'Who can open an account?', a: 'Indian residents aged 18 or over with a valid PAN, one more government ID (Aadhaar via DigiLocker, passport or voter ID), and a bank account in their own name.' },
  { q: 'Is NS Exchange registered with FIU-IND?', a: 'Nuvsera Technology Pvt Ltd is registering with the Financial Intelligence Unit – India (FIU-IND) as a Reporting Entity under the PMLA. Registration is for anti-money-laundering compliance; it is not an endorsement of crypto assets, which remain unregulated in India.' },
  { q: 'What is the difference between Spot and Swap?', a: 'Spot matches your order with other traders on an order book and charges a maker/taker fee. Swap gives you an instant locked quote; there is no separate trading fee because the spread is built into the rate.' },
  { q: 'How does P2P keep me safe?', a: "The seller's crypto is locked in escrow until they confirm your payment. Payments must come from your own verified bank account or UPI ID. If something goes wrong, open a dispute and our team reviews the chat and evidence." },
  { q: 'What taxes apply?', a: '1% TDS under Section 194S is deducted whenever you sell crypto for INR (Spot, Swap, Sell to bank or P2P), and 18% GST is charged on fees. Download your TDS statement and annual tax statement from History & reports.' },
  { q: 'How do INR deposits work?', a: 'You get a personal virtual bank account. Transfer by IMPS or NEFT only from your verified bank account and enter the UTR. Payments from third-party accounts are refunded.' },
];

export default function LandingPage() {
  useDocumentMeta({
    title: 'NS Exchange – Buy, sell and trade crypto in India',
    description: 'P2P with INR, spot trading and swaps, all from one wallet. KYC-verified Indian crypto exchange by Nuvsera Technology Pvt Ltd.',
  });
  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden border-b">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" aria-hidden />
        <div className="container relative grid gap-10 py-14 md:py-20 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">Buy, sell and trade crypto in India</h1>
            <p className="max-w-xl text-lg text-muted-foreground">P2P with INR, spot trading and swaps, all from one wallet.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/signup">
                  Sign up <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/markets">Explore markets</Link>
              </Button>
            </div>
            <RiskDisclaimer />
          </div>
          {/* 2. NS spot markets */}
          <SpotMarketsCard />
        </div>
      </section>

      {/* 3. Every way to trade, one account */}
      <section className="container py-16" aria-labelledby="ways-h">
        <h2 id="ways-h" className="text-3xl font-bold tracking-tight">
          Every way to trade, one account
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCTS.map((p) => (
            <li key={p.title}>
              <Link to={p.to} className="group block h-full">
                <Card className="h-full p-5 transition-colors group-hover:border-primary/60">
                  <p.icon className="h-7 w-7 text-primary" aria-hidden />
                  <h3 className="mt-3 font-semibold">{p.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. How P2P works */}
      <section className="border-y bg-card/40" aria-labelledby="p2p-h">
        <div className="container py-16">
          <h2 id="p2p-h" className="text-3xl font-bold tracking-tight">
            How P2P works
          </h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {P2P_STEPS.map((s, i) => (
              <li key={s.title}>
                <Card className="h-full p-5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent font-bold text-accent-foreground" aria-hidden>
                    {i + 1}
                  </span>
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
                </Card>
              </li>
            ))}
          </ol>
          <Button variant="link" asChild className="mt-4 px-0">
            <Link to="/p2p">
              Go to the P2P marketplace <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      {/* 5. Live spot markets */}
      <LiveMarkets />

      {/* 6. Fees */}
      <FeeSummary />

      {/* 7. Start in three steps */}
      <section className="container py-16" aria-labelledby="steps-h">
        <h2 id="steps-h" className="text-3xl font-bold tracking-tight">
          Start in three steps
        </h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <s.icon className="h-7 w-7 text-primary" aria-hidden />
                <h3 className="mt-3 font-semibold">
                  <span className="text-muted-foreground">{i + 1}.</span> {s.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* 8. Mobile app */}
      <section className="container pb-16" aria-labelledby="apps-h">
        <Card className="flex flex-col items-start gap-6 p-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <Smartphone className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h2 id="apps-h" className="text-2xl font-bold">
                NS Exchange on your phone
              </h2>
              <p className="mt-1 text-muted-foreground">Spot, Swap, P2P and your wallet on iOS and Android, with biometric unlock.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {/* Swap in the store URLs (VITE_APP_STORE_URL / VITE_PLAY_STORE_URL) once the Flutter app is published. */}
            {[
              { k: 'App Store', pre: 'Coming soon on the' },
              { k: 'Google Play', pre: 'Coming soon on' },
            ].map((s) => (
              <span key={s.k} className="rounded-lg border bg-background px-4 py-2 text-sm">
                <span className="block text-[11px] uppercase text-muted-foreground">{s.pre}</span>
                <span className="font-semibold">{s.k}</span>
              </span>
            ))}
          </div>
        </Card>
      </section>

      {/* 9. FAQ */}
      <section className="container max-w-3xl pb-16" aria-labelledby="faq-h">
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
        <Button variant="link" asChild className="mt-2 px-0">
          <Link to="/faq">
            All FAQs <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </section>

      {/* 10. Closing CTA */}
      <section className="border-t bg-card/40" aria-labelledby="cta-h">
        <div className="container flex flex-col items-center gap-5 py-16 text-center">
          <LogoMark className="h-10" />
          <h2 id="cta-h" className="text-3xl font-bold tracking-tight">
            Start trading crypto with INR
          </h2>
          <p className="max-w-xl text-muted-foreground">Open your NS Exchange account in minutes. Spot, Swap and P2P, all from one wallet.</p>
          <Button size="lg" asChild>
            <Link to="/signup">
              Create your account <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
          <RiskDisclaimer compact />
        </div>
      </section>
    </>
  );
}

function useTopTickers() {
  const q = useTickers();
  const rows = TOP.map((s) => q.data?.find((t) => t.symbol === s)).filter((t): t is Ticker => !!t);
  return { ...q, rows };
}

function SpotMarketsCard() {
  const { rows, isLoading, isError } = useTopTickers();
  return (
    <Card className="p-2" aria-labelledby="spot-h">
      <h2 id="spot-h" className="px-3 pb-1 pt-3 text-sm font-semibold text-muted-foreground">
        NS spot markets
      </h2>
      {isError ? (
        <p className="p-4 text-sm text-muted-foreground">Live prices are unavailable right now.</p>
      ) : (
        <ul>
          {isLoading
            ? TOP.map((s) => (
                <li key={s} className="flex items-center gap-3 px-3 py-3">
                  <AssetIcon asset={s.split('-')[0]} />
                  <span className="font-semibold">{s.replace('-', '/')}</span>
                  <Skeleton className="ml-auto h-5 w-40" />
                </li>
              ))
            : rows.map((t) => (
                <li key={t.symbol}>
                  <Link to={`/spot/${t.symbol}`} className="flex items-center gap-3 rounded-md px-3 py-3 hover:bg-muted">
                    <AssetIcon asset={t.symbol.split('-')[0]} />
                    <span className="font-semibold">{t.symbol.replace('-', '/')}</span>
                    <span className="ml-auto tabular">{formatPrice(t.last, quoteOf(t.symbol))}</span>
                    <ChangeText value={t.change24h} className="w-20 text-right" />
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </Card>
  );
}

function LiveMarkets() {
  const { rows, isLoading, isError } = useTopTickers();
  return (
    <section className="container py-16" aria-labelledby="live-h">
      <div className="flex items-end justify-between gap-4">
        <h2 id="live-h" className="text-3xl font-bold tracking-tight">
          Live spot markets
        </h2>
        <Button variant="link" asChild className="px-0">
          <Link to="/markets">
            All markets <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Live prices for NS Exchange spot markets</caption>
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="px-4 py-3 font-medium">Pair</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Last price</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">24h change</th>
              <th scope="col" className="hidden px-4 py-3 text-right font-medium sm:table-cell">24h trend</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {isError ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                  Live prices are unavailable right now.
                </td>
              </tr>
            ) : isLoading ? (
              TOP.map((s) => (
                <tr key={s} className="border-b last:border-0">
                  <td className="px-4 py-3 font-semibold">{s.replace('-', '/')}</td>
                  <td colSpan={4} className="px-4 py-3">
                    <Skeleton className="ml-auto h-5 w-48" />
                  </td>
                </tr>
              ))
            ) : (
              rows.map((t) => (
                <tr key={t.symbol} className="border-b last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">
                    <span className="flex items-center gap-2">
                      <AssetIcon asset={t.symbol.split('-')[0]} className="h-6 w-6" />
                      {t.symbol.replace('-', '/')}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right tabular">{formatPrice(t.last, quoteOf(t.symbol))}</td>
                  <td className="px-4 py-3 text-right">
                    <ChangeText value={t.change24h} />
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    <span className="flex justify-end"><Sparkline data={t.sparkline} up={Number(t.change24h) >= 0} width={96} height={32} /></span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/spot/${t.symbol}`} aria-label={`Trade ${t.symbol.replace('-', '/')}`}>
                        Trade
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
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
            Fees
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every trade shows the fee, 18% GST on the fee, and the estimated 1% TDS on crypto sold for INR before you confirm. Swap has no separate fee; the spread is in the
            quoted rate.
          </p>
          <Button variant="link" asChild className="mt-2 px-0">
            <Link to="/fees">
              See the full fee schedule <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {[
            { k: 'Spot maker fee', v: base ? formatPercent(Number(base.maker) * 100, 2, false) : null, note: 'from, tier 1' },
            { k: 'Spot taker fee', v: base ? formatPercent(Number(base.taker) * 100, 2, false) : null, note: 'from, tier 1' },
            { k: 'Swap', v: '0 fee', note: 'spread in the rate' },
            { k: 'INR deposits', v: 'Free', note: 'IMPS / NEFT' },
          ].map((x) => (
            <Card key={x.k} className="p-5">
              <dt className="text-sm text-muted-foreground">{x.k}</dt>
              <dd className="mt-1 text-2xl font-bold tabular">{x.v ?? <Skeleton className="h-8 w-20" />}</dd>
              <dd className="text-xs text-muted-foreground">{x.note}</dd>
            </Card>
          ))}
        </dl>
        <p className="flex items-center gap-2 text-xs text-muted-foreground lg:col-span-2">
          <Lock className="h-3.5 w-3.5" aria-hidden /> 18% GST applies on fees. 1% TDS (Section 194S) is deducted on crypto sold for INR.
        </p>
      </div>
    </section>
  );
}
