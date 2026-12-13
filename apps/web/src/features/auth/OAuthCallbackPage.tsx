import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import type { AuthChallenge, OAuthProvider } from '@/api/types';
import { PageLoader } from '@/components/layout/PageLoader';
import { Alert } from '@/components/ui/misc';
import { AuthCard, CodeStep } from './components';
import { useAuthFlow } from './useAuthFlow';

/** Landing page for Google / Apple redirects. The backend validates `state` and the code. */
export default function OAuthCallbackPage() {
  const { provider } = useParams<{ provider: OAuthProvider }>();
  const [params] = useSearchParams();
  const { challenge, advance } = useAuthFlow(params.get('next'));
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !provider) return;
    started.current = true;
    const payload = Object.fromEntries(params.entries());
    if (payload.error) {
      setError('Sign-in was cancelled.');
      return;
    }
    api.auth
      .oauthCallback(provider, payload)
      .then((c: AuthChallenge) => advance(c))
      .catch((e) => setError(isApiError(e) ? e.message : 'Sign-in failed.'));
  }, [provider, params, advance]);

  if (error) {
    return (
      <AuthCard title="Sign-in failed">
        <Alert variant="danger">{error}</Alert>
        <Link to="/login" className="mt-4 inline-block text-primary underline">
          Back to log in
        </Link>
      </AuthCard>
    );
  }
  if (challenge && (challenge.step === 'otp' || challenge.step === 'totp')) {
    return (
      <AuthCard title="Two-factor authentication">
        <CodeStep key={challenge.step} kind={challenge.step} challenge={challenge} onDone={advance} onBack={() => navigate('/login')} />
      </AuthCard>
    );
  }
  return <PageLoader label="Signing you in" />;
}
