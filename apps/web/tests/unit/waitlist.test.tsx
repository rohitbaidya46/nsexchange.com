import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/node';
import { WaitlistForm } from '@/features/coming-soon/WaitlistForm';
import { normaliseIndianMobile, validateWaitlist } from '@/features/coming-soon/waitlistSchema';
import { createRateLimiter } from '@/lib/rateLimit';
import { joinedFlag } from '@/lib/storage';
import { renderWithProviders } from './utils';

const freshLimiter = () => createRateLimiter({ max: 3, windowMs: 600_000, minIntervalMs: 0 });

async function fill(user: ReturnType<typeof userEvent.setup>, { name = 'Priya Sharma', email = 'priya@example.com', mobile = '', consent = true } = {}) {
  if (name) await user.type(screen.getByLabelText('Full name'), name);
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (mobile) await user.type(screen.getByLabelText(/Mobile number/), mobile);
  if (consent) await user.click(screen.getByRole('checkbox', { name: /I agree to receive launch updates/ }));
}

/** The form treats sub-1.5s submits as bots; wait it out in tests. */
const humanPause = () => new Promise((r) => setTimeout(r, 1600));

describe('waitlist schema', () => {
  it('requires name, email and consent', () => {
    const r = validateWaitlist({ name: '', email: '', consent: false as unknown as true });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.name).toBe('waitlist.errors.nameRequired');
      expect(r.errors.email).toBe('waitlist.errors.emailRequired');
      expect(r.errors.consent).toBe('waitlist.errors.consentRequired');
    }
  });
  it('validates email and Indian mobile formats', () => {
    const r = validateWaitlist({ name: 'A B', email: 'nope', mobile: '12345', consent: true });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.email).toBe('waitlist.errors.emailInvalid');
      expect(r.errors.mobile).toBe('waitlist.errors.mobileInvalid');
    }
  });
  it('normalises mobiles and lowercases emails', () => {
    expect(normaliseIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(normaliseIndianMobile('09876543210')).toBe('9876543210');
    const r = validateWaitlist({ name: "D'Souza", email: 'X@Example.COM ', mobile: '+91 98765 43210', consent: true });
    expect(r.ok && r.data).toEqual({ name: "D'Souza", email: 'x@example.com', mobile: '9876543210', consent: true });
  });
  it('accepts Devanagari names', () => {
    expect(validateWaitlist({ name: 'प्रिया शर्मा', email: 'p@example.com', consent: true }).ok).toBe(true);
  });
});

describe('WaitlistForm', () => {
  it('shows inline errors and does not submit when invalid', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.post('*/api/waitlist', () => ((called = true), HttpResponse.json({ ok: true }))));
    renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    await user.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Please tick the box to agree before joining.')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Full name')).toHaveFocus();
    expect(called).toBe(false);
  });

  it('posts to /api/waitlist, sets only the joined flag, and shows the referral link', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    server.use(
      http.post('*/api/waitlist', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ok: true, position: 120, referralCode: 'ABC123' }, { status: 201 });
      }),
    );
    renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    await fill(user, { mobile: '98765 43210' });
    await humanPause();
    await user.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText("You're on the list. We'll notify you before launch.")).toBeInTheDocument();
    expect(sent).toEqual({ name: 'Priya Sharma', email: 'priya@example.com', mobile: '+919876543210', consent: true });
    expect(screen.getByText('Share your link to move up the list')).toBeInTheDocument();
    expect(screen.getByDisplayValue(/\?ref=ABC123$/)).toBeInTheDocument();
    expect(joinedFlag.get()).toBe(true);
    expect(Object.keys(localStorage)).toEqual(['ns_waitlist_joined']);
  });

  it('hides the referral section when the backend returns no code', async () => {
    const user = userEvent.setup();
    renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    await fill(user, { email: 'someone@noref.test' });
    await humanPause();
    await user.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText("You're on the list. We'll notify you before launch.")).toBeInTheDocument();
    expect(screen.queryByText('Share your link to move up the list')).not.toBeInTheDocument();
  });

  it('silently drops honeypot submissions without calling the API', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.post('*/api/waitlist', () => ((called = true), HttpResponse.json({ ok: true }))));
    const { container } = renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    await fill(user);
    await user.type(container.querySelector('input[name="company"]')!, 'Spam Inc');
    await humanPause();
    await user.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText("You're on the list. We'll notify you before launch.")).toBeInTheDocument();
    expect(called).toBe(false);
    expect(joinedFlag.get()).toBe(false);
  });

  it('shows a duplicate-email error on 409', async () => {
    const user = userEvent.setup();
    renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    await fill(user, { email: 'taken@example.com' });
    await humanPause();
    await user.click(screen.getByRole('button', { name: 'Join the waitlist' }));
    expect(await screen.findByText('This email is already on the waitlist.')).toBeInTheDocument();
  });

  it('rate-limits repeated submissions on the client', async () => {
    const user = userEvent.setup();
    server.use(http.post('*/api/waitlist', () => HttpResponse.json({ code: 'x', message: 'x' }, { status: 500 })));
    renderWithProviders(<WaitlistForm limiter={createRateLimiter({ max: 2, windowMs: 600_000 })} />);
    await fill(user);
    await humanPause();
    const btn = screen.getByRole('button', { name: 'Join the waitlist' });
    await user.click(btn);
    await screen.findByText(/couldn't add you right now/);
    await user.click(btn);
    await waitFor(() => expect(btn).not.toBeDisabled());
    await user.click(btn);
    expect(await screen.findByText(/Too many attempts\. Please wait \d+s/)).toBeInTheDocument();
  });

  it('shows the already-joined state on return visits', () => {
    joinedFlag.set();
    renderWithProviders(<WaitlistForm limiter={freshLimiter()} />);
    expect(screen.getByText("You've already joined the waitlist on this device.")).toBeInTheDocument();
  });
});

describe('rate limiter', () => {
  it('enforces window and minimum interval', () => {
    const rl = createRateLimiter({ max: 2, windowMs: 10_000, minIntervalMs: 1_000 });
    expect(rl.attempt(0)).toBe(0);
    expect(rl.attempt(500)).toBe(500);
    expect(rl.attempt(1_000)).toBe(0);
    expect(rl.attempt(2_500)).toBe(7_500);
    expect(rl.attempt(10_001)).toBe(0);
  });
});
