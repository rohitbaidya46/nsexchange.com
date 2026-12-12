import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Star } from 'lucide-react';
import type { Pair, Ticker } from '@/api/types';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState, LoadingRows } from '@/components/ui/states';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { formatINRCompact, formatNumber, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useAssets, useFavourites, usePairs, useTickerMap } from '@/features/market/hooks';
import { Sparkline } from '@/features/market/Sparkline';
import { ChangeText } from '@/features/market/ChangeText';
import { AssetIcon } from '@/features/market/AssetIcon';

type Tab = 'INR' | 'USDT' | 'FAV';
type SortKey = 'symbol' | 'last' | 'change24h' | 'volume24h';
interface Row {
  pair: Pair;
  name: string;
  t?: Ticker;
}

export default function MarketsPage() {
  useDocumentMeta({ title: 'Crypto markets in INR and USDT – NS Exchange', description: 'Live prices, 24h change and volume for all crypto pairs on NS Exchange.' });
  const pairs = usePairs();
  const assets = useAssets();
  const tickers = useTickerMap();
  const { favourites, toggle } = useFavourites();
  const [tab, setTab] = useState<Tab>('INR');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'volume24h', dir: 'desc' });
  const navigate = useNavigate();

  const rows = useMemo<Row[]>(() => {
    const names = new Map((assets.data ?? []).map((a) => [a.symbol, a.name]));
    const q = query.trim().toLowerCase();
    const list = (pairs.data ?? [])
      .filter((p) => (tab === 'FAV' ? favourites.has(p.symbol) : p.quote === tab))
      .map((pair) => ({ pair, name: names.get(pair.base) ?? pair.base, t: tickers.map.get(pair.symbol) }))
      .filter((r) => !q || r.pair.base.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.pair.symbol.toLowerCase().includes(q));
    const val = (r: Row): number | string => (sort.key === 'symbol' ? r.pair.symbol : Number(r.t?.[sort.key] ?? 0) * (sort.key === 'volume24h' && r.pair.quote === 'USDT' ? 89.5 : 1));
    return list.sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const c = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
      return sort.dir === 'asc' ? c : -c;
    });
  }, [pairs.data, assets.data, tickers.map, tab, query, sort, favourites]);

  const header = (key: SortKey, label: string, className?: string) => {
    const active = sort.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th scope="col" className={cn('px-3 py-2 font-medium', className)} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))}>
          {label}
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </button>
      </th>
    );
  };

  const loading = pairs.isLoading || tickers.isLoading;
  const error = pairs.isError ? pairs.error : tickers.isError ? tickers.error : null;

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold">Markets</h1>
      <p className="mt-1 text-muted-foreground">Live prices update in real time.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList aria-label="Market">
            <TabsTrigger controls="markets-panel" value="INR">INR</TabsTrigger>
            <TabsTrigger controls="markets-panel" value="USDT">USDT</TabsTrigger>
            <TabsTrigger controls="markets-panel" value="FAV">
              <Star className="mr-1 h-3.5 w-3.5" aria-hidden /> Favourites
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" placeholder="Search coin or pair" aria-label="Search markets" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div id="markets-panel" role="tabpanel" aria-label="Market list" className="mt-4 overflow-x-auto rounded-lg border">
        {loading ? (
          <LoadingRows rows={10} className="p-3" />
        ) : error ? (
          <ErrorState error={error} onRetry={() => { void pairs.refetch(); void tickers.refetch(); }} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={tab === 'FAV' && !query ? 'No favourites yet' : 'No markets found'}
            description={tab === 'FAV' && !query ? 'Tap the star next to a market to add it here.' : `Nothing matches "${query}".`}
          />
        ) : (
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">{tab === 'FAV' ? 'Favourite' : tab} markets, sortable</caption>
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-10 px-3 py-2">
                  <span className="sr-only">Favourite</span>
                </th>
                {header('symbol', 'Pair')}
                {header('last', 'Price', 'text-right')}
                {header('change24h', '24h change', 'text-right')}
                {header('volume24h', '24h volume', 'text-right hidden sm:table-cell')}
                <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell">
                  Last 24h
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ pair, name, t }) => {
                const fav = favourites.has(pair.symbol);
                return (
                  <tr key={pair.symbol} className="cursor-pointer border-b last:border-0 hover:bg-muted/50" onClick={() => navigate(`/trade/${pair.symbol}`)}>
                    <td className="px-3 py-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggle(pair.symbol);
                        }}
                        aria-label={fav ? `Remove ${pair.symbol} from favourites` : `Add ${pair.symbol} to favourites`}
                        aria-pressed={fav}
                        className="rounded p-1 hover:bg-muted"
                      >
                        <Star className={cn('h-4 w-4', fav ? 'fill-warning text-warning' : 'text-muted-foreground')} aria-hidden />
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <Link to={`/trade/${pair.symbol}`} className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <AssetIcon asset={pair.base} />
                        <span>
                          <span className="font-semibold">{pair.base}</span>
                          <span className="text-muted-foreground">/{pair.quote}</span>
                          <span className="block text-xs text-muted-foreground">{name}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-right tabular">{t ? formatPrice(t.last, pair.quote) : '—'}</td>
                    <td className="px-3 py-2 text-right">{t ? <ChangeText value={t.change24h} /> : '—'}</td>
                    <td className="hidden px-3 py-2 text-right tabular sm:table-cell">{t ? (pair.quote === 'INR' ? formatINRCompact(t.volume24h) : `${formatNumber(t.volume24h, 0)} USDT`) : '—'}</td>
                    <td className="hidden px-3 py-2 md:table-cell">
                      <div className="flex justify-end">{t && <Sparkline data={t.sparkline} />}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
