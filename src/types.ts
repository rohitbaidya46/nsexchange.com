import type { ProviderId, VoiceStyle } from './lib/languages';

export type AiToolTab = 'chat' | 'transcribe' | 'live';

export type PageId =
  | 'home'
  | 'ai-tools'
  | 'history'
  | 'library'
  | 'settings'
  | 'about'
  | 'privacy'
  | 'terms';

export interface AuthUser {
  email: string | null;
  isGuest: boolean;
}

export interface DailyUsage {
  charsUsed: number;
  generationsCount: number;
  dailyLimit: number;
  dateKey: string;
}

export interface VoiceoverItem {
  id: string;
  title: string;
  script: string;
  cleanedScript: string;
  language: string;
  provider: ProviderId;
  voiceId: string;
  voiceLabel: string;
  format: 'mp3' | 'wav' | 'webm';
  speed: number;
  pitch: number;
  pauseMs: number;
  style: VoiceStyle;
  charCount: number;
  durationSec: number;
  chunksCount: number;
  hasAudio: boolean;
  createdAt: string;
}

export interface SnippetItem {
  id: string;
  title: string;
  category: string;
  content: string;
  createdAt: string;
}

export interface StudioSettings {
  defaultProvider: ProviderId;
  translationProvider: 'libretranslate' | 'google-translate';
  defaultFormat: 'mp3' | 'wav';
}

export interface ProviderStatusMap {
  'web-speech': { configured: boolean; note: string };
  google: { configured: boolean; envVar: string };
  azure: { configured: boolean; envVar: string };
  openai: { configured: boolean; envVar: string };
  elevenlabs: { configured: boolean; envVar: string };
  gemini: { configured: boolean; envVar: string };
  libretranslate: { configured: boolean; url: string; hasApiKey: boolean };
  'google-translate': { configured: boolean; envVar: string };
}
