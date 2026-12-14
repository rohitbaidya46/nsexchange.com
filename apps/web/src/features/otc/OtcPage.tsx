import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Clock, ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { OtcAccessRequest, OtcRequestBody, OtcStatus } from '@/api/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, Badge } from '@/components/ui/misc';
import { LoadingRows, QueryState } from '@/components/ui/states';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { OTC_MIN_INR } from '@/config/site';
import { formatCrypto, formatINR } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useSession } from '@/features/auth/session';
import { KycGate } from '@/features/kyc/KycGate';
import { useTickerMap } from '@/features/market/hooks';

const MIN_LABEL = formatINR(OTC_MIN_INR, 0);
const OTC_STATUS: Record<OtcStatus, [string, 'success' | 'warning' | 'danger' | 'info' | 'default']> = {
  submitted: ['Submitted', 'info'],
  in_review: ['In review', 'warning'],
  quoted: ['Quoted', 'info'],
  settled: ['Settled', 'success'],
  declined: ['Declined', 'danger'],
  cancelled: ['Cancelled', 'default'],
};

export default function OtcPage() {
  useDocumentMeta({ title: 'OTC desk – NS Exchange', description: `Large BTC, ETH and USDT trades from ${MIN_LABEL}, with a dedicated desk and settlement to your verified bank account.` });
  return (
    <div className="container max-w-4xl py-8">
      <h1 className="flex items-center gap-2 text-3xl font-bold">
        <Briefcase className="h-7 w-7 text-primary" aria-hidden /> OTC desk
      </h1>
      <p className="mt-1 max-w-2xl text-muted-foreground">
        For trades of {MIN_LABEL} or more in BTC, ETH or USDT. Our desk quotes you a single price and settles to your own verified bank account or NS Exchange wallet, without moving the order book.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          [ShieldCheck, 'KYC plus OTC approval', 'Full KYC and a one-time OTC application with source of funds.'],
          [Clock, 'Quote within 30 minutes', 'In market hours (10 AM – 7 PM IST). Quotes are firm for a short window.'],
          [Briefcase, `Minimum ${MIN_LABEL}`, '1% TDS applies on sales for INR. Settlement only to accounts in your name.'],
        ].map(([Icon, t, b]) => {
          const I = Icon as typeof Clock;
          return (
            <Card key={t as string} className="p-4">
              <I className="h-5 w-5 text-primary" aria-hidden />
              <p className="mt-2 font-semibold">{t as string}</p>
              <p className="mt-1 text-sm text-muted-foreground">{b as string}</p>
            </Card>
          );
        })}
      </div>
      <div className="mt-6 space-y-6">
        <KycGate action="use the OTC desk">
          <OtcGate />
        </KycGate>
        <RiskDisclaimer compact />
      </div>
    </div>
  );
}

function OtcGate() {
  const { data: user } = useSession();
  if (!user) return null;
  if (user.otcAccess === 'pending')
    return (
      <Alert variant="info" title="OTC application under review">
        We’re reviewing your OTC application and will email you within 2 working days. You can keep using Spot, Swap and P2P meanwhile.
      </Alert>
    );
  if (user.otcAccess === 'none') return <AccessForm />;
  return (
    <>
      <RequestForm />
      <MyRequests />
    </>
  );
}

