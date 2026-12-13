import { safeNext } from './useAuthFlow';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLogout, useSession } from './session';
import { useIdleTimeout } from './useIdleTimeout';
import { PageLoader } from '@/components/layout/PageLoader';
import { ErrorState } from '@/components/ui/states';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

/** Requires a logged-in user with 2FA enabled (2FA setup is mandatory after first login). */
export function RequireAuth({ allowNo2fa = false }: { allowNo2fa?: boolean }) {
  const { data: user, isLoading, isError, error, refetch } = useSession();
  const loc = useLocation();
  if (isLoading) return <PageLoader />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (!user.twoFactorEnabled && !allowNo2fa) return <Navigate to="/auth/2fa-setup" replace state={{ next: loc.pathname }} />;
  return <Outlet />;
}

/** Logs out after VITE_IDLE_TIMEOUT_MIN (default 15) minutes of inactivity on sensitive pages. */
export function SensitiveArea() {
  const logout = useLogout();
  const navigate = useNavigate();
  const loc = useLocation();
  const { warning, stayActive } = useIdleTimeout({
    timeoutMs: env.idleTimeoutMs,
    onTimeout: async () => {
      await logout();
      navigate(`/login?reason=timeout&next=${encodeURIComponent(loc.pathname)}`, { replace: true });
    },
  });
  return (
    <>
      <Outlet />
      <Dialog open={warning}>
        <DialogContent hideClose onEscapeKeyDown={(e) => e.preventDefault()} onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogTitle>Are you still there?</DialogTitle>
          <DialogDescription>For your security you'll be logged out in under a minute because of inactivity.</DialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              Log out now
            </Button>
            <Button onClick={stayActive} autoFocus>
              Stay logged in
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Redirects logged-in users away from login/signup. */
export function GuestOnly() {
  const { data: user, isLoading } = useSession();
  const loc = useLocation();
  if (isLoading) return <PageLoader />;
  if (user) {
    // Signed-in users never see login/signup. 2FA is mandatory, so finish that first.
    if (!user.twoFactorEnabled) return <Navigate to="/auth/2fa-setup" replace state={loc.state} />;
    const next = new URLSearchParams(loc.search).get('next');
    return <Navigate to={safeNext(next)} replace state={loc.state} />;
  }
  return <Outlet />;
}
