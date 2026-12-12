import { cn } from '@/lib/cn';
import { formatPercent } from '@/lib/format';

export function ChangeText({ value, className }: { value: string | number; className?: string }) {
  const n = Number(value);
  return <span className={cn('tabular font-medium', n > 0 ? 'text-up' : n < 0 ? 'text-down' : 'text-muted-foreground', className)}>{formatPercent(n)}</span>;
}
