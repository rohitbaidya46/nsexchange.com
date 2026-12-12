import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CheckCircle2, Share2 } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import type { WaitlistResponse } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyButton } from '@/components/ui/copy-button';
import { Alert } from '@/components/ui/misc';
import { createRateLimiter, type RateLimiter } from '@/lib/rateLimit';
import { joinedFlag } from '@/lib/storage';
import { env } from '@/config/env';
import { validateWaitlist, type WaitlistErrors, type WaitlistInput } from './waitlistSchema';

/** 3 submissions per 10 minutes, at least 3 s apart (client courtesy limit only). */
export const waitlistLimiter: RateLimiter = createRateLimiter({ max: 3, windowMs: 10 * 60_000, minIntervalMs: 3_000 });
/** Humans take longer than this to fill the form; faster submits are treated as bots. */
const MIN_FILL_MS = 1_500;

function readReferrer(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const ref = new URLSearchParams(window.location.search).get('ref');
  return ref && /^[A-Za-z0-9_-]{4,32}$/.test(ref) ? ref : undefined;
}

export function WaitlistForm({ limiter = waitlistLimiter }: { limiter?: RateLimiter }) {
  const { t } = useTranslation();
  const [values, setValues] = useState<{ name: string; email: string; mobile: string; consent: boolean }>({
    name: '',
    email: '',
    mobile: '',
    consent: false,
  });
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<WaitlistErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<WaitlistResponse | null>(null);
  const [alreadyJoined, setAlreadyJoined] = useState(() => joinedFlag.get());
  const mountedAt = useRef(Date.now());
  const refs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    mobile: useRef<HTMLInputElement>(null),
    consent: useRef<HTMLButtonElement>(null),
  };

  const set = <K extends keyof typeof values>(k: K, v: (typeof values)[K]) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const input: WaitlistInput = {
      name: values.name,
      email: values.email,
      mobile: values.mobile || undefined,
      consent: values.consent as true,
    };
    const v = validateWaitlist(input);
    if (!v.ok) {
      setErrors(v.errors);
      const first = (['name', 'email', 'mobile', 'consent'] as const).find((k) => v.errors[k]);
      if (first) refs[first].current?.focus();
      return;
    }
    setErrors({});

    const wait = limiter.attempt();
    if (wait > 0) {
      setFormError(t('waitlist.errors.rateLimited', { seconds: Math.ceil(wait / 1000) }));
      return;
    }

    // Honeypot or inhumanly fast submit: pretend success, send nothing.
    if (honeypot || Date.now() - mountedAt.current < MIN_FILL_MS) {
      setResult({ ok: true, referralCode: null });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.waitlist.join({
        name: v.data.name,
        email: v.data.email,
        ...(v.data.mobile ? { mobile: `+91${v.data.mobile}` } : {}),
        consent: true,
        ...(readReferrer() ? { referredBy: readReferrer() } : {}),
      });
      joinedFlag.set();
      setResult(res);
    } catch (err) {
      if (isApiError(err)) {
        if (err.status === 409) setErrors({ email: t('waitlist.errors.duplicate') });
        else if (err.status === 429) setFormError(t('waitlist.errors.rateLimited', { seconds: err.retryAfterSec ?? 60 }));
        else if (err.status === 422 && err.fieldErrors) setErrors(err.fieldErrors as WaitlistErrors);
        else setFormError(t('waitlist.errors.generic'));
      } else {
        setFormError(t('waitlist.errors.generic'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (result) return <WaitlistSuccess result={result} />;

  if (alreadyJoined) {
    return (
      <div className="space-y-3 text-center">
        <Alert variant="success" title={t('waitlist.alreadyJoined')} />
        <Button variant="link" onClick={() => setAlreadyJoined(false)}>
          {t('waitlist.joinAnother')}
        </Button>
      </div>
    );
  }

  const err = (k: keyof WaitlistErrors) => (errors[k] ? t(errors[k] as string) : undefined);

  return (
    <form noValidate onSubmit={onSubmit} aria-labelledby="waitlist-heading" className="space-y-4">
      <div>
        <h2 id="waitlist-heading" className="text-xl font-bold">
          {t('waitlist.heading')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('waitlist.intro')}</p>
      </div>

      <Field id="wl-name" label={t('waitlist.name')} error={err('name')}>
        {(a) => (
          <Input {...a} ref={refs.name} name="name" autoComplete="name" maxLength={80} value={values.name} onChange={(e) => set('name', e.target.value)} />
        )}
      </Field>
      <Field id="wl-email" label={t('waitlist.email')} error={err('email')}>
        {(a) => (
          <Input
            {...a}
            ref={refs.email}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
          />
        )}
      </Field>
      <Field id="wl-mobile" label={t('waitlist.mobile')} optional hint={t('waitlist.mobileHint')} error={err('mobile')}>
        {(a) => (
          <div className="flex">
            <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground" aria-hidden>
              +91
            </span>
            <Input
              {...a}
              ref={refs.mobile}
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={16}
              className="rounded-l-none"
              value={values.mobile}
              onChange={(e) => set('mobile', e.target.value)}
            />
          </div>
        )}
      </Field>

      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="wl-company">Company</label>
        <input id="wl-company" name="company" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-start gap-3">
          <Checkbox
            id="wl-consent"
            ref={refs.consent}
            checked={values.consent}
            onCheckedChange={(c) => set('consent', c === true)}
            aria-invalid={!!errors.consent}
            aria-describedby={errors.consent ? 'wl-consent-error' : undefined}
            aria-required="true"
          />
          <Label htmlFor="wl-consent" className="text-sm font-normal leading-snug">
            <Trans
              i18nKey="waitlist.consent"
              components={{ privacy: <Link to="/legal/privacy" className="font-medium text-primary underline underline-offset-2" target="_blank" /> }}
            />
          </Label>
        </div>
        {errors.consent && (
          <p id="wl-consent-error" role="alert" className="pl-8 text-xs font-medium text-destructive">
            {err('consent')}
          </p>
        )}
      </div>

      {formError && <Alert variant="danger">{formError}</Alert>}

      <Button type="submit" size="lg" className="w-full" loading={submitting}>
        {submitting ? t('waitlist.submitting') : t('waitlist.submit')}
      </Button>
    </form>
  );
}

function WaitlistSuccess({ result }: { result: WaitlistResponse }) {
  const { t } = useTranslation();
  const link = result.referralCode ? `${env.siteUrl}/?ref=${encodeURIComponent(result.referralCode)}` : null;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return (
    <div className="space-y-4 text-center" role="status" aria-live="polite">
      <CheckCircle2 className="mx-auto h-12 w-12 text-up" aria-hidden />
      <p className="text-lg font-semibold">{t('waitlist.successTitle')}</p>
      {result.position ? <p className="text-sm text-muted-foreground">{t('waitlist.position', { position: result.position.toLocaleString('en-IN') })}</p> : null}
      {link && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-left">
          <p className="text-sm font-semibold">{t('waitlist.referralTitle')}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={link} aria-label={t('waitlist.referralTitle')} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
            <div className="flex gap-2">
              <CopyButton value={link} />
              {canShare && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigator.share({ title: 'NS Exchange', text: 'Join the NS Exchange waitlist', url: link }).catch(() => {})}
                >
                  <Share2 className="h-4 w-4" aria-hidden />
                  {t('waitlist.share')}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
