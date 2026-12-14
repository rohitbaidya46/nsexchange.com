import { RefreshCw } from 'lucide-react';
import { useNow } from '@/lib/clock';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** Seconds left on a locked quote (0 once expired). */
export function useQuoteSecondsLeft(expiresAt: string | undefined): number {
  const now = useNow();
  if (!expiresAt) return 0;
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));
}

/** "Rate locked for 12s" ring plus a refresh button once it lapses. */
export function QuoteTimer({ secondsLeft, total, onRefresh, refreshing }: { secondsLeft: number; total: number; onRefresh: () => void; refreshing?: boolean }) {
  const expired = secondsLeft <= 0;
  const pct = Math.min(1, secondsLeft / total);
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm" data-testid="quote-timer">
      <div className="flex items-center gap-2" aria-live="polite">
        <svg viewBox="0 0 20 20" className="h-5 w-5 -rotate-90" aria-hidden>
          <circle cx="10" cy="10" r="8" fill="none" strokeWidth="3" className="stroke-border" />
          <circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            strokeWidth="3"
            strokeDasharray={`${pct * 50.27} 50.27`}
            className={cn(expired ? 'stroke-down' : 'stroke-primary', 'transition-[stroke-dasharray] duration-1000 ease-linear')}
          />
        </svg>
        {expired ? <span className="font-medium text-down">Quote expired</span> : <span>Rate locked for <strong className="tabular">{secondsLeft}s</strong></span>}
      </div>
      <Button type="button" size="sm" variant={expired ? 'default' : 'ghost'} onClick={onRefresh} loading={refreshing}>
        <RefreshCw className="h-4 w-4" aria-hidden /> {expired ? 'Get new quote' : 'Refresh'}
      </Button>
    </div>
  );
}
