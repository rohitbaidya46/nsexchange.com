/**
 * Typed, validated access to build-time env vars. Nothing here is secret:
 * every VITE_* value ends up in the public bundle.
 */
export const DEFAULT_LAUNCH_AT = '2027-02-19T10:00:00+05:30';

const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/** Parses an ISO timestamp that MUST carry an explicit offset; returns epoch ms. */
export function parseLaunchAt(value: string | undefined): number {
  const raw = (value ?? '').trim();
  if (raw && ISO_WITH_OFFSET.test(raw)) {
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms)) return ms;
  }
  if (raw) {
    console.warn(`[env] VITE_LAUNCH_AT "${raw}" is invalid or has no UTC offset; using ${DEFAULT_LAUNCH_AT}`);
  }
  return Date.parse(DEFAULT_LAUNCH_AT);
}

const e = import.meta.env;

export const env = {
  // Fail safe: if unset, keep the site behind the Coming soon page.
  comingSoon: parseBool(e.VITE_COMING_SOON, true),
  launchAt: parseLaunchAt(e.VITE_LAUNCH_AT),
  apiUrl: (e.VITE_API_URL ?? '').replace(/\/+$/, ''),
  wsUrl: e.VITE_WS_URL || 'wss://stream.ns.exchange/ws',
  enableMocks: parseBool(e.VITE_ENABLE_MOCKS, false),
  /** Empty until FIU-IND issues the RE-ID; the footer line stays hidden until then. */
  fiuRegNo: /^\s*(\[RE-ID\])?\s*$/.test(e.VITE_FIU_REG_NO ?? '') ? '' : e.VITE_FIU_REG_NO!.trim(),
  supportEmail: e.VITE_SUPPORT_EMAIL || 'support@ns.exchange',
  grievanceEmail: e.VITE_GRIEVANCE_EMAIL || 'grievance@ns.exchange',
  siteUrl: (e.VITE_SITE_URL || 'https://nsexchange.com').replace(/\/+$/, ''),
  idleTimeoutMs: Math.max(1, Number(e.VITE_IDLE_TIMEOUT_MIN) || 15) * 60_000,
} as const;

export type Env = typeof env;
