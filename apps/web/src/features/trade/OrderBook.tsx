import { memo, useMemo } from 'react';
import type { OrderBook as Book, Pair, PublicTrade } from '@/api/types';
import { formatNumber } from '@/lib/format';
import { formatIstClock } from '@/lib/ist';
import { LoadingRows, ErrorState, EmptyState } from '@/components/ui/states';
import { cn } from '@/lib/cn';

interface Props {
  pair: Pair;
  book?: Book;
  isLoading: boolean;
  error?: unknown;
  onRetry: () => void;
  onPick: (price: string) => void;
  levels?: number;
}

export const OrderBook = memo(function OrderBook({ pair, book, isLoading, error, onRetry, onPick, levels = 10 }: Props) {
  const view = useMemo(() => {
    if (!book) return null;
    const asks = book.asks.slice(0, levels);
    const bids = book.bids.slice(0, levels);
    let cum = 0;
    const askRows = asks.map(([p, q]) => ((cum += Number(q)), { p, q, cum }));
    cum = 0;
    const bidRows = bids.map(([p, q]) => ((cum += Number(q)), { p, q, cum }));
    const max = Math.max(askRows.at(-1)?.cum ?? 0, bidRows.at(-1)?.cum ?? 0) || 1;
    const bestAsk = Number(asks[0]?.[0]);
    const bestBid = Number(bids[0]?.[0]);
    const spread = bestAsk && bestBid ? bestAsk - bestBid : null;
    return { askRows: askRows.reverse(), bidRows, max, spread, spreadPct: spread && bestAsk ? (spread / bestAsk) * 100 : null };
  }, [book, levels]);

  if (isLoading) return <LoadingRows rows={12} className="p-2" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} title="Order book unavailable" />;
  if (!view || (view.askRows.length === 0 && view.bidRows.length === 0)) return <EmptyState title="No orders yet" />;

  const row = (side: 'ask' | 'bid') => (r: { p: string; q: string; cum: number }) => (
    <li key={`${side}${r.p}`}>
      <button
        onClick={() => onPick(r.p)}
        className="relative grid w-full grid-cols-3 px-2 py-[3px] text-right text-xs tabular hover:bg-muted"
        aria-label={`${side === 'ask' ? 'Ask' : 'Bid'} ${r.p} for ${r.q}. Use this price.`}
      >
        <span aria-hidden className={cn('absolute inset-y-0 right-0', side === 'ask' ? 'bg-down/10' : 'bg-up/10')} style={{ width: `${(r.cum / view.max) * 100}%` }} />
        <span className={cn('relative text-left', side === 'ask' ? 'text-down' : 'text-up')}>{formatNumber(r.p, pair.priceDecimals)}</span>
        <span className="relative">{formatNumber(r.q, pair.qtyDecimals)}</span>
        <span className="relative text-muted-foreground">{formatNumber(r.cum, pair.qtyDecimals)}</span>
      </button>
    </li>
  );

  return (
    <div className="text-xs">
      <div className="grid grid-cols-3 px-2 py-1.5 text-right text-muted-foreground">
        <span className="text-left">Price ({pair.quote})</span>
        <span>Amount ({pair.base})</span>
        <span>Total</span>
      </div>
      <ul aria-label="Asks (sell orders)">{view.askRows.map(row('ask'))}</ul>
      <div className="flex items-center justify-between border-y bg-muted/30 px-2 py-1.5">
        <span className="font-semibold">Spread</span>
        <span className="tabular text-muted-foreground">
          {view.spread !== null ? `${formatNumber(view.spread, pair.priceDecimals)} (${view.spreadPct!.toFixed(3)}%)` : '—'}
        </span>
      </div>
      <ul aria-label="Bids (buy orders)">{view.bidRows.map(row('bid'))}</ul>
    </div>
  );
});

export const RecentTrades = memo(function RecentTrades({ pair, trades, isLoading, error, onRetry }: { pair: Pair; trades?: PublicTrade[]; isLoading: boolean; error?: unknown; onRetry: () => void }) {
  if (isLoading) return <LoadingRows rows={10} className="p-2" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} title="Trades unavailable" />;
  if (!trades?.length) return <EmptyState title="No trades yet" />;
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Recent trades</caption>
      <thead className="text-muted-foreground">
        <tr>
          <th scope="col" className="px-2 py-1.5 text-left font-normal">Price ({pair.quote})</th>
          <th scope="col" className="px-2 py-1.5 text-right font-normal">Amount ({pair.base})</th>
          <th scope="col" className="px-2 py-1.5 text-right font-normal">Time</th>
        </tr>
      </thead>
      <tbody>
        {trades.slice(0, 25).map((t) => (
          <tr key={t.id}>
            <td className={cn('px-2 py-[3px] tabular', t.side === 'buy' ? 'text-up' : 'text-down')}>{formatNumber(t.price, pair.priceDecimals)}</td>
            <td className="px-2 py-[3px] text-right tabular">{formatNumber(t.qty, pair.qtyDecimals)}</td>
            <td className="px-2 py-[3px] text-right tabular text-muted-foreground">{formatIstClock(t.ts)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
});
