import { delay, http, HttpResponse } from 'msw';
import type { KycProfileRequest, PanVerifyRequest, PennyDropRequest, SecondIdRequest } from '@/api/types';
import { persist } from '../db';
import { body, err, id, p, withUser } from './util';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export const kycHandlers = [
  http.get(p('/api/kyc'), () => withUser((u) => HttpResponse.json(u.kyc))),

  http.post(p('/api/kyc/pan'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const b = await body<PanVerifyRequest>(request);
      if (!PAN_RE.test(b.pan ?? '')) return err(422, 'invalid_pan', 'PAN format is invalid.');
      const nameOnPan = (b.name ?? '').toUpperCase().trim();
      u.kyc.pan = { last4: b.pan.slice(-4), nameOnPan };
      u.kyc.steps.pan = true;
      u.kyc.status = 'in_progress';
      if (!u.name) u.name = b.name;
      persist();
      return HttpResponse.json({ valid: true, nameOnPan, nameMatch: true });
    }),
  ),

  http.post(p('/api/kyc/digilocker/start'), () =>
    withUser(() => HttpResponse.json({ redirectUrl: '/kyc?step=second-id&digilocker=mock_code' })),
  ),

  http.post(p('/api/kyc/digilocker/complete'), async () =>
    withUser(async (u) => {
      await delay();
      u.kyc.secondId = { type: 'aadhaar_digilocker', last4: '9012' };
      u.kyc.steps.secondId = true;
      persist();
      return HttpResponse.json(u.kyc);
    }),
  ),

  http.post(p('/api/kyc/uploads'), async () => {
    await delay();
    return withUser(() => HttpResponse.json({ fileId: id('file') }));
  }),

  http.post(p('/api/kyc/second-id'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const b = await body<SecondIdRequest>(request);
      u.kyc.secondId = { type: b.type, last4: (b.number ?? '').slice(-4) };
      u.kyc.steps.secondId = true;
      persist();
      return HttpResponse.json(u.kyc);
    }),
  ),

  http.post(p('/api/kyc/liveness/session'), () => withUser(() => HttpResponse.json({ sessionId: id('lv'), vendorToken: 'mock-vendor-token' }))),

  http.post(p('/api/kyc/liveness/result'), async () =>
    withUser(async (u) => {
      await delay(1200);
      u.kyc.steps.selfie = true;
      persist();
      return HttpResponse.json({ passed: true, score: 0.97 });
    }),
  ),

  http.post(p('/api/kyc/location'), async () =>
    withUser(async (u) => {
      await delay();
      u.kyc.steps.location = true;
      persist();
      return HttpResponse.json({ ip: '49.36.xx.xx', city: 'Mumbai', country: 'IN' });
    }),
  ),

  http.post(p('/api/kyc/profile'), async ({ request }) =>
    withUser(async (u) => {
      const b = await body<KycProfileRequest>(request);
      if (!b.occupation || !b.incomeRange) return err(422, 'validation_failed', 'Select occupation and income range.');
      u.kyc.steps.profile = true;
      persist();
      return HttpResponse.json(u.kyc);
    }),
  ),

  http.post(p('/api/kyc/bank/penny-drop'), async ({ request }) =>
    withUser(async (u) => {
      await delay(900);
      const b = await body<PennyDropRequest>(request);
      if (!/^\d{9,18}$/.test(b.accountNumber ?? '') || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc ?? '')) {
        return err(422, 'invalid_bank', 'Check the account number and IFSC.');
      }
      const nameOnPan = u.kyc.pan?.nameOnPan ?? (u.name ?? '').toUpperCase();
      // Account numbers ending in 0000 simulate a name mismatch.
      const mismatch = b.accountNumber.endsWith('0000');
      const nameAtBank = mismatch ? 'RAHUL SHARMA' : nameOnPan;
      const account = {
        id: id('bank'),
        bankName: b.ifsc.startsWith('HDFC') ? 'HDFC Bank' : b.ifsc.startsWith('ICIC') ? 'ICICI Bank' : b.ifsc.startsWith('SBIN') ? 'State Bank of India' : 'Your bank',
        accountLast4: b.accountNumber.slice(-4),
        ifsc: b.ifsc,
        holderName: nameAtBank,
        verified: !mismatch,
      };
      if (!mismatch) {
        u.kyc.bank = account;
        u.kyc.steps.bank = true;
        persist();
      }
      return HttpResponse.json({ account, nameAtBank, nameOnPan, matchScore: mismatch ? 22 : 100, matched: !mismatch });
    }),
  ),

  http.post(p('/api/kyc/submit'), async () =>
    withUser(async (u) => {
      await delay();
      const s = u.kyc.steps;
      if (!(s.pan && s.secondId && s.selfie && s.location && s.profile && s.bank)) return err(422, 'incomplete', 'Complete all steps first.');
      u.kyc.status = 'pending';
      u.kyc.submittedAt = new Date().toISOString();
      u.kycStatus = 'pending';
      persist();
      return HttpResponse.json(u.kyc);
    }),
  ),

  // Dev helper: approve/reject/re-KYC from the pending screen in mock mode.
  http.post(p('/api/_mock/kyc/:status'), ({ params }) =>
    withUser((u) => {
      const st = String(params.status) as typeof u.kyc.status;
      u.kyc.status = st;
      u.kycStatus = st;
      if (st === 'rejected') u.kyc.rejectionReason = 'The selfie did not match the photo on your ID. Please retake it in good lighting.';
      if (st === 're_kyc_due') u.kyc.reKycDueAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
      persist();
      return HttpResponse.json(u.kyc);
    }),
  ),
];
