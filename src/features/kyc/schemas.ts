import { z } from 'zod';

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const PASSPORT_RE = /^[A-PR-WY][1-9]\d{6}$/;
export const VOTER_RE = /^[A-Z]{3}[0-9]{7}$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_RE = /^\d{9,18}$/;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export function ageOn(dob: string, at = new Date()): number {
  const d = new Date(`${dob}T00:00:00`);
  let age = at.getFullYear() - d.getFullYear();
  const m = at.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < d.getDate())) age--;
  return age;
}

export const panSchema = z.object({
  pan: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => PAN_RE.test(v), 'Enter a valid 10-character PAN, e.g. ABCDE1234F.'),
  name: z.string().trim().min(2, 'Enter your name exactly as it appears on your PAN.').max(100),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter your date of birth.')
    .refine((v) => ageOn(v) >= 18, 'You must be 18 or older to use NS Exchange.')
    .refine((v) => ageOn(v) < 120, 'Enter a valid date of birth.'),
});

export const bankSchema = z
  .object({
    accountNumber: z.string().trim().regex(ACCOUNT_RE, 'Enter a valid account number (9–18 digits).'),
    confirmAccountNumber: z.string().trim(),
    ifsc: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => IFSC_RE.test(v), 'Enter a valid 11-character IFSC, e.g. HDFC0001234.'),
  })
  .refine((d) => d.accountNumber === d.confirmAccountNumber, { path: ['confirmAccountNumber'], message: 'Account numbers do not match.' });

export function validateUpload(file: File | null | undefined): string | null {
  if (!file) return 'Upload a photo or scan.';
  if (!UPLOAD_TYPES.includes(file.type)) return 'Use a JPG, PNG or PDF file.';
  if (file.size > MAX_UPLOAD_BYTES) return 'File must be 5 MB or smaller.';
  return null;
}

export const OCCUPATIONS = [
  ['salaried', 'Salaried'],
  ['self_employed', 'Self-employed'],
  ['business', 'Business owner'],
  ['professional', 'Professional (doctor, CA, lawyer…)'],
  ['student', 'Student'],
  ['retired', 'Retired'],
  ['homemaker', 'Homemaker'],
  ['other', 'Other'],
] as const;

export const INCOME_RANGES = [
  ['below_1l', 'Below ₹1 lakh'],
  ['1l_5l', '₹1 lakh – ₹5 lakh'],
  ['5l_10l', '₹5 lakh – ₹10 lakh'],
  ['10l_25l', '₹10 lakh – ₹25 lakh'],
  ['25l_1cr', '₹25 lakh – ₹1 crore'],
  ['above_1cr', 'Above ₹1 crore'],
] as const;
