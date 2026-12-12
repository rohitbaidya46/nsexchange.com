import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AuthChallenge } from '@/api/types';
import { useSetSession } from './session';

export function safeNext(next: string | null | undefined, fallback = '/markets') {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

/** Drives login/signup through OTP -> TOTP -> done, then routes to 2FA setup or `next`. */
export function useAuthFlow(next?: string | null) {
  const [challenge, setChallenge] = useState<AuthChallenge | null>(null);
  const setSession = useSetSession();
  const navigate = useNavigate();
  const advance = (c: AuthChallenge) => {
    if (c.step === 'done' && c.user) {
      setSession(c.user);
      const flash = c.newDevice ? 'New login detected. We sent a security alert to your email and mobile.' : undefined;
      if (!c.user.twoFactorEnabled) navigate('/auth/2fa-setup', { replace: true, state: { flash } });
      else navigate(safeNext(next), { replace: true, state: { flash } });
      return;
    }
    setChallenge(c);
  };
  return { challenge, advance, reset: () => setChallenge(null) };
}
