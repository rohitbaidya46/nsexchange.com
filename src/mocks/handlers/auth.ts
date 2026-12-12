import { delay, http, HttpResponse } from 'msw';
import type { BetaLoginRequest, LoginRequest, ReauthRequest, SignupRequest, VerifyOtpRequest } from '@/api/types';
import { maskEmail, maskPhone } from '@/lib/mask';
import { BETA_INVITE, createChallenge, currentUser, db, DEMO_OTP, DEMO_TOTP, newUser, persist, publicUser, setSession, type MockUser } from '../db';
import { body, err, id, p, withUser } from './util';

const sentTo = (u: MockUser) => (u.email ? maskEmail(u.email) : maskPhone(u.mobile));
const findUser = (identifier: string) => {
  const idf = identifier.trim().toLowerCase();
  return db.users.find((u) => u.email === idf || (u.mobile && u.mobile.replace(/\D/g, '').endsWith(idf.replace(/\D/g, '').slice(-10)) && /^\+?\d/.test(idf)));
};

function done(u: MockUser, newDevice = false) {
  setSession(u.id);
  return HttpResponse.json({ step: 'done', user: publicUser(u), newDevice });
}

export const authHandlers = [
  http.get(p('/api/me'), () => withUser((u) => HttpResponse.json(publicUser(u)))),

  http.post(p('/api/auth/signup'), async ({ request }) => {
    await delay();
    const b = await body<SignupRequest>(request);
    if (!b.identifier || !b.password || !b.acceptTerms || !b.acceptRisk) return err(422, 'validation_failed', 'Missing fields');
    if (findUser(b.identifier)) return err(409, 'account_exists', 'An account with this email or mobile already exists. Log in instead.');
    const u = newUser(b.identifier.includes('@') ? b.identifier : `+91${b.identifier.replace(/\D/g, '').slice(-10)}`, b.password);
    db.users.push(u);
    const c = createChallenge(u.id, 'otp');
    return HttpResponse.json({ step: 'otp', challengeId: c.id, otpSentTo: sentTo(u) });
  }),

  http.post(p('/api/auth/login'), async ({ request }) => {
    await delay();
    const b = await body<LoginRequest>(request);
    const u = findUser(b.identifier ?? '');
    if (!u || u.password !== b.password) return err(401, 'invalid_credentials', 'Incorrect email/mobile or password.');
    // Mock: every login is treated as a new device, so an OTP is always required first.
    const c = createChallenge(u.id, 'otp', u.twoFactorEnabled ? 'totp' : undefined);
    return HttpResponse.json({ step: 'otp', challengeId: c.id, otpSentTo: sentTo(u), newDevice: true });
  }),

  http.post(p('/api/auth/otp/verify'), async ({ request }) => {
    await delay();
    const b = await body<VerifyOtpRequest>(request);
    const c = db.challenges.find((x) => x.id === b.challengeId && x.next === 'otp');
    if (!c) return err(410, 'challenge_expired', 'This code has expired. Start again.');
    if (b.code !== DEMO_OTP) return err(400, 'invalid_otp', 'Incorrect code. Check the code and try again.');
    const u = db.users.find((x) => x.id === c.userId)!;
    if (c.then === 'totp') {
      c.next = 'totp';
      persist();
      return HttpResponse.json({ step: 'totp', challengeId: c.id, newDevice: true });
    }
    db.challenges = db.challenges.filter((x) => x.id !== c.id);
    return done(u, true);
  }),

  http.post(p('/api/auth/otp/resend'), async ({ request }) => {
    const b = await body<{ challengeId: string }>(request);
    const c = db.challenges.find((x) => x.id === b.challengeId);
    if (!c) return err(410, 'challenge_expired', 'Start again.');
    const u = db.users.find((x) => x.id === c.userId)!;
    return HttpResponse.json({ otpSentTo: sentTo(u) });
  }),

  http.post(p('/api/auth/totp/verify'), async ({ request }) => {
    await delay();
    const b = await body<VerifyOtpRequest>(request);
    const c = db.challenges.find((x) => x.id === b.challengeId && x.next === 'totp');
    if (!c) return err(410, 'challenge_expired', 'Start again.');
    if (b.code !== DEMO_TOTP) return err(400, 'invalid_totp', 'Incorrect authenticator code.');
    db.challenges = db.challenges.filter((x) => x.id !== c.id);
    return done(db.users.find((x) => x.id === c.userId)!, true);
  }),

  http.post(p('/api/auth/oauth/:provider/start'), async ({ params }) =>
    HttpResponse.json({ redirectUrl: `/auth/callback/${params.provider}?code=mock_code&state=mock_state` }),
  ),

  http.post(p('/api/auth/oauth/:provider/callback'), async () => {
    await delay();
    const u = db.users.find((x) => x.id === 'usr_demo')!;
    return HttpResponse.json({ step: 'totp', challengeId: createChallenge(u.id, 'totp').id });
  }),

  http.post(p('/api/auth/beta'), async ({ request }) => {
    await delay();
    const b = await body<BetaLoginRequest>(request);
    if (b.inviteCode?.trim().toUpperCase() !== BETA_INVITE) return err(403, 'invalid_invite', 'This invite code is not valid for this email.');
    let u = findUser(b.email);
    if (!u) {
      u = newUser(b.email, 'beta');
      db.users.push(u);
    }
    u.betaAccess = true;
    persist();
    return HttpResponse.json({ step: 'otp', challengeId: createChallenge(u.id, 'otp', u.twoFactorEnabled ? 'totp' : undefined).id, otpSentTo: sentTo(u) });
  }),

  http.post(p('/api/auth/logout'), () => {
    setSession(null);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(p('/api/auth/2fa/setup'), () =>
    withUser((u) => {
      const secret = 'JBSWY3DPEHPK3PXP';
      db.pendingTotp[u.id] = secret;
      persist();
      const label = encodeURIComponent(`NS Exchange:${u.email ?? u.mobile}`);
      return HttpResponse.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=NS%20Exchange&digits=6&period=30` });
    }),
  ),

  http.post(p('/api/auth/2fa/enable'), async ({ request }) =>
    withUser(async (u) => {
      const b = await body<{ code: string }>(request);
      if (b.code !== DEMO_TOTP) return err(400, 'invalid_totp', 'That code is incorrect or expired. Try the current code.');
      u.twoFactorEnabled = true;
      persist();
      return HttpResponse.json({ backupCodes: Array.from({ length: 8 }, () => Math.random().toString(36).slice(2, 7).toUpperCase() + '-' + Math.random().toString(36).slice(2, 7).toUpperCase()) });
    }),
  ),

  http.post(p('/api/auth/reauth'), async ({ request }) =>
    withUser(async () => {
      await delay();
      const b = await body<ReauthRequest>(request);
      if (b.totp !== DEMO_TOTP) return err(400, 'invalid_totp', 'Incorrect authenticator code.');
      const u = currentUser()!;
      if (b.password !== undefined && b.password !== u.password) return err(400, 'invalid_password', 'Incorrect password.');
      const token = id('reauth');
      db.reauthTokens.push(token);
      persist();
      return HttpResponse.json({ reauthToken: token, expiresAt: new Date(Date.now() + 5 * 60_000).toISOString() });
    }),
  ),

  http.post(p('/api/auth/otp/send'), async () =>
    withUser((u) => HttpResponse.json({ sentTo: sentTo(u), expiresInSec: 300 })),
  ),
];
