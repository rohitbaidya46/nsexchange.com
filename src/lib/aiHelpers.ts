export type FreeAiChatModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatTurnMessage {
  role: 'user' | 'model';
  text: string;
}

export const FREE_CHAT_MODELS: Array<{
  id: FreeAiChatModel;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Smart & Fast)',
    description: 'Best balance for Hindi/Hinglish scripts, hooks, and live Google Search.',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite (Ultra-Fast)',
    description: 'Low-latency draft rewrites, quick Reels captions, and fast ideation.',
  },
];

export const LIVE_VOICE_OPTIONS: Array<{
  id: 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';
  label: string;
}> = [
  { id: 'Charon', label: 'Charon — Deep & Steady' },
  { id: 'Fenrir', label: 'Fenrir — Bold & Authoritative' },
  { id: 'Puck', label: 'Puck — Energetic Creator' },
  { id: 'Kore', label: 'Kore — Clear & Warm' },
  { id: 'Zephyr', label: 'Zephyr — Natural Conversational' },
];

export function sanitizeAiChatModel(input: unknown): FreeAiChatModel {
  if (input === 'gemini-3.1-flash-lite') return 'gemini-3.1-flash-lite';
  return 'gemini-4-hydrogen';
}

export function sanitizeLiveVoiceName(
  input: unknown
): 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr' {
  if (
    input === 'Charon' ||
    input === 'Fenrir' ||
    input === 'Puck' ||
    input === 'Kore' ||
    input === 'Zephyr'
  ) {
    return input;
  }
  return 'Charon';
}

export function normalizeAudioMimeType(rawMime: string, filename = ''): string {
  const lower = (rawMime || '').split(';')[0].trim().toLowerCase();
  const ext = filename.split('.').pop()?.toLowerCase() || '';

  const map: Record<string, string> = {
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/wav': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/webm': 'audio/webm',
    'audio/ogg': 'audio/ogg',
    'audio/mp4': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-m4a': 'audio/mp4',
    'audio/aac': 'audio/aac',
    'audio/flac': 'audio/flac',
  };

  if (map[lower]) return map[lower];

  const extMap: Record<string, string> = {
    mp3: 'audio/mp3',
    wav: 'audio/wav',
    webm: 'audio/webm',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    mp4: 'audio/mp4',
    aac: 'audio/aac',
    flac: 'audio/flac',
  };

  return extMap[ext] || 'audio/webm';
}

export function buildTranscriptionPrompt(
  languageHint = 'auto',
  mode: 'clean-script' | 'timestamps' = 'clean-script'
): string {
  const langClause =
    languageHint && languageHint !== 'auto'
      ? `Primary spoken language hint: ${languageHint}. Keep original Hindi/Devanagari or Hinglish phrasing faithful without translating unless mixed.`
      : 'Transcribe faithfully in the original spoken language (Hindi, English, Hinglish, or other).';

  if (mode === 'timestamps') {
    return [
      'Transcribe this audio accurately with speaker turns and [MM:SS] timestamps on each segment.',
      langClause,
      'Return only the transcript text.',
    ].join(' ');
  }

  return [
    'Transcribe this audio accurately into clean, ready-to-read voiceover script text with natural punctuation.',
    langClause,
    'Do not add commentary or markdown headers—output only the spoken transcript.',
  ].join(' ');
}

export function extractGroundingSources(chunks: unknown): GroundingSource[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    if (!chunk || typeof chunk !== 'object') continue;
    const web = (chunk as { web?: { uri?: unknown; title?: unknown } }).web;
    if (!web || typeof web.uri !== 'string' || !web.uri.trim()) continue;
    const uri = web.uri.trim();
    if (seen.has(uri)) continue;
    seen.add(uri);
    const title =
      typeof web.title === 'string' && web.title.trim() ? web.title.trim() : uri;
    sources.push({ title, uri });
  }

  return sources;
}

export function resampleFloat32(
  samples: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (!samples.length || fromRate <= 0 || toRate <= 0 || fromRate === toRate) {
    return samples;
  }
  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = samples[Math.min(idx, samples.length - 1)];
    const b = samples[Math.min(idx + 1, samples.length - 1)];
    result[i] = a + (b - a) * frac;
  }
  return result;
}

export function float32ToPcm16Bytes(samples: Float32Array): Uint8Array {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(i * 2, int16, true);
  }
  return new Uint8Array(buffer);
}

export function pcm16BytesToFloat32(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    const val = view.getInt16(i * 2, true);
    out[i] = val < 0 ? val / 32768 : val / 32767;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
