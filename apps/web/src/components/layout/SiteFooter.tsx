import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';
import { env } from '@/config/env';
import { COMPANY, LEGAL_LINKS, SOCIAL_LINKS } from '@/config/site';
import { RiskDisclaimer } from './RiskDisclaimer';
import { Logo } from './Logo';

const PRODUCT_LINKS = [
  { to: '/markets', label: 'Markets' },
  { to: '/spot/BTC-INR', label: 'Spot' },
  { to: '/swap', label: 'Swap' },
  { to: '/p2p', label: 'P2P' },
  { to: '/sell', label: 'Sell to bank' },
  { to: '/otc', label: 'OTC desk' },
  { to: '/fees', label: 'Fees' },
  { to: '/api', label: 'API & market makers' },
];
const SUPPORT_LINKS = [
  { to: '/help', label: 'Help centre' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/news', label: 'Crypto news' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

/**
 * `minimal` is used on the Coming soon page: only legal pages that are reachable
 * before launch (Terms, Privacy, Risk Disclosure) are linked.
 */
export function SiteFooter({ minimal = false }: { minimal?: boolean }) {
  const { t } = useTranslation();
  const legal = minimal ? LEGAL_LINKS.filter((l) => ['/legal/terms', '/legal/privacy', '/legal/risk-disclosure'].includes(l.to)) : LEGAL_LINKS;
  return (
    <footer className="border-t bg-card/50" role="contentinfo">
      <div className="container space-y-8 py-10">
        <div className={minimal ? 'flex flex-col gap-6 md:flex-row md:items-start md:justify-between' : 'grid gap-8 sm:grid-cols-2 lg:grid-cols-5'}>
          <div className="space-y-3">
            <Logo />
            <a href={`mailto:${env.supportEmail}`} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <Mail className="h-4 w-4" aria-hidden />
              {env.supportEmail}
            </a>
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Social media">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {!minimal && (
            <nav aria-label="Product" className="space-y-2 text-sm">
              <p className="font-semibold">Product</p>
              <ul className="space-y-2">
                {PRODUCT_LINKS.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-muted-foreground hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {!minimal && (
            <nav aria-label="Support" className="space-y-2 text-sm">
              <p className="font-semibold">Support</p>
              <ul className="space-y-2">
                {SUPPORT_LINKS.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-muted-foreground hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <nav aria-label="Legal" className="space-y-2 text-sm">
            <p className="font-semibold">Legal</p>
            <ul className={minimal ? 'flex flex-wrap gap-x-4 gap-y-2' : 'space-y-2'}>
              {legal.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {!minimal && (
            <div className="space-y-2 text-sm">
              <p className="font-semibold">Grievances</p>
              <p className="text-muted-foreground">
                Grievance Officer:{' '}
                <a className="underline" href={`mailto:${env.grievanceEmail}`}>
                  {env.grievanceEmail}
                </a>
              </p>
              <Link to="/legal/grievance-redressal" className="inline-block py-1 text-muted-foreground underline">
                Grievance redressal process
              </Link>
            </div>
          )}
        </div>
        <div className="space-y-3 border-t pt-6 text-xs text-muted-foreground">
          {env.fiuRegNo && (
            <p className="font-medium text-foreground" data-testid="fiu-line">
              {t('common.fiuLine', { regNo: env.fiuRegNo })}
            </p>
          )}
          <RiskDisclaimer compact />
          <p>{t('common.copyright', { year: new Date().getFullYear(), company: COMPANY })}</p>
        </div>
      </div>
    </footer>
  );
}
