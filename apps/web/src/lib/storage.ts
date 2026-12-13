/**
 * Storage policy:
 *  - localStorage holds ONLY the waitlist "joined" flag.
 *  - Preferences that must persist (cookie consent, theme) use first-party,
 *    strictly-necessary cookies with no personal data.
 */
const JOINED_KEY = 'ns_waitlist_joined';

export const joinedFlag = {
  get(): boolean {
    try {
      return localStorage.getItem(JOINED_KEY) === '1';
    } catch {
      return false;
    }
  },
  set(): void {
    try {
      localStorage.setItem(JOINED_KEY, '1');
    } catch {
      /* storage disabled: ignore */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(JOINED_KEY);
    } catch {
      /* ignore */
    }
  },
};

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Expires=${expires}; Path=/; SameSite=Lax${secure}`;
}
