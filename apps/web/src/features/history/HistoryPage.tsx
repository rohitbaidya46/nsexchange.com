import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import type { Deposit, HistoryKind, HistoryQuery, OtcRequest, P2pOrder, SellOrder, Swap, TdsEntry, TradeFill, Withdrawal } from '@/api/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/field';
import { Alert } from '@/components/ui/misc';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, QueryState, LoadingRows } from '@/components/ui/states';
import { formatCrypto, formatINR, formatNumber } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { downloadBlob, downloadCsv, financialYear } from '@/lib/csv';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { cn } from '@/lib/cn';
import { TxStatusBadge } from '@/features/wallet/common';
import { P2pStatusBadge } from '@/features/p2p/common';

const TABS: { v: HistoryKind; l: string }[] = [
  { v: 'trades', l: 'Trades' },
  { v: 'swaps', l: 'Swaps' },
  { v: 'sells', l: 'Sell to bank' },
  { v: 'p2p', l: 'P2P' },
  { v: 'otc', l: 'OTC' },
  { v: 'deposits', l: 'Deposits' },
  { v: 'withdrawals', l: 'Withdrawals' },
  { v: 'tds', l: 'TDS' },
];

interface Column<T> {
  h: string;
  get: (r: T) => React.ReactNode;
  csv: (r: T) => string | number;
  right?: boolean;
}

const fmtAsset = (v: string, a: string) => (a === 'INR' ? formatINR(v) : formatCrypto(v, a));
const fmtQuote = (v: string, symbol: string) => (symbol.endsWith('-INR') ? formatINR(v) : `${formatNumber(v, 2)} USDT`);

