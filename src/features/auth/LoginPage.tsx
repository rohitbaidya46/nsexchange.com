import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { AuthCard, CodeStep, Divider, OAuthButtons } from './components';
import { fieldErrors, loginSchema } from './schemas';
import { useAuthFlow } from './useAuthFlow';

export default function LoginPage() {
  useDocumentMeta({ title: 'Log in – NS Exchange' });
  const [params] = useSearchParams();
  const next = params.get('next');
  const { challenge, advance, reset } = useAuthFlow(next);
  const [values, setValues] = useState({ identifier: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  if (challenge && (challenge.step === 'otp' || challenge.step === 'totp')) {
    return (
      <AuthCard title={challenge.step === 'otp' ? 'Verify it’s you' : 'Two-factor authentication'}>
        <CodeStep key={challenge.step} kind={challenge.step} challenge={challenge} onDone={advance} onBack={reset} />
      </AuthCard>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(undefined);
    const r = loginSchema.safeParse(values);
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    setBusy(true);
    try {
      advance(await api.auth.login(r.data));
    } catch (err) {
      setFormError(isApiError(err) ? err.message : 'Login failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Log in"
      subtitle="Welcome back to NS Exchange."
      footer={
        <>
          New here?{' '}
          <Link to="/signup" className="font-medium text-primary underline">
            Create an account
          </Link>
        </>
      }
    >
      {params.get('reason') === 'timeout' && (
        <Alert variant="warning" className="mb-4">
          You were logged out after a period of inactivity.
        </Alert>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="login-id" label="Email or mobile number" error={errors.identifier}>
          {(a) => <Input {...a} autoComplete="username" value={values.identifier} onChange={(e) => setValues((v) => ({ ...v, identifier: e.target.value }))} />}
        </Field>
        <Field id="login-pw" label="Password" error={errors.password}>
          {(a) => (
            <div className="relative">
              <Input {...a} type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-10" value={values.password} onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))} />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}
        </Field>
        {formError && <Alert variant="danger">{formError}</Alert>}
        <Button type="submit" className="w-full" loading={busy}>
          Log in
        </Button>
        <p className="text-center text-sm">
          <Link to="/support/reset-password" className="text-muted-foreground underline">
            Forgot password?
          </Link>
        </p>
      </form>
      <Divider />
      <OAuthButtons next={next ?? undefined} />
    </AuthCard>
  );
}
