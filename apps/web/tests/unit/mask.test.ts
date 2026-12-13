import { describe, expect, it } from 'vitest';
import { maskAadhaar, maskEmail, maskLast4, maskPhone, shortAddress } from '@/lib/mask';

describe('masking sensitive identifiers', () => {
  it('masks PAN to last 4', () => {
    expect(maskLast4('ABCDE1234F')).toBe('••••••234F');
    expect(maskLast4('ABCDE1234F')).not.toContain('ABCDE');
  });
  it('masks bank account numbers, ignoring separators', () => {
    expect(maskLast4('5010-0123-4567-89')).toBe('••••••••••6789');
  });
  it('masks Aadhaar in groups of 4', () => {
    expect(maskAadhaar('1234 5678 9012')).toBe('XXXX XXXX 9012');
  });
  it('never reveals more than the last 4 of short values', () => {
    expect(maskLast4('1234')).toBe('•••4');
    expect(maskLast4('')).toBe('');
  });
  it('masks email and phone', () => {
    expect(maskEmail('arjun@example.com')).toBe('ar•••@example.com');
    expect(maskPhone('+919876543210')).toBe('+91 ••••••3210');
  });
  it('shortens addresses', () => {
    expect(shortAddress('0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE')).toBe('0x3f5C…f0bE');
  });
});
