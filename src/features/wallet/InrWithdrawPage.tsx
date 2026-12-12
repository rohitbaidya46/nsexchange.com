import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { QueryState, LoadingRows } from '@/components/ui/states';
import { formatINR, floorTo } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { KycGate } from '@/features/kyc/KycGate';
import { TwoStepCodes, validateCodes } from '@/features/auth/SecurityPrompts';
import { DetailRow, WalletPageShell } from './common';

export default function InrWithdrawPage() {
  useDocumentMeta({ title: 'Withdraw INR – NS Exchange' });
  return (
    <WalletPageShell title="Withdraw INR" description="Withdrawals go only to your verified bank account.">
      <KycGate action="withdraw INR">
        <Content />
      </KycGate>
    </WalletPageShell>
  );
}

function Content() {
  const qc = useQueryClient();
  const info = useQuery({ queryKey: qk.inrWithdraw, queryFn: api.wallet.inrWithdrawInfo });
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances });
  const available = Number(balances.data?.find((b) => b.asset === 'INR')?.available ?? 0);
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [totp, setTotp] = useState('');
  const [otp, setOtp] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: api.wallet.withdrawInr,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.balances });
      void qc.invalidateQueries({ queryKey: ['history'] });
    },
  });

  if (m.isSuccess) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-up" aria-hidden />
        <h2 className="mt-3 text-xl font-bold">Withdrawal requested</h2>
        <p className="mt-2 text-muted-foreground">
          {formatINR(m.data.amount)} is on its way to {m.data.destination}. {info.data?.processingTime}
        </p>
        <Button asChild className="mt-4">
          <Link to="/history/withdrawals">View status</Link>
        </Button>
      </Card>
    );
  }

  return (
    <QueryState query={info} loading={<LoadingRows rows={5} />}>
      {(d) => {
        const fee = Number(d.fee);
        const amt = Number(amount);
        const receive = Math.max(0, amt - fee);
        const validateAmount = () => {
          const e: Record<string, string> = {};
          if (!(amt > 0)) e.amount = 'Enter an amount.';
          else if (amt < Number(d.minAmount)) e.amount = `Minimum withdrawal is ${formatINR(d.minAmount)}.`;
          else if (amt > available) e.amount = 'Amount is more than your available INR balance.';
          else if (amt > Number(d.maxDaily)) e.amount = `Daily limit is ${formatINR(d.maxDaily)}.`;
          return e;
        };
        return (
          <Card>
            <CardContent className="space-y-5 pt-5">
              <dl>
                <DetailRow label="To bank account">
                  {d.bank.bankName} ••••{d.bank.accountLast4} ({d.bank.ifsc})
                </DetailRow>
                <DetailRow label="Account holder">{d.bank.holderName}</DetailRow>
                <DetailRow label="Withdrawal fee">{formatINR(fee)}</DetailRow>
                <DetailRow label="Processing time">{d.processingTime}</DetailRow>
              </dl>
              {step === 'form' ? (
                <form
                  noValidate
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const errs = validateAmount();
                    setErrors(errs);
                    if (!Object.keys(errs).length) setStep('confirm');
                  }}
                >
                  <Field id="wd-amt" label="Amount (₹)" error={errors.amount} hint={`Available: ${formatINR(available)} · Minimum ${formatINR(d.minAmount)}`}>
                    {(a) => (
                      <div className="flex gap-2">
                        <Input {...a} inputMode="decimal" value={amount} onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setAmount(e.target.value)} />
                        <Button type="button" variant="outline" onClick={() => setAmount(floorTo(Math.min(available, Number(d.maxDaily)), 2).toFixed(2))}>
                          Max
                        </Button>
                      </div>
                    )}
                  </Field>
                  <p className="text-sm">
                    You'll receive <strong className="tabular">{formatINR(receive)}</strong> after the {formatINR(fee)} fee.
                  </p>
                  <Button type="submit">Continue</Button>
                </form>
              ) : (
                <form
                  noValidate
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const errs = validateCodes(totp, otp);
                    setErrors(errs);
                    if (!Object.keys(errs).length) m.mutate({ amount: amt.toFixed(2), bankAccountId: d.bank.id, totp, otp });
                  }}
                >
                  <Alert variant="info">
                    Withdraw {formatINR(amt)} → receive {formatINR(receive)} in {d.bank.bankName} ••••{d.bank.accountLast4}.
                  </Alert>
                  <TwoStepCodes purpose="inr_withdrawal" totp={totp} otp={otp} onTotp={setTotp} onOtp={setOtp} errors={errors} />
                  {m.isError && <Alert variant="danger">{isApiError(m.error) ? m.error.message : 'Withdrawal failed.'}</Alert>}
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep('form')}>
                      Back
                    </Button>
                    <Button type="submit" loading={m.isPending}>
                      Confirm withdrawal
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        );
      }}
    </QueryState>
  );
}
