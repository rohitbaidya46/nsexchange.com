import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownUp, CheckCircle2 } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { SwapQuote } from '@/api/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { assetDecimals, floorTo, formatCrypto, formatINR, formatNumber } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { KycGate } from '@/features/kyc/KycGate';
import { DetailRow } from '@/features/wallet/common';
import { QuoteTimer, useQuoteSecondsLeft } from './QuoteTimer';

export const SWAP_ASSETS = ['INR', 'USDT', 'BTC', 'ETH'] as const;
export const QUOTE_TTL_SEC = 12;

const fmt = (v: string | number, asset: string) => (asset === 'INR' ? formatINR(v) : formatCrypto(v, asset));

export default function SwapPage() {
  useDocumentMeta({ title: 'Swap crypto instantly – NS Exchange', description: 'Swap between INR, USDT, BTC and ETH at a locked rate. No order book, no separate fee.' });
  return (
    <div className="container max-w-xl py-8">
      <h1 className="text-3xl font-bold">Swap</h1>
      <p className="mt-1 text-muted-foreground">Instant swaps at a locked rate. The spread is built into the rate, so there is no separate trading fee.</p>
      <div className="mt-6 space-y-6">
        <KycGate action="swap">
          <SwapForm />
        </KycGate>
        <p className="text-sm text-muted-foreground">
          Want INR straight in your bank account?{' '}
          <Link to="/sell" className="font-medium text-primary hover:underline">
            Sell to bank
          </Link>
        </p>
        <RiskDisclaimer compact />
      </div>
    </div>
  );
}

