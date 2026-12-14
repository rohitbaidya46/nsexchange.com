import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import type { KycState } from '@/api/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/misc';
import { ErrorState, LoadingRows } from '@/components/ui/states';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { formatIstDate } from '@/lib/ist';
import { cn } from '@/lib/cn';
import { BankStep, LocationStep, PanStep, ProfileStep, ReviewStep, SecondIdStep, SelfieStep } from './steps';

const STEPS = [
  { key: 'pan', label: 'PAN' },
  { key: 'secondId', label: 'Second ID' },
  { key: 'selfie', label: 'Selfie' },
  { key: 'location', label: 'Location' },
  { key: 'profile', label: 'Profile' },
  { key: 'bank', label: 'Bank' },
] as const;

export default function KycPage() {
  useDocumentMeta({ title: 'Verify your identity – NS Exchange' });
  const q = useQuery({ queryKey: qk.kyc, queryFn: api.kyc.state });
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const digilockerHandled = useRef(false);
  const [restart, setRestart] = useState(false);

  // Returning from DigiLocker with an auth code.
  useEffect(() => {
    const code = params.get('digilocker');
    if (!code || digilockerHandled.current) return;
    digilockerHandled.current = true;
    api.kyc
      .digilockerComplete(code)
      .then((s) => qc.setQueryData(qk.kyc, s))
      .finally(() => setParams({}, { replace: true }));
  }, [params, qc, setParams]);

  return (
    <div className="container max-w-3xl py-8">
      <h1 className="text-3xl font-bold">Identity verification (KYC)</h1>
      <p className="mt-1 text-muted-foreground">Deposits, trading and withdrawals unlock once your KYC is approved. It takes about 5 minutes.</p>
      <div className="mt-6">
        {q.isLoading ? (
          <LoadingRows rows={6} />
        ) : q.isError || !q.data ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : ['pending', 'approved', 'rejected', 're_kyc_due'].includes(q.data.status) && !restart ? (
          <KycStatusScreen kyc={q.data} onRestart={() => setRestart(true)} />
        ) : (
          <Wizard kyc={q.data} />
        )}
      </div>
    </div>
  );
}

function Wizard({ kyc }: { kyc: KycState }) {
  const currentIdx = STEPS.findIndex((s) => !kyc.steps[s.key]);
  const current = currentIdx === -1 ? 'review' : STEPS[currentIdx].key;
  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-7" aria-label="KYC progress">
        {[...STEPS, { key: 'review', label: 'Review' } as const].map((s, i) => {
          const done = s.key !== 'review' && kyc.steps[s.key];
          const active = s.key === current;
          return (
            <li key={s.key} aria-current={active ? 'step' : undefined} className={cn('flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs', active && 'border-primary bg-primary/10 font-semibold', done && 'text-muted-foreground')}>
              <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px]', done && 'border-up bg-up text-background')}>
                {done ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
              </span>
              {s.label}
              {done && <span className="sr-only">(completed)</span>}
            </li>
          );
        })}
      </ol>
      <Card className="p-5 sm:p-6">
        {current === 'pan' && <PanStep />}
        {current === 'secondId' && <SecondIdStep />}
        {current === 'selfie' && <SelfieStep />}
        {current === 'location' && <LocationStep />}
        {current === 'profile' && <ProfileStep />}
        {current === 'bank' && <BankStep />}
        {current === 'review' && <ReviewStep kyc={kyc} />}
      </Card>
    </div>
  );
}

export function KycStatusScreen({ kyc, onRestart }: { kyc: KycState; onRestart: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mockSet = async (status: string) => {
    const r = await fetch(`/api/_mock/kyc/${status}`, { method: 'POST' });
    qc.setQueryData(qk.kyc, await r.json());
    void qc.invalidateQueries({ queryKey: qk.me });
  };
  const devTools = import.meta.env.VITE_ENABLE_MOCKS === 'true' && (
    <div className="mt-6 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
      <p className="mb-2 font-semibold">Mock mode: simulate a review outcome</p>
      <div className="flex flex-wrap gap-2">
        {['approved', 'rejected', 're_kyc_due', 'pending'].map((s) => (
          <Button key={s} size="sm" variant="outline" onClick={() => mockSet(s)}>
            {s}
          </Button>
        ))}
      </div>
    </div>
  );

  if (kyc.status === 'pending') {
    return (
      <Card className="p-6 text-center">
        <Clock className="mx-auto h-12 w-12 text-warning" aria-hidden />
        <h2 className="mt-3 text-2xl font-bold">Verification in progress</h2>
        <p className="mt-2 text-muted-foreground">We're reviewing your documents. Most reviews finish within 24 hours; we'll email and SMS you when it's done.</p>
        {kyc.submittedAt && <p className="mt-1 text-sm text-muted-foreground">Submitted {formatIstDate(Date.parse(kyc.submittedAt))}</p>}
        {devTools}
      </Card>
    );
  }
  if (kyc.status === 'approved') {
    return (
      <Card className="p-6 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-up" aria-hidden />
        <h2 className="mt-3 text-2xl font-bold">You're verified</h2>
        <p className="mt-2 text-muted-foreground">Deposits, trading and withdrawals are now unlocked.</p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Button onClick={() => navigate('/wallet/deposit/INR')}>Deposit INR</Button>
          <Button variant="outline" onClick={() => navigate('/markets')}>
            Explore markets
          </Button>
        </div>
        {devTools}
      </Card>
    );
  }
  if (kyc.status === 'rejected') {
    return (
      <Card className="p-6">
        <XCircle className="h-12 w-12 text-destructive" aria-hidden />
        <h2 className="mt-3 text-2xl font-bold">We couldn't verify your identity</h2>
        <Alert variant="danger" title="Reason" className="mt-4">
          {kyc.rejectionReason ?? 'Your documents could not be verified.'}
        </Alert>
        <p className="mt-4 text-sm text-muted-foreground">
          Fix the issue above and resubmit. If you think this is a mistake,{' '}
          <Link to="/contact" className="underline">
            contact support
          </Link>
          .
        </p>
        <Button className="mt-4" onClick={onRestart}>
          Resubmit KYC
        </Button>
        {devTools}
      </Card>
    );
  }
  return (
    <Card className="p-6">
      <ShieldAlert className="h-12 w-12 text-warning" aria-hidden />
      <h2 className="mt-3 text-2xl font-bold">Re-KYC due</h2>
      <p className="mt-2 text-muted-foreground">
        As required by law, we periodically re-verify customer details.
        {kyc.reKycDueAt && <> Please update your KYC by <strong className="text-foreground">{formatIstDate(Date.parse(kyc.reKycDueAt))}</strong> to avoid restrictions on your account.</>}
      </p>
      <Button className="mt-4" onClick={onRestart}>
        Start re-KYC
      </Button>
      {devTools}
    </Card>
  );
}
