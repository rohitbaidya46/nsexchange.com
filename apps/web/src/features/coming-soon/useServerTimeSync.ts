import { useEffect } from 'react';
import { api } from '@/api';
import { clock } from '@/lib/clock';

/** Corrects the countdown for a wrong device clock using GET /api/time (best effort). */
export function useServerTimeSync() {
  useEffect(() => {
    let cancelled = false;
    const t0 = Date.now();
    api.system
      .time()
      .then(({ now }) => {
        if (cancelled) return;
        const t1 = Date.now();
        const server = Date.parse(now);
        if (!Number.isNaN(server)) clock.setOffset(server - (t0 + t1) / 2);
      })
      .catch(() => {
        /* fall back to device clock */
      });
    return () => {
      cancelled = true;
    };
  }, []);
}
