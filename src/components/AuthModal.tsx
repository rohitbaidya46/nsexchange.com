import React, { useState } from 'react';
import { X, Lock, Mail } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser, DailyUsage } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, usage: DailyUsage) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const data = await apiRequest<{
        token: string;
        user: AuthUser;
        usage: DailyUsage;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setAuthToken(data.token);
      onAuthenticated(data.user, data.usage);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#181A20] border border-[#2B3139] p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#2B3139]">
          <h2 id="auth-modal-title" className="text-lg font-bold text-white">
            {mode === 'login' ? 'Sign in to VoiceFree' : 'Create Free Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-[#848E9C] hover:text-white hover:bg-[#2B3139] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex rounded-lg bg-[#0B0E11] p-1 border border-[#2B3139]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#F0B90B] text-[#0B0E11]'
                : 'text-[#848E9C] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#F0B90B] text-[#0B0E11]'
                : 'text-[#848E9C] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <p className="mt-3 text-xs text-[#848E9C]">
          Signed-in accounts unlock 25,000 free characters/day and persistent voiceover history &amp; script library.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#EAECEF] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#848E9C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#EAECEF] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#848E9C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] font-bold py-2.5 text-sm transition-colors cursor-pointer"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Free Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
