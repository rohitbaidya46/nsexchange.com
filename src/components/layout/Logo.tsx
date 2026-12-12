import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M8 23V9h2.6l6.2 9.2V9H19v14h-2.5L10.3 13.8V23H8Z" className="fill-primary-foreground" />
      <path d="M21 20.6c.8.7 1.8 1 2.8 1 1 0 1.6-.4 1.6-1 0-.7-.6-.9-1.9-1.3-1.7-.5-2.9-1.2-2.9-2.9 0-1.6 1.3-2.8 3.3-2.8 1.2 0 2.2.3 3 .9l-.8 1.6c-.6-.5-1.4-.7-2.1-.7-.9 0-1.4.4-1.4.9 0 .6.6.8 1.8 1.2 1.8.5 3 1.2 3 3 0 1.7-1.4 2.9-3.6 2.9-1.4 0-2.7-.4-3.6-1.2l.8-1.6Z" className="fill-primary-foreground" />
    </svg>
  );
}

export function Logo({ to = '/', className }: { to?: string; className?: string }) {
  return (
    <Link to={to} className={cn('flex items-center gap-2 font-bold tracking-tight', className)} aria-label="NS Exchange home">
      <LogoMark />
      <span className="text-lg">
        NS <span className="text-primary">Exchange</span>
      </span>
    </Link>
  );
}
