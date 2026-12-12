import { useEffect, useState } from 'react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import type { SendOtpRequest } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const sixDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/** TOTP + email/SMS OTP inputs used to confirm withdrawals. */
export function TwoStepCodes({
  purpose,
  totp,
  otp,
  onTotp,
  onOtp,
  errors,
}: {
  purpose: SendOtpRequest['purpose'];
  totp: string;
  otp: string;
  onTotp: (v: string) => void;
  onOtp: (v: string) => void;
  errors: { totp?: string; otp?: string };
}) {
  const [sentTo, setSentTo] = useState<string>();
  const [cooldown, setCooldown] = useState(0);
  const [sendErr, setSendErr] = useState<string>();
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  const send = async () => {
    setSendErr(undefined);
    try {
      const r = await api.auth.sendOtp({ purpose, channel });
      setSentTo(r.sentTo);
      setCooldown(30);
    } catch (e) {
      setSendErr(isApiError(e) ? e.message : 'Could not send the code.');
    }
  };
  return (
    <div className="space-y-4">
      <Field id="sec-totp" label="Authenticator (2FA) code" error={errors.totp}>
        {(a) => <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="font-mono tracking-widest" value={totp} onChange={(e) => onTotp(sixDigits(e.target.value))} />}
      </Field>
      <Field id="sec-otp" label={channel === 'email' ? 'Email verification code' : 'SMS verification code'} error={errors.otp} hint={sentTo ? `Code sent to ${sentTo}. It expires in 5 minutes.` : undefined}>
        {(a) => (
          <div className="flex gap-2">
            <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="font-mono tracking-widest" value={otp} onChange={(e) => onOtp(sixDigits(e.target.value))} />
            <Button type="button" variant="outline" disabled={cooldown > 0} onClick={send} className="shrink-0">
              {cooldown > 0 ? `Resend in ${cooldown}s` : sentTo ? 'Resend' : 'Send code'}
            </Button>
          </div>
        )}
      </Field>
      <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setChannel((c) => (c === 'email' ? 'sms' : 'email'))}>
        Get the code by {channel === 'email' ? 'SMS' : 'email'} instead
      </button>
      {sendErr && <Alert variant="danger">{sendErr}</Alert>}
    </div>
  );
}

export function validateCodes(totp: string, otp: string) {
  const e: { totp?: string; otp?: string } = {};
  if (!/^\d{6}$/.test(totp)) e.totp = 'Enter the 6-digit code from your authenticator app.';
  if (!/^\d{6}$/.test(otp)) e.otp = 'Enter the 6-digit code we sent you.';
  return e;
}

/**
 * Re-authentication before sensitive actions (API key creation, whitelist changes,
 * account closure). Resolves with a short-lived reauth token held only in memory.
 */
export function ReauthDialog({
  open,
  onOpenChange,
  purpose,
  title = 'Confirm it’s you',
  onConfirmed,
  requirePassword = true,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  purpose: string;
  title?: string;
  onConfirmed: (token: string) => void | Promise<void>;
  requirePassword?: boolean;
}) {
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [errors, setErrors] = useState<{ password?: string; totp?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setPassword('');
      setTotp('');
      setErrors({});
    }
  }, [open]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (requirePassword && !password) errs.password = 'Enter your password.';
    if (!/^\d{6}$/.test(totp)) errs.totp = 'Enter the 6-digit authenticator code.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api.auth.reauth({ password: requirePassword ? password : undefined, totp, purpose });
      await onConfirmed(r.reauthToken);
      onOpenChange(false);
    } catch (err) {
      setErrors({ form: isApiError(err) ? err.message : 'Verification failed.' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>For your security, confirm your identity to continue.</DialogDescription>
        <form noValidate onSubmit={submit} className="mt-4 space-y-4">
          {requirePassword && (
            <Field id="reauth-pw" label="Password" error={errors.password}>
              {(a) => <Input {...a} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
          )}
          <Field id="reauth-totp" label="Authenticator code" error={errors.totp}>
            {(a) => <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="font-mono tracking-widest" value={totp} onChange={(e) => setTotp(sixDigits(e.target.value))} />}
          </Field>
          {errors.form && <Alert variant="danger">{errors.form}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Confirm
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
