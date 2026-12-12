import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { marketSocket } from '@/api/ws';
import type { OrderBook, PublicTrade, Ticker } from '@/api/types';
import { useSession } from '@/features/auth/session';

export function usePairs() {
  return useQuery({ queryKey: qk.pairs, queryFn: api.market.pairs, staleTime: 5 * 60_000 });
}
export function useAssets() {
  return useQuery({ queryKey: qk.assets, queryFn: api.market.assets, staleTime: 5 * 60_000 });
}
export function useFees() {
  return useQuery({ queryKey: qk.fees, queryFn: api.market.fees, staleTime: 5 * 60_000 });
}

/** Tickers: REST snapshot, then live updates from the `tickers` WebSocket channel. */
export function useTickers() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.tickers, queryFn: api.market.tickers, staleTime: 30_000, refetchInterval: (query) => (marketSocket.status === 'open' ? false : query.state.error ? false : 30_000) });
  useEffect(
    () =>
      marketSocket.subscribe<Ticker[]>('tickers', (data) => {
        qc.setQueryData<Ticker[]>(qk.tickers, (prev) => {
          if (!prev) return data;
          const map = new Map(data.map((t) => [t.symbol, t]));
          return prev.map((t) => map.get(t.symbol) ?? t);
        });
      }),
    [qc],
  );
  return q;
}

export function useTickerMap() {
  const q = useTickers();
  const map = useMemo(() => new Map((q.data ?? []).map((t) => [t.symbol, t])), [q.data]);
  return { ...q, map };
}

export function useOrderBook(symbol: string) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.book(symbol), queryFn: () => api.market.book(symbol), staleTime: Infinity });
  useEffect(
    () =>
      marketSocket.subscribe<OrderBook>(`book:${symbol}`, (book) => {
        qc.setQueryData<OrderBook>(qk.book(symbol), (prev) => (prev && prev.seq > book.seq ? prev : book));
      }),
    [qc, symbol],
  );
  return q;
}

export function useRecentTrades(symbol: string) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.trades(symbol), queryFn: () => api.market.trades(symbol), staleTime: Infinity });
  useEffect(
    () =>
      marketSocket.subscribe<PublicTrade[]>(`trades:${symbol}`, (trades) => {
        qc.setQueryData<PublicTrade[]>(qk.trades(symbol), (prev) => [...trades, ...(prev ?? [])].slice(0, 50));
      }),
    [qc, symbol],
  );
  return q;
}

/** Favourites: server-side when logged in; in-memory for guests (cleared on reload). */
const guestFavs = new Set<string>(['BTC-INR', 'ETH-INR']);
export function useFavourites() {
  const { data: user } = useSession();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: [...qk.favourites, user?.id ?? 'guest'],
    queryFn: async () => (user ? api.market.favourites() : [...guestFavs]),
  });
  const toggle = async (symbol: string) => {
    const on = !(q.data ?? []).includes(symbol);
    const key = [...qk.favourites, user?.id ?? 'guest'];
    qc.setQueryData<string[]>(key, (prev = []) => (on ? [...prev, symbol] : prev.filter((s) => s !== symbol)));
    if (user) {
      try {
        qc.setQueryData(key, await api.market.setFavourite(symbol, on));
      } catch {
        void qc.invalidateQueries({ queryKey: key });
      }
    } else if (on) guestFavs.add(symbol);
    else guestFavs.delete(symbol);
  };
  return { favourites: new Set(q.data ?? []), toggle };
}
