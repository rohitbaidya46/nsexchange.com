import { env } from '@/config/env';
import type { ApiErrorBody } from './types';

/**
 * Single HTTP client for the whole app. Auth uses the backend's httpOnly,
 * Secure, SameSite session cookie, so no token ever touches JS storage.
 * Mutations send a CSRF token read from the backend's `ns_csrf` cookie.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;
  readonly retryAfterSec?: number;
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code || 'unknown_error';
    this.fieldErrors = body.fieldErrors;
    this.retryAfterSec = body.retryAfterSec;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Short-lived token from POST /api/auth/reauth for sensitive actions. */
  reauthToken?: string;
  /** Return the raw Response (for file downloads). */
  raw?: boolean;
}

export function buildUrl(path: string, query?: Query): string {
  const base = env.apiUrl || '';
  const url = new URL(`${base}${path}`, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
  }
  return base ? url.toString() : `${url.pathname}${url.search}`;
}

function csrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(/(?:^|; )ns_csrf=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined ? 'POST' : 'GET');
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  if (method !== 'GET') {
    const csrf = csrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }
  if (opts.reauthToken) headers['X-Reauth-Token'] = opts.reauthToken;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body,
      credentials: 'include',
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError(0, { code: 'network_error', message: 'Network error. Check your connection and try again.' });
  }

  if (!res.ok) {
    let parsed: Partial<ApiErrorBody> = {};
    try {
      parsed = await res.json();
    } catch {
      /* non-JSON error */
    }
    const retry = res.headers.get('Retry-After');
    if (retry && parsed.retryAfterSec === undefined) parsed.retryAfterSec = Number(retry) || undefined;
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ns:unauthorized'));
    }
    throw new ApiError(res.status, parsed);
  }
  if (opts.raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get('Content-Type') || '';
  return (ct.includes('application/json') ? res.json() : res.text()) as Promise<T>;
}

export const http = {
  get: <T>(path: string, query?: Query, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'GET', query }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'PUT', body: body ?? {} }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'PATCH', body: body ?? {} }),
  del: <T>(path: string, opts?: RequestOptions) => request<T>(path, { ...opts, method: 'DELETE' }),
};
