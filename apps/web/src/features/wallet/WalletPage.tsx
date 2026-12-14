import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, Eye, EyeOff } from 'lucide-react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/misc';
import { Label } from '@/components/ui/field';
import { QueryState, EmptyState, LoadingRows } from '@/components/ui/states';
import { formatCrypto, formatINR } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { AssetIcon } from '@/features/market/AssetIcon';
import { useAssets } from '@/features/market/hooks';
import { useSession } from '@/features/auth/session';
import { KycGate } from '@/features/kyc/KycGate';

export default function WalletPage() {
  useDocumentMeta({ title: 'Wallet – NS Exchange' });
  const { data: user } = useSession();
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances, refetchInterval: 30_000 });
  const assets = useAssets();
  const [hideSmall, setHideSmall] = useState(false);
  const [hidden, setHidden] = useState(false);
  const total = (balances.data ?? []).reduce((s, b) => s + Number(b.inrValue), 0);
  const kycOk = user?.kycStatus === 'approved';
  const mask = (s: string) => (hidden ? '••••••' : s);

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Wallet</h1>
          <p className="mt-1 flex items-center gap-2 text-muted-foreground">
            Estimated value
            <button onClick={() => setHidden((h) => !h)} aria-label={hidden ? 'Show balances' : 'Hide balances'} className="rounded p-1 hover:bg-muted">
              {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </p>
          <p className="text-3xl font-bold tabular">{balances.isLoading ? '…' : mask(formatINR(total))}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/wallet/deposit/INR">
              <ArrowDownToLine className="h-4 w-4" aria-hidden /> Deposit INR
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/wallet/withdraw/INR">
              <ArrowUpFromLine className="h-4 w-4" aria-hidden /> Withdraw INR
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/swap">Swap</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/sell">Sell to bank</Link>
          </Button>
        </div>
      </div>

      {!kycOk && (
        <div className="mt-6">
          <KycGate action="deposit, trade or withdraw">{null}</KycGate>
        </div>
      )}

      <Card className="mt-6">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-semibold">Balances</h2>
          <div className="flex items-center gap-2">
            <Switch id="hide-small" checked={hideSmall} onCheckedChange={setHideSmall} />
            <Label htmlFor="hide-small" className="text-sm font-normal">
              Hide balances under ₹100
            </Label>
          </div>
        </div>
        <QueryState
          query={balances}
          loading={<LoadingRows rows={6} className="p-4" />}
          isEmpty={(d) => d.every((b) => Number(b.available) + Number(b.inEscrow) + Number(b.inOrders) === 0)}
          empty={<EmptyState title="Your wallet is empty" description={kycOk ? 'Deposit INR from your verified bank account to get started.' : 'Complete KYC to start depositing.'} />}
        >
          {(data) => {
            const rows = data.filter((b) => !hideSmall || Number(b.inrValue) >= 100 || b.asset === 'INR').sort((a, b) => Number(b.inrValue) - Number(a.inrValue));
            const dec = (s: string) => assets.data?.find((a) => a.symbol === s)?.displayDecimals;
            return (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm">
                  <caption className="sr-only">Balances by asset</caption>
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-2 font-medium">Asset</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Available</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">
                        In escrow <span className="font-normal">(P2P)</span>
                      </th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">
                        In orders <span className="font-normal">(spot)</span>
                      </th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">INR value</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => {
                      const isInr = b.asset === 'INR';
                      const fmt = (v: string) => (isInr ? formatINR(v) : formatCrypto(v, b.asset, { symbol: false, decimals: dec(b.asset) }));
                      return (
                        <tr key={b.asset} className="border-t">
                          <td className="px-4 py-3">
                            <span className="flex items-center gap-2 font-semibold">
                              <AssetIcon asset={b.asset} /> {b.asset}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right tabular">{mask(fmt(b.available))}</td>
                          <td className="px-4 py-3 text-right tabular text-muted-foreground">{mask(fmt(b.inEscrow))}</td>
                          <td className="px-4 py-3 text-right tabular text-muted-foreground">{mask(fmt(b.inOrders))}</td>
                          <td className="px-4 py-3 text-right tabular">{mask(formatINR(isInr ? Number(b.available) + Number(b.inEscrow) + Number(b.inOrders) : b.inrValue))}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1">
                              <Button size="sm" variant="ghost" asChild>
                                <Link to={`/wallet/deposit/${b.asset}`}>Deposit</Link>
                              </Button>
                              <Button size="sm" variant="ghost" asChild>
                                <Link to={`/wallet/withdraw/${b.asset}`}>Withdraw</Link>
                              </Button>
                              {!isInr && (
                                <Button size="sm" variant="ghost" asChild>
                                  <Link to={`/spot/${b.asset}-INR`}>Trade</Link>
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          }}
        </QueryState>
      </Card>
      <p className="mt-4 text-sm text-muted-foreground">
        Want to deposit a coin you don't hold yet? Pick it from the{' '}
        <Link to="/wallet/deposit/USDT" className="underline">
          crypto deposit page
        </Link>
        .
      </p>
    </div>
  );
}
