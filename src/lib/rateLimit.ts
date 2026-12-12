/**
 * Small client-side sliding-window rate limiter. This is only a courtesy layer
 * against double submits and naive bots; the backend must enforce its own limits.
 * State is kept in memory only (nothing persisted).
 */
export interface RateLimiter {
  /** Returns 0 if allowed (and records the attempt), else ms until next allowed attempt. */
  attempt(now?: number): number;
  reset(): void;
}

export function createRateLimiter(opts: { max: number; windowMs: number; minIntervalMs?: number }): RateLimiter {
  let hits: number[] = [];
  return {
    attempt(now = Date.now()) {
      hits = hits.filter((t) => now - t < opts.windowMs);
      const last = hits[hits.length - 1];
      if (opts.minIntervalMs && last !== undefined && now - last < opts.minIntervalMs) {
        return opts.minIntervalMs - (now - last);
      }
      if (hits.length >= opts.max) return opts.windowMs - (now - hits[0]);
      hits.push(now);
      return 0;
    },
    reset() {
      hits = [];
    },
  };
}
