import { useSyncExternalStore } from 'react';
import { MAX_TIMEOUT_MS } from './ist';

/**
 * A shared, second-aligned clock. Components read derived snapshots via
 * useSyncExternalStore, so they only re-render when *their* value changes
 * (e.g. the launch gate re-renders once, when launch is reached).
 *
 * `offsetMs` corrects for a wrong device clock using the server's time.
 */
let offsetMs = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

export const clock = {
  now: () => Date.now() + offsetMs,
  setOffset(ms: number) {
    // Ignore absurd skews (> 1 day) - likely a bad response.
    offsetMs = Math.abs(ms) < 86_400_000 ? ms : 0;
    emit();
  },
  getOffset: () => offsetMs,
  subscribe(fn: () => void) {
    listeners.add(fn);
    if (listeners.size === 1) start();
    return () => {
      listeners.delete(fn);
      if (listeners.size === 0) stop();
    };
  },
  /** Test helper. */
  _reset() {
    offsetMs = 0;
    stop();
    listeners.clear();
  },
};

function emit() {
  listeners.forEach((l) => l());
}

function start() {
  const tick = () => {
    emit();
    const now = clock.now();
    timer = setTimeout(tick, 1000 - (now % 1000) || 1000);
  };
  timer = setTimeout(tick, 1000 - (clock.now() % 1000) || 1000);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', emit);
}

function stop() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', emit);
}

/** Current time, re-rendering at most once per second. */
export function useNow(): number {
  return useSyncExternalStore(clock.subscribe, () => Math.floor(clock.now() / 1000) * 1000);
}

/**
 * True once `targetMs` has passed. Re-renders only when the value flips.
 * Uses the 1s clock (never one long setTimeout, which overflows past ~24.8 days).
 */
export function useHasReached(targetMs: number): boolean {
  return useSyncExternalStore(clock.subscribe, () => clock.now() >= targetMs);
}

export { MAX_TIMEOUT_MS };
