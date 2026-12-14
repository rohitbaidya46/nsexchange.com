import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Clock, Gavel, Paperclip, Send, ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { P2pDispute, P2pOrder } from '@/api/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, Badge } from '@/components/ui/misc';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyButton } from '@/components/ui/copy-button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { LoadingRows, QueryState } from '@/components/ui/states';
import { formatCrypto, formatINR } from '@/lib/format';
import { formatIstDateTime } from '@/lib/ist';
import { useNow } from '@/lib/clock';
import { cn } from '@/lib/cn';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { ReauthDialog } from '@/features/auth/SecurityPrompts';
import { DetailRow } from '@/features/wallet/common';
import { METHOD_LABEL, MerchantName, P2pStatusBadge } from './common';

const FINAL = ['released', 'cancelled', 'expired'];
const MAX_FILE = 5 * 1024 * 1024;

export const DISPUTE_REASONS: { v: P2pDispute['reason']; l: string; side: 'buy' | 'sell' | 'both' }[] = [
  { v: 'not_released', l: 'I paid but the seller hasn’t released', side: 'buy' },
  { v: 'not_received', l: 'Buyer marked paid but I haven’t received the money', side: 'sell' },
  { v: 'wrong_amount', l: 'Wrong amount paid', side: 'both' },
  { v: 'third_party_payment', l: 'Payment came from someone else’s account', side: 'sell' },
  { v: 'other', l: 'Something else', side: 'both' },
];

const DISPUTE_STATUS: Record<P2pDispute['status'], string> = {
  open: 'Open: waiting for evidence',
  under_review: 'Under review by NS Exchange',
  resolved_buyer: 'Resolved in the buyer’s favour',
  resolved_seller: 'Resolved in the seller’s favour',
};

export default function P2pOrderPage() {
  const { id = '' } = useParams();
  useDocumentMeta({ title: 'P2P order – NS Exchange' });
  const order = useQuery({
    queryKey: qk.p2pOrder(id),
    queryFn: () => api.p2p.order(id),
    refetchInterval: (q) => (q.state.data && FINAL.includes(q.state.data.status) ? false : 2_000),
  });
  return (
    <div className="container max-w-5xl py-8">
      <Link to="/p2p/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My P2P orders
      </Link>
      <QueryState query={order} loading={<LoadingRows rows={8} className="mt-6" />}>
        {(o) => <OrderView o={o} />}
      </QueryState>
    </div>
  );
}

function OrderView({ o }: { o: P2pOrder }) {
  const verb = o.side === 'buy' ? 'Buy' : 'Sell';
  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">
          {verb} {formatCrypto(o.qty, 'USDT')} {o.side === 'buy' ? 'from' : 'to'} {o.offer.merchant.name}
        </h1>
        <P2pStatusBadge status={o.status} />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Order <span className="font-mono">{o.id}</span> · opened {formatIstDateTime(o.createdAt)}
      </p>
      <Steps o={o} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ActionCard o={o} />
          {o.dispute && <DisputeCard o={o} />}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Order details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow label="Merchant">
                  <MerchantName merchant={o.offer.merchant} />
                </DetailRow>
                <DetailRow label="Price">{formatINR(o.offer.price)} / USDT</DetailRow>
                <DetailRow label="Amount (INR)">{formatINR(o.amountInr)}</DetailRow>
                <DetailRow label="USDT">{formatCrypto(o.qty, 'USDT')}</DetailRow>
                {o.side === 'buy' ? (
                  <>
                    <DetailRow label={`Fee (${o.offer.feePct}%, from USDT received)`}>− {formatCrypto(o.feeQty, 'USDT')}</DetailRow>
                    <DetailRow label="You receive">{formatCrypto(o.netQty, 'USDT')}</DetailRow>
                  </>
                ) : (
                  <DetailRow label="TDS (1%, Sec 194S)">{formatINR(o.tdsInr)}</DetailRow>
                )}
                <DetailRow label={o.side === 'buy' ? 'You pay from' : 'You get paid into'}>
                  {o.myPaymentMethod.label} · {METHOD_LABEL[o.myPaymentMethod.method]}
                </DetailRow>
              </dl>
            </CardContent>
          </Card>
        </div>
        <Chat o={o} />
      </div>
    </>
  );
}

