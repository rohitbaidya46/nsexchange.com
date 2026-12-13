import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, Skeleton } from '@/components/ui/misc';
import { CopyButton } from '@/components/ui/copy-button';
import { ErrorState, QueryState, LoadingRows } from '@/components/ui/states';
import { formatCrypto } from '@/lib/format';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useAssets } from '@/features/market/hooks';
import { KycGate } from '@/features/kyc/KycGate';
import { DetailRow, WalletPageShell } from './common';

export default function CryptoDepositPage() {
  const { asset: param = 'USDT' } = useParams();
  const asset = param.toUpperCase();
  useDocumentMeta({ title: `Deposit ${asset} – NS Exchange` });
  return (
    <WalletPageShell title={`Deposit ${asset}`} description="Send crypto from another wallet or exchange to your NS Exchange address.">
      <KycGate action="deposit crypto">
        <Content asset={asset} />
      </KycGate>
    </WalletPageShell>
  );
}

function Content({ asset }: { asset: string }) {
  const navigate = useNavigate();
  const assets = useAssets();
  const info = assets.data?.find((a) => a.symbol === asset);
  const [networkId, setNetworkId] = useState<string>('');
  const network = info?.networks.find((n) => n.id === networkId);
  const addr = useQuery({
    queryKey: qk.depositAddress(asset, networkId),
    queryFn: () => api.wallet.depositAddress(asset, networkId),
    enabled: !!network,
  });

  if (assets.isLoading) return <LoadingRows rows={4} />;
  if (assets.isError) return <ErrorState error={assets.error} onRetry={() => assets.refetch()} />;
  if (!info) return <ErrorState title="Unsupported asset" error={new Error(`${asset} isn't supported on NS Exchange.`)} />;

  return (
    <Card>
      <CardContent className="space-y-5 pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="dep-asset" label="Coin">
            {(a) => (
              <Select {...a} value={asset} onChange={(e) => { setNetworkId(''); navigate(`/wallet/deposit/${e.target.value}`); }}>
                {assets.data!.map((x) => (
                  <option key={x.symbol} value={x.symbol}>
                    {x.symbol} – {x.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="dep-network" label="Network" hint="Must match the network you send from.">
            {(a) => (
              <Select {...a} value={networkId} onChange={(e) => setNetworkId(e.target.value)}>
                <option value="">Select network…</option>
                {info.networks.map((n) => (
                  <option key={n.id} value={n.id} disabled={!n.depositEnabled}>
                    {n.name}
                    {!n.depositEnabled ? ' (suspended)' : ''}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {!network ? (
          <Alert variant="info">Choose the network first. Sending on the wrong network can mean your funds are lost.</Alert>
        ) : (
          <QueryState
            query={addr}
            loading={
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <Skeleton className="h-44 w-44" />
                <Skeleton className="h-10 w-full" />
              </div>
            }
          >
            {(d) => (
              <div className="space-y-5">
                <Alert variant="warning" title={`Send only ${asset} on ${network.name}`}>
                  Sending any other coin, or using another network, may result in permanent loss.
                </Alert>
                <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                  <div className="rounded-lg bg-white p-3">
                    <QRCodeSVG value={d.address} size={168} level="M" title={`${asset} deposit address QR code`} />
                  </div>
                  <dl className="w-full min-w-0 flex-1">
                    <dt className="text-sm text-muted-foreground">Deposit address</dt>
                    <dd className="mt-1 flex items-start gap-2">
                      <code className="min-w-0 flex-1 break-all rounded bg-muted px-2 py-1.5 font-mono text-sm">{d.address}</code>
                      <CopyButton value={d.address} />
                    </dd>
                    {d.memo && (
                      <>
                        <dt className="mt-4 text-sm text-muted-foreground">{network.memoLabel ?? 'Memo / tag'} (required)</dt>
                        <dd className="mt-1 flex items-center gap-2">
                          <code className="rounded bg-muted px-2 py-1.5 font-mono text-sm">{d.memo}</code>
                          <CopyButton value={d.memo} />
                        </dd>
                      </>
                    )}
                  </dl>
                </div>
                {d.memo && (
                  <Alert variant="danger" title={`${network.memoLabel ?? 'Memo'} is required`}>
                    Include both the address and the {network.memoLabel?.toLowerCase() ?? 'memo'}. Deposits without it cannot be credited automatically.
                  </Alert>
                )}
                <dl>
                  <DetailRow label="Minimum deposit">{formatCrypto(d.minDeposit, asset)}</DetailRow>
                  <DetailRow label="Confirmations required">{d.confirmations}</DetailRow>
                  <DetailRow label="Expected arrival">~{network.etaMinutes} min after confirmations</DetailRow>
                </dl>
                <p className="text-xs text-muted-foreground">Deposits below the minimum are not credited. Crypto received from sanctioned or high-risk sources may be held for review as required by law.</p>
              </div>
            )}
          </QueryState>
        )}
      </CardContent>
    </Card>
  );
}