const COLS = {
  trades: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.ts), csv: (r) => formatIstDateTime(r.ts) },
    { h: 'Pair', get: (r) => r.symbol.replace('-', '/'), csv: (r) => r.symbol },
    { h: 'Side', get: (r) => <span className={cn('font-medium capitalize', r.side === 'buy' ? 'text-up' : 'text-down')}>{r.side}</span>, csv: (r) => r.side },
    { h: 'Price', get: (r) => fmtQuote(r.price, r.symbol), csv: (r) => r.price, right: true },
    { h: 'Amount', get: (r) => formatCrypto(r.qty, r.symbol.split('-')[0]), csv: (r) => r.qty, right: true },
    { h: 'Total', get: (r) => fmtQuote(r.quoteQty, r.symbol), csv: (r) => r.quoteQty, right: true },
    { h: 'Fee', get: (r) => fmtQuote(r.fee, r.symbol), csv: (r) => r.fee, right: true },
    { h: 'GST', get: (r) => fmtQuote(r.gst, r.symbol), csv: (r) => r.gst, right: true },
    { h: 'TDS', get: (r) => fmtQuote(r.tds, r.symbol), csv: (r) => r.tds, right: true },
  ] as Column<TradeFill>[],
  swaps: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'From', get: (r) => fmtAsset(r.amountFrom, r.from), csv: (r) => `${r.amountFrom} ${r.from}` },
    { h: 'To', get: (r) => fmtAsset(r.amountTo, r.to), csv: (r) => `${r.amountTo} ${r.to}` },
    { h: 'Rate', get: (r) => `1 ${r.from} = ${formatNumber(r.rate, r.to === 'INR' ? 2 : 8, 2)} ${r.to}`, csv: (r) => r.rate, right: true },
    { h: 'GST', get: (r) => formatINR(r.gstInr), csv: (r) => r.gstInr, right: true },
    { h: 'TDS', get: (r) => formatINR(r.tdsInr), csv: (r) => r.tdsInr, right: true },
    { h: 'Status', get: (r) => <TxStatusBadge status={r.status} />, csv: (r) => r.status },
  ] as Column<Swap>[],
  sells: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'Sold', get: (r) => <Link className="text-primary hover:underline" to={`/sell/${r.id}`}>{formatCrypto(r.amount, r.asset)}</Link>, csv: (r) => `${r.amount} ${r.asset}` },
    { h: 'Gross', get: (r) => formatINR(r.grossInr), csv: (r) => r.grossInr, right: true },
    { h: 'TDS (1%)', get: (r) => formatINR(r.tdsInr), csv: (r) => r.tdsInr, right: true },
    { h: 'Fee + GST', get: (r) => formatINR(Number(r.feeInr) + Number(r.gstInr)), csv: (r) => (Number(r.feeInr) + Number(r.gstInr)).toFixed(2), right: true },
    { h: 'Net to bank', get: (r) => formatINR(r.netInr), csv: (r) => r.netInr, right: true },
    { h: 'UTR', get: (r) => <span className="font-mono text-xs">{r.utr ?? '—'}</span>, csv: (r) => r.utr ?? '' },
    { h: 'Status', get: (r) => <TxStatusBadge status={r.status} />, csv: (r) => r.status },
  ] as Column<SellOrder>[],
  p2p: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'Order', get: (r) => <Link className="font-mono text-xs text-primary hover:underline" to={`/p2p/order/${r.id}`}>{r.id}</Link>, csv: (r) => r.id },
    { h: 'Side', get: (r) => <span className={cn('font-medium capitalize', r.side === 'buy' ? 'text-up' : 'text-down')}>{r.side}</span>, csv: (r) => r.side },
    { h: 'Merchant', get: (r) => r.offer.merchant.name, csv: (r) => r.offer.merchant.name },
    { h: 'Price', get: (r) => formatINR(r.offer.price), csv: (r) => r.offer.price, right: true },
    { h: 'INR', get: (r) => formatINR(r.amountInr), csv: (r) => r.amountInr, right: true },
    { h: 'USDT', get: (r) => formatCrypto(r.side === 'buy' ? r.netQty : r.qty, 'USDT'), csv: (r) => (r.side === 'buy' ? r.netQty : r.qty), right: true },
    { h: 'Fee (USDT)', get: (r) => formatCrypto(r.feeQty, 'USDT'), csv: (r) => r.feeQty, right: true },
    { h: 'TDS', get: (r) => formatINR(r.tdsInr), csv: (r) => r.tdsInr, right: true },
    { h: 'Status', get: (r) => <P2pStatusBadge status={r.status} />, csv: (r) => r.status },
  ] as Column<P2pOrder>[],
  otc: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'Reference', get: (r) => <span className="font-mono text-xs">{r.id}</span>, csv: (r) => r.id },
    { h: 'Side', get: (r) => <span className={cn('font-medium capitalize', r.side === 'buy' ? 'text-up' : 'text-down')}>{r.side}</span>, csv: (r) => r.side },
    { h: 'Coin', get: (r) => r.asset, csv: (r) => r.asset },
    { h: 'Amount', get: (r) => (r.amountCurrency === 'INR' ? formatINR(r.amount, 0) : formatCrypto(r.amount, r.asset)), csv: (r) => `${r.amount} ${r.amountCurrency === 'INR' ? 'INR' : r.asset}`, right: true },
    { h: 'Settlement', get: (r) => ({ inr_bank: 'Bank (INR)', wallet: 'Wallet', usdt: 'USDT' })[r.settlement], csv: (r) => r.settlement },
    { h: 'Status', get: (r) => <span className="capitalize">{r.status.replace('_', ' ')}</span>, csv: (r) => r.status },
  ] as Column<OtcRequest>[],
  deposits: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'Asset', get: (r) => `${r.asset}${r.network ? ` · ${r.network}` : ''}`, csv: (r) => `${r.asset}${r.network ? ` ${r.network}` : ''}` },
    { h: 'Amount', get: (r) => (r.asset === 'INR' ? formatINR(r.amount) : formatCrypto(r.amount, r.asset)), csv: (r) => r.amount, right: true },
    { h: 'Reference', get: (r) => <span className="font-mono text-xs">{r.reference.length > 24 ? `${r.reference.slice(0, 10)}…${r.reference.slice(-8)}` : r.reference}</span>, csv: (r) => r.reference },
    { h: 'Confirmations', get: (r) => (r.requiredConfirmations ? `${r.confirmations}/${r.requiredConfirmations}` : '—'), csv: (r) => (r.requiredConfirmations ? `${r.confirmations}/${r.requiredConfirmations}` : '') },
    { h: 'Status', get: (r) => <TxStatusBadge status={r.status} />, csv: (r) => r.status },
  ] as Column<Deposit>[],
  withdrawals: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.createdAt), csv: (r) => formatIstDateTime(r.createdAt) },
    { h: 'Asset', get: (r) => `${r.asset}${r.network ? ` · ${r.network}` : ''}`, csv: (r) => `${r.asset}${r.network ? ` ${r.network}` : ''}` },
    { h: 'Amount', get: (r) => (r.asset === 'INR' ? formatINR(r.amount) : formatCrypto(r.amount, r.asset)), csv: (r) => r.amount, right: true },
    { h: 'Fee', get: (r) => (r.asset === 'INR' ? formatINR(r.fee) : formatCrypto(r.fee, r.asset)), csv: (r) => r.fee, right: true },
    { h: 'To', get: (r) => <span className="font-mono text-xs">{r.destination}</span>, csv: (r) => r.destination },
    { h: 'Status', get: (r) => <TxStatusBadge status={r.status} />, csv: (r) => r.status },
  ] as Column<Withdrawal>[],
  tds: [
    { h: 'Date (IST)', get: (r) => formatIstDateTime(r.ts), csv: (r) => formatIstDateTime(r.ts) },
    { h: 'Reference', get: (r) => <span className="font-mono text-xs">{r.reference}</span>, csv: (r) => r.reference },
    { h: 'Pair', get: (r) => r.symbol.replace('-', '/'), csv: (r) => r.symbol },
    { h: 'Sale value', get: (r) => formatINR(r.saleValueInr), csv: (r) => r.saleValueInr, right: true },
    { h: 'TDS deducted', get: (r) => formatINR(r.tdsInr), csv: (r) => r.tdsInr, right: true },
    { h: 'Section', get: (r) => r.section, csv: (r) => r.section },
  ] as Column<TdsEntry>[],
};