function SwapForm() {
  const qc = useQueryClient();
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances });
  const [from, setFrom] = useState<string>('USDT');
  const [to, setTo] = useState<string>('INR');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const secondsLeft = useQuoteSecondsLeft(quote?.expiresAt);
  const available = Number(balances.data?.find((b) => b.asset === from)?.available ?? 0);
  const dp = assetDecimals(from);

  const quoteM = useMutation({
    mutationFn: () => api.swap.quote({ from, to, amountFrom: amount }),
    onSuccess: (q) => {
      setQuote(q);
      setError(undefined);
    },
    onError: (e) => {
      setQuote(null);
      setError(isApiError(e) ? (e.fieldErrors?.amount ?? e.message) : 'Could not get a quote. Please try again.');
    },
  });
  const acceptM = useMutation({
    mutationFn: (id: string) => api.swap.accept(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.balances });
      void qc.invalidateQueries({ queryKey: ['history'] });
    },
    onError: (e) => {
      if (isApiError(e) && e.status === 410) setQuote((q) => (q ? { ...q, expiresAt: new Date(0).toISOString() } : q));
    },
  });

  const reset = () => {
    setQuote(null);
    acceptM.reset();
  };

  if (acceptM.isSuccess) {
    const s = acceptM.data;
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-up" aria-hidden />
        <h2 className="mt-3 text-xl font-bold">Swap complete</h2>
        <p className="mt-2 text-muted-foreground">
          You swapped {fmt(s.amountFrom, s.from)} for <strong className="text-foreground">{fmt(s.amountTo, s.to)}</strong>.
          {Number(s.tdsInr) > 0 && ` ${formatINR(s.tdsInr)} TDS was deducted and will appear in your TDS statement.`}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setAmount('');
              reset();
            }}
          >
            Swap again
          </Button>
          <Button asChild>
            <Link to="/history/swaps">View history</Link>
          </Button>
        </div>
      </Card>
    );
  }

  const onAmount = (v: string) => {
    if (new RegExp(`^\\d*\\.?\\d{0,${dp}}$`).test(v)) {
      setAmount(v);
      setQuote(null);
    }
  };
  const pick = (side: 'from' | 'to', v: string) => {
    setQuote(null);
    setError(undefined);
    if (side === 'from') {
      if (v === to) setTo(from);
      setFrom(v);
      setAmount('');
    } else {
      if (v === from) setFrom(to);
      setTo(v);
    }
  };
  const flip = () => {
    setFrom(to);
    setTo(from);
    setAmount('');
    setQuote(null);
    setError(undefined);
  };
  const preview = (e?: React.FormEvent) => {
    e?.preventDefault();
    const amt = Number(amount);
    if (!(amt > 0)) return setError('Enter an amount.');
    if (amt > available) return setError(`Not enough ${from} available.`);
    quoteM.mutate();
  };
  const expired = !!quote && secondsLeft <= 0;

  return (
    <Card>
      <CardContent className="space-y-5 pt-5">
        <form noValidate onSubmit={preview} className="space-y-3">
          <div className="rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="swap-from">You pay</Label>
              <span className="text-xs text-muted-foreground">
                Available: <span className="tabular">{fmt(available, from)}</span>
              </span>
            </div>
            <div className="mt-2 flex gap-2">
              <Field id="swap-amt" label="Amount to swap" labelHidden error={error} className="flex-1">
                {(a) => <Input {...a} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => onAmount(e.target.value)} className="text-lg" />}
              </Field>
              <Select id="swap-from" value={from} onChange={(e) => pick('from', e.target.value)} className="w-28">
                {SWAP_ASSETS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </Select>
            </div>
            <button type="button" className="mt-2 text-xs font-medium text-primary hover:underline" onClick={() => onAmount(floorTo(available, dp).toFixed(dp))}>
              Use max
            </button>
          </div>
          <div className="flex justify-center">
            <Button type="button" variant="outline" size="icon" onClick={flip} aria-label="Swap direction">
              <ArrowDownUp className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          <div className="rounded-lg border p-3">
            <Label htmlFor="swap-to">You receive</Label>
            <div className="mt-2 flex items-center gap-2">
              <output className="flex-1 truncate text-lg font-semibold tabular" aria-label="Estimated amount you receive">
                {quote ? fmt(Number(quote.amountTo) - (quote.to === 'INR' ? Number(quote.tdsInr) : 0), to) : '—'}
              </output>
              <Select id="swap-to" value={to} onChange={(e) => pick('to', e.target.value)} className="w-28">
                {SWAP_ASSETS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </Select>
            </div>
          </div>
          {!quote && (
            <Button type="submit" className="w-full" loading={quoteM.isPending}>
              Preview swap
            </Button>
          )}
        </form>

        {quote && (
          <div className="space-y-4" data-testid="swap-quote">
            <QuoteTimer secondsLeft={secondsLeft} total={QUOTE_TTL_SEC} onRefresh={() => quoteM.mutate()} refreshing={quoteM.isPending} />
            <dl>
              <DetailRow label="Rate">
                <span className="tabular">
                  1 {quote.from} = {quote.to === 'INR' ? formatINR(quote.rate) : `${formatNumber(quote.rate, quote.to === 'USDT' ? 4 : 8, 2)} ${quote.to}`}
                </span>
              </DetailRow>
              <DetailRow label="You pay">{fmt(quote.amountFrom, quote.from)}</DetailRow>
              <DetailRow label="Swap value">{fmt(quote.amountTo, quote.to)}</DetailRow>
              <DetailRow label="GST (18% on spread, included)">{formatINR(quote.gstInr)}</DetailRow>
              {quote.to === 'INR' && Number(quote.tdsInr) > 0 && <DetailRow label="TDS (1%, Sec 194S)">− {formatINR(quote.tdsInr)}</DetailRow>}
              <DetailRow label="You receive">
                <strong>{fmt(Number(quote.amountTo) - (quote.to === 'INR' ? Number(quote.tdsInr) : 0), quote.to)}</strong>
              </DetailRow>
            </dl>
            <p className="text-xs text-muted-foreground">
              Includes a {quote.spreadPct}% spread; no other fee. Swaps from crypto to INR have 1% TDS deducted, which you can claim when filing your return.
            </p>
            {acceptM.isError && !expired && <Alert variant="danger">{isApiError(acceptM.error) ? acceptM.error.message : 'Swap failed. Please try again.'}</Alert>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={reset}>
                Cancel
              </Button>
              <Button type="button" className="flex-1" disabled={expired} loading={acceptM.isPending} onClick={() => acceptM.mutate(quote.id)}>
                Confirm swap
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
