import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileUp } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { Network, OwnershipProof, TravelRuleDestination } from '@/api/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, RadioCard, RadioGroup } from '@/components/ui/misc';
import { CopyButton } from '@/components/ui/copy-button';
import { ErrorState, LoadingRows } from '@/components/ui/states';
import { floorTo, formatCrypto } from '@/lib/format';
import { shortAddress } from '@/lib/mask';
import { cn } from '@/lib/cn';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useAssets } from '@/features/market/hooks';
import { useSession } from '@/features/auth/session';
import { KycGate } from '@/features/kyc/KycGate';
import { CheckRow } from '@/features/auth/SignupPage';
import { TwoStepCodes, validateCodes } from '@/features/auth/SecurityPrompts';
import { DetailRow, WalletPageShell } from './common';
import { validateTravelRule, validateWithdrawDetails } from './withdrawSchema';

type Step = 'details' | 'travel' | 'confirm';
const STEP_LABELS: Record<Step, string> = { details: '1. Details', travel: '2. Destination', confirm: '3. Confirm' };

export default function CryptoWithdrawPage() {
  const { asset: param = 'USDT' } = useParams();
  const asset = param.toUpperCase();
  useDocumentMeta({ title: `Withdraw ${asset} – NS Exchange` });
  return (
    <WalletPageShell title={`Withdraw ${asset}`} description="Send crypto to another exchange or to your own wallet.">
      <KycGate action="withdraw crypto">
        <Content key={asset} asset={asset} />
      </KycGate>
    </WalletPageShell>
  );
}

