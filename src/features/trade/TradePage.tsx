import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageLoader } from '@/components/layout/PageLoader';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { ErrorState } from '@/components/ui/states';
import { formatINRCompact, formatNumber, formatPrice } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useSession } from '@/features/auth/session';
import { KycGate } from '@/features/kyc/KycGate';
import { useFees, useOrderBook, usePairs, useRecentTrades, useTickerMap } from '@/features/market/hooks';
import { ChangeText } from '@/features/market/ChangeText';
import { OrderBook, RecentTrades } from './OrderBook';
import { OrderForm } from './OrderForm';
import { OrdersPanel } from './OrdersPanel';
import { PairSelector } from './PairSelector';
import { PriceChart } from './PriceChart';

export default function TradePage() {
  const { symbol = 'BTC-INR' } = useParams();
  const pairs = usePairs();
  const tickers = useTickerMap();
  const pair = pairs.data?.find((p) => p.symbol === symbol.toUpperCase());
  const t = tickers.map.get(pair?.symbol ?? '');
  useDocumentMeta({ title: t && pair ? `${formatPrice(t.last, pair.quote)} ${pair.base}/${pair.quote} – NS Exchange` : `Trade ${symbol} – NS Exchange` });

  if (pairs.isLoading) return <PageLoader />;
  if (pairs.isError) return <ErrorState error={pairs.error} onRetry={() => pairs.refetch()} />;
  if (!pair) {
    if (symbol !== symbol.toUpperCase()) return <Navigate to={`/trade/${symbol.toUpperCase()}`} replace />;
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-bold">Market not found</h1>
        <p className="mt-2 text-muted-foreground">{symbol} isn't listed on NS Exchange.</p>
        <Link to="/markets" className="mt-4 inline-block text-primary underline">
          Browse markets
        </Link>
      </div>
    );
  }
  return <TradeView key={pair.symbol} pair={pair} pairs={pairs.data!} tickers={tickers.map} />;
}

function TradeView({ pair, pairs, tickers }: { pair: NonNullable<ReturnType<typeof usePairs>['data']>[number]; pairs: NonNullable<ReturnType<typeof usePairs>['data']>; tickers: ReturnType<typeof useTickerMap>['map'] }) {
  const t = tickers.get(pair.symbol);
  const book = useOrderBook(pair.symbol);
  const trades = useRecentTrades(pair.symbol);
  const fees = useFees();
  const { data: user } = useSession();
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances, enabled: !!user && user.kycStatus === 'approved' });
  const [picked, setPicked] = useState<{ price: string; n: number }>();
  const last = Number(t?.last ?? 0);

  const stats = [
    { k: '24h change', v: t ? <ChangeText value={t.change24h} /> : '—' },
    { k: '24h high', v: t ? formatNumber(t.high24h, pair.priceDecimals) : '—' },
    { k: '24h low', v: t ? formatNumber(t.low24h, pair.priceDecimals) : '—' },
    { k: `24h volume (${pair.quote})`, v: t ? (pair.quote === 'INR' ? formatINRCompact(t.volume24h) : formatNumber(t.volume24h, 0)) : '—' },
  ];

  return (
    <div className="px-2 py-3 sm:px-4">
      <h1 className="sr-only">
        Trade {pair.base}/{pair.quote}
      </h1>
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 px-2 py-2">
        <PairSelector pair={pair} pairs={pairs} tickers={tickers} />
        <div>
          <p className="text-lg font-bold tabular" aria-live="off">
            {t ? formatPrice(t.last, pair.quote, pair.priceDecimals) : '—'}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
          {stats.map((s) => (
            <div key={s.k}>
              <dt className="text-muted-foreground">{s.k}</dt>
              <dd className="tabular font-medium">{s.v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_300px_320px]">
        <Card className="h-[420px] overflow-hidden lg:h-[520px]">
          <PriceChart symbol={pair.symbol} lastPrice={last || undefined} priceDecimals={pair.priceDecimals} />
        </Card>

        <Card className="overflow-hidden lg:h-[520px]">
          <Tabs defaultValue="book">
            <TabsList className="m-2">
              <TabsTrigger value="book">Order book</TabsTrigger>
              <TabsTrigger value="trades">Trades</TabsTrigger>
            </TabsList>
            <TabsContent value="book" className="mt-0">
              <OrderBook pair={pair} book={book.data} isLoading={book.isLoading} error={book.error} onRetry={() => book.refetch()} onPick={(price) => setPicked({ price, n: Date.now() })} />
            </TabsContent>
            <TabsContent value="trades" className="mt-0 max-h-[460px] overflow-y-auto">
              <RecentTrades pair={pair} trades={trades.data} isLoading={trades.isLoading} error={trades.error} onRetry={() => trades.refetch()} />
            </TabsContent>
          </Tabs>
        </Card>

        <Card className="lg:h-[520px] lg:overflow-y-auto">
          <KycGate action="trade" compact>
            <OrderForm pair={pair} lastPrice={last} balances={balances.data ?? []} fees={fees.data} pickedPrice={picked} />
          </KycGate>
        </Card>
      </div>

      {user && user.kycStatus === 'approved' && (
        <Card className="mt-3">
          <OrdersPanel pair={pair} />
        </Card>
      )}
      <RiskDisclaimer className="mt-3" />
    </div>
  );
}
