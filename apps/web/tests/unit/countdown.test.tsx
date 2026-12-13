import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { formatIstDate, formatIstTime, getCountdown, MAX_TIMEOUT_MS } from '@/lib/ist';
import { clock } from '@/lib/clock';
import { DEFAULT_LAUNCH_AT, parseBool, parseLaunchAt } from '@/config/env';
import { LaunchGate } from '@/app/LaunchGate';
import { Countdown } from '@/features/coming-soon/Countdown';
import { renderRoutes, renderWithProviders } from './utils';

const LAUNCH = Date.parse('2027-02-19T10:00:00+05:30');

describe('IST launch time', () => {
  it('is 04:30 UTC regardless of the test runner timezone', () => {
    expect(process.env.TZ).toBe('America/Los_Angeles');
    expect(new Date(LAUNCH).toISOString()).toBe('2027-02-19T04:30:00.000Z');
    expect(parseLaunchAt('2027-02-19T10:00:00+05:30')).toBe(LAUNCH);
  });

  it('labels the launch in IST, not local time', () => {
    expect(formatIstTime(LAUNCH)).toBe('10:00 AM IST');
    expect(formatIstDate(LAUNCH)).toBe('19 February 2027');
  });

  it('rejects launch times without an explicit offset and falls back to the default', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(parseLaunchAt('2027-02-19T10:00:00')).toBe(Date.parse(DEFAULT_LAUNCH_AT));
    expect(parseLaunchAt('not a date')).toBe(Date.parse(DEFAULT_LAUNCH_AT));
    expect(parseLaunchAt(undefined)).toBe(Date.parse(DEFAULT_LAUNCH_AT));
    warn.mockRestore();
  });

  it('parses boolean env flags', () => {
    expect(parseBool('true', false)).toBe(true);
    expect(parseBool('FALSE', true)).toBe(false);
    expect(parseBool(undefined, true)).toBe(true);
    expect(parseBool('', false)).toBe(false);
  });
});

describe('getCountdown', () => {
  it('splits the remaining time into d/h/m/s', () => {
    const now = Date.parse('2027-02-17T08:29:15Z'); // 2d 20h 0m 45s before 04:30Z on the 19th
    expect(getCountdown(LAUNCH, now)).toMatchObject({ days: 1, hours: 20, minutes: 0, seconds: 45, isComplete: false });
  });

  it('computes the same result from any timezone (pure epoch maths)', () => {
    const now = Date.parse('2026-12-31T23:59:59+05:30');
    const a = getCountdown(LAUNCH, now);
    expect(a.days).toBe(49);
    expect(a.hours * 3600 + a.minutes * 60 + a.seconds).toBe(10 * 3600 + 1);
  });

  it('rounds partial seconds up so 00:00:00 shows only at launch', () => {
    expect(getCountdown(LAUNCH, LAUNCH - 1)).toMatchObject({ seconds: 1, isComplete: false });
    expect(getCountdown(LAUNCH, LAUNCH)).toMatchObject({ days: 0, hours: 0, minutes: 0, seconds: 0, isComplete: true });
    expect(getCountdown(LAUNCH, LAUNCH + 10_000)).toMatchObject({ seconds: 0, totalMs: 0, isComplete: true });
  });

  it('documents why a single long setTimeout is unsafe (launch is > 24.8 days away)', () => {
    expect(LAUNCH - Date.parse('2026-12-12T00:00:00Z')).toBeGreaterThan(MAX_TIMEOUT_MS);
  });
});

describe('Countdown component and launch switch', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    clock._reset();
  });
  afterEach(() => {
    clock._reset();
    vi.useRealTimers();
  });

  it('ticks every second', () => {
    vi.setSystemTime(LAUNCH - 3_000);
    renderWithProviders(<Countdown targetMs={LAUNCH} />);
    const secs = () => screen.getByTestId('countdown').querySelector('[data-unit="seconds"]')!.textContent;
    expect(secs()).toBe('03');
    act(() => vi.advanceTimersByTime(1000));
    expect(secs()).toBe('02');
    expect(screen.getByText('Launch time: 10:00 AM IST')).toBeInTheDocument();
  });

  it('swaps the Coming soon page for the full site at zero, without a reload', async () => {
    vi.setSystemTime(LAUNCH - 2_000);
    renderRoutes(
      [
        {
          element: <LaunchGate comingSoon launchAt={LAUNCH} />,
          children: [{ path: '/', element: <h1>Full landing page</h1> }],
        },
      ],
      '/',
    );
    expect(screen.getByRole('heading', { name: 'NS Exchange is coming soon' })).toBeInTheDocument();
    expect(screen.queryByText('Full landing page')).not.toBeInTheDocument();

    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('heading', { name: 'NS Exchange is coming soon' })).toBeInTheDocument();

    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByText('Full landing page')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'NS Exchange is coming soon' })).not.toBeInTheDocument();
  });

  it('shows the full site immediately when VITE_COMING_SOON=false', () => {
    vi.setSystemTime(LAUNCH - 86_400_000 * 60);
    renderRoutes([{ element: <LaunchGate comingSoon={false} launchAt={LAUNCH} />, children: [{ path: '/', element: <h1>Full landing page</h1> }] }], '/');
    expect(screen.getByText('Full landing page')).toBeInTheDocument();
  });

  it('keeps legal pages and /beta-login reachable while the gate is on', () => {
    vi.setSystemTime(LAUNCH - 86_400_000);
    for (const path of ['/legal/privacy', '/legal/terms', '/legal/risk-disclosure', '/beta-login']) {
      const { unmount } = renderRoutes([{ element: <LaunchGate comingSoon launchAt={LAUNCH} />, children: [{ path: '*', element: <h1>Allowed page</h1> }] }], path);
      expect(screen.getByText('Allowed page')).toBeInTheDocument();
      unmount();
    }
    renderRoutes([{ element: <LaunchGate comingSoon launchAt={LAUNCH} />, children: [{ path: '*', element: <h1>Allowed page</h1> }] }], '/legal/aml-kyc');
    expect(screen.queryByText('Allowed page')).not.toBeInTheDocument();
  });
});