function Content({ asset }: { asset: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: user } = useSession();
  const assets = useAssets();
  const balances = useQuery({ queryKey: qk.balances, queryFn: api.wallet.balances });
  const whitelist = useQuery({ queryKey: qk.whitelist, queryFn: api.wallet.whitelist });
  const vasps = useQuery({ queryKey: qk.vasps, queryFn: api.wallet.vasps, staleTime: 3600_000 });
  const info = assets.data?.find((a) => a.symbol === asset);
  const available = Number(balances.data?.find((b) => b.asset === asset)?.available ?? 0);

  const [step, setStep] = useState<Step>('details');
  const [networkId, setNetworkId] = useState('');
  const [d, setD] = useState({ address: '', memo: '', amount: '' });
  const [t, setT] = useState({ kind: '' as 'exchange' | 'self_hosted' | '', exchangeId: '', beneficiaryName: '', declaration: false, proofMethod: 'signature' as 'signature' | 'screenshot', signature: '', proofFile: null as File | null });
  const [save, setSave] = useState({ on: false, label: '' });
  const [codes, setCodes] = useState({ totp: '', otp: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const network: Network | undefined = info?.networks.find((n) => n.id === networkId);
  const proofMessage = useMemo(() => `I, ${user?.name ?? 'the account holder'}, confirm I own ${d.address.trim()} (NS Exchange ${new Date().toISOString().slice(0, 10)})`, [user?.name, d.address]);
  const savedAddrs = (whitelist.data ?? []).filter((w) => w.asset === asset && (!networkId || w.network === networkId));
  const isWhitelisted = savedAddrs.some((w) => w.address === d.address.trim());

  const submit = useMutation({
    mutationFn: async () => {
      let travelRule: TravelRuleDestination;
      if (t.kind === 'exchange') travelRule = { kind: 'exchange', exchangeId: t.exchangeId, beneficiaryName: t.beneficiaryName.trim() };
      else {
        let proof: OwnershipProof;
        if (t.proofMethod === 'signature') proof = { method: 'signature', message: proofMessage, signature: t.signature.trim() };
        else proof = { method: 'screenshot', fileId: (await api.wallet.uploadProof(t.proofFile!)).fileId };
        travelRule = { kind: 'self_hosted', declarationAccepted: true, ownershipProof: proof };
      }
      return api.wallet.withdrawCrypto({
        asset,
        network: networkId,
        address: d.address.trim(),
        memo: d.memo.trim() || undefined,
        amount: d.amount,
        travelRule,
        saveToWhitelist: save.on && !isWhitelisted,
        whitelistLabel: save.label.trim() || undefined,
        totp: codes.totp,
        otp: codes.otp,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.balances });
      void qc.invalidateQueries({ queryKey: qk.whitelist });
      void qc.invalidateQueries({ queryKey: ['history'] });
    },
  });

  if (assets.isLoading || balances.isLoading) return <LoadingRows rows={5} />;
  if (assets.isError) return <ErrorState error={assets.error} onRetry={() => assets.refetch()} />;
  if (!info) return <ErrorState title="Unsupported asset" error={new Error(`${asset} isn't supported.`)} />;

  if (submit.isSuccess) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-up" aria-hidden />
        <h2 className="mt-3 text-xl font-bold">Withdrawal submitted</h2>
        <p className="mt-2 text-muted-foreground">
          {formatCrypto(submit.data.amount, asset)} to {submit.data.destination}. We'll email you when it's broadcast. Typical time: ~{network?.etaMinutes} min.
        </p>
        <Button asChild className="mt-4">
          <Link to="/history/withdrawals">Track withdrawal</Link>
        </Button>
      </Card>
    );
  }

  const fee = Number(network?.withdrawFee ?? 0);
  const amt = Number(d.amount);
  const receive = Math.max(0, amt - fee);
  const dec = info.displayDecimals;

  return (
    <Card>
      <CardContent className="space-y-5 pt-5">
        <ol className="flex gap-2 text-xs" aria-label="Withdrawal steps">
          {(Object.keys(STEP_LABELS) as Step[]).map((s) => (
            <li key={s} aria-current={step === s ? 'step' : undefined} className={cn('flex-1 rounded-md border px-2 py-1.5 text-center', step === s ? 'border-primary bg-primary/10 font-semibold' : 'text-muted-foreground')}>
              {STEP_LABELS[s]}
            </li>
          ))}
        </ol>

        {step === 'details' && (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const errs = validateWithdrawDetails(d, network, available);
              setErrors(errs);
              if (!Object.keys(errs).length) setStep('travel');
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="wd-asset" label="Coin">
                {(a) => (
                  <Select {...a} value={asset} onChange={(e) => navigate(`/wallet/withdraw/${e.target.value}`)}>
                    {assets.data!.map((x) => (
                      <option key={x.symbol} value={x.symbol}>
                        {x.symbol} – {x.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field id="wd-network" label="Network" error={errors.network}>
                {(a) => (
                  <Select {...a} value={networkId} onChange={(e) => { setNetworkId(e.target.value); setErrors({}); }}>
                    <option value="">Select network…</option>
                    {info.networks.map((n) => (
                      <option key={n.id} value={n.id} disabled={!n.withdrawEnabled}>
                        {n.name} · fee {n.withdrawFee} {asset}
                        {!n.withdrawEnabled ? ' (suspended)' : ''}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            {savedAddrs.length > 0 && (
              <Field id="wd-saved" label="Whitelisted addresses" optional>
                {(a) => (
                  <Select
                    {...a}
                    value=""
                    onChange={(e) => {
                      const w = savedAddrs.find((x) => x.id === e.target.value);
                      if (w) {
                        setNetworkId(w.network);
                        setD((s) => ({ ...s, address: w.address, memo: w.memo ?? '' }));
                      }
                    }}
                  >
                    <option value="">Choose a saved address…</option>
                    {savedAddrs.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.label} · {w.network} · {shortAddress(w.address)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            <Field id="wd-address" label="Destination address" error={errors.address}>
              {(a) => <Input {...a} autoComplete="off" spellCheck={false} className="font-mono text-sm" value={d.address} onChange={(e) => setD((s) => ({ ...s, address: e.target.value }))} />}
            </Field>
            {network?.requiresMemo && (
              <Field id="wd-memo" label={network.memoLabel ?? 'Memo / tag'} error={errors.memo} hint="Required by most exchanges for this network.">
                {(a) => <Input {...a} autoComplete="off" className="font-mono" value={d.memo} onChange={(e) => setD((s) => ({ ...s, memo: e.target.value }))} />}
              </Field>
            )}
            <Field id="wd-amount" label={`Amount (${asset})`} error={errors.amount} hint={`Available: ${formatCrypto(available, asset, { decimals: dec })}${network ? ` · Min ${network.minWithdraw}` : ''}`}>
              {(a) => (
                <div className="flex gap-2">
                  <Input {...a} inputMode="decimal" value={d.amount} onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setD((s) => ({ ...s, amount: e.target.value }))} />
                  <Button type="button" variant="outline" onClick={() => setD((s) => ({ ...s, amount: String(floorTo(available, dec)) }))}>
                    Max
                  </Button>
                </div>
              )}
            </Field>
            {network && (
              <dl className="rounded-md bg-muted/40 px-3 text-sm">
                <DetailRow label="Network fee">{formatCrypto(fee, asset, { decimals: dec })}</DetailRow>
                <DetailRow label="You'll receive">{formatCrypto(receive, asset, { decimals: dec })}</DetailRow>
              </dl>
            )}
            <Button type="submit">Continue</Button>
          </form>
        )}

        {step === 'travel' && (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const errs = validateTravelRule(t);
              setErrors(errs);
              if (!Object.keys(errs).length) setStep('confirm');
            }}
          >
            <fieldset className="space-y-2">
              <legend className="font-semibold">Is this address at another exchange or your own wallet?</legend>
              <p className="text-sm text-muted-foreground">Required under the Travel Rule and FIU-IND guidelines.</p>
              <RadioGroup value={t.kind} onValueChange={(v) => setT((s) => ({ ...s, kind: v as 'exchange' | 'self_hosted' }))} className="sm:grid-cols-2" aria-invalid={!!errors.kind}>
                <RadioCard value="exchange" title="Another exchange" description="e.g. an account at another crypto exchange" />
                <RadioCard value="self_hosted" title="My own wallet" description="A self-hosted wallet I control (Ledger, MetaMask…)" />
              </RadioGroup>
              {errors.kind && <p role="alert" className="text-xs text-destructive">{errors.kind}</p>}
            </fieldset>

            {t.kind === 'exchange' && (
              <>
                <Field id="tr-vasp" label="Exchange" error={errors.exchangeId}>
                  {(a) => (
                    <Select {...a} value={t.exchangeId} onChange={(e) => setT((s) => ({ ...s, exchangeId: e.target.value }))}>
                      <option value="">Select exchange…</option>
                      {(vasps.data ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field id="tr-name" label="Beneficiary name" error={errors.beneficiaryName} hint="Full name of the account holder at that exchange.">
                  {(a) => <Input {...a} autoComplete="name" value={t.beneficiaryName} onChange={(e) => setT((s) => ({ ...s, beneficiaryName: e.target.value }))} />}
                </Field>
              </>
            )}

            {t.kind === 'self_hosted' && (
              <div className="space-y-4">
                <CheckRow id="tr-declare" checked={t.declaration} onChange={(c) => setT((s) => ({ ...s, declaration: c }))} error={errors.declaration}>
                  I declare that this is my own self-hosted wallet, that I alone control its private keys, and that I am not sending funds on behalf of anyone else.
                </CheckRow>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">Proof of ownership</legend>
                  <RadioGroup value={t.proofMethod} onValueChange={(v) => setT((s) => ({ ...s, proofMethod: v as 'signature' | 'screenshot' }))} className="sm:grid-cols-2">
                    <RadioCard value="signature" title="Sign a message" description="Fastest, verified automatically" />
                    <RadioCard value="screenshot" title="Upload a screenshot" description="Reviewed by our team" />
                  </RadioGroup>
                </fieldset>
                {t.proofMethod === 'signature' ? (
                  <div className="space-y-3">
                    <p className="text-sm">Sign this exact message with the wallet that holds the address, then paste the signature.</p>
                    <div className="flex items-start gap-2">
                      <code className="flex-1 break-all rounded bg-muted px-2 py-1.5 text-xs">{proofMessage}</code>
                      <CopyButton value={proofMessage} />
                    </div>
                    <Field id="tr-sig" label="Signature" error={errors.signature}>
                      {(a) => <Input {...a} autoComplete="off" className="font-mono text-xs" value={t.signature} onChange={(e) => setT((s) => ({ ...s, signature: e.target.value }))} />}
                    </Field>
                  </div>
                ) : (
                  <Field id="tr-file" label="Screenshot" error={errors.proofFile} hint="Show the full address and wallet app. JPG or PNG, up to 5 MB.">
                    {(a) => (
                      <label htmlFor="tr-file" className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-input p-3 text-sm hover:bg-muted">
                        <FileUp className="h-5 w-5 text-muted-foreground" aria-hidden />
                        {t.proofFile ? t.proofFile.name : 'Choose an image'}
                        <input {...a} type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => setT((s) => ({ ...s, proofFile: e.target.files?.[0] ?? null }))} />
                      </label>
                    )}
                  </Field>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep('details')}>
                Back
              </Button>
              <Button type="submit">Continue</Button>
            </div>
          </form>
        )}

        {step === 'confirm' && network && (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const errs = validateCodes(codes.totp, codes.otp);
              setErrors(errs);
              if (!Object.keys(errs).length) submit.mutate();
            }}
          >
            <dl className="rounded-md border px-3 text-sm">
              <DetailRow label="Amount">{formatCrypto(amt, asset, { decimals: dec })}</DetailRow>
              <DetailRow label="Network fee">{formatCrypto(fee, asset, { decimals: dec })}</DetailRow>
              <DetailRow label="Recipient gets">{formatCrypto(receive, asset, { decimals: dec })}</DetailRow>
              <DetailRow label="Network">{network.name}</DetailRow>
              <DetailRow label="Address">
                <span className="break-all font-mono text-xs">{d.address.trim()}</span>
              </DetailRow>
              {d.memo && <DetailRow label={network.memoLabel ?? 'Memo'}>{d.memo}</DetailRow>}
              <DetailRow label="Destination">{t.kind === 'exchange' ? `${vasps.data?.find((v) => v.id === t.exchangeId)?.name} · ${t.beneficiaryName}` : 'My own wallet'}</DetailRow>
            </dl>
            {!isWhitelisted && (
              <div className="space-y-2">
                <CheckRow id="wl-save" checked={save.on} onChange={(c) => setSave((s) => ({ ...s, on: c }))}>
                  Save this address to my withdrawal whitelist
                </CheckRow>
                {save.on && (
                  <Field id="wl-label" label="Label" optional>
                    {(a) => <Input {...a} maxLength={40} placeholder="e.g. My Ledger" value={save.label} onChange={(e) => setSave((s) => ({ ...s, label: e.target.value }))} />}
                  </Field>
                )}
              </div>
            )}
            <Alert variant="warning">Crypto withdrawals can't be reversed. Check the address and network carefully.</Alert>
            <TwoStepCodes purpose="withdrawal" totp={codes.totp} otp={codes.otp} onTotp={(v) => setCodes((c) => ({ ...c, totp: v }))} onOtp={(v) => setCodes((c) => ({ ...c, otp: v }))} errors={errors} />
            {submit.isError && <Alert variant="danger">{isApiError(submit.error) ? submit.error.message : 'Withdrawal failed.'}</Alert>}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep('travel')}>
                Back
              </Button>
              <Button type="submit" loading={submit.isPending}>
                Confirm withdrawal
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
