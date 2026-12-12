import { z } from 'zod';

/** Error messages are i18n keys, resolved at render time. */
export const NAME_RE = /^[\p{L}][\p{L}\p{M} .'-]*$/u;
export const IN_MOBILE_RE = /^[6-9]\d{9}$/;

/** Accepts "98765 43210", "+91 98765-43210", "09876543210" -> "9876543210". */
export function normaliseIndianMobile(input: string): string {
  let d = input.replace(/[\s\-()]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export const waitlistSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'waitlist.errors.nameRequired')
    .min(2, 'waitlist.errors.nameShort')
    .max(80, 'waitlist.errors.nameLong')
    .regex(NAME_RE, 'waitlist.errors.nameChars'),
  email: z
    .string()
    .trim()
    .min(1, 'waitlist.errors.emailRequired')
    .max(254, 'waitlist.errors.emailInvalid')
    .email('waitlist.errors.emailInvalid')
    .transform((v) => v.toLowerCase()),
  mobile: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? normaliseIndianMobile(v) : undefined))
    .refine((v) => v === undefined || IN_MOBILE_RE.test(v), 'waitlist.errors.mobileInvalid'),
  consent: z.literal(true, { errorMap: () => ({ message: 'waitlist.errors.consentRequired' }) }),
});

export type WaitlistInput = z.input<typeof waitlistSchema>;
export type WaitlistValues = z.output<typeof waitlistSchema>;
export type WaitlistErrors = Partial<Record<keyof WaitlistInput, string>>;

export function validateWaitlist(input: WaitlistInput): { ok: true; data: WaitlistValues } | { ok: false; errors: WaitlistErrors } {
  const r = waitlistSchema.safeParse(input);
  if (r.success) return { ok: true, data: r.data };
  const errors: WaitlistErrors = {};
  for (const issue of r.error.issues) {
    const k = issue.path[0] as keyof WaitlistInput;
    if (!errors[k]) errors[k] = issue.message;
  }
  return { ok: false, errors };
}
