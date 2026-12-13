import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/misc';
import { Label } from '@/components/ui/field';
import { getCookie, setCookie } from '@/lib/storage';

export interface ConsentState {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
}
const COOKIE = 'ns_consent';

export function readConsent(): ConsentState | null {
  const raw = getCookie(COOKIE);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return { necessary: true, analytics: !!v.analytics, marketing: !!v.marketing };
  } catch {
    return null;
  }
}

function save(c: ConsentState) {
  setCookie(COOKIE, JSON.stringify({ analytics: c.analytics, marketing: c.marketing, v: 1 }), 180);
  window.dispatchEvent(new CustomEvent('ns:consent', { detail: c }));
}

/** Non-essential scripts must check readConsent() / listen for `ns:consent` before loading. */
export function CookieConsent() {
  const [open, setOpen] = useState(() => readConsent() === null);
  const [manage, setManage] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  if (!open) return null;
  const done = (c: ConsentState) => {
    save(c);
    setOpen(false);
  };
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="cookie-title" className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4">
      <div className="mx-auto max-w-3xl rounded-lg border bg-card p-4 shadow-2xl">
        <p id="cookie-title" className="font-semibold">
          Cookies on NS Exchange
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          We use essential cookies to run the site securely. With your permission we'd also use analytics cookies to improve it. See our{' '}
          <Link to="/legal/privacy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
        {manage && (
          <div className="mt-3 space-y-3 rounded-md border p-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span>
                <strong>Essential</strong> - security, login, preferences. Always on.
              </span>
              <Switch checked disabled aria-label="Essential cookies (always on)" />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="ck-analytics" className="font-normal">
                <strong>Analytics</strong> - anonymous usage statistics.
              </Label>
              <Switch id="ck-analytics" checked={analytics} onCheckedChange={setAnalytics} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="ck-marketing" className="font-normal">
                <strong>Marketing</strong> - measure our campaigns.
              </Label>
              <Switch id="ck-marketing" checked={marketing} onCheckedChange={setMarketing} />
            </div>
          </div>
        )}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
          {manage ? (
            <Button variant="outline" onClick={() => done({ necessary: true, analytics, marketing })}>
              Save choices
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setManage(true)}>
              Manage
            </Button>
          )}
          <Button variant="outline" onClick={() => done({ necessary: true, analytics: false, marketing: false })}>
            Reject non-essential
          </Button>
          <Button onClick={() => done({ necessary: true, analytics: true, marketing: true })}>Accept all</Button>
        </div>
      </div>
    </div>
  );
}
