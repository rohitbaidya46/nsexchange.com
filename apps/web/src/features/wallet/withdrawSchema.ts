import type { Network } from '@/api/types';

export interface WithdrawDetails {
  address: string;
  memo: string;
  amount: string;
}

export function validateWithdrawDetails(d: WithdrawDetails, network: Network | undefined, available: number): Record<string, string> {
  const e: Record<string, string> = {};
  if (!network) {
    e.network = 'Select a network.';
    return e;
  }
  const addr = d.address.trim();
  if (!addr) e.address = 'Enter the destination address.';
  else if (network.addressRegex && !new RegExp(network.addressRegex).test(addr)) e.address = `This doesn't look like a valid ${network.name} address.`;
  if (network.requiresMemo && !d.memo.trim()) e.memo = `${network.memoLabel ?? 'Memo'} is required for this network. Check with the receiving platform.`;
  const amt = Number(d.amount);
  if (!(amt > 0)) e.amount = 'Enter an amount.';
  else if (amt < Number(network.minWithdraw)) e.amount = `Minimum withdrawal is ${network.minWithdraw}.`;
  else if (amt > available) e.amount = 'Amount is more than your available balance.';
  else if (amt <= Number(network.withdrawFee)) e.amount = 'Amount must be more than the network fee.';
  return e;
}

export function validateTravelRule(
  t: { kind: 'exchange' | 'self_hosted' | ''; exchangeId: string; beneficiaryName: string; declaration: boolean; proofMethod: 'signature' | 'screenshot'; signature: string; proofFile: File | null },
): Record<string, string> {
  const e: Record<string, string> = {};
  if (!t.kind) e.kind = 'Tell us where this address is.';
  if (t.kind === 'exchange') {
    if (!t.exchangeId) e.exchangeId = 'Select the exchange.';
    if (t.beneficiaryName.trim().length < 2) e.beneficiaryName = "Enter the account holder's full name at that exchange.";
  }
  if (t.kind === 'self_hosted') {
    if (!t.declaration) e.declaration = 'Please confirm the declaration.';
    if (t.proofMethod === 'signature' && t.signature.trim().length < 16) e.signature = 'Paste the signature produced by your wallet.';
    if (t.proofMethod === 'screenshot' && !t.proofFile) e.proofFile = 'Upload a screenshot showing this address in your wallet app.';
  }
  return e;
}
