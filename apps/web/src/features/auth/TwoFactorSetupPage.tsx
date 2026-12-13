import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { User } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, Skeleton } from '@/components/ui/misc';
import { CopyButton } from '@/components/ui/copy-button';
import { ErrorState } from '@/components/ui/states';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { AuthCard } from './components';
import { otpSchema } from './schemas';
import { CheckRow } from './SignupPage';

export default function TwoFactorSetupPage() {
  useDocumentMeta({ title: 'Set up 2FA – NS Exchange' });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const loc = useLocation();
  const setup = useQuery({ queryKey: ['totp-setup'], queryFn: api.auth.totpSetup, staleTime: Infinity, gcTime: 0 });
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const enable = useMutation({
    mutationFn: (c: string) => api.auth.totpEnable(c),
    onError: (e) => setError(isApiError(e) ? e.message : 'Could not verify the code.'),
  });
  const flash = (loc.state as { flash?: string } | null)?.flash;

  if (enable.data) {
    return (
      <AuthCard title="Save your backup codes" subtitle="Each code works once if you lose access to your authenticator app.">
        <ul className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-4 font-mono text-sm" aria-label="Backup codes">
          {enable.data.backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <CopyButton value={enable.data.backupCodes.join('\n')} label="Copy codes" />
        </div>
        <Alert variant="warning" className="mt-4">
          Store these offline. We will never ask you for them, and support cannot see them.
        </Alert>
        <div className="mt-4">
          <CheckRow id="saved-codes" checked={saved} onChange={setSaved}>
            I have saved my backup codes somewhere safe.
          </CheckRow>
        </div>
        <Button
          className="mt-4 w-full"
          disabled={!saved}
          onClick={() => {
            qc.setQueryData<User | null>(qk.me, (u) => (u ? { ...u, twoFactorEnabled: true } : u));
            const me = qc.getQueryData<User>(qk.me);
            navigate(me && me.kycStatus !== 'approved' ? '/kyc' : '/markets', { replace: true });
          }}
        >
          Continue
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Set up two-factor authentication" subtitle="2FA with an authenticator app is required on every NS Exchange account.">
      {flash && (
        <Alert variant="info" className="mb-4">
          {flash}
        </Alert>
      )}
      {setup.isError ? (
        <ErrorState error={setup.error} onRetry={() => setup.refetch()} />
      ) : (
        <ol className="space-y-5 text-sm">
          <li>
            <p className="font-semibold">1. Scan this QR code</p>
            <p className="text-muted-foreground">Use Google Authenticator, Microsoft Authenticator, Authy or a similar app.</p>
            <div className="mt-3 flex justify-center">
              {setup.data ? (
                <div className="rounded-lg bg-white p-3">
                  <QRCodeSVG value={setup.data.otpauthUrl} size={176} level="M" title="Authenticator QR code" />
                </div>
              ) : (
                <Skeleton className="h-[200px] w-[200px]" />
              )}
            </div>
          </li>
          <li>
            <p className="font-semibold">2. Or enter this key manually</p>
            {setup.data ? (
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 break-all rounded bg-muted px-2 py-1.5 font-mono">{setup.data.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
                <CopyButton value={setup.data.secret} />
              </div>
            ) : (
              <Skeleton className="mt-2 h-9 w-full" />
            )}
          </li>
          <li>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                const r = otpSchema.safeParse(code);
                if (!r.success) return setError(r.error.issues[0].message);
                setError(undefined);
                enable.mutate(code);
              }}
              className="space-y-3"
            >
              <p className="font-semibold">3. Enter the 6-digit code from the app</p>
              <Field id="totp-code" label="Authenticator code" error={error}>
                {(a) => (
                  <Input
                    {...a}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="text-center font-mono text-xl tracking-[0.5em]"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                )}
              </Field>
              <Button type="submit" className="w-full" loading={enable.isPending} disabled={!setup.data}>
                <ShieldCheck className="h-4 w-4" aria-hidden /> Turn on 2FA
              </Button>
            </form>
          </li>
        </ol>
      )}
    </AuthCard>
  );
}
