import { describe, expect, it } from 'vitest';
import { loginSchema, signupSchema, identifierSchema, fieldErrors } from '@/features/auth/schemas';
import { panSchema, bankSchema, validateUpload, ageOn } from '@/features/kyc/schemas';
import { validateTravelRule, validateWithdrawDetails } from '@/features/wallet/withdrawSchema';
import { apiKeySchema, isIpOrCidr, parseIpList } from '@/features/account/apiKeySchema';
import { UTR_RE } from '@/features/wallet/InrDepositPage';
import { toCsv, financialYear } from '@/lib/csv';
import { ASSETS } from '@/mocks/fixtures/market';

describe('auth schemas', () => {
  it('normalises email and Indian mobile identifiers', () => {
    expect(identifierSchema.parse(' A@B.COM ')).toBe('a@b.com');
    expect(identifierSchema.parse('98765 43210')).toBe('+919876543210');
    expect(identifierSchema.safeParse('12345').success).toBe(false);
    expect(identifierSchema.safeParse('a@').success).toBe(false);
  });
  it('requires a password on login', () => {
    const r = loginSchema.safeParse({ identifier: 'a@b.com', password: '' });
    expect(!r.success && fieldErrors(r.error).password).toBe('Enter your password.');
  });
  it('enforces password strength, match and both consents on signup', () => {
    const r = signupSchema.safeParse({ identifier: 'a@b.com', password: 'weak', confirmPassword: 'nope', acceptTerms: false, acceptRisk: false });
    expect(r.success).toBe(false);
    const e = !r.success ? fieldErrors(r.error) : {};
    expect(e.password).toMatch(/requirements/);
    expect(e.acceptTerms).toBeTruthy();
    expect(e.acceptRisk).toBeTruthy();
    const ok = signupSchema.safeParse({ identifier: 'a@b.com', password: 'Str0ng!Pass', confirmPassword: 'Str0ng!Pass', acceptTerms: true, acceptRisk: true });
    expect(ok.success).toBe(true);
    const mismatch = signupSchema.safeParse({ identifier: 'a@b.com', password: 'Str0ng!Pass', confirmPassword: 'Str0ng!Pazz', acceptTerms: true, acceptRisk: true });
    expect(!mismatch.success && fieldErrors(mismatch.error).confirmPassword).toBe('Passwords do not match.');
  });
});

