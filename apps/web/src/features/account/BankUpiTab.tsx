import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Landmark, Smartphone } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { EmptyState, LoadingRows, QueryState } from '@/components/ui/states';

const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

/** Bank accounts and UPI IDs in the user's own KYC name: the only accounts INR can move to or from. */
export function BankUpiTab() {
  const qc = useQueryClient();
  const banks = useQuery({ queryKey: qk.bankAccounts, queryFn: api.account.bankAccounts });
  const upis = useQuery({ queryKey: qk.upiIds, queryFn: api.account.upiIds });
  const [vpa, setVpa] = useState('');
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: api.account.addUpi,
    onSuccess: () => {
      setVpa('');
      void qc.invalidateQueries({ queryKey: qk.upiIds });
    },
    onError: (e) => setError(isApiError(e) ? e.message : 'Could not verify this UPI ID.'),
  });
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Landmark className="h-5 w-5" aria-hidden /> Bank account
          </CardTitle>
          <CardDescription>Verified by penny drop during KYC. INR deposits, withdrawals, Sell to bank and P2P payments use only this account.</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState query={banks} loading={<LoadingRows rows={1} />} isEmpty={(d) => !d.length} empty={<EmptyState title="No bank account yet" description="Add one in the bank step of KYC." action={<Button asChild><Link to="/kyc">Go to KYC</Link></Button>} />}>
            {(list) => (
              <ul className="divide-y">
                {list.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <p className="font-medium">
                        {b.bankName} ••••{b.accountLast4}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {b.holderName} · {b.ifsc}
                      </p>
                    </div>
                    {b.verified && (
                      <span className="inline-flex items-center gap-1 text-sm text-up">
                        <BadgeCheck className="h-4 w-4" aria-hidden /> Verified
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
          <p className="mt-3 text-xs text-muted-foreground">To change your bank account, contact support. We re-verify the new account in your name before it can be used.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" aria-hidden /> UPI IDs
          </CardTitle>
          <CardDescription>Used for P2P. We check that each UPI ID is registered in your KYC name. You can add up to 3.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <QueryState query={upis} loading={<LoadingRows rows={2} />} isEmpty={(d) => !d.length} empty={<p className="text-sm text-muted-foreground">No UPI IDs yet.</p>}>
            {(list) => (
              <ul className="divide-y" aria-label="Your UPI IDs">
                {list.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-2 py-2">
                    <div>
                      <p className="font-mono">{u.vpaMasked}</p>
                      <p className="text-sm text-muted-foreground">{u.holderName}</p>
                    </div>
                    {u.verified && (
                      <span className="inline-flex items-center gap-1 text-sm text-up">
                        <BadgeCheck className="h-4 w-4" aria-hidden /> Verified
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
          <form
            noValidate
            className="flex flex-col gap-2 sm:flex-row sm:items-start"
            onSubmit={(e) => {
              e.preventDefault();
              if (!VPA_RE.test(vpa.trim())) return setError('Enter a valid UPI ID, like name@bank.');
              setError(undefined);
              add.mutate({ vpa: vpa.trim() });
            }}
          >
            <Field id="upi-vpa" label="Add a UPI ID" error={error} className="flex-1">
              {(a) => <Input {...a} placeholder="yourname@okhdfc" autoComplete="off" autoCapitalize="none" spellCheck={false} value={vpa} onChange={(e) => setVpa(e.target.value)} />}
            </Field>
            <Button type="submit" className="sm:mt-6" loading={add.isPending}>
              Verify and add
            </Button>
          </form>
          {add.isSuccess && <Alert variant="success">UPI ID verified in your name and added.</Alert>}
        </CardContent>
      </Card>
    </>
  );
}
