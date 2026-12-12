import { Outlet, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { COMING_SOON_ALLOWED_PATHS } from '@/config/site';
import { useHasReached } from '@/lib/clock';
import { useSession } from '@/features/auth/session';
import ComingSoonPage from '@/features/coming-soon/ComingSoonPage';
import { PageLoader } from '@/components/layout/PageLoader';

/** True while the Coming soon gate applies to this visitor (used for minimal chrome on legal pages). */
export function useGateActive(comingSoon = env.comingSoon, launchAt = env.launchAt): boolean {
  const launched = useHasReached(launchAt);
  const session = useSession();
  return comingSoon && !launched && !session.data?.betaAccess;
}

export function isGateExempt(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '') || '/';
  return COMING_SOON_ALLOWED_PATHS.includes(p);
}

/**
 * While VITE_COMING_SOON=true and launch time hasn't passed, every route except
 * the exempt legal pages and /beta-login renders the Coming soon page. Invited
 * beta testers (user.betaAccess) see the full site. When the clock passes
 * VITE_LAUNCH_AT the gate opens in place, no reload needed.
 */
export function LaunchGate({ comingSoon = env.comingSoon, launchAt = env.launchAt }: { comingSoon?: boolean; launchAt?: number }) {
  const launched = useHasReached(launchAt);
  const { pathname } = useLocation();
  const gateOn = comingSoon && !launched;
  const session = useSession();

  if (!gateOn || isGateExempt(pathname)) return <Outlet />;
  if (session.isLoading) return <PageLoader />;
  if (session.data?.betaAccess) return <Outlet />;
  return <ComingSoonPage launchAt={launchAt} />;
}