describe('KYC schemas', () => {
  it('validates PAN format and uppercases it', () => {
    expect(panSchema.parse({ pan: 'abcde1234f', name: 'Arjun Mehta', dob: '1990-01-01' }).pan).toBe('ABCDE1234F');
    expect(panSchema.safeParse({ pan: 'ABCD1234F', name: 'Arjun', dob: '1990-01-01' }).success).toBe(false);
  });
  it('requires age 18+', () => {
    const tooYoung = new Date();
    tooYoung.setFullYear(tooYoung.getFullYear() - 17);
    const r = panSchema.safeParse({ pan: 'ABCDE1234F', name: 'Kid', dob: tooYoung.toISOString().slice(0, 10) });
    expect(!r.success && fieldErrors(r.error).dob).toMatch(/18 or older/);
    expect(ageOn('2000-06-15', new Date('2018-06-14T12:00:00'))).toBe(17);
    expect(ageOn('2000-06-15', new Date('2018-06-15T12:00:00'))).toBe(18);
  });
  it('validates bank account, confirmation and IFSC', () => {
    expect(bankSchema.safeParse({ accountNumber: '50100123456789', confirmAccountNumber: '50100123456789', ifsc: 'hdfc0001234' }).success).toBe(true);
    const r = bankSchema.safeParse({ accountNumber: '123', confirmAccountNumber: '124', ifsc: 'HDFC1234567' });
    const e = !r.success ? fieldErrors(r.error) : {};
    expect(e.accountNumber).toBeTruthy();
    expect(e.ifsc).toBeTruthy();
  });
  it('checks uploads for type and size', () => {
    expect(validateUpload(null)).toBeTruthy();
    expect(validateUpload(new File(['x'], 'a.gif', { type: 'image/gif' }))).toMatch(/JPG, PNG or PDF/);
    expect(validateUpload(new File([new Uint8Array(6 * 1024 * 1024)], 'a.jpg', { type: 'image/jpeg' }))).toMatch(/5 MB/);
    expect(validateUpload(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).toBeNull();
  });
});

describe('withdrawal validation', () => {
  const usdt = ASSETS.find((a) => a.symbol === 'USDT')!;
  const trc20 = usdt.networks.find((n) => n.id === 'TRC20')!;
  // Memo/tag networks (e.g. XRP) aren't in the launch list; keep the rule covered with an inline network.
  const xrp = { ...trc20, id: 'XRP', name: 'XRP Ledger', requiresMemo: true, memoLabel: 'Destination tag', addressRegex: '^r[1-9A-HJ-NP-Za-km-z]{24,34}$' };
  it('validates address format per network', () => {
    expect(validateWithdrawDetails({ address: '0xabc', memo: '', amount: '20' }, trc20, 100).address).toMatch(/valid Tron/);
    expect(validateWithdrawDetails({ address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbDnX', memo: '', amount: '20' }, trc20, 100)).toEqual({});
  });
  it('requires memo where the network needs it', () => {
    expect(validateWithdrawDetails({ address: 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh', memo: '', amount: '50' }, xrp, 100).memo).toMatch(/Destination tag/);
  });
  it('enforces min, balance and fee', () => {
    const addr = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbDnX';
    expect(validateWithdrawDetails({ address: addr, memo: '', amount: '5' }, trc20, 100).amount).toMatch(/Minimum/);
    expect(validateWithdrawDetails({ address: addr, memo: '', amount: '200' }, trc20, 100).amount).toMatch(/available balance/);
  });
  it('requires Travel Rule details for each destination type', () => {
    const blank = { kind: '' as const, exchangeId: '', beneficiaryName: '', declaration: false, proofMethod: 'signature' as const, signature: '', proofFile: null };
    expect(validateTravelRule(blank).kind).toBeTruthy();
    expect(validateTravelRule({ ...blank, kind: 'exchange' })).toMatchObject({ exchangeId: expect.any(String), beneficiaryName: expect.any(String) });
    expect(validateTravelRule({ ...blank, kind: 'self_hosted' })).toMatchObject({ declaration: expect.any(String), signature: expect.any(String) });
    expect(validateTravelRule({ ...blank, kind: 'self_hosted', declaration: true, proofMethod: 'screenshot' }).proofFile).toBeTruthy();
    expect(validateTravelRule({ ...blank, kind: 'exchange', exchangeId: 'coindcx', beneficiaryName: 'Arjun Mehta' })).toEqual({});
  });
});

describe('API key schema', () => {
  it('parses and validates IP allowlists', () => {
    expect(parseIpList('1.2.3.4, 1.2.3.4\n10.0.0.0/8')).toEqual(['1.2.3.4', '10.0.0.0/8']);
    expect(isIpOrCidr('256.1.1.1')).toBe(false);
    expect(isIpOrCidr('2001:db8::1')).toBe(true);
  });
  it('requires an IP allowlist for trade/withdraw keys', () => {
    const r = apiKeySchema.safeParse({ label: 'Bot', permissions: ['read', 'trade'], ipAllowlist: [] });
    expect(r.success).toBe(false);
    expect(apiKeySchema.safeParse({ label: 'Tracker', permissions: ['read'], ipAllowlist: [] }).success).toBe(true);
  });
});

describe('misc', () => {
  it('validates UTRs', () => {
    expect(UTR_RE.test('432198765432')).toBe(true);
    expect(UTR_RE.test('HDFCN52026112345678')).toBe(true);
    expect(UTR_RE.test('1234')).toBe(false);
  });
  it('escapes CSV cells and neutralises formulas', () => {
    expect(toCsv(['a', 'b'], [['x,y', '=SUM(A1)'], ['"q"', -5]])).toBe('a,b\r\n"x,y",\'=SUM(A1)\r\n"""q""",-5');
  });
  it('computes Indian financial years', () => {
    expect(financialYear(new Date(2027, 1, 19))).toBe('2026-27');
    expect(financialYear(new Date(2027, 3, 1))).toBe('2027-28');
  });
});
