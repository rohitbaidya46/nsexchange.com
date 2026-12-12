import { z } from 'zod';
import type { ApiPermission } from '@/api/types';

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}(\/(3[0-2]|[12]?\d))?$/;
const IPV6 = /^[0-9a-f:]+(\/(12[0-8]|1[01]\d|[1-9]?\d))?$/i;

export function isIpOrCidr(s: string): boolean {
  if (IPV4.test(s)) return true;
  return s.includes(':') && IPV6.test(s) && s.split('/')[0].split(':').length <= 8;
}

export function parseIpList(raw: string): string[] {
  return [...new Set(raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean))];
}

export const apiKeySchema = z
  .object({
    label: z.string().trim().min(2, 'Give the key a name.').max(40, 'Keep the name under 40 characters.'),
    permissions: z.array(z.enum(['read', 'trade', 'withdraw'])).min(1),
    ipAllowlist: z.array(z.string()).max(20, 'Up to 20 IP addresses.'),
  })
  .superRefine((d, ctx) => {
    const bad = d.ipAllowlist.filter((ip) => !isIpOrCidr(ip));
    if (bad.length) ctx.addIssue({ code: 'custom', path: ['ipAllowlist'], message: `Invalid IP address: ${bad.join(', ')}` });
    const p = d.permissions as ApiPermission[];
    if ((p.includes('trade') || p.includes('withdraw')) && d.ipAllowlist.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['ipAllowlist'], message: 'Keys with trade or withdraw permission must be restricted to at least one IP address.' });
    }
  });