function Steps({ o }: { o: P2pOrder }) {
  const last = o.status === 'disputed' ? 'Disputed' : o.status === 'cancelled' ? 'Cancelled' : o.status === 'expired' ? 'Expired' : 'Released';
  const steps = ['Pending payment', 'Paid', last];
  const at = { pending_payment: 0, paid: 1, released: 2, disputed: 2, cancelled: 2, expired: 2 }[o.status];
  return (
    <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="Order progress">
      {steps.map((s, i) => {
        const done = i < at || (i === at && FINAL.includes(o.status) && o.status === 'released');
        const current = i === at;
        const bad = i === 2 && current && o.status !== 'released';
        return (
          <li key={s} aria-current={current ? 'step' : undefined} className={cn('rounded-md border-t-4 pt-2 text-sm', done ? 'border-up' : bad ? 'border-down' : current ? 'border-primary' : 'border-border text-muted-foreground')}>
            <span className="inline-flex items-center gap-1 font-medium">
              {done && <Check className="h-4 w-4 text-up" aria-hidden />}
              {s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function PayCountdown({ until }: { until: string }) {
  const now = useNow();
  const left = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <span className={cn('inline-flex items-center gap-1 font-mono tabular', left < 120 && 'text-down')}>
      <Clock className="h-4 w-4" aria-hidden />
      <span>
        {mm}:{ss}
      </span>
    </span>
  );
}

function useOrderMutation<A>(fn: (a: A) => Promise<P2pOrder>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (o) => {
      qc.setQueryData(qk.p2pOrder(o.id), o);
      void qc.invalidateQueries({ queryKey: qk.p2pMessages(o.id) });
      void qc.invalidateQueries({ queryKey: qk.p2pOrders });
      void qc.invalidateQueries({ queryKey: qk.balances });
    },
  });
}

function ActionCard({ o }: { o: P2pOrder }) {
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [ownAccount, setOwnAccount] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [proofError, setProofError] = useState<string>();
  const paid = useOrderMutation(() => api.p2p.markPaid(o.id));
  const cancel = useOrderMutation(() => api.p2p.cancel(o.id));
  const proof = useOrderMutation((f: File) => api.p2p.uploadProof(o.id, f));
  const release = useOrderMutation((token: string) => api.p2p.release(o.id, token));
  const mutErr = [paid, cancel, release].find((m) => m.isError)?.error;

  const body = (() => {
    if (o.status === 'released')
      return (
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-8 w-8 shrink-0 text-up" aria-hidden />
          <div>
            <p className="text-lg font-semibold">{o.side === 'buy' ? `${formatCrypto(o.netQty, 'USDT')} added to your wallet` : `You released ${formatCrypto(o.qty, 'USDT')} to the buyer`}</p>
            <p className="text-sm text-muted-foreground">
              {o.side === 'sell' ? `${formatINR(o.tdsInr)} TDS applies and is in your TDS statement.` : 'The order is complete.'}{' '}
              <Link to={o.side === 'buy' ? '/wallet' : '/history/tds'} className="text-primary underline">
                {o.side === 'buy' ? 'Go to wallet' : 'View TDS statement'}
              </Link>
            </p>
          </div>
        </div>
      );
    if (o.status === 'cancelled' || o.status === 'expired')
      return <p className="text-muted-foreground">{o.status === 'cancelled' ? 'This order was cancelled.' : 'This order expired because payment wasn’t marked in time.'} Escrowed USDT went back to the seller.</p>;
    if (o.status === 'disputed') return <p className="text-muted-foreground">The USDT stays locked in escrow while our team reviews the dispute below.</p>;

    if (o.side === 'buy' && o.status === 'pending_payment')
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              Pay <span className="text-xl tabular">{formatINR(o.amountInr)}</span> by {METHOD_LABEL[o.payee!.method]}
            </p>
            <PayCountdown until={o.payByAt} />
          </div>
          <dl className="rounded-md border p-3" data-testid="payee">
            <DetailRow label="Name">{o.payee!.name}</DetailRow>
            {o.payee!.vpa ? (
              <DetailRow label="UPI ID">
                <span className="font-mono">{o.payee!.vpa}</span>
                <CopyButton value={o.payee!.vpa} label="Copy UPI ID" />
              </DetailRow>
            ) : (
              <>
                <DetailRow label="Account">••••{o.payee!.accountLast4}</DetailRow>
                <DetailRow label="IFSC">{o.payee!.ifsc}</DetailRow>
              </>
            )}
            <DetailRow label="Exact amount">
              <span className="tabular">{formatINR(o.amountInr)}</span>
              <CopyButton value={Number(o.amountInr).toFixed(2)} label="Copy amount" />
            </DetailRow>
          </dl>
          <Alert variant="warning" title="Pay only from your own account">
            Use {o.myPaymentMethod.label}. Don’t write “crypto” or “USDT” in the remark, and never pay to details sent in chat. Payments from anyone else are refunded and can lead to account restrictions.
          </Alert>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-primary hover:underline">
              <Paperclip className="h-4 w-4" aria-hidden />
              {o.proofUploaded ? 'Proof uploaded. Add another' : 'Upload payment proof (optional)'}
              <input
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                className="sr-only"
                aria-label="Upload payment proof"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  if (f.size > MAX_FILE) return setProofError('Files must be 5 MB or smaller.');
                  setProofError(undefined);
                  proof.mutate(f);
                }}
              />
            </label>
            {proofError && <p className="mt-1 text-xs text-destructive" role="alert">{proofError}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setConfirmPaid(true)}>I have paid</Button>
            <Button variant="outline" onClick={() => cancel.mutate(undefined)} loading={cancel.isPending}>
              Cancel order
            </Button>
          </div>
        </div>
      );

    if (o.side === 'buy' && o.status === 'paid')
      return (
        <div className="space-y-3">
          <p className="font-semibold">Waiting for {o.offer.merchant.name} to confirm your payment and release the USDT</p>
          <p className="text-sm text-muted-foreground">The USDT is safe in escrow. Most merchants release within {o.offer.merchant.avgReleaseMin} minutes.</p>
          <Button variant="outline" onClick={() => setDisputeOpen(true)}>
            <Gavel className="h-4 w-4" aria-hidden /> Open a dispute
          </Button>
        </div>
      );

    if (o.side === 'sell' && o.status === 'pending_payment')
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Waiting for the buyer to pay {formatINR(o.amountInr)} into {o.myPaymentMethod.label}</p>
            <PayCountdown until={o.payByAt} />
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden /> {formatCrypto(o.qty, 'USDT')} is locked in escrow. If the buyer doesn’t pay in time, it comes back to you.
          </p>
        </div>
      );

    // sell + paid
    return (
      <div className="space-y-4">
        <p className="font-semibold">The buyer says they’ve paid {formatINR(o.amountInr)}</p>
        <Alert variant="warning" title="Check your bank app before you release">
          Make sure {formatINR(o.amountInr)} has actually arrived in {o.myPaymentMethod.label}, from an account in the buyer’s own name. Screenshots can be faked. Once released, USDT can’t be recovered.
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setReauthOpen(true)}>
            <ShieldCheck className="h-4 w-4" aria-hidden /> Release USDT
          </Button>
          <Button variant="outline" onClick={() => setDisputeOpen(true)}>
            <Gavel className="h-4 w-4" aria-hidden /> I haven’t received the payment
          </Button>
        </div>
      </div>
    );
  })();

  return (
    <Card>
      <CardContent className="space-y-3 pt-5" data-testid="order-action">
        {body}
        {mutErr && <Alert variant="danger">{isApiError(mutErr) ? mutErr.message : 'Something went wrong. Please try again.'}</Alert>}
      </CardContent>
      <Dialog open={confirmPaid} onOpenChange={setConfirmPaid}>
        <DialogContent>
          <DialogTitle>Confirm you’ve paid</DialogTitle>
          <DialogDescription>Only confirm after the money has left your account. Marking an order paid without paying can get your account suspended.</DialogDescription>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <Checkbox checked={ownAccount} onCheckedChange={(c) => setOwnAccount(c === true)} aria-label={`I paid ${formatINR(o.amountInr)} from my own account`} />
            <span>
              I paid {formatINR(o.amountInr)} from my own account ({o.myPaymentMethod.label}).
            </span>
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmPaid(false)}>
              Back
            </Button>
            <Button
              disabled={!ownAccount}
              loading={paid.isPending}
              onClick={() => paid.mutate(undefined, { onSettled: () => setConfirmPaid(false) })}
            >
              Confirm payment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <DisputeDialog o={o} open={disputeOpen} onOpenChange={setDisputeOpen} />
      <ReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        purpose="p2p_release"
        requirePassword={false}
        title="Release USDT with 2FA"
        onConfirmed={async (token) => {
          await release.mutateAsync(token);
        }}
      />
    </Card>
  );
}

