import { useState } from 'react';
import { z } from 'zod';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { Logo } from '@/components/layout/Logo';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { AuthCard, CodeStep } from './components';
import { fieldErrors } from './schemas';
import { useAuthFlow } from './useAuthFlow';

const schema = z.object({
  email: z.string().trim().email('Enter the email your invite was sent to.').transform((v) => v.toLowerCase()),
  inviteCode: z.string().trim().min(4, 'Enter your invite code.').max(64),
});

/** Hidden closed-beta entrance. Not linked anywhere; noindex via meta and X-Robots-Tag. */
export default function BetaLoginPage() {
  useDocumentMeta({ title: 'Closed beta – NS Exchange', noindex: true });
  const { challenge, advance, reset } = useAuthFlow('/markets');
  const [v, setV] = useState({ email: '', inviteCode: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  return (
    <div className="min-h-screen">
      <header className="container flex h-16 items-center">
        <Logo />
      </header>
      {challenge && (challenge.step === 'otp' || challenge.step === 'totp') ? (
        <AuthCard title="Verify it’s you">
          <CodeStep key={challenge.step} kind={challenge.step} challenge={challenge} onDone={advance} onBack={reset} />
        </AuthCard>
      ) : (
        <AuthCard title="Closed beta access" subtitle="For invited testers only. Your invite code is personal and tied to your email.">
          <form
            noValidate
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setFormError(undefined);
              const r = schema.safeParse(v);
              if (!r.success) return setErrors(fieldErrors(r.error));
              setErrors({});
              setBusy(true);
              try {
                advance(await api.auth.betaLogin(r.data));
              } catch (err) {
                setFormError(isApiError(err) ? err.message : 'Could not verify your invite.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field id="beta-email" label="Email" error={errors.email}>
              {(a) => <Input {...a} type="email" autoComplete="email" value={v.email} onChange={(e) => setV((s) => ({ ...s, email: e.target.value }))} />}
            </Field>
            <Field id="beta-code" label="Invite code" error={errors.inviteCode}>
              {(a) => <Input {...a} autoComplete="off" className="font-mono uppercase" value={v.inviteCode} onChange={(e) => setV((s) => ({ ...s, inviteCode: e.target.value }))} />}
            </Field>
            {formError && <Alert variant="danger">{formError}</Alert>}
            <Button type="submit" className="w-full" loading={busy}>
              Continue
            </Button>
          </form>
        </AuthCard>
      )}
    </div>
  );
}
