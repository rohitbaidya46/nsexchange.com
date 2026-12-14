import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Landmark, ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { SellQuote } from '@/api/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { QueryState, LoadingRows } from '@/components/ui/states';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { assetDecimals, floorTo, formatCrypto, formatINR } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { KycGate } from '@/features/kyc/KycGate';
import { ReauthDialog } from '@/features/auth/SecurityPrompts';
import { DetailRow } from '@/features/wallet/common';
import { QuoteTimer, useQuoteSecondsLeft } from '@/features/swap/QuoteTimer';
import { QUOTE_TTL_SEC } from '@/features/swap/SwapPage';

export const SELL_ASSETS = ['USDT', 'BTC', 'ETH'] as const;

export default function SellPage() {
  useDocumentMeta({ title: 'Sell crypto to your bank – NS Exchange', description: 'Sell USDT, BTC or ETH at the live NS Exchange rate and get INR in your verified bank account by IMPS.' });
  return (
    <div className="container max-w-xl py-8">
      <h1 className="text-3xl font-bold">Sell to bank</h1>
      <p className="mt-1 text-muted-foreground">Sell crypto at the live NS Exchange rate. INR goes by IMPS only to your own verified bank account.</p>
      <div className="mt-6 space-y-6">
        <KycGate action="sell to your bank">
          <SellForm />
        </KycGate>
        <RiskDisclaimer compact />
      </div>
    </div>
  );
}

function SellForm() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const info = useQuery({ queryKey: qk.inrWithdraw, queryFn: api.wallet.inrWithdrawInfo });
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances });
  const [asset, setAsset] = useState<string>('USDT');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const [quote, setQuote] = useState<SellQuote | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  /** Kept in memory only, so a re-quote after expiry doesn't ask for 2FA again. */
  const [reauthToken, setReauthToken] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const secondsLeft = useQuoteSecondsLeft(quote?.expiresAt);
  const available = Number(balances.data?.find((b) => b.asset === asset)?.available ?? 0);
  const dp = assetDecimals(asset);

  const quoteM = useMutation({
    mutationFn: () => api.sell.quote({ asset, amount }),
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
    mutationFn: ({ id, bankAccountId, token }: { id: string; bankAccountId: string; token: string }) => api.sell.accept(id, { bankAccountId }, token),
    onSuccess: (order) => {
      void qc.invalidateQueries({ queryKey: qk.balances });
      void qc.invalidateQueries({ queryKey: ['history'] });
      navigate(`/sell/${order.id}`, { state: { justSold: true } });
    },
  });

  const confirm = async (token: string, bankAccountId: string) => {
    if (!quote) return;
    setReauthToken(token);
    setNotice(undefined);
    try {
      await acceptM.mutateAsync({ id: quote.id, bankAccountId, token });
    } catch (e) {
      if (isApiError(e) && (e.status === 410 || e.status === 404)) {
        setNotice('The rate changed while you were confirming. Check the new quote and confirm again.');
        quoteM.mutate();
        return;
      }
      if (isApiError(e) && e.status === 403) setReauthToken(undefined);
      throw e;
    }
  };

  return (
    <QueryState query={info} loading={<LoadingRows rows={4} />}>
      {(d) => {
        const bank = d.bank;
        const expired = !!quote && secondsLeft <= 0;
        return (
          <Card>
            <CardContent className="space-y-5 pt-5">
              <form
                noValidate
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = Number(amount);
                  if (!(amt > 0)) return setError('Enter an amount.');
                  if (amt > available) return setError(`Not enough ${asset} available.`);
                  quoteM.mutate();
                }}
              >
                <div className="grid grid-cols-[7rem_1fr] gap-3">
                  <Field id="sell-asset" label="Coin">
                    {(a) => (
                      <Select
                        {...a}
                        value={asset}
                        onChange={(e) => {
                          setAsset(e.target.value);
                          setAmount('');
                          setQuote(null);
                          setError(undefined);
                        }}
                      >
                        {SELL_ASSETS.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field id="sell-amt" label={`Amount (${asset})`} error={error} hint={`Available: ${formatCrypto(available, asset)}`}>
                    {(a) => (
                      <div className="flex gap-2">
                        <Input
                          {...a}
                          inputMode="decimal"
                          placeholder="0.00"
                          value={amount}
                          onChange={(e) => {
                            if (new RegExp(`^\\d*\\.?\\d{0,${dp}}$`).test(e.target.value)) {
                              setAmount(e.target.value);
                              setQuote(null);
                            }
                          }}
                        />
                        <Button type="button" variant="outline" onClick={() => setAmount(floorTo(available, dp).toFixed(dp))}>
                          Max
                        </Button>
                      </div>
                    )}
                  </Field>
                </div>
                {!quote && (
                  <Button type="submit" className="w-full" loading={quoteM.isPending}>
                    Get quote
                  </Button>
                )}
              </form>

              {quote && (
                <div className="space-y-4" data-testid="sell-quote">
                  <QuoteTimer secondsLeft={secondsLeft} total={QUOTE_TTL_SEC} onRefresh={() => quoteM.mutate()} refreshing={quoteM.isPending} />
                  {notice && <Alert variant="warning">{notice}</Alert>}
                  <dl>
                    <DetailRow label="Live NS Exchange rate">
                      <span className="tabular">
                        1 {quote.asset} = {formatINR(quote.rate)}
                      </span>
                    </DetailRow>
                    <DetailRow label={`Gross (${formatCrypto(quote.amount, quote.asset)})`}>{formatINR(quote.grossInr)}</DetailRow>
                    <DetailRow label="TDS (1%, Sec 194S)">− {formatINR(quote.tdsInr)}</DetailRow>
                    <DetailRow label="Fee">− {formatINR(quote.feeInr)}</DetailRow>
                    <DetailRow label="GST (18% on fee)">− {formatINR(quote.gstInr)}</DetailRow>
                    <DetailRow label="You receive">
                      <strong className="text-lg">{formatINR(quote.netInr)}</strong>
                    </DetailRow>
                  </dl>
                  <div className="flex items-start gap-3 rounded-md border p-3 text-sm">
                    <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div>
                      <p className="font-medium">
                        {bank.bankName} ••••{bank.accountLast4}
                      </p>
                      <p className="text-muted-foreground">
                        {bank.holderName} · {bank.ifsc} · {bank.verified ? 'Verified by penny drop' : 'Not verified'} · IMPS
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">TDS is deposited against your PAN and shows in your TDS statement and Form 26AS. You can claim it when you file your return.</p>
                  {acceptM.isError && !reauthOpen && !notice && <Alert variant="danger">{isApiError(acceptM.error) ? acceptM.error.message : 'Sale failed. Please try again.'}</Alert>}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setQuote(null);
                        setNotice(undefined);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      className="flex-1"
                      disabled={expired || !bank.verified}
                      loading={acceptM.isPending && !reauthOpen}
                      onClick={() => (reauthToken ? confirm(reauthToken, bank.id).catch(() => undefined) : setReauthOpen(true))}
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden /> Sell and send to bank
                    </Button>
                  </div>
                </div>
              )}
              <ReauthDialog
                open={reauthOpen}
                onOpenChange={setReauthOpen}
                purpose="sell"
                requirePassword={false}
                title="Confirm sale with 2FA"
                onConfirmed={(token) => confirm(token, bank.id)}
              />
            </CardContent>
          </Card>
        );
      }}
    </QueryState>
  );
}
