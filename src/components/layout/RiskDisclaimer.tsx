import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { RISK_LINE } from '@/config/site';

/** Mandatory crypto risk line (Coming soon, landing, trade, signup, footer). */
export function RiskDisclaimer({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <p
      className={cn(
        'flex items-start gap-2 text-warning',
        compact ? 'text-xs' : 'rounded-md border border-warning/40 bg-warning/10 p-3 text-sm',
        className,
      )}
      data-testid="risk-disclaimer"
    >
      <AlertTriangle className={cn('shrink-0', compact ? 'mt-px h-3.5 w-3.5' : 'mt-0.5 h-4 w-4')} aria-hidden />
      <span className="text-foreground">{RISK_LINE}</span>
    </p>
  );
}
