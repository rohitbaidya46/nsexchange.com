import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Printer } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { QueryState, LoadingRows } from '@/components/ui/states';
import { formatCrypto, formatINR } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { DetailRow, TxStatusBadge, WalletPageShell } from '@/features/wallet/common';

export default function SellReceiptPage() {
  useDocumentMeta({ title: 'Sale receipt – NS Exchange' });
  const { id = '' } = useParams();
  const justSold = (useLocation().state as { justSold?: boolean } | null)?.justSold;
  const q = useQuery({ queryKey: qk.sellOrder(id), queryFn: () => api.sell.get(id) });
  return (
    <WalletPageShell title="Sale receipt" back="/history/sells" backLabel="History">
      <QueryState query={q} loading={<LoadingRows rows={8} />}>
        {(o) => (
          <Card>
            <CardContent className="pt-5">
              {justSold && (
                <div className="mb-4 flex items-center gap-3 rounded-md bg-up/10 p-3">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-up" aria-hidden />
                  <p className="font-medium">
                    {formatINR(o.netInr)} sent to {o.bankAccount.bankName} ••••{o.bankAccount.accountLast4} by IMPS.
                  </p>
                </div>
              )}
              <dl>
                <DetailRow label="Status">
                  <TxStatusBadge status={o.status} />
                </DetailRow>
                <DetailRow label="Date (IST)">{formatIstDateTime(o.createdAt)}</DetailRow>
                <DetailRow label="Order ID">
                  <span className="font-mono text-sm">{o.id}</span>
                </DetailRow>
                <DetailRow label="Sold">{formatCrypto(o.amount, o.asset)}</DetailRow>
                <DetailRow label="Live NS Exchange rate">1 {o.asset} = {formatINR(o.rate)}</DetailRow>
                <DetailRow label="Gross">{formatINR(o.grossInr)}</DetailRow>
                <DetailRow label="TDS (1%, Sec 194S)">− {formatINR(o.tdsInr)}</DetailRow>
                <DetailRow label="Fee">− {formatINR(o.feeInr)}</DetailRow>
                <DetailRow label="GST (18% on fee)">− {formatINR(o.gstInr)}</DetailRow>
                <DetailRow label="Net paid">
                  <strong>{formatINR(o.netInr)}</strong>
                </DetailRow>
                <DetailRow label="Paid to">
                  {o.bankAccount.bankName} ••••{o.bankAccount.accountLast4} ({o.bankAccount.ifsc})
                </DetailRow>
                <DetailRow label="IMPS reference (UTR)">
                  <span className="font-mono text-sm">{o.utr ?? 'Pending'}</span>
                </DetailRow>
              </dl>
              <p className="mt-4 text-xs text-muted-foreground">The TDS on this sale is included in your TDS statement and is reported against your PAN in Form 26AS / AIS.</p>
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" aria-hidden /> Print
                </Button>
                <Button asChild variant="outline">
                  <Link to="/history/tds">TDS statement</Link>
                </Button>
                <Button asChild>
                  <Link to="/sell">Sell again</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </QueryState>
    </WalletPageShell>
  );
}
