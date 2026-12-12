import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Search } from 'lucide-react';
import type { Pair, Ticker } from '@/api/types';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { TabPanel, Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatPrice } from '@/lib/format';
import { ChangeText } from '@/features/market/ChangeText';
import { AssetIcon } from '@/features/market/AssetIcon';

export function PairSelector({ pair, pairs, tickers }: { pair: Pair; pairs: Pair[]; tickers: Map<string, Ticker> }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [quote, setQuote] = useState<string>(pair.quote);
  const navigate = useNavigate();
  const list = useMemo(() => pairs.filter((p) => p.quote === quote && (!q || p.symbol.toLowerCase().includes(q.toLowerCase()))), [pairs, quote, q]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="flex items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-muted" aria-label={`Change market, current ${pair.symbol}`}>
        <AssetIcon asset={pair.base} />
        <span className="text-lg font-bold">
          {pair.base}/{pair.quote}
        </span>
        <ChevronDown className="h-4 w-4" aria-hidden />
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogTitle>Select market</DialogTitle>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input autoFocus placeholder="Search" aria-label="Search markets" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Tabs value={quote} onValueChange={setQuote} className="mt-3">
          <TabsList>
            <TabsTrigger controls="pair-panel" value="INR">INR</TabsTrigger>
            <TabsTrigger controls="pair-panel" value="USDT">USDT</TabsTrigger>
          </TabsList>
        </Tabs>
        <TabPanel id="pair-panel" label="Pairs">
        <ul className="mt-2 max-h-80 overflow-y-auto">
          {list.map((p) => {
            const t = tickers.get(p.symbol);
            return (
              <li key={p.symbol}>
                <button
                  className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm hover:bg-muted"
                  onClick={() => {
                    setOpen(false);
                    navigate(`/trade/${p.symbol}`);
                  }}
                >
                  <AssetIcon asset={p.base} className="h-6 w-6" />
                  <span className="font-medium">
                    {p.base}/{p.quote}
                  </span>
                  <span className="ml-auto tabular">{t ? formatPrice(t.last, p.quote) : '—'}</span>
                  {t && <ChangeText value={t.change24h} className="w-16 text-right text-xs" />}
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">No markets found</li>}
        </ul>
        </TabPanel>
      </DialogContent>
    </Dialog>
  );
}
