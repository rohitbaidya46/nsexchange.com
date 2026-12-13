import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/misc';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { cn } from '@/lib/cn';
import { AuthCard, CodeStep, Divider, LegalConsentLinks, OAuthButtons } from './components';
import { fieldErrors, passwordRules, signupSchema } from './schemas';
import { useAuthFlow } from './useAuthFlow';

export default function SignupPage() {
  useDocumentMeta({ title: 'Create account – NS Exchange' });
  const { challenge, advance, reset } = useAuthFlow('/kyc');
  const [v, setV] = useState({ identifier: '', password: '', confirmPassword: '', acceptTerms: false, acceptRisk: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (challenge && (challenge.step === 'otp' || challenge.step === 'totp')) {
    return (
      <AuthCard title="Verify your account">
        <CodeStep key={challenge.step} kind={challenge.step} challenge={challenge} onDone={advance} onBack={reset} />
      </AuthCard>
    );
  }

  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    setV((s) => ({ ...s, [k]: val }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(undefined);
    const r = signupSchema.safeParse(v);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setBusy(true);
    try {
      advance(await api.auth.signup({ identifier: r.data.identifier, password: r.data.password, acceptTerms: true, acceptRisk: true }));
    } catch (err) {
      setFormError(isApiError(err) ? err.message : 'Sign-up failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Sign up with your email or Indian mobile number."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="su-id" label="Email or mobile number" error={errors.identifier} hint="We'll send a one-time code to verify it.">
          {(a) => <Input {...a} autoComplete="username" value={v.identifier} onChange={(e) => set('identifier', e.target.value)} />}
        </Field>
        <Field id="su-pw" label="Password" error={errors.password}>
          {(a) => <Input {...a} type="password" autoComplete="new-password" value={v.password} onChange={(e) => set('password', e.target.value)} />}
        </Field>
        <ul className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2" aria-label="Password requirements">
          {passwordRules.map((r) => {
            const ok = r.test(v.password);
            return (
              <li key={r.label} className={cn('flex items-center gap-1.5', ok ? 'text-up' : 'text-muted-foreground')}>
                {ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
                {r.label}
                <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
              </li>
            );
          })}
        </ul>
        <Field id="su-pw2" label="Confirm password" error={errors.confirmPassword}>
          {(a) => <Input {...a} type="password" autoComplete="new-password" value={v.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} />}
        </Field>
        <CheckRow id="su-terms" checked={v.acceptTerms} onChange={(c) => set('acceptTerms', c)} error={errors.acceptTerms}>
          I am 18 or older, an Indian resident, and I accept the <LegalConsentLinks />.
        </CheckRow>
        <CheckRow id="su-risk" checked={v.acceptRisk} onChange={(c) => set('acceptRisk', c)} error={errors.acceptRisk}>
          I have read the{' '}
          <Link to="/legal/risk-disclosure" className="underline" target="_blank">
            Risk Disclosure
          </Link>{' '}
          and understand I could lose all the money I put into crypto.
        </CheckRow>
        <RiskDisclaimer />
        {formError && <Alert variant="danger">{formError}</Alert>}
        <Button type="submit" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
      <Divider />
      <OAuthButtons next="/kyc" />
    </AuthCard>
  );
}

export function CheckRow({ id, checked, onChange, error, disabled, children }: { id: string; checked: boolean; onChange: (c: boolean) => void; error?: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="flex items-start gap-3">
        <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(c) => onChange(c === true)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
        <Label htmlFor={id} className="text-sm font-normal leading-snug">
          {children}
        </Label>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="pl-8 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
