import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, ShieldCheck, Snowflake } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/layout/Logo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { env } from '@/config/env';
import { Countdown } from './Countdown';
import { WaitlistForm } from './WaitlistForm';
import { useServerTimeSync } from './useServerTimeSync';

export const COMING_SOON_TITLE = 'NS Exchange – Coming soon, 19 Feb 2027';
export const COMING_SOON_DESCRIPTION =
  "NS Exchange, India's compliant crypto exchange by Nuvsera Technology, launches 19 February 2027 at 10:00 AM IST. Join the waitlist for launch updates.";

export default function ComingSoonPage({ launchAt = env.launchAt }: { launchAt?: number }) {
  const { t } = useTranslation();
  useDocumentMeta({ title: COMING_SOON_TITLE, description: COMING_SOON_DESCRIPTION });
  useServerTimeSync();

  const features = [
    { icon: ArrowLeftRight, title: t('comingSoon.featureInr'), desc: t('comingSoon.featureInrDesc') },
    { icon: ShieldCheck, title: t('comingSoon.featureKyc'), desc: t('comingSoon.featureKycDesc') },
    { icon: Snowflake, title: t('comingSoon.featureCold'), desc: t('comingSoon.featureColdDesc') },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:p-2">
        {t('common.skipToContent')}
      </a>
      <header className="container flex h-16 items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main id="main" className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_40%,transparent_75%)]" aria-hidden />
        <div className="container relative grid gap-8 py-10 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-10 lg:py-16">
          <section className="space-y-8 lg:col-start-1 lg:row-start-1">
            <div className="space-y-4">
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">{t('comingSoon.title')}</h1>
              <p className="max-w-xl text-lg text-muted-foreground sm:text-xl">{t('comingSoon.subtitle')}</p>
            </div>
            <Countdown targetMs={launchAt} />
          </section>

          {/* On mobile the form comes straight after the countdown; on desktop it sits in the right column. */}
          <Card className="p-5 sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <WaitlistForm />
          </Card>

          <ul className="grid gap-3 sm:grid-cols-3 lg:col-start-1 lg:row-start-2" aria-label="Why NS Exchange">
            {features.map((f) => (
              <li key={f.title} className="rounded-lg border bg-card/70 p-4">
                <f.icon className="h-6 w-6 text-primary" aria-hidden />
                <h3 className="mt-2 text-sm font-semibold">{f.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{f.desc}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="container pb-10">
          <RiskDisclaimer />
        </div>
      </main>

      <SiteFooter minimal />
    </div>
  );
}