const FETCH = { trades: api.history.trades, swaps: api.history.swaps, sells: api.history.sells, p2p: api.history.p2p, otc: api.history.otc, deposits: api.history.deposits, withdrawals: api.history.withdrawals, tds: api.history.tds } as const;

function fyOptions(): string[] {
  const now = financialYear(new Date());
  const start = Number(now.slice(0, 4));
  return [0, 1, 2].map((i) => `${start - i}-${String((start - i + 1) % 100).padStart(2, '0')}`);
}

export default function HistoryPage() {
  useDocumentMeta({ title: 'History & reports – NS Exchange' });
  const { tab = 'trades' } = useParams();
  const kind = (TABS.some((t) => t.v === tab) ? tab : 'trades') as HistoryKind;
  const navigate = useNavigate();
  const [range, setRange] = useState<HistoryQuery>({});
  const q = useQuery({ queryKey: qk.history(kind, range), queryFn: () => (FETCH[kind] as (q: HistoryQuery) => Promise<{ items: unknown[] }>)(range) });
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string>();
  const [fy, setFy] = useState(fyOptions()[0]);
  const cols = COLS[kind] as Column<unknown>[];

  const exportPdf = async (path: 'pdf' | 'tax') => {
    setExportError(undefined);
    setExporting(path);
    try {
      const res = path === 'tax' ? await api.history.taxStatement(fy) : await api.history.exportFile(kind, 'pdf', range);
      const name = path === 'tax' ? `nsexchange-tax-statement-FY${fy}.pdf` : `nsexchange-${kind}.pdf`;
      downloadBlob(await res.blob(), name);
    } catch {
      setExportError('Could not generate the file. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const total = kind === 'tds' && q.data ? (q.data.items as TdsEntry[]).reduce((s, r) => s + Number(r.tdsInr), 0) : null;

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold">History & reports</h1>
      <p className="mt-1 text-muted-foreground">All times are in IST.</p>

      <Card className="mt-6 flex flex-col gap-3 p-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <FileText className="h-4 w-4" aria-hidden /> Annual tax statement
          </p>
          <p className="text-sm text-muted-foreground">Trades, fees, GST and TDS for an Indian financial year (April–March), for filing your ITR.</p>
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="fy">Financial year</Label>
            <Select id="fy" value={fy} onChange={(e) => setFy(e.target.value)} className="w-36">
              {fyOptions().map((f) => (
                <option key={f} value={f}>
                  FY {f}
                </option>
              ))}
            </Select>
          </div>
          <Button onClick={() => exportPdf('tax')} loading={exporting === 'tax'}>
            <Download className="h-4 w-4" aria-hidden /> Download PDF
          </Button>
        </div>
      </Card>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <Tabs value={kind} onValueChange={(v) => navigate(`/history/${v}`)}>
          <TabsList aria-label="History type">
            {TABS.map((t) => (
              <TabsTrigger controls="history-panel" key={t.v} value={t.v}>
                {t.l}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={range.from ?? ''} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value || undefined }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={range.to ?? ''} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value || undefined }))} />
          </div>
          <Button
            variant="outline"
            disabled={!q.data?.items.length}
            onClick={() => downloadCsv(`nsexchange-${kind}${range.from ? `-${range.from}` : ''}${range.to ? `-to-${range.to}` : ''}.csv`, cols.map((c) => c.h), (q.data?.items ?? []).map((r) => cols.map((c) => c.csv(r))))}
          >
            <Download className="h-4 w-4" aria-hidden /> CSV
          </Button>
          <Button variant="outline" disabled={!q.data?.items.length} loading={exporting === 'pdf'} onClick={() => exportPdf('pdf')}>
            <Download className="h-4 w-4" aria-hidden /> PDF
          </Button>
        </div>
      </div>
      {exportError && <Alert variant="danger" className="mt-3">{exportError}</Alert>}

      {kind === 'tds' && total !== null && (
        <Alert variant="info" className="mt-4" title={`Total TDS in this period: ${formatINR(total)}`}>
          TDS under Section 194S is deposited against your PAN and appears in Form 26AS / AIS. You can claim it when filing your return.
        </Alert>
      )}

      <Card id="history-panel" role="tabpanel" aria-label="History records" className="mt-4 overflow-hidden">
        <QueryState
          query={q}
          loading={<LoadingRows rows={6} className="p-4" />}
          isEmpty={(d) => d.items.length === 0}
          empty={<EmptyState title={`No ${TABS.find((t) => t.v === kind)!.l.toLowerCase()} yet`} description={range.from || range.to ? 'Try a wider date range.' : undefined} />}
        >
          {(d) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <caption className="sr-only">{TABS.find((t) => t.v === kind)!.l} history</caption>
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    {cols.map((c) => (
                      <th key={c.h} scope="col" className={cn('px-4 py-2 font-medium', c.right && 'text-right')}>
                        {c.h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((r, i) => (
                    <tr key={(r as { id: string }).id ?? i} className="border-b last:border-0">
                      {cols.map((c) => (
                        <td key={c.h} className={cn('px-4 py-2.5', c.right && 'text-right tabular')}>
                          {c.get(r)}
                        </td>
                      ))}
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
