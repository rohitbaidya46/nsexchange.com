import { Link } from 'react-router-dom';
import { useState } from 'react';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Code2, Radio, Shield, Zap } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import type { InstitutionalEnquiry } from '@/api/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { fieldErrors } from '@/features/auth/schemas';

const DOCS_URL = 'https://docs.nsexchange.com';

const schema = z.object({
  company: z.string().trim().min(2, 'Enter your company name.').max(120),
  contactName: z.string().trim().min(2, 'Enter your name.').max(80),
  email: z.string().trim().email('Enter a valid work email.'),
  type: z.enum(['market_maker', 'institution', 'broker', 'other']),
  monthlyVolume: z.string().min(1, 'Select an expected volume.'),
  message: z.string().trim().min(20, 'Tell us a little more (at least 20 characters).').max(2000),
});

export default function ApiPage() {
  useDocumentMeta({ title: 'API and market makers – NS Exchange', description: 'REST and WebSocket APIs for trading, market data and accounts, and onboarding for market makers and institutions.' });
  const [v, setV] = useState<InstitutionalEnquiry>({ company: '', contactName: '', email: '', type: 'market_maker', monthlyVolume: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: api.support.institutional });
  const set = (k: keyof InstitutionalEnquiry, val: string) => setV((s) => ({ ...s, [k]: val }));

  return (
    <div className="container max-w-5xl space-y-10 py-8">
      <div>
        <h1 className="text-3xl font-bold">API and market makers</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Programmatic access to NS Exchange for traders, market makers, brokers and institutions.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <Code2 className="h-6 w-6 text-primary" aria-hidden />
            <CardTitle>REST API</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Market data (pairs, tickers, order book, trades, candles), account (balances, orders, fills, deposits, withdrawals) and trading (place and cancel orders).</p>
            <p>Requests are signed with HMAC-SHA256 using your API key and secret, with a timestamp and receive window to prevent replay.</p>
            <pre className="overflow-x-auto rounded bg-muted p-3 text-xs text-foreground">{`GET  /v1/tickers
GET  /v1/orderbook/BTC-INR?depth=50
POST /v1/orders   { "symbol": "BTC-INR", "side": "buy",
                    "type": "limit", "price": "8500000",
                    "qty": "0.001" }`}</pre>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Radio className="h-6 w-6 text-primary" aria-hidden />
            <CardTitle>WebSocket API</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Real-time streams for tickers, order book updates with sequence numbers, public trades, and private order and balance updates.</p>
            <pre className="overflow-x-auto rounded bg-muted p-3 text-xs text-foreground">{`{ "op": "subscribe",
  "channels": ["tickers", "book:BTC-INR", "trades:BTC-INR"] }`}</pre>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Shield className="h-6 w-6 text-primary" aria-hidden />
            <CardTitle>Key security</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Keys have read, trade or withdraw permissions. Trading and withdrawal keys must be locked to an IP allowlist, and API withdrawals only go to whitelisted addresses.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Zap className="h-6 w-6 text-primary" aria-hidden />
            <CardTitle>Rate limits</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Default limits apply per key and per IP. Market makers can apply for higher limits and dedicated connectivity.</CardContent>
        </Card>
      </div>
      <p>
        <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
          Read the full API documentation
        </a>{' '}
        · Create keys in{' '}
        <Link to="/account/api-keys" className="underline">
          Account → API keys
        </Link>
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Institutional and market-maker onboarding</CardTitle>
          <p className="text-sm text-muted-foreground">Tell us about your firm. Our institutional team will reply within 2 working days. Onboarding includes entity KYC/KYB under the PMLA.</p>
        </CardHeader>
        <CardContent>
          {m.isSuccess ? (
            <Alert variant="success" title="Thanks, we've received your enquiry.">
              We'll be in touch at {v.email}.
            </Alert>
          ) : (
            <form
              noValidate
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                const r = schema.safeParse(v);
                if (!r.success) return setErrors(fieldErrors(r.error));
                setErrors({});
                m.mutate(r.data);
              }}
            >
              <Field id="mm-company" label="Company" error={errors.company}>
                {(a) => <Input {...a} autoComplete="organization" value={v.company} onChange={(e) => set('company', e.target.value)} />}
              </Field>
              <Field id="mm-name" label="Your name" error={errors.contactName}>
                {(a) => <Input {...a} autoComplete="name" value={v.contactName} onChange={(e) => set('contactName', e.target.value)} />}
              </Field>
              <Field id="mm-email" label="Work email" error={errors.email}>
                {(a) => <Input {...a} type="email" autoComplete="email" value={v.email} onChange={(e) => set('email', e.target.value)} />}
              </Field>
              <Field id="mm-type" label="You are a…" error={errors.type}>
                {(a) => (
                  <Select {...a} value={v.type} onChange={(e) => set('type', e.target.value)}>
                    <option value="market_maker">Market maker</option>
                    <option value="institution">Institution / fund</option>
                    <option value="broker">Broker / platform</option>
                    <option value="other">Other</option>
                  </Select>
                )}
              </Field>
              <Field id="mm-volume" label="Expected monthly volume" error={errors.monthlyVolume}>
                {(a) => (
                  <Select {...a} value={v.monthlyVolume} onChange={(e) => set('monthlyVolume', e.target.value)}>
                    <option value="">Select…</option>
                    <option>Under ₹1 crore</option>
                    <option>₹1 – 10 crore</option>
                    <option>₹10 – 100 crore</option>
                    <option>Over ₹100 crore</option>
                  </Select>
                )}
              </Field>
              <Field id="mm-msg" label="Message" error={errors.message} className="sm:col-span-2">
                {(a) => <Textarea {...a} rows={4} value={v.message} onChange={(e) => set('message', e.target.value)} />}
              </Field>
              {m.isError && <Alert variant="danger" className="sm:col-span-2">{isApiError(m.error) ? m.error.message : 'Could not send. Please try again.'}</Alert>}
              <div className="sm:col-span-2">
                <Button type="submit" loading={m.isPending}>
                  Send enquiry
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
