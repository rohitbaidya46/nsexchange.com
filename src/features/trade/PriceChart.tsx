import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import type { CandleInterval } from '@/api/types';
import { useTheme } from '@/app/theme';
import { Skeleton } from '@/components/ui/misc';
import { ErrorState } from '@/components/ui/states';
import { cn } from '@/lib/cn';

const INTERVALS: CandleInterval[] = ['1m', '5m', '15m', '1h', '4h', '1D'];
const STEP: Record<CandleInterval, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1D': 86400 };

/** Resolve a CSS custom property (HSL triplet) to an rgb() string the chart understands. */
function cssColor(varName: string, alpha = 1): string {
  const el = document.createElement('span');
  el.style.color = `hsl(var(${varName}) / ${alpha})`;
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  return c;
}

export function PriceChart({ symbol, lastPrice, priceDecimals }: { symbol: string; lastPrice?: number; priceDecimals: number }) {
  const [interval, setIntervalState] = useState<CandleInterval>('15m');
  const { theme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const lastBar = useRef<{ time: number; open: number; high: number; low: number; close: number } | null>(null);
  const q = useQuery({ queryKey: qk.candles(symbol, interval), queryFn: () => api.market.candles(symbol, interval), staleTime: 60_000 });

  // Create the chart once per theme.
  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: cssColor('--muted-foreground'), fontFamily: 'inherit' },
      grid: { vertLines: { color: cssColor('--border', 0.6) }, horzLines: { color: cssColor('--border', 0.6) } },
      rightPriceScale: { borderColor: cssColor('--border') },
      timeScale: { borderColor: cssColor('--border'), timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 },
      localization: {
        // Show chart times in IST for everyone.
        timeFormatter: (t: number) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(t * 1000),
        priceFormatter: (p: number) => p.toLocaleString('en-IN', { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals }),
      },
    });
    const up = cssColor('--up');
    const down = cssColor('--down');
    series.current = c.addCandlestickSeries({ upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    chart.current = c;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
    };
  }, [theme, priceDecimals]);

  useEffect(() => {
    if (!series.current || !q.data) return;
    series.current.setData(q.data.map((d) => ({ ...d, time: d.time as UTCTimestamp })));
    lastBar.current = q.data.length ? { ...q.data[q.data.length - 1] } : null;
    chart.current?.timeScale().fitContent();
  }, [q.data, theme, priceDecimals]);

  // Live: roll the last candle with ticker updates.
  useEffect(() => {
    if (!series.current || !lastBar.current || !lastPrice) return;
    const step = STEP[interval];
    const bucket = Math.floor(Date.now() / 1000 / step) * step;
    const b = lastBar.current;
    const bar = bucket > b.time ? { time: bucket, open: b.close, high: Math.max(b.close, lastPrice), low: Math.min(b.close, lastPrice), close: lastPrice } : { ...b, high: Math.max(b.high, lastPrice), low: Math.min(b.low, lastPrice), close: lastPrice };
    lastBar.current = bar;
    series.current.update({ ...bar, time: bar.time as UTCTimestamp });
  }, [lastPrice, interval]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b px-2 py-1.5" role="group" aria-label="Chart interval">
        {INTERVALS.map((i) => (
          <button key={i} onClick={() => setIntervalState(i)} aria-pressed={interval === i} className={cn('rounded px-2 py-1 text-xs font-medium', interval === i ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {i}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-muted-foreground">Times in IST</span>
      </div>
      <div className="relative min-h-[280px] flex-1" role="img" aria-label={`${symbol} candlestick chart, ${interval} interval`}>
        <div ref={box} className="absolute inset-0" />
        {q.isLoading && <Skeleton className="absolute inset-2" />}
        {q.isError && (
          <div className="absolute inset-0 bg-card">
            <ErrorState error={q.error} onRetry={() => q.refetch()} title="Chart unavailable" />
          </div>
        )}
      </div>
    </div>
  );
}
