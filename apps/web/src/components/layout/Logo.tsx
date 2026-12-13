import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

/** Official NS Exchange mark: gold up-chevron over blue down-chevron (source: packages/design-tokens/logo). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 576 435" className={cn('h-7 w-auto', className)} aria-hidden focusable="false">
      <polygon className="fill-brand-gold" points="0,200 200,0 400,200 338,262 200,124 63,262" />
      <polygon className="fill-brand-blue" points="176,235 238,173 376,311 514,173 576,235 376,435" />
    </svg>
  );
}

/** Wordmark is large bold text (≥ 20px/700), so the logo blue meets the 3:1 large-text contrast in both themes. */
export function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cn('flex items-center gap-2.5 text-xl tracking-tight', className)} aria-label="NS Exchange home">
      <LogoMark />
      <span>
        <span className="font-bold text-brand-blue">NS</span> <span className="font-medium">Exchange</span>
      </span>
    </Link>
  );
}
