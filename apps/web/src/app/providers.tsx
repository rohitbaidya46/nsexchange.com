import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { ThemeProvider } from './theme';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: false,
        retry: (count, err) => {
          if (isApiError(err) && err.status >= 400 && err.status < 500) return false;
          return count < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}

export function AppProviders({ children, client }: { children: React.ReactNode; client?: QueryClient }) {
  const [qc] = useState(() => client ?? createQueryClient());
  useEffect(() => {
    // Any 401 from the API means the session ended (timeout, revoked elsewhere).
    const onUnauthorized = () => qc.setQueryData(qk.me, null);
    window.addEventListener('ns:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ns:unauthorized', onUnauthorized);
  }, [qc]);
  return (
    <QueryClientProvider client={qc}>
      <ThemeProvider>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}
