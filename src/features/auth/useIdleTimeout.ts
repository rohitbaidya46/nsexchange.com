import { useCallback, useEffect, useRef, useState } from 'react';

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'] as const;

/**
 * Calls `onTimeout` after `timeoutMs` without user activity. `warning` becomes
 * true `warnBeforeMs` before that so the UI can offer "Stay logged in".
 * The backend also expires idle sessions; this is the client-side half.
 */
export function useIdleTimeout({
  timeoutMs,
  warnBeforeMs = 60_000,
  onTimeout,
  enabled = true,
}: {
  timeoutMs: number;
  warnBeforeMs?: number;
  onTimeout: () => void;
  enabled?: boolean;
}) {
  const [warning, setWarning] = useState(false);
  const last = useRef(Date.now());
  const warningRef = useRef(false);
  const cb = useRef(onTimeout);
  cb.current = onTimeout;

  const stayActive = useCallback(() => {
    warningRef.current = false;
    last.current = Date.now();
    setWarning(false);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    last.current = Date.now();
    let fired = false;
    // While the warning is showing, only the explicit button resets the timer.
    const onActivity = () => {
      if (!warningRef.current) last.current = Date.now();
    };
    const iv = setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= timeoutMs) {
        if (!fired) {
          fired = true;
          cb.current();
        }
        return;
      }
      const w = idle >= timeoutMs - warnBeforeMs;
      if (w !== warningRef.current) {
        warningRef.current = w;
        setWarning(w);
      }
    }, 1000);
    EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => {
      clearInterval(iv);
      EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
    };
  }, [enabled, timeoutMs, warnBeforeMs]);

  return { warning, stayActive };
}