function AccessForm() {
  const qc = useQueryClient();
  const [v, setV] = useState<OtcAccessRequest>({ expectedMonthlyVolumeInr: '', sourceOfFunds: 'business_income', entityType: 'individual', notes: '' });
  const [error, setError] = useState<string>();
  const m = useMutation({ mutationFn: api.otc.applyAccess, onSuccess: (u) => qc.setQueryData(qk.me, u) });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Apply for OTC access</CardTitle>
        <CardDescription>A one-time application. We may ask for documents that show your source of funds.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!(Number(v.expectedMonthlyVolumeInr) >= OTC_MIN_INR)) return setError(`OTC is for trades of ${MIN_LABEL} or more.`);
            setError(undefined);
            m.mutate(v);
          }}
        >
          <Field id="otc-vol" label="Expected monthly volume (₹)" error={error}>
            {(a) => <Input {...a} inputMode="numeric" value={v.expectedMonthlyVolumeInr} onChange={(e) => /^\d*$/.test(e.target.value) && setV({ ...v, expectedMonthlyVolumeInr: e.target.value })} />}
          </Field>
          <Field id="otc-entity" label="Trading as">
            {(a) => (
              <Select {...a} value={v.entityType} onChange={(e) => setV({ ...v, entityType: e.target.value as OtcAccessRequest['entityType'] })}>
                <option value="individual">Individual</option>
                <option value="company">Company</option>
                <option value="family_office">Family office</option>
              </Select>
            )}
          </Field>
          <Field id="otc-sof" label="Source of funds">
            {(a) => (
              <Select {...a} value={v.sourceOfFunds} onChange={(e) => setV({ ...v, sourceOfFunds: e.target.value as OtcAccessRequest['sourceOfFunds'] })}>
                <option value="business_income">Business income</option>
                <option value="salary_savings">Salary and savings</option>
                <option value="investments">Investments</option>
                <option value="property_sale">Sale of property</option>
                <option value="other">Other</option>
              </Select>
            )}
          </Field>
          <Field id="otc-notes" label="Anything else" optional className="sm:col-span-2">
            {(a) => <Textarea {...a} rows={3} maxLength={1000} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />}
          </Field>
          {m.isError && <Alert variant="danger" className="sm:col-span-2">{isApiError(m.error) ? m.error.message : 'Could not submit your application.'}</Alert>}
          <div className="sm:col-span-2">
            <Button type="submit" loading={m.isPending}>
              Submit application
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function RequestForm() {
  const qc = useQueryClient();
  const { data: user } = useSession();
  const tickers = useTickerMap();
  const blank: OtcRequestBody = { asset: 'USDT', side: 'buy', amount: '', amountCurrency: 'INR', settlement: 'inr_bank', contactName: user?.name ?? '', contactPhone: user?.mobile ?? '+91', notes: '' };
  const [v, setV] = useState<OtcRequestBody>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: api.otc.create,
    onSuccess: () => {
      setV(blank);
      void qc.invalidateQueries({ queryKey: qk.otcRequests });
      void qc.invalidateQueries({ queryKey: ['history'] });
    },
    onError: (e) => isApiError(e) && e.fieldErrors && setErrors(e.fieldErrors),
  });
  const price = Number(tickers.map.get(`${v.asset}-INR`)?.last ?? 0);
  const amt = Number(v.amount);
  const estInr = v.amountCurrency === 'INR' ? amt : amt * price;
  const set = (patch: Partial<OtcRequestBody>) => {
    setV({ ...v, ...patch });
    m.reset();
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Request a quote</CardTitle>
        <CardDescription>Our desk calls or emails you with a firm price. Nothing is traded until you accept the quote.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            if (!(amt > 0)) errs.amount = 'Enter an amount.';
            else if (price && estInr < OTC_MIN_INR) errs.amount = `The OTC minimum is ${MIN_LABEL}.`;
            if (!v.contactName.trim()) errs.contactName = 'Enter a contact name.';
            if (!/^\+91[6-9]\d{9}$/.test(v.contactPhone)) errs.contactPhone = 'Enter a valid Indian mobile number, like +919876543210.';
            setErrors(errs);
            if (!Object.keys(errs).length) m.mutate({ ...v, amount: String(amt), notes: v.notes?.trim() || undefined });
          }}
        >
          <Field id="otc-side" label="I want to">
            {(a) => (
              <Select {...a} value={v.side} onChange={(e) => set({ side: e.target.value as OtcRequestBody['side'] })}>
                <option value="buy">Buy</option>
                <option value="sell">Sell</option>
              </Select>
            )}
          </Field>
          <Field id="otc-asset" label="Coin">
            {(a) => (
              <Select {...a} value={v.asset} onChange={(e) => set({ asset: e.target.value })}>
                {['USDT', 'BTC', 'ETH'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            id="otc-amt"
            label="Amount"
            error={errors.amount}
            hint={amt > 0 && price ? `≈ ${v.amountCurrency === 'INR' ? formatCrypto(amt / price, v.asset) : formatINR(estInr, 0)} at the current price` : `Minimum ${MIN_LABEL}`}
          >
            {(a) => (
              <div className="flex gap-2">
                <Input {...a} inputMode="decimal" value={v.amount} onChange={(e) => /^\d*\.?\d{0,8}$/.test(e.target.value) && set({ amount: e.target.value })} />
                <Select aria-label="Amount currency" className="w-28" value={v.amountCurrency} onChange={(e) => set({ amountCurrency: e.target.value as OtcRequestBody['amountCurrency'] })}>
                  <option value="INR">INR</option>
                  <option value="ASSET">{v.asset}</option>
                </Select>
              </div>
            )}
          </Field>
          <Field id="otc-settle" label="Settlement">
            {(a) => (
              <Select {...a} value={v.settlement} onChange={(e) => set({ settlement: e.target.value as OtcRequestBody['settlement'] })}>
                <option value="inr_bank">INR to/from my verified bank account</option>
                <option value="wallet">My NS Exchange wallet</option>
                <option value="usdt">USDT in my NS Exchange wallet</option>
              </Select>
            )}
          </Field>
          <Field id="otc-name" label="Contact name" error={errors.contactName}>
            {(a) => <Input {...a} autoComplete="name" value={v.contactName} onChange={(e) => set({ contactName: e.target.value })} />}
          </Field>
          <Field id="otc-phone" label="Contact mobile" error={errors.contactPhone}>
            {(a) => <Input {...a} type="tel" autoComplete="tel" value={v.contactPhone} onChange={(e) => set({ contactPhone: e.target.value.replace(/[^\d+]/g, '') })} />}
          </Field>
          <Field id="otc-req-notes" label="Notes" optional className="sm:col-span-2">
            {(a) => <Textarea {...a} rows={3} maxLength={1000} placeholder="Preferred timing, split settlement, etc." value={v.notes} onChange={(e) => set({ notes: e.target.value })} />}
          </Field>
          {m.isError && !Object.keys(errors).length && <Alert variant="danger" className="sm:col-span-2">{isApiError(m.error) ? m.error.message : 'Could not send your request.'}</Alert>}
          {m.isSuccess && (
            <Alert variant="success" className="sm:col-span-2" title="Request sent">
              Reference {m.data.id}. Our desk will contact you within 30 minutes in market hours.
            </Alert>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" loading={m.isPending}>
              Request quote
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function MyRequests() {
  const q = useQuery({ queryKey: qk.otcRequests, queryFn: api.otc.requests });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">My OTC requests</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState query={q} loading={<LoadingRows rows={2} />} isEmpty={(d) => !d.length} empty={<p className="text-sm text-muted-foreground">No requests yet.</p>}>
          {(list) => (
            <ul className="divide-y" aria-label="My OTC requests">
              {list.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-medium capitalize">
                      {r.side} {r.amountCurrency === 'INR' ? `${formatINR(r.amount, 0)} of ${r.asset}` : formatCrypto(r.amount, r.asset)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.id} · {formatIstDateTime(r.createdAt)}
                    </p>
                  </div>
                  <Badge variant={OTC_STATUS[r.status][1]}>{OTC_STATUS[r.status][0]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
        <p className="mt-3 text-xs text-muted-foreground">
          Also listed under <Link to="/history/otc" className="text-primary underline">History → OTC</Link>.
        </p>
      </CardContent>
    </Card>
  );
}
