import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/misc';
import type { TxStatus } from '@/api/types';

export function WalletPageShell({ title, description, children, back = '/wallet', backLabel = 'Wallet' }: { title: string; description?: string; children: React.ReactNode; back?: string; backLabel?: string }) {
  return (
    <div className="container max-w-3xl py-8">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {backLabel}
      </Link>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
}

const STATUS: Record<TxStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'default' }> = {
  pending: { label: 'Pending', variant: 'warning' },
  processing: { label: 'Processing', variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  failed: { label: 'Failed', variant: 'danger' },
  refunded: { label: 'Refunded', variant: 'default' },
  cancelled: { label: 'Cancelled', variant: 'default' },
};

export function TxStatusBadge({ status }: { status: TxStatus }) {
  const s = STATUS[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-2 font-medium">{children}</dd>
    </div>
  );
}
