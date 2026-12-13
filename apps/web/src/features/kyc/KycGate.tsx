import { Link } from 'react-router-dom';
import { Clock, ShieldAlert, ShieldX, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useSession } from '@/features/auth/session';
import type { KycStatus } from '@/api/types';

const COPY: Record<Exclude<KycStatus, 'approved'>, { icon: typeof Clock; title: string; body: string; cta?: string }> = {
  not_started: { icon: UserCheck, title: 'Complete KYC to continue', body: 'Verify your PAN, a second ID, a live selfie and your bank account. It takes about 5 minutes.', cta: 'Start KYC' },
  in_progress: { icon: UserCheck, title: 'Finish your KYC', body: 'You have started verification. Pick up where you left off.', cta: 'Continue KYC' },
  pending: { icon: Clock, title: 'KYC under review', body: "We're reviewing your documents, usually within 24 hours. You'll be able to deposit, trade and withdraw once approved." },
  rejected: { icon: ShieldX, title: 'KYC needs attention', body: 'Your verification was not approved. See the reason and resubmit.', cta: 'View details' },
  re_kyc_due: { icon: ShieldAlert, title: 'Re-KYC required', body: 'Update your KYC details to keep using deposits, trading and withdrawals.', cta: 'Start re-KYC' },
};

/**
 * Blocks deposits, trading and withdrawals until KYC is approved, with clear next steps.
 * The backend enforces the same rule (403 kyc_required); this is the UX layer.
 */
export function KycGate({ children, action = 'use this feature', compact }: { children: React.ReactNode; action?: string; compact?: boolean }) {
  const { data: user } = useSession();
  if (!user) {
    return (
      <Card className="p-5 text-center">
        <p className="font-semibold">Log in to {action}</p>
        <div className="mt-3 flex justify-center gap-2">
          <Button size="sm" asChild>
            <Link to="/login">Log in</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/signup">Sign up</Link>
          </Button>
        </div>
      </Card>
    );
  }
  if (user.kycStatus === 'approved') return <>{children}</>;
  const c = COPY[user.kycStatus];
  return (
    <Card className={compact ? 'p-4' : 'p-6'} role="region" aria-label="KYC required">
      <c.icon className="h-8 w-8 text-warning" aria-hidden />
      <p className="mt-2 font-semibold">{c.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        You need approved KYC to {action}. {c.body}
      </p>
      {c.cta && (
        <Button size="sm" className="mt-3" asChild>
          <Link to="/kyc">{c.cta}</Link>
        </Button>
      )}
    </Card>
  );
}
