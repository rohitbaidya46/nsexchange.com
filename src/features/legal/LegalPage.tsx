import { Link, Navigate, useParams } from 'react-router-dom';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { formatIstDate } from '@/lib/ist';
import { COMING_SOON_ALLOWED_PATHS, LEGAL_LINKS } from '@/config/site';
import { useGateActive } from '@/app/LaunchGate';
import { GrievanceCard } from '@/features/support/SupportPage';
import NotFound from '@/app/NotFound';
import { LEGAL_DOCS } from './docs';

export default function LegalPage() {
  const { doc = '' } = useParams();
  const d = LEGAL_DOCS[doc];
  const gated = useGateActive();
  const links = gated ? LEGAL_LINKS.filter((l) => COMING_SOON_ALLOWED_PATHS.includes(l.to)) : LEGAL_LINKS;
  useDocumentMeta({ title: d ? `${d.title} – NS Exchange` : 'NS Exchange', description: d?.intro });
  if (doc === 'fees') return <Navigate to="/fees" replace />;
  if (!d) return <NotFound />;
  return (
    <div className="container grid max-w-5xl gap-8 py-8 lg:grid-cols-[200px_1fr]">
      <nav aria-label="Legal documents" className="text-sm">
        <ul className="space-y-1 lg:sticky lg:top-24">
          {links.map((l) => (
            <li key={l.to}>
              <Link to={l.to} aria-current={l.to === `/legal/${doc}` ? 'page' : undefined} className="block rounded px-2 py-1.5 text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-3xl">
        <h1 className="text-3xl font-bold">{d.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Last updated: <time dateTime={d.updated}>{formatIstDate(Date.parse(`${d.updated}T00:00:00+05:30`))}</time>
        </p>
        <p className="mt-6 text-lg">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.h} className="mt-6">
            <h2 className="text-xl font-semibold">{s.h}</h2>
            <p className="mt-2 leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
        {doc === 'grievance-redressal' && !gated && (
          <div className="mt-8 max-w-md">
            <GrievanceCard />
          </div>
        )}
      </article>
    </div>
  );
}
