import { Link } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import type { P2pMerchant, P2pOrderStatus, P2pPaymentMethod } from '@/api/types';
import { Badge } from '@/components/ui/misc';
import { cn } from '@/lib/cn';

export const METHOD_LABEL: Record<P2pPaymentMethod, string> = { upi: 'UPI', imps: 'IMPS', neft: 'NEFT' };

export const STATUS: Record<P2pOrderStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'default' }> = {
  pending_payment: { label: 'Pending payment', variant: 'warning' },
  paid: { label: 'Paid', variant: 'info' },
  released: { label: 'Released', variant: 'success' },
  disputed: { label: 'Disputed', variant: 'danger' },
  cancelled: { label: 'Cancelled', variant: 'default' },
  expired: { label: 'Expired', variant: 'default' },
};

export function P2pStatusBadge({ status }: { status: P2pOrderStatus }) {
  const s = STATUS[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function MethodChips({ methods }: { methods: P2pPaymentMethod[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {methods.map((m) => (
        <span key={m} className="rounded border px-1.5 py-0.5 text-xs font-medium">
          {METHOD_LABEL[m]}
        </span>
      ))}
    </span>
  );
}

export function MerchantName({ merchant, link = true, className }: { merchant: P2pMerchant; link?: boolean; className?: string }) {
  const inner = (
    <>
      <span className={cn('h-2 w-2 shrink-0 rounded-full', merchant.online ? 'bg-up' : 'bg-muted-foreground/50')} aria-hidden />
      <span className="font-semibold">{merchant.name}</span>
      {merchant.verified && <BadgeCheck className="h-4 w-4 text-primary" aria-label="Verified merchant" />}
      <span className="sr-only">{merchant.online ? '(online)' : '(offline)'}</span>
    </>
  );
  return link ? (
    <Link to={`/p2p/merchant/${merchant.id}`} className={cn('inline-flex items-center gap-1.5 hover:underline', className)}>
      {inner}
    </Link>
  ) : (
    <span className={cn('inline-flex items-center gap-1.5', className)}>{inner}</span>
  );
}

export function MerchantStats({ merchant }: { merchant: P2pMerchant }) {
  return (
    <span className="text-xs text-muted-foreground">
      {merchant.tradeCount30d.toLocaleString('en-IN')} trades · {merchant.completionRate}% completion · ~{merchant.avgReleaseMin} min release
    </span>
  );
}
