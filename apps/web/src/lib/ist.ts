/**
 * IST (Asia/Kolkata, UTC+05:30, no DST) countdown maths.
 * All calculations are done on absolute epoch milliseconds, so the visitor's
 * own timezone never affects the result.
 */
export const IST_TZ = 'Asia/Kolkata';
/** Largest delay setTimeout accepts (~24.8 days); longer delays fire immediately. */
export const MAX_TIMEOUT_MS = 2_147_483_647;

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isComplete: boolean;
}

export function getCountdown(targetMs: number, nowMs: number): CountdownParts {
  const totalMs = Math.max(0, targetMs - nowMs);
  // Round up to the next whole second so the display reads 00:00:00 exactly at launch.
  const totalSec = Math.ceil(totalMs / 1000);
  return {
    days: Math.floor(totalSec / 86_400),
    hours: Math.floor((totalSec % 86_400) / 3_600),
    minutes: Math.floor((totalSec % 3_600) / 60),
    seconds: totalSec % 60,
    totalMs,
    isComplete: totalMs <= 0,
  };
}

/** e.g. "10:00 AM IST" */
export function formatIstTime(ms: number): string {
  const t = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(ms);
  return `${t.replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toUpperCase()}`)} IST`;
}

/** e.g. "19 February 2027" */
export function formatIstDate(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: IST_TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(ms);
}

/** e.g. "19 Feb 2027, 3:04 PM" in IST, for transaction tables. */
export function formatIstDateTime(input: string | number | Date): string {
  const d = new Date(input);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** "15:04:05" in IST, for trade tapes. */
export function formatIstClock(input: string | number | Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: IST_TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(input));
}
