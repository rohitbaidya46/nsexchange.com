import { delay, http, HttpResponse } from 'msw';
import type { ChangePasswordRequest, CreateApiKeyRequest, NotificationSettings } from '@/api/types';
import { db, DEMO_TOTP, persist } from '../db';
import { body, err, id, p, withUser } from './util';

export const accountHandlers = [
  http.get(p('/api/account/profile'), () =>
    withUser((u) => HttpResponse.json({ name: u.name ?? '', email: u.email, mobile: u.mobile, panLast4: u.kyc.pan?.last4 ?? null, createdAt: u.createdAt })),
  ),
  http.get(p('/api/account/sessions'), () => withUser((u) => HttpResponse.json(u.sessions))),
  http.delete(p('/api/account/sessions/:id'), ({ params }) =>
    withUser((u) => {
      u.sessions = u.sessions.filter((s) => s.id !== params.id || s.current);
      persist();
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.get(p('/api/account/security-events'), () =>
    withUser(() =>
      HttpResponse.json([
        { id: 'ev1', type: 'new_device', description: 'New login from Chrome on Windows', ip: '49.36.xx.xx', location: 'Mumbai, IN', ts: new Date().toISOString() },
        { id: 'ev2', type: 'login', description: 'Login from NS Exchange iOS', ip: '106.51.xx.xx', location: 'Bengaluru, IN', ts: new Date(Date.now() - 2 * 86_400_000).toISOString() },
        { id: 'ev3', type: '2fa_enabled', description: 'Authenticator app 2FA enabled', ip: '49.36.xx.xx', location: 'Mumbai, IN', ts: new Date(Date.now() - 39 * 86_400_000).toISOString() },
      ]),
    ),
  ),
  http.post(p('/api/account/password'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      const b = await body<ChangePasswordRequest>(request);
      if (b.currentPassword !== u.password) return err(400, 'invalid_password', 'Current password is incorrect.');
      if (b.totp !== DEMO_TOTP) return err(400, 'invalid_totp', 'Incorrect authenticator code.');
      u.password = b.newPassword;
      persist();
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.get(p('/api/account/api-keys'), () => withUser((u) => HttpResponse.json(u.apiKeys))),
  http.post(p('/api/account/api-keys'), async ({ request }) =>
    withUser(async (u) => {
      await delay();
      if (!db.reauthTokens.includes(request.headers.get('X-Reauth-Token') ?? '')) return err(403, 'reauth_required', 'Please confirm with 2FA.');
      const b = await body<CreateApiKeyRequest>(request);
      const prefix = `nsx_live_${Math.random().toString(16).slice(2, 6)}`;
      const key = { id: id('key'), label: b.label, keyPrefix: prefix, permissions: b.permissions, ipAllowlist: b.ipAllowlist, createdAt: new Date().toISOString(), lastUsedAt: null };
      u.apiKeys.push(key);
      persist();
      const rnd = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');
      return HttpResponse.json({ key, apiKey: `${prefix}${rnd().slice(0, 24)}`, apiSecret: rnd() }, { status: 201 });
    }),
  ),
  http.delete(p('/api/account/api-keys/:id'), ({ params }) =>
    withUser((u) => {
      u.apiKeys = u.apiKeys.filter((k) => k.id !== params.id);
      persist();
      return new HttpResponse(null, { status: 204 });
    }),
  ),
  http.get(p('/api/account/notifications'), () => withUser((u) => HttpResponse.json(u.notifications))),
  http.put(p('/api/account/notifications'), async ({ request }) =>
    withUser(async (u) => {
      u.notifications = await body<NotificationSettings>(request);
      persist();
      return HttpResponse.json(u.notifications);
    }),
  ),
  http.post(p('/api/account/closure'), async ({ request }) =>
    withUser(async () => {
      await delay();
      if (!db.reauthTokens.includes(request.headers.get('X-Reauth-Token') ?? '')) return err(403, 'reauth_required', 'Please confirm with 2FA.');
      return HttpResponse.json({ requestId: id('close') }, { status: 201 });
    }),
  ),
];
