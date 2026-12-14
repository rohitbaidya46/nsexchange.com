import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { clock } from '@/lib/clock';
import { QuoteTimer, useQuoteSecondsLeft } from '@/features/swap/QuoteTimer';

const T0 = Date.parse('2027-01-20T10:00:00+05:30');

function Harness({ expiresAt, onRefresh }: { expiresAt: string; onRefresh: () => void }) {
  const left = useQuoteSecondsLeft(expiresAt);
  return <QuoteTimer secondsLeft={left} total={12} onRefresh={onRefresh} />;
}

describe('QuoteTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    clock._reset();
    vi.setSystemTime(T0);
  });
  afterEach(() => {
    clock._reset();
    vi.useRealTimers();
  });

  it('counts down a 12 s locked quote and then offers a new quote', () => {
    const onRefresh = vi.fn();
    render(<Harness expiresAt={new Date(T0 + 12_000).toISOString()} onRefresh={onRefresh} />);
    expect(screen.getByText('12s')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5_000));
    expect(screen.getByText('7s')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(7_000));
    expect(screen.getByText('Quote expired')).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: 'Get new quote' }).click());
    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
