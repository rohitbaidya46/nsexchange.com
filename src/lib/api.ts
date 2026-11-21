let inMemoryToken: string | null = null;
let sessionRefresher: (() => Promise<boolean>) | null = null;
let inflightRefresh: Promise<boolean> | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function setSessionRefresher(fn: (() => Promise<boolean>) | null): void {
  sessionRefresher = fn;
}

async function tryRefreshSession(): Promise<boolean> {
  if (!sessionRefresher) return false;
  if (!inflightRefresh) {
    inflightRefresh = sessionRefresher().finally(() => {
      inflightRefresh = null;
    });
  }
  return inflightRefresh;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  allowRetry = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401 && allowRetry && !url.startsWith('/api/auth/')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(url, options, false);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new Error(`Request failed with status ${res.status}`);
    }
    throw new Error('Server returned a non-JSON response. Please check your connection or provider settings.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const errMsg =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Server returned an empty response.');
  }
  return data as T;
}

export async function fetchProtectedAudioBlob(
  voiceoverId: string,
  allowRetry = true
): Promise<{
  blob: Blob;
  objectUrl: string;
}> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(`/api/audio/${encodeURIComponent(voiceoverId)}`, {
    headers,
  });

  if (res.status === 401 && allowRetry) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return fetchProtectedAudioBlob(voiceoverId, false);
    }
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Could not load audio file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  return { blob, objectUrl };
}
