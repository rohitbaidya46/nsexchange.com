import { HttpResponse } from 'msw';
import { currentUser, type MockUser } from '../db';

export const p = (path: string) => `*${path}`;

export const err = (status: number, code: string, message: string, extra: Record<string, unknown> = {}) =>
  HttpResponse.json({ code, message, ...extra }, { status });

export function withUser(fn: (u: MockUser) => Response | Promise<Response>) {
  const u = currentUser();
  if (!u) return err(401, 'unauthenticated', 'Please log in.');
  return fn(u);
}

export function requireKyc(u: MockUser): Response | null {
  if (u.kyc.status !== 'approved') return err(403, 'kyc_required', 'Complete KYC to use this feature.');
  return null;
}

export async function body<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

export const id = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