function DisputeDialog({ o, open, onOpenChange }: { o: P2pOrder; open: boolean; onOpenChange: (o: boolean) => void }) {
  const reasons = DISPUTE_REASONS.filter((r) => r.side === 'both' || r.side === o.side);
  const [reason, setReason] = useState<P2pDispute['reason']>(reasons[0].v);
  const [desc, setDesc] = useState('');
  const [error, setError] = useState<string>();
  const m = useOrderMutation(() => api.p2p.openDispute(o.id, { reason, description: desc.trim() }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Open a dispute</DialogTitle>
        <DialogDescription>The USDT stays in escrow while our team reviews the chat and your evidence. We reply within 24 hours.</DialogDescription>
        <form
          noValidate
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (desc.trim().length < 10) return setError('Describe what happened (at least 10 characters).');
            setError(undefined);
            m.mutate(undefined, { onSuccess: () => onOpenChange(false) });
          }}
        >
          <Field id="dsp-reason" label="Reason">
            {(a) => (
              <Select {...a} value={reason} onChange={(e) => setReason(e.target.value as P2pDispute['reason'])}>
                {reasons.map((r) => (
                  <option key={r.v} value={r.v}>
                    {r.l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="dsp-desc" label="What happened?" error={error}>
            {(a) => <Textarea {...a} rows={4} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Include the UTR / UPI reference, the time, and the amount." />}
          </Field>
          {m.isError && <Alert variant="danger">{isApiError(m.error) ? m.error.message : 'Could not open the dispute.'}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" loading={m.isPending}>
              Open dispute
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DisputeCard({ o }: { o: P2pOrder }) {
  const d = o.dispute!;
  const [error, setError] = useState<string>();
  const evidence = useOrderMutation((f: File) => api.p2p.addEvidence(o.id, f));
  const resolved = d.status.startsWith('resolved');
  return (
    <Card className="border-down/40" data-testid="dispute">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4 text-down" aria-hidden /> Dispute
          <Badge variant={resolved ? 'success' : 'warning'}>{DISPUTE_STATUS[d.status]}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <dl>
          <DetailRow label="Reason">{DISPUTE_REASONS.find((r) => r.v === d.reason)?.l ?? d.reason}</DetailRow>
          <DetailRow label="Opened">{formatIstDateTime(d.openedAt)}</DetailRow>
          <DetailRow label="Evidence files">{d.evidenceCount}</DetailRow>
        </dl>
        <p className="text-muted-foreground">“{d.description}”</p>
        <p className="text-muted-foreground">We acknowledge disputes within 24 hours and resolve most within 7 days. Not happy with the outcome? See our <Link to="/legal/grievance-redressal" className="text-primary underline">grievance process</Link>.</p>
        {!resolved && (
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-primary hover:underline">
            <Paperclip className="h-4 w-4" aria-hidden /> Add evidence (bank statement, screenshot)
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="sr-only"
              aria-label="Add dispute evidence"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.size > MAX_FILE) return setError('Files must be 5 MB or smaller.');
                setError(undefined);
                evidence.mutate(f);
              }}
            />
          </label>
        )}
        {(error || evidence.isError) && (
          <p className="text-xs text-destructive" role="alert">
            {error ?? (isApiError(evidence.error) ? evidence.error.message : 'Upload failed.')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Chat({ o }: { o: P2pOrder }) {
  const qc = useQueryClient();
  const closed = FINAL.includes(o.status);
  const msgs = useQuery({ queryKey: qk.p2pMessages(o.id), queryFn: () => api.p2p.messages(o.id), refetchInterval: closed ? false : 3_000 });
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: (t: string) => api.p2p.sendMessage(o.id, t),
    onSuccess: () => {
      setText('');
      void qc.invalidateQueries({ queryKey: qk.p2pMessages(o.id) });
    },
  });
  const endRef = useRef<HTMLDivElement>(null);
  const count = msgs.data?.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [count]);
  const who = { me: 'You', counterparty: o.offer.merchant.name, system: 'NS Exchange', support: 'NS Exchange support' } as const;
  return (
    <Card className="flex h-[560px] flex-col">
      <CardHeader className="border-b py-3">
        <CardTitle className="text-base">Chat with {o.offer.merchant.name}</CardTitle>
        <p className="text-xs text-muted-foreground">Chats are recorded and reviewed in disputes. Never share OTPs or passwords.</p>
      </CardHeader>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Order chat">
        {msgs.data?.map((m) =>
          m.from === 'system' ? (
            <p key={m.id} className="rounded-md bg-muted/60 p-2 text-center text-xs text-muted-foreground">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className={cn('flex flex-col', m.from === 'me' ? 'items-end' : 'items-start')}>
              <span className="text-xs text-muted-foreground">
                {who[m.from]} · {formatIstDateTime(m.at).split(', ').pop()}
              </span>
              <p className={cn('mt-0.5 max-w-[85%] rounded-lg px-3 py-2 text-sm', m.from === 'me' ? 'bg-primary text-primary-foreground' : m.from === 'support' ? 'border border-accent/50 bg-accent/10' : 'bg-muted')}>
                {m.attachmentUrl && <Paperclip className="mr-1 inline h-3.5 w-3.5" aria-label="Attachment" />}
                {m.text}
              </p>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) send.mutate(text.trim());
        }}
      >
        <Input aria-label="Chat message" placeholder={closed ? 'Chat is closed' : 'Type a message'} disabled={closed} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" size="icon" aria-label="Send message" disabled={closed || !text.trim()} loading={send.isPending}>
          <Send className="h-4 w-4" aria-hidden />
        </Button>
      </form>
    </Card>
  );
}
