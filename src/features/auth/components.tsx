import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import type { AuthChallenge, OAuthProvider } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { otpSchema } from './schemas';

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="container flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md space-y-4">
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </Card>
        {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden>
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.6-1-2.6-4.1zM13.9 5c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" />
    </svg>
  );
}

export function OAuthButtons({ next }: { next?: string }) {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const start = async (provider: OAuthProvider) => {
    setBusy(provider);
    setError(null);
    try {
      const { redirectUrl } = await api.auth.oauthStart(provider, `${window.location.origin}/auth/callback/${provider}${next ? `?next=${encodeURIComponent(next)}` : ''}`);
      window.location.assign(redirectUrl);
    } catch {
      setError('Could not start sign-in. Please try again.');
      setBusy(null);
    }
  };
  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" className="w-full" loading={busy === 'google'} onClick={() => start('google')}>
        {busy !== 'google' && <GoogleIcon />} Continue with Google
      </Button>
      <Button type="button" variant="outline" className="w-full" loading={busy === 'apple'} onClick={() => start('apple')}>
        {busy !== 'apple' && <AppleIcon />} Sign in with Apple
      </Button>
      {error && <Alert variant="danger">{error}</Alert>}
    </div>
  );
}

export function Divider({ label = 'or' }: { label?: string }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs uppercase text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/** One-time-code input step used for OTP (email/SMS) and TOTP (authenticator). */
export function CodeStep({
  kind,
  challenge,
  onDone,
  onBack,
}: {
  kind: 'otp' | 'totp';
  challenge: AuthChallenge;
  onDone: (next: AuthChallenge) => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState(challenge.otpSentTo);
  const [cooldown, setCooldown] = useState(30);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), [kind]);
  useEffect(() => {
    if (kind !== 'otp' || cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown, kind]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = otpSchema.safeParse(code);
    if (!r.success) return setError(r.error.issues[0].message);
    setBusy(true);
    setError(undefined);
    try {
      const fn = kind === 'otp' ? api.auth.verifyOtp : api.auth.verifyTotp;
      onDone(await fn({ challengeId: challenge.challengeId!, code }));
    } catch (err) {
      setError(isApiError(err) ? err.message : 'Verification failed. Try again.');
      setCode('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {challenge.newDevice && kind === 'otp' && (
        <Alert variant="info" title="New device or browser">
          For your security we've sent a code and a new-login alert. If this wasn't you, change your password immediately.
        </Alert>
      )}
      <p className="text-sm text-muted-foreground">
        {kind === 'otp' ? <>Enter the 6-digit code we sent to <strong className="text-foreground">{sentTo}</strong>.</> : 'Enter the 6-digit code from your authenticator app.'}
      </p>
      <Field id={`code-${kind}`} label={kind === 'otp' ? 'Verification code' : 'Authenticator code'} error={error}>
        {(a) => (
          <Input
            {...a}
            ref={inputRef}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            className="text-center font-mono text-xl tracking-[0.5em]"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              setError(undefined);
            }}
          />
        )}
      </Field>
      <Button type="submit" className="w-full" loading={busy}>
        Verify
      </Button>
      <div className="flex items-center justify-between text-sm">
        <Button type="button" variant="link" onClick={onBack}>
          Back
        </Button>
        {kind === 'otp' && (
          <Button
            type="button"
            variant="link"
            disabled={cooldown > 0}
            onClick={async () => {
              try {
                const r = await api.auth.resendOtp(challenge.challengeId!);
                setSentTo(r.otpSentTo);
                setCooldown(30);
              } catch {
                setError('Could not resend the code.');
              }
            }}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </Button>
        )}
      </div>
    </form>
  );
}

export function LegalConsentLinks() {
  return (
    <>
      <Link to="/legal/terms" className="underline" target="_blank">
        Terms of Use
      </Link>{' '}
      and{' '}
      <Link to="/legal/privacy" className="underline" target="_blank">
        Privacy Policy
      </Link>
    </>
  );
}
