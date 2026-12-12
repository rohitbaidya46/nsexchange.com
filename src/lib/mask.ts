/**
 * Never show full PAN, Aadhaar or bank numbers: mask all but the last 4 characters.
 * Non-alphanumeric separators are dropped before masking.
 */
export function maskLast4(value: string | null | undefined, maskChar = '•'): string {
  if (!value) return '';
  const clean = value.replace(/[^0-9a-z]/gi, '');
  if (clean.length <= 4) return maskChar.repeat(Math.max(0, clean.length - 1)) + clean.slice(-1);
  return maskChar.repeat(clean.length - 4) + clean.slice(-4);
}

/** "XXXX XXXX 1234" style for Aadhaar (12 digits grouped in fours). */
export function maskAadhaar(value: string | null | undefined): string {
  const m = maskLast4(value, 'X');
  return m.replace(/(.{4})(?=.)/g, '$1 ');
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const [user, domain] = email.split('@');
  if (!domain) return maskLast4(email);
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'•'.repeat(Math.max(1, user.length - visible.length))}@${domain}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  const local = digits.length > 10 ? digits.slice(-10) : digits;
  return `+91 ${'•'.repeat(Math.max(0, local.length - 4))}${local.slice(-4)}`;
}

/** Shortens a crypto address for lists: 0x12ab…9f3c */
export function shortAddress(addr: string, head = 6, tail = 4): string {
  if (addr.length <= head + tail + 1) return addr;
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}
