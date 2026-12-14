import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { QueryState, LoadingRows } from '@/components/ui/states';
import { Alert, Badge } from '@/components/ui/misc';
import { formatCrypto, formatINRCompact, formatPercent } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useAssets, useFees } from '@/features/market/hooks';

export default function FeesPage() {
  useDocumentMeta({ title: 'Fees – NS Exchange', description: 'Maker/taker trading fees, deposit and withdrawal fees per network, GST and TDS on NS Exchange.' });
  const fees = useFees();
  const assets = useAssets();
  return (
    <div className="container max-w-5xl space-y-8 py-8">
      <div>
        <h1 className="text-3xl font-bold">Fees</h1>
        <p className="mt-1 text-muted-foreground">Last updated 14 December 2026. Fees may change with notice; the fee shown before you confirm an order is what applies.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Trading fees</CardTitle>
          <p className="text-sm text-muted-foreground">Your tier is based on your trading volume over the last 30 days, in INR. Makers add liquidity with limit orders that rest on the book; takers remove it.</p>
        </CardHeader>
        <CardContent>
          <QueryState query={fees} loading={<LoadingRows rows={5} />}>
            {(f) => (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <caption className="sr-only">Maker and taker fees by tier</caption>
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 font-medium">Tier</th>
                      <th scope="col" className="py-2 font-medium">30-day volume</th>
                      <th scope="col" className="py-2 text-right font-medium">Maker</th>
                      <th scope="col" className="py-2 text-right font-medium">Taker</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.tiers.map((t, i) => (
                      <tr key={t.tier} className="border-t">
                        <td className="py-2.5">
                          Tier {t.tier} {t.tier === f.userTier && <Badge variant="info" className="ml-1">Default</Badge>}
                        </td>
                        <td className="py-2.5">{i === f.tiers.length - 1 ? `${formatINRCompact(t.minVolume30dInr)}+` : `${formatINRCompact(t.minVolume30dInr)} – ${formatINRCompact(f.tiers[i + 1].minVolume30dInr)}`}</td>
                        <td className="py-2.5 text-right tabular">{formatPercent(Number(t.maker) * 100, 2, false)}</td>
                        <td className="py-2.5 text-right tabular">{formatPercent(Number(t.taker) * 100, 2, false)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </QueryState>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Alert variant="info" title="18% GST on fees">
          Goods and Services Tax at 18% is charged on trading and withdrawal fees, as required under Indian GST law. It is shown separately on every order and in your reports.
        </Alert>
        <Alert variant="info" title="1% TDS when you sell crypto for INR (Section 194S)">
          When you sell crypto for INR (Spot sell, Swap to INR, Sell to bank or P2P sell), 1% of the sale value is deducted as TDS and deposited with the Income Tax Department against your PAN. See it in{' '}
          <Link to="/history/tds" className="underline">
            History → TDS
          </Link>{' '}
          and claim it in your tax return.
        </Alert>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Swap, Sell to bank and P2P</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <caption className="sr-only">Fees for Swap, Sell to bank and P2P</caption>
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-2 pr-4 font-medium">Product</th>
                <th scope="col" className="py-2 pr-4 font-medium">Fee</th>
                <th scope="col" className="py-2 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <th scope="row" className="py-3 pr-4 text-left font-medium">Swap</th>
                <td className="py-3 pr-4">No separate trading fee</td>
                <td className="py-3 text-muted-foreground">The spread is built into the locked quoted rate. GST where applicable and 1% TDS on crypto-to-INR swaps are shown before you confirm.</td>
              </tr>
              <tr className="border-b">
                <th scope="row" className="py-3 pr-4 text-left font-medium">Sell to bank</th>
                <td className="py-3 pr-4">Shown on the quote</td>
                <td className="py-3 text-muted-foreground">Breakdown: gross INR, 1% TDS, fee, 18% GST on the fee and net INR, paid by IMPS to your own verified bank account.</td>
              </tr>
              <tr>
                <th scope="row" className="py-3 pr-4 text-left font-medium">P2P</th>
                <td className="py-3 pr-4">Shown on each offer</td>
                <td className="py-3 text-muted-foreground">Taken from the crypto you receive. 1% TDS applies on P2P sells.</td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>INR deposits and withdrawals</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b"><th scope="row" className="py-2.5 text-left font-normal">INR deposit (IMPS / NEFT / RTGS)</th><td className="py-2.5 text-right font-medium">Free (your bank may charge)</td></tr>
              <tr className="border-b"><th scope="row" className="py-2.5 text-left font-normal">INR withdrawal</th><td className="py-2.5 text-right font-medium">₹10 + GST per withdrawal</td></tr>
              <tr><th scope="row" className="py-2.5 text-left font-normal">Minimum deposit / withdrawal</th><td className="py-2.5 text-right font-medium">₹100</td></tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Crypto deposits and withdrawals</CardTitle>
          <p className="text-sm text-muted-foreground">Crypto deposits are free. Withdrawal fees cover blockchain network costs and can change with network congestion.</p>
        </CardHeader>
        <CardContent>
          <QueryState query={assets} loading={<LoadingRows rows={8} />}>
            {(list) => (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <caption className="sr-only">Crypto withdrawal fees by network</caption>
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 font-medium">Coin</th>
                      <th scope="col" className="py-2 font-medium">Network</th>
                      <th scope="col" className="py-2 text-right font-medium">Min deposit</th>
                      <th scope="col" className="py-2 text-right font-medium">Withdrawal fee</th>
                      <th scope="col" className="py-2 text-right font-medium">Min withdrawal</th>
                      <th scope="col" className="py-2 text-right font-medium">Confirmations</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.flatMap((a) =>
                      a.networks.map((n, i) => (
                        <tr key={`${a.symbol}-${n.id}`} className="border-t">
                          <td className="py-2">{i === 0 ? <span className="font-semibold">{a.symbol}</span> : <span className="sr-only">{a.symbol}</span>}</td>
                          <td className="py-2">{n.name}</td>
                          <td className="py-2 text-right tabular">{formatCrypto(n.minDeposit, a.symbol, { decimals: a.displayDecimals })}</td>
                          <td className="py-2 text-right tabular">{formatCrypto(n.withdrawFee, a.symbol, { decimals: a.displayDecimals })}</td>
                          <td className="py-2 text-right tabular">{formatCrypto(n.minWithdraw, a.symbol, { decimals: a.displayDecimals })}</td>
                          <td className="py-2 text-right tabular">{n.confirmations}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </QueryState>
        </CardContent>
      </Card>
    </div>
  );
}
