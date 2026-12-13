import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { CopyButton } from '@/components/ui/copy-button';
import { QueryState, EmptyState, LoadingRows } from '@/components/ui/states';
import { formatINR } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { maskLast4 } from '@/lib/mask';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { KycGate } from '@/features/kyc/KycGate';
import { DetailRow, TxStatusBadge, WalletPageShell } from './common';

/** IMPS UTR is 12 digits; NEFT/RTGS references are 16–22 alphanumerics. */
export const UTR_RE = /^(?:\d{12}|[A-Z0-9]{16,22})$/;

export default function InrDepositPage() {
  useDocumentMeta({ title: 'Deposit INR – NS Exchange' });
  return (
    <WalletPageShell title="Deposit INR" description="Transfer from your verified bank account to your personal NS Exchange account by IMPS, NEFT or RTGS.">
      <KycGate action="deposit INR">
        <InrDepositContent />
      </KycGate>
    </WalletPageShell>
  );
}

function InrDepositContent() {
  const details = useQuery({ queryKey: qk.inrDeposit, queryFn: api.wallet.inrDepositDetails });
  const [reveal, setReveal] = useState(false);
  return (
    <>
      <Alert variant="warning" title="Deposit only from your own verified bank account">
        Third-party deposits are refunded. Deposits from any account other than {details.data ? `${details.data.linkedBank.bankName} ••••${details.data.linkedBank.accountLast4}` : 'your verified account'} will be returned to the source, which can take up to 7 bank working days.
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>Your virtual account</CardTitle>
        </CardHeader>
        <CardContent>
          <QueryState query={details} loading={<LoadingRows rows={5} />}>
            {(d) => (
              <dl>
                <DetailRow label="Beneficiary name">
                  {d.beneficiaryName} <CopyButton value={d.beneficiaryName} />
                </DetailRow>
                <DetailRow label="Account number">
                  <span className="font-mono">{reveal ? d.virtualAccountNumber : maskLast4(d.virtualAccountNumber)}</span>
                  <Button size="sm" variant="ghost" onClick={() => setReveal((r) => !r)} aria-label={reveal ? 'Hide account number' : 'Show account number'}>
                    {reveal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <CopyButton value={d.virtualAccountNumber} />
                </DetailRow>
                <DetailRow label="IFSC">
                  <span className="font-mono">{d.ifsc}</span> <CopyButton value={d.ifsc} />
                </DetailRow>
                <DetailRow label="Bank">{d.bankName}</DetailRow>
                <DetailRow label="Transfer modes">{d.modes.join(' · ')}</DetailRow>
                <DetailRow label="Minimum deposit">{formatINR(d.minDeposit)}</DetailRow>
                <DetailRow label="Send from">
                  {d.linkedBank.bankName} ••••{d.linkedBank.accountLast4}
                </DetailRow>
              </dl>
            )}
          </QueryState>
        </CardContent>
      </Card>
      <UtrForm minDeposit={Number(details.data?.minDeposit ?? 100)} />
      <RecentInrDeposits />
    </>
  );
}

function UtrForm({ minDeposit }: { minDeposit: number }) {
  const qc = useQueryClient();
  const [utr, setUtr] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: api.wallet.reportInrDeposit,
    onSuccess: () => {
      setUtr('');
      setAmount('');
      void qc.invalidateQueries({ queryKey: ['history', 'deposits'] });
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Already paid? Add the UTR</CardTitle>
        <p className="text-sm text-muted-foreground">The UTR/reference number is on your bank's payment confirmation. Adding it helps us credit you faster.</p>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-start"
          onSubmit={(e) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            const u = utr.trim().toUpperCase();
            if (!UTR_RE.test(u)) errs.utr = 'Enter a valid UTR: 12 digits for IMPS, or 16–22 characters for NEFT/RTGS.';
            const a = Number(amount);
            if (!(a >= minDeposit)) errs.amount = `Minimum is ${formatINR(minDeposit)}.`;
            setErrors(errs);
            if (!Object.keys(errs).length) m.mutate({ utr: u, amount: a.toFixed(2) });
          }}
        >
          <Field id="utr" label="UTR / reference number" error={errors.utr}>
            {(a) => <Input {...a} autoComplete="off" className="font-mono uppercase" maxLength={22} value={utr} onChange={(e) => setUtr(e.target.value.replace(/\s/g, ''))} />}
          </Field>
          <Field id="dep-amt" label="Amount (₹)" error={errors.amount}>
            {(a) => <Input {...a} inputMode="decimal" value={amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setAmount(e.target.value)} />}
          </Field>
          <Button type="submit" className="sm:mt-6" loading={m.isPending}>
            Submit
          </Button>
        </form>
        {m.isSuccess && <Alert variant="success" className="mt-4">Thanks. We'll credit {formatINR(m.data.amount)} once your bank transfer arrives, usually within minutes for IMPS.</Alert>}
        {m.isError && <Alert variant="danger" className="mt-4">{isApiError(m.error) ? m.error.message : 'Could not submit the UTR.'}</Alert>}
      </CardContent>
    </Card>
  );
}

function RecentInrDeposits() {
  const q = useQuery({ queryKey: qk.history('deposits', {}), queryFn: () => api.history.deposits({}) });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent INR deposits</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryState query={q} isEmpty={(d) => !d.items.some((x) => x.asset === 'INR')} empty={<EmptyState title="No INR deposits yet" />}>
          {(d) => (
            <ul className="divide-y text-sm">
              {d.items
                .filter((x) => x.asset === 'INR')
                .slice(0, 5)
                .map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-medium tabular">{formatINR(x.amount)}</span>
                      <span className="block font-mono text-xs text-muted-foreground">UTR {x.reference}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs text-muted-foreground">
                      {formatIstDateTime(x.createdAt)} <TxStatusBadge status={x.status} />
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}
