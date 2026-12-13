import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { ConnectionBanner } from './ConnectionBanner';
import { PageLoader } from './PageLoader';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { useGateActive } from '@/app/LaunchGate';

export function AppLayout() {
  const gated = useGateActive();
  if (gated) {
    // Pre-launch: legal pages get the Coming soon chrome, with no links into the gated app.
    return (
      <div className="flex min-h-screen flex-col">
        <header className="container flex h-16 items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="min-h-[calc(100vh-4rem)] flex-1">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
        <SiteFooter minimal />
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:p-2">
        Skip to content
      </a>
      <ConnectionBanner />
      <SiteHeader />
      <Flash />
      <main id="main" className="min-h-[calc(100vh-4rem)] flex-1">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

/** One-off notices passed via navigation state, e.g. the new-login alert after sign-in. */
function Flash() {
  const loc = useLocation();
  const msg = (loc.state as { flash?: string } | null)?.flash;
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!msg || dismissed === loc.key) return null;
  return (
    <div role="status" className="border-b bg-accent/10">
      <div className="container flex items-center gap-3 py-2 text-sm">
        <span className="flex-1">{msg}</span>
        <button onClick={() => setDismissed(loc.key)} aria-label="Dismiss notice" className="rounded p-1 hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
