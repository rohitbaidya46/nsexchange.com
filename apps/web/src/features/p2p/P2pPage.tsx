import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListOrdered, ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { P2pOffer, P2pPaymentMethod, P2pSide } from '@/api/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, LoadingRows, QueryState } from '@/components/ui/states';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { formatCrypto, formatINR } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useSession } from '@/features/auth/session';
import { KycGate } from '@/features/kyc/KycGate';
import { METHOD_LABEL, MerchantName, MerchantStats, MethodChips } from './common';

export default function P2pPage() {
  useDocumentMeta({
    title: 'P2P: buy and sell USDT with INR – NS Exchange',
    description: 'Buy or sell USDT with INR from verified merchants over UPI, IMPS or NEFT. Crypto is held in escrow until payment is confirmed.',
  });
  const [params, setParams] = useSearchParams();
  const side: P2pSide = params.get('side') === 'sell' ? 'sell' : 'buy';
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'' | P2pPaymentMethod>('');
  const { data: user } = useSession();
  const [picked, setPicked] = useState<P2pOffer | null>(null);
  const query = { side, amountInr: Number(amount) > 0 ? amount : undefined, method: method || undefined };
  const offers = useQuery({ queryKey: qk.p2pOffers(query), queryFn: () => api.p2p.offers(query), refetchInterval: 15_000 });

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">P2P: USDT with INR</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            Trade directly with verified merchants. The seller’s USDT is locked in escrow until the INR payment is confirmed. Payments go only between accounts in your own KYC name.
          </p>
        </div>
        {user && (
          <Button asChild variant="outline">
            <Link to="/p2p/orders">
              <ListOrdered className="h-4 w-4" aria-hidden /> My P2P orders
            </Link>
          </Button>
        )}
      </div>

      {user && <LimitsStrip />}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <Tabs value={side} onValueChange={(v) => setParams(v === 'sell' ? { side: 'sell' } : {}, { replace: true })}>
          <TabsList aria-label="Buy or sell">
            <TabsTrigger controls="p2p-offers" value="buy">
              Buy USDT
            </TabsTrigger>
            <TabsTrigger controls="p2p-offers" value="sell">
              Sell USDT
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="p2p-filter-amt">Amount (₹)</Label>
            <Input id="p2p-filter-amt" inputMode="decimal" placeholder="Any amount" className="w-40" value={amount} onChange={(e) => /^\d*$/.test(e.target.value) && setAmount(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="p2p-filter-method">Payment</Label>
            <Select id="p2p-filter-method" className="w-36" value={method} onChange={(e) => setMethod(e.target.value as '' | P2pPaymentMethod)}>
              <option value="">All methods</option>
              {(Object.keys(METHOD_LABEL) as P2pPaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABEL[m]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      <Card id="p2p-offers" role="tabpanel" aria-label={side === 'buy' ? 'Offers to buy USDT' : 'Offers to sell USDT'} className="mt-4 overflow-hidden">
        <QueryState
          query={offers}
          loading={<LoadingRows rows={5} className="p-4" />}
          isEmpty={(d) => d.length === 0}
          empty={<EmptyState title="No offers match" description="Try a different amount or payment method." />}
        >
          {(list) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <caption className="sr-only">{side === 'buy' ? 'Merchants selling USDT' : 'Merchants buying USDT'}</caption>
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">Merchant</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Price</th>
                    <th scope="col" className="px-4 py-2 font-medium">Limits · Available</th>
                    <th scope="col" className="px-4 py-2 font-medium">Payment</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((o) => (
                    <tr key={o.id} className="border-b last:border-0" data-testid={`offer-${o.id}`}>
                      <td className="px-4 py-3">
                        <MerchantName merchant={o.merchant} />
                        <div>
                          <MerchantStats merchant={o.merchant} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-base font-semibold tabular">{formatINR(o.price)}</td>
                      <td className="px-4 py-3 tabular">
                        <div>
                          {formatINR(o.minInr, 0)} – {formatINR(o.maxInr, 0)}
                        </div>
                        <div className="text-xs text-muted-foreground">{formatCrypto(o.availableQty, 'USDT')}</div>
                      </td>
                      <td className="px-4 py-3">
                        <MethodChips methods={o.paymentMethods} />
                        <div className="mt-1 text-xs text-muted-foreground">{o.paymentWindowMin} min to pay</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!o.merchant.online ? (
                          <span className="text-xs text-muted-foreground">Offline</span>
                        ) : user ? (
                          <Button size="sm" variant={side === 'buy' ? 'default' : 'outline'} onClick={() => setPicked(o)} aria-label={`${side === 'buy' ? 'Buy' : 'Sell'} USDT with ${o.merchant.name}`}>
                            {side === 'buy' ? 'Buy USDT' : 'Sell USDT'}
                          </Button>
                        ) : (
                          <Button size="sm" asChild>
                            <Link to={`/login?next=${encodeURIComponent('/p2p' + (side === 'sell' ? '?side=sell' : ''))}`}>Log in to trade</Link>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </QueryState>
      </Card>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          ['Escrow protects both sides', 'The seller’s USDT is locked before you pay, so it can’t be sold twice. It is released only when the seller confirms payment, or by our team in a dispute.'],
          ['Own accounts only', 'Pay from, and get paid into, a bank account or UPI ID in your own KYC name. Third-party payments are refunded and can lead to account restrictions.'],
          ['Fees and tax', 'Buying: a 0.20% fee comes out of the USDT you receive. Selling: no fee, and 1% TDS applies under Section 194S.'],
        ].map(([t, b]) => (
          <Card key={t} className="p-4">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden /> {t}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{b}</p>
          </Card>
        ))}
      </div>
      <RiskDisclaimer className="mt-6" compact />

      <Dialog open={!!picked} onOpenChange={(o) => !o && setPicked(null)}>
        <DialogContent>
          {picked && (
            <>
              <DialogTitle>
                {picked.side === 'buy' ? 'Buy' : 'Sell'} USDT {picked.side === 'buy' ? 'from' : 'to'} {picked.merchant.name}
              </DialogTitle>
              <DialogDescription>
                Price {formatINR(picked.price)} per USDT · {formatINR(picked.minInr, 0)} – {formatINR(picked.maxInr, 0)}
              </DialogDescription>
              <div className="mt-4">
                <KycGate action="trade P2P" compact>
                  <OrderForm offer={picked} initialAmount={amount} />
                </KycGate>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LimitsStrip() {
  const limits = useQuery({ queryKey: qk.p2pLimits, queryFn: api.p2p.limits });
  if (!limits.data) return null;
  const l = limits.data;
  const used = Number(l.usedTodayInr);
  const max = Number(l.dailyLimitInr);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border p-3 text-sm" data-testid="p2p-limits">
      <div className="min-w-[220px] flex-1">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Daily P2P limit used</span>
          <span className="tabular">
            {formatINR(used, 0)} / {formatINR(max, 0)}
          </span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-muted" role="progressbar" aria-label="Daily P2P limit used" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used}>
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
        </div>
      </div>
      <span className="text-muted-foreground">
        Per order: up to <span className="tabular text-foreground">{formatINR(l.perOrderMaxInr, 0)}</span>
      </span>
    </div>
  );
}

function OrderForm({ offer, initialAmount }: { offer: P2pOffer; initialAmount: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [amount, setAmount] = useState(initialAmount);
  const [pmId, setPmId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const banks = useQuery({ queryKey: qk.bankAccounts, queryFn: api.account.bankAccounts });
  const upis = useQuery({ queryKey: qk.upiIds, queryFn: api.account.upiIds });
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances, enabled: offer.side === 'sell' });
  const usdtAvail = Number(balances.data?.find((b) => b.asset === 'USDT')?.available ?? 0);

  const methods = [
    ...(banks.data ?? []).filter((b) => b.verified).map((b) => ({ id: b.id, kinds: ['imps', 'neft'] as P2pPaymentMethod[], label: `${b.bankName} ••••${b.accountLast4} (bank)` })),
    ...(upis.data ?? []).filter((u) => u.verified).map((u) => ({ id: u.id, kinds: ['upi'] as P2pPaymentMethod[], label: `${u.vpaMasked} (UPI)` })),
  ].filter((m) => m.kinds.some((k) => offer.paymentMethods.includes(k)));
  const selected = pmId || methods[0]?.id || '';

  const amt = Number(amount);
  const qty = amt > 0 ? amt / Number(offer.price) : 0;
  const fee = (qty * Number(offer.feePct)) / 100;
  const m = useMutation({
    mutationFn: api.p2p.createOrder,
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ['p2p'] });
      void qc.invalidateQueries({ queryKey: qk.balances });
      navigate(`/p2p/order/${o.id}`);
    },
    onError: (e) => isApiError(e) && e.fieldErrors && setErrors({ amount: e.fieldErrors.amountInr ?? '', method: e.fieldErrors.paymentMethodId ?? '' }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!(amt > 0)) errs.amount = 'Enter an amount in INR.';
    else if (amt < Number(offer.minInr) || amt > Number(offer.maxInr)) errs.amount = `Enter between ${formatINR(offer.minInr, 0)} and ${formatINR(offer.maxInr, 0)}.`;
    else if (offer.side === 'sell' && qty > usdtAvail) errs.amount = `You have ${formatCrypto(usdtAvail, 'USDT')} available.`;
    if (!selected) errs.method = 'Add a verified bank account or UPI ID first.';
    setErrors(errs);
    if (!Object.keys(errs).length) m.mutate({ offerId: offer.id, amountInr: amt.toFixed(2), paymentMethodId: selected });
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Field id="p2p-amt" label={offer.side === 'buy' ? 'I want to pay (₹)' : 'I want to receive (₹)'} error={errors.amount || undefined}>
        {(a) => <Input {...a} inputMode="decimal" value={amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setAmount(e.target.value)} />}
      </Field>
      <Field
        id="p2p-method"
        label={offer.side === 'buy' ? 'Pay from (your own account)' : 'Get paid into (your own account)'}
        error={errors.method || undefined}
        hint={
          <>
            Only accounts in your KYC name.{' '}
            <Link to="/account/bank-upi" className="text-primary underline">
              Add a UPI ID
            </Link>
          </>
        }
      >
        {(a) =>
          methods.length ? (
            <Select {...a} value={selected} onChange={(e) => setPmId(e.target.value)}>
              {methods.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Select>
          ) : (
            <p {...a} className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
              None of your verified accounts work with this merchant ({offer.paymentMethods.map((k) => METHOD_LABEL[k]).join(', ')}).
            </p>
          )
        }
      </Field>
      <dl className="space-y-1 rounded-md bg-muted/40 p-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{offer.side === 'buy' ? 'USDT bought' : 'USDT sold (moves to escrow)'}</dt>
          <dd className="tabular">{formatCrypto(qty, 'USDT')}</dd>
        </div>
        {offer.side === 'buy' ? (
          <>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Fee ({offer.feePct}%, from USDT received)</dt>
              <dd className="tabular">− {formatCrypto(fee, 'USDT')}</dd>
            </div>
            <div className="flex justify-between font-semibold">
              <dt>You receive</dt>
              <dd className="tabular">{formatCrypto(qty - fee, 'USDT')}</dd>
            </div>
          </>
        ) : (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">TDS (1%, Sec 194S)</dt>
            <dd className="tabular">{formatINR(amt * 0.01)}</dd>
          </div>
        )}
      </dl>
      {offer.terms && <p className="text-xs text-muted-foreground">Merchant terms: {offer.terms}</p>}
      {m.isError && !errors.amount && !errors.method && <Alert variant="danger">{isApiError(m.error) ? m.error.message : 'Could not open the order.'}</Alert>}
      <Button type="submit" className="w-full" loading={m.isPending}>
        {offer.side === 'buy' ? 'Open buy order' : 'Lock USDT and open sell order'}
      </Button>
    </form>
  );
}
