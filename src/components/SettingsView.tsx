import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { PROVIDER_META } from '../lib/languages';
import type { ProviderId } from '../lib/languages';
import type { ProviderStatusMap, StudioSettings } from '../types';

interface SettingsViewProps {
  settings: StudioSettings;
  providerStatus: ProviderStatusMap | null;
  onUpdateSettings: (next: StudioSettings) => void;
}

const PROVIDER_ORDER: ProviderId[] = [
  'web-speech',
  'google',
  'azure',
  'openai',
  'elevenlabs',
  'gemini',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  providerStatus,
  onUpdateSettings,
}) => {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await apiRequest<{ settings: StudioSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      onUpdateSettings(res.settings);
      setStatusMsg('Settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Studio Settings</h1>
        <p className="text-sm text-[#848E9C] mt-1">
          Free to start. Premium voices use your own API key configured in server environment variables and may cost money after the provider&apos;s free limit.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Default Voice Provider</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PROVIDER_ORDER.map((pid) => {
              const meta = PROVIDER_META[pid];
              const status = providerStatus?.[pid];
              const isConfigured = status?.configured ?? pid === 'web-speech';
              const selected = draft.defaultProvider === pid;

              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setDraft({ ...draft, defaultProvider: pid })}
                  className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0B0E11] border-[#F0B90B]'
                      : 'bg-[#0B0E11]/60 border-[#2B3139] hover:border-[#474D57]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{meta.name}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        isConfigured ? 'text-emerald-400' : 'text-[#848E9C]'
                      }`}
                    >
                      {isConfigured ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Ready</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Env Key Unset</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-[#F0B90B] mt-1">{meta.badge}</p>
                  <p className="text-xs text-[#848E9C] mt-1.5 leading-relaxed">
                    {meta.description}
                  </p>
                  {status && 'envVar' in status && !status.configured && (
                    <p className="text-[11px] font-mono text-[#5E6673] mt-2">
                      Set {status.envVar} in server env
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="translation-provider" className="block text-sm font-semibold text-white mb-2">
              Translation Engine
            </label>
            <select
              id="translation-provider"
              value={draft.translationProvider}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  translationProvider: e.target.value as 'libretranslate' | 'google-translate',
                })
              }
              className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F0B90B]"
            >
              <option value="libretranslate">LibreTranslate (Free / Self-Hostable)</option>
              <option value="google-translate">
                Google Translate API ({providerStatus?.['google-translate']?.configured ? 'Ready' : 'GOOGLE_TRANSLATE_API_KEY unset'})
              </option>
            </select>
            <p className="text-xs text-[#848E9C] mt-2">
              Configure <span className="font-mono text-[#EAECEF]">LIBRETRANSLATE_URL</span> or{' '}
              <span className="font-mono text-[#EAECEF]">GOOGLE_TRANSLATE_API_KEY</span> on the server.
            </p>
          </div>

          <div>
            <label htmlFor="default-format" className="block text-sm font-semibold text-white mb-2">
              Default Download Format
            </label>
            <select
              id="default-format"
              value={draft.defaultFormat}
              onChange={(e) =>
                setDraft({ ...draft, defaultFormat: e.target.value as 'mp3' | 'wav' })
              }
              className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F0B90B]"
            >
              <option value="mp3">MP3 (Compact for Reels &amp; Shorts)</option>
              <option value="wav">WAV (Uncompressed Studio PCM)</option>
            </select>
            <p className="text-xs text-[#848E9C] mt-2">
              API keys are stored exclusively in server environment variables and are never sent to the browser.
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-400">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] font-bold px-6 py-2.5 text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>
    </div>
  );
};
