import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { WaitlistRequest } from '@/api/types';
import { ASSETS, PAIRS, getBook, getTickers, makeCandles, makeTrades } from '../fixtures/market';
import { ARTICLES, VASPS } from '../fixtures/content';
import { db, persist } from '../db';
import { body, err, p } from './util';

const waitlistBody = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  mobile: z.string().regex(/^\+91[6-9]\d{9}$/).optional(),
  consent: z.literal(true),
  referredBy: z.string().max(32).optional(),
});

let waitlistHits: number[] = [];

export const publicHandlers = [
  http.get(p('/api/time'), () => HttpResponse.json({ now: new Date().toISOString() })),

  http.post(p('/api/waitlist'), async ({ request }) => {
    await delay();
    const now = Date.now();
    waitlistHits = waitlistHits.filter((t) => now - t < 60_000);
    if (waitlistHits.length >= 10) return err(429, 'rate_limited', 'Too many requests', { retryAfterSec: 60 });
    waitlistHits.push(now);

    const b = await body<WaitlistRequest>(request);
    const parsed = waitlistBody.safeParse(b);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = 'Invalid value'));
      return err(422, 'validation_failed', 'Invalid input', { fieldErrors });
    }
    const email = parsed.data.email.toLowerCase();
    if (db.waitlist.some((w) => w.email === email) || email.startsWith('taken@')) {
      return err(409, 'already_joined', 'This email is already on the waitlist.');
    }
    if (email.endsWith('@fail.test')) return err(500, 'server_error', 'Internal error');
    const code = Math.random().toString(36).slice(2, 10).toUpperCase();
    db.waitlist.push({ email, code });
    persist();
    // Simulate a backend that only issues referral codes when the programme is on.
    const referralCode = email.endsWith('@noref.test') ? null : code;
    return HttpResponse.json({ ok: true, position: 4821 + db.waitlist.length, referralCode }, { status: 201 });
  }),

  http.get(p('/api/assets'), () => HttpResponse.json(ASSETS)),
  http.get(p('/api/pairs'), () => HttpResponse.json(PAIRS)),
  http.get(p('/api/tickers'), async () => {
    await delay();
    return HttpResponse.json(getTickers());
  }),
  http.get(p('/api/orderbook/:symbol'), ({ params }) => {
    const s = String(params.symbol);
    if (!PAIRS.some((x) => x.symbol === s)) return err(404, 'unknown_pair', 'Unknown market');
    return HttpResponse.json(getBook(s));
  }),
  http.get(p('/api/trades/:symbol'), ({ params }) => HttpResponse.json(makeTrades(String(params.symbol), 30))),
  http.get(p('/api/candles/:symbol'), async ({ params, request }) => {
    await delay();
    const interval = (new URL(request.url).searchParams.get('interval') ?? '1h') as Parameters<typeof makeCandles>[1];
    return HttpResponse.json(makeCandles(String(params.symbol), interval));
  }),
  http.get(p('/api/fees'), () =>
    HttpResponse.json({
      tiers: [
        { tier: 1, minVolume30dInr: '0', maker: '0.0020', taker: '0.0025' },
        { tier: 2, minVolume30dInr: '1000000', maker: '0.0018', taker: '0.0022' },
        { tier: 3, minVolume30dInr: '5000000', maker: '0.0015', taker: '0.0020' },
        { tier: 4, minVolume30dInr: '25000000', maker: '0.0010', taker: '0.0015' },
        { tier: 5, minVolume30dInr: '100000000', maker: '0.0005', taker: '0.0010' },
      ],
      gstRate: '0.18',
      tdsRate: '0.01',
      userTier: 1,
    }),
  ),
  http.get(p('/api/travel-rule/vasps'), () => HttpResponse.json(VASPS)),
  http.get(p('/api/support/articles'), ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
    return HttpResponse.json(q ? ARTICLES.filter((a) => (a.title + a.summary + a.body).toLowerCase().includes(q)) : ARTICLES);
  }),
  http.post(p('/api/support/tickets'), async () => {
    await delay();
    return HttpResponse.json({ ticketId: `NSX-${Math.floor(100000 + Math.random() * 900000)}` }, { status: 201 });
  }),
  http.post(p('/api/institutional/enquiries'), async () => {
    await delay();
    return HttpResponse.json({ ok: true }, { status: 201 });
  }),
];
