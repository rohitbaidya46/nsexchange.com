import { delay, http, HttpResponse } from 'msw';
import type { OtcAccessRequest, OtcRequestBody, OtcRequest } from '@/api/types';
import { ANNOUNCEMENTS, NEWS } from '../fixtures/content';
import { inrPrice } from '../fixtures/market';
import { persist, publicUser } from '../db';
import { body, err, id, p, requireKyc, withUser } from './util';

export const OTC_MIN_INR = 2_500_000;
const OTC_ASSETS = ['BTC', 'ETH', 'USDT'];

export const otcContentHandlers = [
  http.get(p('/api/content/announcements'), async () => {
    await delay(120);
    return HttpResponse.json([...ANNOUNCEMENTS].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt)));
  }),
  http.get(p('/api/content/announcements/:slug'), ({ params }) => {
    const a = ANNOUNCEMENTS.find((x) => x.slug === params.slug);
    return a ? HttpResponse.json(a) : err(404, 'not_found', 'Announcement not found.');
  }),
  http.get(p('/api/content/news'), async () => {
    await delay(120);
    return HttpResponse.json(NEWS);
  }),
  http.get(p('/api/content/news/:slug'), ({ params }) => {
    const n = NEWS.find((x) => x.slug === params.slug);
    return n ? HttpResponse.json(n) : err(404, 'not_found', 'Article not found.');
  }),

  http.post(p('/api/otc/access'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      if (u.otcAccess !== 'none') return err(409, 'already_applied', 'You have already applied for OTC access.');
      const b = await body<OtcAccessRequest>(request);
      if (!(Number(b.expectedMonthlyVolumeInr) >= OTC_MIN_INR))
        return err(400, 'below_minimum', 'OTC is for trades of ₹25,00,000 or more.', { fieldErrors: { expectedMonthlyVolumeInr: 'OTC is for trades of ₹25,00,000 or more.' } });
      await delay(300);
      u.otcAccess = 'pending';
      persist();
      return HttpResponse.json(publicUser(u), { status: 202 });
    }),
  ),

  http.get(p('/api/otc/requests'), () => withUser((u) => HttpResponse.json(u.otcRequests))),

  http.post(p('/api/otc/requests'), async ({ request }) =>
    withUser(async (u) => {
      const blocked = requireKyc(u);
      if (blocked) return blocked;
      if (u.otcAccess !== 'approved') return err(403, 'otc_not_enabled', 'Your account does not have OTC desk access yet.');
      const b = await body<OtcRequestBody>(request);
      if (!OTC_ASSETS.includes(b.asset)) return err(400, 'unsupported_asset', 'This coin is not available on the OTC desk.');
      const amount = Number(b.amount);
      const inr = b.amountCurrency === 'INR' ? amount : amount * inrPrice(b.asset);
      if (!(inr >= OTC_MIN_INR)) return err(400, 'below_minimum', 'The OTC minimum is ₹25,00,000.', { fieldErrors: { amount: 'The OTC minimum is ₹25,00,000.' } });
      if (!/^\+91[6-9]\d{9}$/.test(b.contactPhone ?? '')) return err(400, 'invalid_phone', 'Enter a valid Indian mobile number.', { fieldErrors: { contactPhone: 'Enter a valid Indian mobile number.' } });
      await delay(300);
      const r: OtcRequest = { ...b, id: id('otc'), status: 'submitted', createdAt: new Date().toISOString() };
      u.otcRequests.unshift(r);
      persist();
      return HttpResponse.json(r, { status: 201 });
    }),
  ),
];
