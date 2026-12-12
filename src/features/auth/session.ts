import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { User } from '@/api/types';
import { getCookie } from '@/lib/storage';

/**
 * The session itself is an httpOnly cookie we cannot read. The backend also sets
 * a non-sensitive `ns_auth_hint=1` cookie at login (cleared at logout) so that
 * anonymous visitors don't fire a pointless GET /api/me on every page.
 */
export const hasAuthHint = () => getCookie('ns_auth_hint') === '1';

export function useSession() {
  return useQuery<User | null>({
    queryKey: qk.me,
    // No hint cookie means no session: skip the request entirely (data stays undefined = logged out).
    enabled: hasAuthHint(),
    queryFn: async () => {
      try {
        return await api.auth.me();
      } catch (e) {
        if (isApiError(e) && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
    retry: (count, e) => !(isApiError(e) && e.status === 401) && count < 2,
  });
}

export function useSetSession() {
  const qc = useQueryClient();
  return useCallback((u: User | null) => qc.setQueryData(qk.me, u), [qc]);
}

export function useLogout() {
  const qc = useQueryClient();
  return useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      qc.setQueryData(qk.me, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' && !['tickers', 'pairs', 'assets', 'fees'].includes(String(q.queryKey[0])) });
    }
  }, [qc]);
}
