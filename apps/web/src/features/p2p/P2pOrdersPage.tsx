import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState, LoadingRows, QueryState } from '@/components/ui/states';
import { formatCrypto, formatINR } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { cn } from '@/lib/cn';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { P2pStatusBadge } from './common';

export default function P2pOrdersPage() {
  useDocumentMeta({ title: 'My P2P orders – NS Exchange' });
  const orders = useQuery({ queryKey: qk.p2pOrders, queryFn: () => api.p2p.orders(), refetchInterval: 5_000 });
  return (
    <div className="container py-8">
      <Link to="/p2p" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> P2P marketplace
      </Link>
      <h1 className="mt-2 text-3xl font-bold">My P2P orders</h1>
      <Card className="mt-6 overflow-hidden">
        <QueryState
          query={orders}
          loading={<LoadingRows rows={5} className="p-4" />}
          isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState title="No P2P orders yet" action={<Button asChild><Link to="/p2p">Find an offer</Link></Button>} />}
        >
          {(d) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">P2P orders</caption>
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    {['Date (IST)', 'Type', 'Merchant', 'INR', 'USDT', 'Status', ''].map((h, i) => (
                      <th key={i} scope="col" className={cn('px-4 py-2 font-medium', (h === 'INR' || h === 'USDT') && 'text-right')}>
                        {h || <span className="sr-only">Open</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((o) => (
                    <tr key={o.id} className="border-b last:border-0">
                      <td className="px-4 py-2.5">{formatIstDateTime(o.createdAt)}</td>
                      <td className={cn('px-4 py-2.5 font-medium capitalize', o.side === 'buy' ? 'text-up' : 'text-down')}>{o.side}</td>
                      <td className="px-4 py-2.5">{o.offer.merchant.name}</td>
                      <td className="px-4 py-2.5 text-right tabular">{formatINR(o.amountInr)}</td>
                      <td className="px-4 py-2.5 text-right tabular">{formatCrypto(o.side === 'buy' ? o.netQty : o.qty, 'USDT')}</td>
                      <td className="px-4 py-2.5">
                        <P2pStatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link to={`/p2p/order/${o.id}`} className="font-medium text-primary hover:underline">
                          View<span className="sr-only"> order {o.id}</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </QueryState>
      </Card>
    </div>
  );
}
