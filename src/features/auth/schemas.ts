import { z } from 'zod';
import { IN_MOBILE_RE, normaliseIndianMobile } from '@/features/coming-soon/waitlistSchema';

/** Email or Indian mobile. Returns the canonical form (lowercase email or +91XXXXXXXXXX). */
export const identifierSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email or mobile number.')
  .transform((v, ctx) => {
    if (v.includes('@')) {
      const r = z.string().email().safeParse(v);
      if (!r.success) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid email address.' });
      return v.toLowerCase();
    }
    const m = normaliseIndianMobile(v);
    if (!IN_MOBILE_RE.test(m)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid email or 10-digit Indian mobile number.' });
    return `+91${m}`;
  });

export const passwordRules = [
  { test: (p: string) => p.length >= 10, label: 'At least 10 characters' },
  { test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p), label: 'Upper and lower case letters' },
  { test: (p: string) => /\d/.test(p), label: 'At least one number' },
  { test: (p: string) => /[^A-Za-z0-9]/.test(p), label: 'At least one symbol' },
];

export const newPasswordSchema = z
  .string()
  .max(128, 'Password must be 128 characters or fewer.')
  .refine((p) => passwordRules.every((r) => r.test(p)), 'Password does not meet the requirements.');

export const loginSchema = z.object({
  identifier: identifierSchema,
  password: z.string().min(1, 'Enter your password.'),
});

export const signupSchema = z
  .object({
    identifier: identifierSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'You must accept the Terms of Use and Privacy Policy.' }) }),
    acceptRisk: z.literal(true, { errorMap: () => ({ message: 'Please confirm you understand the risks.' }) }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });

export const otpSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.');

/** Collects the first error per field from a Zod result. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const k = String(i.path[0] ?? '_');
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
