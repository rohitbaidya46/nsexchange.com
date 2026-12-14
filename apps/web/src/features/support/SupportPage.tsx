import { useDeferredValue, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { ArrowLeft, Mail, Search } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { EmptyState, QueryState, LoadingRows } from '@/components/ui/states';
import { env } from '@/config/env';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { fieldErrors } from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';

const ticketSchema = z.object({
  category: z.string().min(1, 'Choose a topic.'),
  subject: z.string().trim().min(5, 'Add a short subject.').max(120),
  message: z.string().trim().min(20, 'Describe the issue in at least 20 characters.').max(4000),
  email: z.string().trim().email('Enter a valid email.'),
});

export default function SupportPage() {
  const { slug } = useParams();
  useDocumentMeta({ title: 'Help centre – NS Exchange' });
  return slug ? <Article slug={slug} /> : <HelpCentre />;
}

function HelpCentre() {
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q.trim());
  const articles = useQuery({ queryKey: qk.articles(deferred), queryFn: () => api.support.articles(deferred || undefined) });
  return (
    <div className="container max-w-5xl space-y-8 py-8">
      <div>
        <h1 className="text-3xl font-bold">Help centre</h1>
        <div className="relative mt-4 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search help articles" placeholder="Search e.g. TDS, deposit, 2FA" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <QueryState query={articles} loading={<LoadingRows rows={4} />} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No articles found" description="Try different words, or raise a ticket below." />}>
        {(list) => (
          <ul className="grid gap-3 md:grid-cols-2">
            {list.map((a) => (
              <li key={a.id}>
                <Link to={`/help/${a.slug}`} className="block h-full rounded-lg border bg-card p-4 hover:border-primary">
                  <p className="text-xs font-medium text-primary">{a.category}</p>
                  <p className="mt-1 font-semibold">{a.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{a.summary}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <TicketForm />
        <GrievanceCard />
      </div>
    </div>
  );
}

function Article({ slug }: { slug: string }) {
  const articles = useQuery({ queryKey: qk.articles(''), queryFn: () => api.support.articles() });
  const a = articles.data?.find((x) => x.slug === slug);
  return (
    <div className="container max-w-3xl py-8">
      <Link to="/help" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Help centre
      </Link>
      {articles.isLoading ? (
        <LoadingRows rows={4} className="mt-6" />
      ) : !a ? (
        <EmptyState title="Article not found" />
      ) : (
        <article className="mt-4">
          <p className="text-sm font-medium text-primary">{a.category}</p>
          <h1 className="mt-1 text-3xl font-bold">{a.title}</h1>
          <p className="mt-4 leading-relaxed">{a.body}</p>
        </article>
      )}
    </div>
  );
}

export function TicketForm() {
  const { data: user } = useSession();
  const [v, setV] = useState({ category: '', subject: '', message: '', email: user?.email ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: api.support.createTicket });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Raise a ticket</CardTitle>
        <p className="text-sm text-muted-foreground">Never share your password, 2FA codes, backup codes or API secret, not even with support.</p>
      </CardHeader>
      <CardContent>
        {m.isSuccess ? (
          <Alert variant="success" title={`Ticket ${m.data.ticketId} created`}>
            We reply within 24 hours. Keep this ticket number for follow-ups.
          </Alert>
        ) : (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const r = ticketSchema.safeParse(v);
              if (!r.success) return setErrors(fieldErrors(r.error));
              setErrors({});
              m.mutate(r.data);
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="t-cat" label="Topic" error={errors.category}>
                {(a) => (
                  <Select {...a} value={v.category} onChange={(e) => setV((s) => ({ ...s, category: e.target.value }))}>
                    <option value="">Select…</option>
                    <option>Account & KYC</option>
                    <option>INR deposit</option>
                    <option>INR withdrawal</option>
                    <option>Crypto deposit</option>
                    <option>Crypto withdrawal</option>
                    <option>Trading</option>
                    <option>Tax & TDS</option>
                    <option>Security</option>
                    <option>Other</option>
                  </Select>
                )}
              </Field>
              <Field id="t-email" label="Email" error={errors.email}>
                {(a) => <Input {...a} type="email" autoComplete="email" value={v.email} onChange={(e) => setV((s) => ({ ...s, email: e.target.value }))} />}
              </Field>
            </div>
            <Field id="t-subject" label="Subject" error={errors.subject}>
              {(a) => <Input {...a} maxLength={120} value={v.subject} onChange={(e) => setV((s) => ({ ...s, subject: e.target.value }))} />}
            </Field>
            <Field id="t-msg" label="Describe the issue" error={errors.message} hint="Include UTR or transaction hash if it's about a deposit or withdrawal.">
              {(a) => <Textarea {...a} rows={5} value={v.message} onChange={(e) => setV((s) => ({ ...s, message: e.target.value }))} />}
            </Field>
            {m.isError && <Alert variant="danger">{isApiError(m.error) ? m.error.message : 'Could not create the ticket.'}</Alert>}
            <Button type="submit" loading={m.isPending}>
              Submit ticket
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export function GrievanceCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Grievance Officer</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="font-medium">[Grievance Officer name]</p>
        <p className="text-muted-foreground">Nuvsera Technology Pvt Ltd, [Registered office address]</p>
        <p className="flex items-center gap-2">
          <Mail className="h-4 w-4" aria-hidden />
          <a href={`mailto:${env.grievanceEmail}`} className="underline">
            {env.grievanceEmail}
          </a>
        </p>
        <p className="text-muted-foreground">Mon–Fri, 10:00 AM – 6:00 PM IST. We acknowledge grievances within 24 hours and resolve them within 15 days.</p>
        <Link to="/legal/grievance-redressal" className="inline-block text-primary underline">
          Grievance redressal policy
        </Link>
        <p className="pt-2 text-muted-foreground">
          General support:{' '}
          <a href={`mailto:${env.supportEmail}`} className="underline">
            {env.supportEmail}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
