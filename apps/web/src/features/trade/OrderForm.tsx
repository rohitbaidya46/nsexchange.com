import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { Balance, FeeSchedule, OrderType, Pair, Side } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/field';
import { Alert, Slider } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { formatNumber, formatPercent } from '@/lib/format';
import { previewOrder, qtyForPercent, validateOrder } from './orderMath';

const TYPES: { v: OrderType; l: string }[] = [
  { v: 'limit', l: 'Limit' },
  { v: 'market', l: 'Market' },
  { v: 'stop_limit', l: 'Stop-limit' },
];

export interface OrderFormProps {
  pair: Pair;
  lastPrice: number;
  balances: Balance[];
  fees?: FeeSchedule;
  pickedPrice?: { price: string; n: number };
}

function NumField({ id, label, unit, value, onChange, error, disabled }: { id: string; label: string; unit: string; value: string; onChange: (v: string) => void; error?: string; disabled?: boolean }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className="pr-14 text-right tabular"
          value={value}
          onChange={(e) => {
            const v = e.target.value.replace(/,/g, '');
            if (/^\d*\.?\d*$/.test(v)) onChange(v);
          }}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function OrderForm({ pair, lastPrice, balances, fees, pickedPrice }: OrderFormProps) {
  const qc = useQueryClient();
  const [side, setSide] = useState<Side>('buy');
  const [type, setType] = useState<OrderType>('limit');
  const [price, setPrice] = useState('');
  const [stop, setStop] = useState('');
  const [qty, setQty] = useState('');
  const [pct, setPct] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [placed, setPlaced] = useState<string | null>(null);

  // Reset when switching markets; seed the price from the last trade.
  useEffect(() => {
    setPrice(lastPrice ? lastPrice.toFixed(pair.priceDecimals) : '');
    setQty('');
    setStop('');
    setPct(0);
    setErrors({});
  }, [pair.symbol]);
  useEffect(() => {
    if (!price && lastPrice) setPrice(lastPrice.toFixed(pair.priceDecimals));
  }, [lastPrice]);
  useEffect(() => {
    if (pickedPrice && type !== 'market') setPrice(pickedPrice.price);
  }, [pickedPrice, type]);

  const tier = fees?.tiers.find((t) => t.tier === fees.userTier) ?? fees?.tiers[0];
  // A limit order may fill as taker, so the estimate always uses the (higher) taker rate.
  const feeRate = Number(tier?.taker ?? 0.0025);
  const gstRate = Number(fees?.gstRate ?? 0.18);
  const tdsRate = Number(fees?.tdsRate ?? 0.01);
  const avail = (asset: string) => Number(balances.find((b) => b.asset === asset)?.available ?? 0);
  const available = side === 'buy' ? avail(pair.quote) : avail(pair.base);
  const execPrice = type === 'market' ? lastPrice : Number(price);
  const qtyNum = Number(qty);
  const preview = useMemo(() => previewOrder({ side, type, price: execPrice || 0, qty: qtyNum || 0, feeRate, gstRate, tdsRate }), [side, type, execPrice, qtyNum, feeRate, gstRate, tdsRate]);

  const onPct = (p: number) => {
    setPct(p);
    const q = qtyForPercent({ side, percent: p, available, price: execPrice || lastPrice, feeRate, gstRate, qtyDecimals: pair.qtyDecimals });
    setQty(q ? q.toFixed(pair.qtyDecimals) : '');
    setErrors((e) => ({ ...e, qty: '' }));
  };

  const place = useMutation({
    mutationFn: () =>
      api.orders.place({
        symbol: pair.symbol,
        side,
        type,
        price: type === 'market' ? undefined : price,
        stopPrice: type === 'stop_limit' ? stop : undefined,
        qty,
        clientOrderId: crypto.randomUUID(),
      }),
    onSuccess: (o) => {
      setConfirming(false);
      setQty('');
      setPct(0);
      setPlaced(o.status === 'filled' ? `Order filled: ${side === 'buy' ? 'bought' : 'sold'} ${o.filledQty} ${pair.base}.` : `Order placed: ${side} ${o.qty} ${pair.base} at ${o.price}.`);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: qk.balances });
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setPlaced(null);
    const errs = validateOrder({ side, type, price: Number(price), stopPrice: Number(stop), lastPrice, qty: qtyNum, minQty: Number(pair.minQty), minNotional: Number(pair.minNotional), available, feeRate, gstRate, quote: pair.quote, base: pair.base });
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      place.reset();
      setConfirming(true);
    }
  };

  const q = pair.quote;
  const fmtQ = (n: number) => `${formatNumber(n, 2)} ${q}`;
  const sideLabel = side === 'buy' ? 'Buy' : 'Sell';

  return (
    <div className="p-3">
      <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1" role="tablist" aria-label="Order side">
        {(['buy', 'sell'] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={side === s}
            onClick={() => {
              setSide(s);
              setPct(0);
              setQty('');
              setErrors({});
            }}
            className={cn('rounded py-1.5 text-sm font-semibold capitalize', side === s ? (s === 'buy' ? 'bg-up text-white dark:text-background' : 'bg-down text-white dark:text-background') : 'text-muted-foreground')}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-3 text-sm" role="tablist" aria-label="Order type">
        {TYPES.map((t) => (
          <button key={t.v} role="tab" aria-selected={type === t.v} onClick={() => { setType(t.v); setErrors({}); }} className={cn('border-b-2 pb-1 font-medium', type === t.v ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground')}>
            {t.l}
          </button>
        ))}
      </div>

      <form noValidate onSubmit={submit} className="mt-3 space-y-3" aria-label={`${sideLabel} ${pair.base}`}>
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>Available</span>
          <span className="tabular text-foreground">
            {formatNumber(available, side === 'buy' ? 2 : pair.qtyDecimals)} {side === 'buy' ? q : pair.base}
          </span>
        </p>
        {type === 'stop_limit' && <NumField id="of-stop" label="Stop price" unit={q} value={stop} onChange={setStop} error={errors.stopPrice} />}
        {type === 'market' ? (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Price</Label>
            <div className="flex h-10 items-center justify-end rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground">Best market price</div>
          </div>
        ) : (
          <NumField id="of-price" label={type === 'stop_limit' ? 'Limit price' : 'Price'} unit={q} value={price} onChange={setPrice} error={errors.price} />
        )}
        <NumField id="of-qty" label="Amount" unit={pair.base} value={qty} onChange={(v) => { setQty(v); setPct(0); setErrors((e) => ({ ...e, qty: '' })); }} error={errors.qty} />
        <div className="space-y-1.5 px-1">
          <Slider value={[pct]} min={0} max={100} step={1} onValueChange={([v]) => onPct(v)} thumbLabel="Percent of available balance" />
          <div className="flex justify-between">
            {[25, 50, 75, 100].map((p) => (
              <button key={p} type="button" onClick={() => onPct(p)} className={cn('rounded px-1.5 text-[11px]', pct === p ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {p}%
              </button>
            ))}
          </div>
        </div>

        <dl className="space-y-1 rounded-md bg-muted/40 p-2 text-xs" aria-label="Order summary">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Order value</dt>
            <dd className="tabular">{fmtQ(preview.notional)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Est. fee (up to {formatPercent(feeRate * 100, 2, false)})</dt>
            <dd className="tabular">{fmtQ(preview.fee)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">GST on fee ({formatPercent(gstRate * 100, 0, false)})</dt>
            <dd className="tabular">{fmtQ(preview.gst)}</dd>
          </div>
          {side === 'sell' && (
            <div className="flex justify-between" data-testid="tds-line">
              <dt className="text-muted-foreground">Est. TDS ({formatPercent(tdsRate * 100, 0, false)}, Sec. 194S)</dt>
              <dd className="tabular">{fmtQ(preview.tds)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t pt-1 font-semibold">
            <dt>{side === 'buy' ? 'Total cost' : 'You receive (est.)'}</dt>
            <dd className="tabular">{fmtQ(preview.total)}</dd>
          </div>
        </dl>

        {placed && <Alert variant="success">{placed}</Alert>}
        <Button type="submit" variant={side === 'buy' ? 'buy' : 'sell'} className="w-full">
          {sideLabel} {pair.base}
        </Button>
      </form>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>
            Confirm {side} order
          </DialogTitle>
          <DialogDescription>
            {TYPES.find((t) => t.v === type)!.l} {side} {qty} {pair.base} {type === 'market' ? 'at market price' : `at ${formatNumber(price, pair.priceDecimals)} ${q}`}
            {type === 'stop_limit' && `, triggers at ${formatNumber(stop, pair.priceDecimals)} ${q}`}.
          </DialogDescription>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Order value</dt><dd className="tabular">{fmtQ(preview.notional)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Trading fee (est.)</dt><dd className="tabular">{fmtQ(preview.fee)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">GST 18% on fee</dt><dd className="tabular">{fmtQ(preview.gst)}</dd></div>
            {side === 'sell' && (
              <div className="flex justify-between"><dt className="text-muted-foreground">TDS 1% (est.)</dt><dd className="tabular">{fmtQ(preview.tds)}</dd></div>
            )}
            <div className="flex justify-between border-t pt-1.5 font-semibold"><dt>{side === 'buy' ? 'Total cost' : 'You receive (est.)'}</dt><dd className="tabular">{fmtQ(preview.total)}</dd></div>
          </dl>
          {side === 'sell' && <p className="mt-3 text-xs text-muted-foreground">TDS is deducted under Section 194S of the Income-tax Act and reported against your PAN. You can claim it when filing your return.</p>}
          {type === 'market' && <p className="mt-2 text-xs text-muted-foreground">Market orders fill at the best available prices, which may differ from the estimate.</p>}
          {place.isError && <Alert variant="danger" className="mt-3">{isApiError(place.error) ? place.error.message : 'Order failed. Please try again.'}</Alert>}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant={side === 'buy' ? 'buy' : 'sell'} loading={place.isPending} onClick={() => place.mutate()}>
              Confirm {side}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
