import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { marketSocket } from '@/api/ws';
import type { Order, Pair } from '@/api/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/misc';
import { QueryState, EmptyState } from '@/components/ui/states';
import { formatNumber } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { cn } from '@/lib/cn';

const TYPE_LABEL = { limit: 'Limit', market: 'Market', stop_limit: 'Stop-limit' };
const STATUS_VARIANT = { open: 'info', partially_filled: 'info', filled: 'success', cancelled: 'default', rejected: 'danger', triggered: 'warning' } as const;

/** Keeps order lists and balances fresh from the private `orders` channel. */
export function useOrderStream() {
  const qc = useQueryClient();
  useEffect(
    () =>
      marketSocket.subscribe<Order>('orders', () => {
        void qc.invalidateQueries({ queryKey: ['orders'] });
        void qc.invalidateQueries({ queryKey: qk.balances });
      }),
    [qc],
  );
}

function OrdersTable({ orders, pair, cancellable }: { orders: Order[]; pair?: Pair; cancellable?: boolean }) {
  const qc = useQueryClient();
  const cancel = useMutation({
    mutationFn: api.orders.cancel,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: qk.balances });
    },
  });
  const pd = pair?.priceDecimals ?? 2;
  const qd = pair?.qtyDecimals ?? 6;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-xs">
        <thead className="text-left text-muted-foreground">
          <tr>
            {['Time', 'Pair', 'Type', 'Side', 'Price', 'Amount', 'Filled', 'Status', ''].map((h, i) => (
              <th key={i} scope="col" className={cn('px-3 py-2 font-normal', i >= 4 && i <= 6 && 'text-right')}>
                {h || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-t">
              <td className="px-3 py-2 text-muted-foreground">{formatIstDateTime(o.createdAt)}</td>
              <td className="px-3 py-2 font-medium">{o.symbol.replace('-', '/')}</td>
              <td className="px-3 py-2">{TYPE_LABEL[o.type]}</td>
              <td className={cn('px-3 py-2 font-medium capitalize', o.side === 'buy' ? 'text-up' : 'text-down')}>{o.side}</td>
              <td className="px-3 py-2 text-right tabular">{o.price ? formatNumber(o.price, pd) : o.avgPrice ? formatNumber(o.avgPrice, pd) : 'Market'}</td>
              <td className="px-3 py-2 text-right tabular">{formatNumber(o.qty, qd)}</td>
              <td className="px-3 py-2 text-right tabular">{formatNumber(o.filledQty, qd)}</td>
              <td className="px-3 py-2">
                <Badge variant={STATUS_VARIANT[o.status]}>{o.status.replace('_', ' ')}</Badge>
              </td>
              <td className="px-3 py-2 text-right">
                {cancellable && (
                  <Button size="sm" variant="ghost" loading={cancel.isPending && cancel.variables === o.id} onClick={() => cancel.mutate(o.id)} aria-label={`Cancel ${o.side} order for ${o.qty} ${o.symbol}`}>
                    Cancel
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OrdersPanel({ pair }: { pair: Pair }) {
  useOrderStream();
  const open = useQuery({ queryKey: qk.openOrders(pair.symbol), queryFn: () => api.orders.open(pair.symbol) });
  const hist = useQuery({ queryKey: qk.orderHistory(pair.symbol), queryFn: () => api.orders.history(pair.symbol) });
  return (
    <Tabs defaultValue="open" className="p-2">
      <TabsList>
        <TabsTrigger value="open">Open orders{open.data?.length ? ` (${open.data.length})` : ''}</TabsTrigger>
        <TabsTrigger value="history">Order history</TabsTrigger>
      </TabsList>
      <TabsContent value="open" className="mt-2">
        <QueryState query={open} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No open orders" description={`Your open ${pair.symbol.replace('-', '/')} orders will appear here.`} />}>
          {(d) => <OrdersTable orders={d} pair={pair} cancellable />}
        </QueryState>
      </TabsContent>
      <TabsContent value="history" className="mt-2">
        <QueryState query={hist} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="No past orders" />}>
          {(d) => <OrdersTable orders={d.items} pair={pair} />}
        </QueryState>
      </TabsContent>
    </Tabs>
  );
}
