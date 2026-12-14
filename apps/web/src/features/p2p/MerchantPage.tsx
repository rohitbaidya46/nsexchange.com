import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/misc';
import { LoadingRows, QueryState } from '@/components/ui/states';
import { formatCrypto, formatINR } from '@/lib/format';
import { formatIstDate } from '@/lib/ist';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { MerchantName, MethodChips } from './common';

export default function MerchantPage() {
  const { id = '' } = useParams();
  const merchant = useQuery({ queryKey: qk.p2pMerchant(id), queryFn: () => api.p2p.merchant(id) });
  const offers = useQuery({ queryKey: qk.p2pOffers({ merchantId: id }), queryFn: () => api.p2p.offers({ side: 'buy', merchantId: id }) });
  useDocumentMeta({ title: `${merchant.data?.name ?? 'Merchant'} – P2P merchant – NS Exchange` });
  return (
    <div className="container max-w-4xl py-8">
      <Link to="/p2p" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> P2P marketplace
      </Link>
      <QueryState query={merchant} loading={<LoadingRows rows={4} className="mt-6" />}>
        {(m) => (
          <>
            <h1 className="mt-2 text-3xl font-bold">
              <MerchantName merchant={m} link={false} />
            </h1>
            <div className="mt-2 flex flex-wrap gap-2">
              {m.verified ? <Badge variant="success">Verified merchant</Badge> : <Badge>Unverified</Badge>}
              <Badge variant={m.online ? 'info' : 'default'}>{m.online ? 'Online' : 'Offline'}</Badge>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                ['Trades (30 days)', m.tradeCount30d.toLocaleString('en-IN')],
                ['Completion rate', `${m.completionRate}%`],
                ['Positive feedback', `${m.positiveFeedbackPct}%`],
                ['Avg. release time', `${m.avgReleaseMin} min`],
              ].map(([l, v]) => (
                <Card key={l} className="p-4">
                  <p className="text-xs text-muted-foreground">{l}</p>
                  <p className="mt-1 text-2xl font-bold tabular">{v}</p>
                </Card>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              On NS Exchange since {formatIstDate(Date.parse(m.joinedAt))}. {m.verified ? 'Verified merchants have passed enhanced KYC and source-of-funds checks.' : 'This merchant has not completed merchant verification yet.'}
            </p>
          </>
        )}
      </QueryState>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Active offers</CardTitle>
        </CardHeader>
        <CardContent>
          <QueryState query={offers} loading={<LoadingRows rows={3} />} isEmpty={(d) => !d.length} empty={<p className="text-sm text-muted-foreground">No active offers.</p>}>
            {(list) => (
              <ul className="divide-y">
                {list.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium">
                        {o.side === 'buy' ? 'Sells' : 'Buys'} USDT at <span className="tabular">{formatINR(o.price)}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatINR(o.minInr, 0)} – {formatINR(o.maxInr, 0)} · {formatCrypto(o.availableQty, 'USDT')} available
                      </p>
                    </div>
                    <MethodChips methods={o.paymentMethods} />
                    <Button asChild size="sm" variant="outline">
                      <Link to={o.side === 'sell' ? '/p2p?side=sell' : '/p2p'}>{o.side === 'buy' ? 'Buy USDT' : 'Sell USDT'}</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </CardContent>
      </Card>
    </div>
  );
}
