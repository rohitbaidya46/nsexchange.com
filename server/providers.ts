import { GoogleGenAI } from '@google/genai';
import { buildSsmlForText, splitScriptIntoChunks } from '../src/lib/textProcessor.ts';
import { mergeMp3Buffers, mergeWavBuffers, wrapPcmAsWav } from './audioMerge.ts';

export type ServerProviderId = 'google' | 'azure' | 'openai' | 'elevenlabs' | 'gemini';
export type TranslationProviderId = 'libretranslate' | 'google-translate';

export function getProviderKeyStatus() {
  return {
    'web-speech': { configured: true, note: 'Built-in browser voice (free)' },
    google: {
      configured: Boolean(process.env.GOOGLE_TTS_API_KEY),
      envVar: 'GOOGLE_TTS_API_KEY',
    },
    azure: {
      configured: Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION),
      envVar: 'AZURE_SPEECH_KEY & AZURE_SPEECH_REGION',
    },
    openai: {
      configured: Boolean(process.env.OPENAI_API_KEY),
      envVar: 'OPENAI_API_KEY',
    },
    elevenlabs: {
      configured: Boolean(process.env.ELEVENLABS_API_KEY),
      envVar: 'ELEVENLABS_API_KEY',
    },
    gemini: {
      configured: Boolean(process.env.GEMINI_API_KEY),
      envVar: 'GEMINI_API_KEY',
    },
    libretranslate: {
      configured: true,
      url: process.env.LIBRETRANSLATE_URL || 'https://libretranslate.com/translate',
      hasApiKey: Boolean(process.env.LIBRETRANSLATE_API_KEY),
    },
    'google-translate': {
      configured: Boolean(process.env.GOOGLE_TRANSLATE_API_KEY),
      envVar: 'GOOGLE_TRANSLATE_API_KEY',
    },
  };
}

export function detectScriptLanguage(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml';
  if (/[\u0A00-\u0A7F]/.test(text)) return 'pa';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u0400-\u04FF]/.test(text)) return 'ru';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh';
  return 'en';
}

function splitForFreeTranslation(text: string, maxLen = 420): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  const pieces: string[] = [];
  let remaining = trimmed;
  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    const boundary = Math.max(
      slice.lastIndexOf('\n'),
      slice.lastIndexOf('।'),
      slice.lastIndexOf('.'),
      slice.lastIndexOf('?'),
      slice.lastIndexOf('!'),
      slice.lastIndexOf(' ')
    );
    const splitAt = boundary > 80 ? boundary + 1 : maxLen;
    pieces.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) pieces.push(remaining);
  return pieces;
}

async function translateWithMyMemory(
  text: string,
  source: string,
  target: string
): Promise<string> {
  const effectiveSource = source === 'auto' ? detectScriptLanguage(text) : source;
  if (effectiveSource === target) {
    return text;
  }

  const lines = text.split(/\n/);
  const translatedLines: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      translatedLines.push('');
      continue;
    }
    const chunks = splitForFreeTranslation(line, 420);
    const translatedChunks: string[] = [];
    for (const chunk of chunks) {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(`${effectiveSource}|${target}`)}`;
      const res = await fetch(url);
      const data = (await res.json().catch(() => ({}))) as {
        responseStatus?: number;
        responseDetails?: string;
        responseData?: { translatedText?: string };
      };
      if (!res.ok || (data.responseStatus && data.responseStatus !== 200)) {
        throw new Error(
          data.responseDetails || `Free translation service failed (${res.status}).`
        );
      }
      const out = data.responseData?.translatedText?.trim();
      if (!out) {
        throw new Error('No translated text returned by free translation service.');
      }
      translatedChunks.push(out);
    }
    translatedLines.push(translatedChunks.join(' '));
  }

  return translatedLines.join('\n');
}

export async function translateWithProvider(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  provider: TranslationProviderId;
}): Promise<{ translatedText: string; provider: TranslationProviderId }> {
  const normalizeCode = (code: string) => {
    if (code === 'en-IN' || code === 'en-GB') return 'en';
    return code;
  };
  const source = params.sourceLang === 'auto' ? 'auto' : normalizeCode(params.sourceLang);
  const target = normalizeCode(params.targetLang);

  if (params.provider === 'google-translate') {
    const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
    if (!apiKey) {
      throw new Error('GOOGLE_TRANSLATE_API_KEY is not configured on the server.');
    }

    const res = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: params.text,
          target,
          ...(source !== 'auto' ? { source } : {}),
          format: 'text',
        }),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      data?: { translations?: Array<{ translatedText?: string }> };
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message || `Google Translate error (${res.status}).`);
    }
    const translated = data.data?.translations?.[0]?.translatedText;
    if (!translated) {
      throw new Error('No translation returned from Google Translate.');
    }
    return { translatedText: translated, provider: 'google-translate' };
  }

  // LibreTranslate default (self-hosted or keyed) with free MyMemory fallback when unkeyed
  const rawLibreUrl = (process.env.LIBRETRANSLATE_URL || '').trim();
  let validLibreUrl = '';
  if (rawLibreUrl && rawLibreUrl !== 'LIBRETRANSLATE_URL') {
    try {
      const parsed = new URL(rawLibreUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        validLibreUrl = parsed.toString();
      }
    } catch {
      validLibreUrl = '';
    }
  }
  const rawLibreKey = (process.env.LIBRETRANSLATE_API_KEY || '').trim();
  const validLibreKey =
    rawLibreKey && rawLibreKey !== 'LIBRETRANSLATE_API_KEY' ? rawLibreKey : '';

  if (validLibreUrl || validLibreKey) {
    const endpoint = validLibreUrl || 'https://libretranslate.com/translate';
    const body: Record<string, string> = {
      q: params.text,
      source,
      target,
      format: 'text',
    };
    if (validLibreKey) {
      body.api_key = validLibreKey;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await res.json().catch(() => ({}))) as {
        translatedText?: string;
        error?: string;
      };
      if (res.ok && data.translatedText) {
        return { translatedText: data.translatedText, provider: 'libretranslate' };
      }
      if (validLibreUrl && !validLibreUrl.includes('libretranslate.com')) {
        throw new Error(
          data.error || `LibreTranslate returned ${res.status}.`
        );
      }
    } catch (err) {
      if (validLibreUrl && !validLibreUrl.includes('libretranslate.com')) {
        throw err instanceof Error ? err : new Error('LibreTranslate request failed.');
      }
    }
  }

  const translated = await translateWithMyMemory(params.text, source, target);
  return { translatedText: translated, provider: 'libretranslate' };
}

interface SynthesizeChunkParams {
  provider: ServerProviderId;
  text: string;
  voiceId: string;
  locale: string;
  speed: number;
  pitch: number;
  pauseMs: number;
  style: string;
  stability: number;
  format: 'mp3' | 'wav';
}

async function synthesizeGoogleChunk(p: SynthesizeChunkParams): Promise<{ buffer: Buffer; format: 'mp3' | 'wav' }> {
  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_TTS_API_KEY is not configured on the server.');
  }

  const apiVoiceId = p.voiceId.split('#')[0];
  const ssml = buildSsmlForText(p.text, {
    locale: p.locale,
    voiceName: apiVoiceId,
    speed: p.speed,
    pitch: p.pitch,
    pauseMs: p.pauseMs,
    style: p.style,
    provider: 'google',
  });

  const audioEncoding = p.format === 'wav' ? 'LINEAR16' : 'MP3';
  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { ssml },
        voice: {
          languageCode: p.locale,
          name: apiVoiceId,
        },
        audioConfig: {
          audioEncoding,
          sampleRateHertz: 24000,
        },
      }),
    }
  );

  const data = (await res.json().catch(() => ({}))) as {
    audioContent?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.audioContent) {
    throw new Error(data.error?.message || `Google Cloud TTS failed (${res.status}).`);
  }

  return {
    buffer: Buffer.from(data.audioContent, 'base64'),
    format: p.format,
  };
}

async function synthesizeAzureChunk(p: SynthesizeChunkParams): Promise<{ buffer: Buffer; format: 'mp3' | 'wav' }> {
  const apiKey = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!apiKey || !region) {
    throw new Error('AZURE_SPEECH_KEY and AZURE_SPEECH_REGION must be configured on the server.');
  }

  const apiVoiceId = p.voiceId.split('#')[0];
  const ssml = buildSsmlForText(p.text, {
    locale: p.locale,
    voiceName: apiVoiceId,
    speed: p.speed,
    pitch: p.pitch,
    pauseMs: p.pauseMs,
    style: p.style,
    provider: 'azure',
  });

  const outputFormat =
    p.format === 'wav' ? 'riff-24khz-16bit-mono-pcm' : 'audio-24khz-48kbitrate-mono-mp3';

  const res = await fetch(
    `https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': apiKey,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': outputFormat,
        'User-Agent': 'VoiceFreeStudio',
      },
      body: ssml,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Azure Speech failed (${res.status}): ${errText.slice(0, 160)}`);
  }

  const arrayBuf = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuf), format: p.format };
}

async function synthesizeOpenAIChunk(p: SynthesizeChunkParams): Promise<{ buffer: Buffer; format: 'mp3' | 'wav' }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured on the server.');
  }

  const apiVoiceId = p.voiceId.split('#')[0];
  const isVeryDeep =
    p.voiceId.includes('#verydeep') ||
    p.style === 'deep-dramatic' ||
    p.style === 'reels-bass-hook' ||
    p.style === 'youtube-deep' ||
    p.pitch <= -4;

  const styleMap: Record<string, string> = {
    'clear-measured': 'Deliver in a clear, measured, steady and resonant voiceover tone.',
    'deep-dramatic': 'Deliver in an ultra-deep, sub-bass cinematic movie trailer voiceover tone.',
    'reels-bass-hook':
      'Deliver in a very deep, heavy chest-bass Instagram Reels & YouTube Shorts hook voice with punchy authority.',
    'youtube-deep':
      'Deliver in a deep, rich baritone YouTube documentary narrator voice with steady, hypnotic gravity.',
    news: 'Deliver in an authoritative, crisp breaking-news anchor tone.',
    energetic: 'Deliver with high energy and engaging YouTube Shorts pacing.',
    calm: 'Deliver in a calm, clear, and trustworthy explainer tone.',
    storytelling: 'Deliver in a warm, captivating documentary storytelling cadence.',
  };

  const styleHint = [
    styleMap[p.style] || styleMap['clear-measured'],
    isVeryDeep
      ? 'Speak from the lowest resonant chest and sub-bass vocal register with commanding gravity.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice: apiVoiceId,
      input: p.text,
      instructions: styleHint,
      speed: Math.max(0.7, Math.min(1.5, p.speed)),
      response_format: p.format,
    }),
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(errJson.error?.message || `OpenAI TTS failed (${res.status}).`);
  }

  const arrayBuf = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuf), format: p.format };
}

async function synthesizeElevenLabsChunk(p: SynthesizeChunkParams): Promise<{ buffer: Buffer; format: 'mp3' | 'wav' }> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not configured on the server.');
  }

  const apiVoiceId = p.voiceId.split('#')[0];
  const outputFormat = p.format === 'wav' ? 'pcm_24000' : 'mp3_44100_128';
  const styleBoost =
    p.style === 'energetic'
      ? 0.65
      : p.style === 'deep-dramatic' || p.style === 'reels-bass-hook'
        ? 0.5
        : p.style === 'youtube-deep' || p.style === 'news'
          ? 0.38
          : 0.2;

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(apiVoiceId)}?output_format=${outputFormat}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: p.text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: Math.max(0, Math.min(1, p.stability)),
          similarity_boost: 0.78,
          style: styleBoost,
          speed: Math.max(0.7, Math.min(1.2, p.speed)),
        },
      }),
    }
  );

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as { detail?: { message?: string } | string };
    const detailMsg =
      typeof errJson.detail === 'string' ? errJson.detail : errJson.detail?.message;
    throw new Error(detailMsg || `ElevenLabs TTS failed (${res.status}).`);
  }

  const rawBuf = Buffer.from(await res.arrayBuffer());
  const finalBuf = p.format === 'wav' ? wrapPcmAsWav(rawBuf, 24000, 1, 16) : rawBuf;
  return { buffer: finalBuf, format: p.format };
}

async function synthesizeGeminiChunk(p: SynthesizeChunkParams): Promise<{ buffer: Buffer; format: 'mp3' | 'wav' }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const apiVoiceId = p.voiceId.split('#')[0];
  const styleMap: Record<string, string> = {
    'clear-measured': 'Clear, measured, steady and resonant voiceover',
    'deep-dramatic': 'Ultra-deep, heavy sub-bass cinematic trailer voiceover in lowest chest register',
    'reels-bass-hook':
      'Very deep, heavy resonant chest-bass Instagram Reels and YouTube Shorts hook voiceover',
    'youtube-deep':
      'Deep, rich baritone YouTube documentary narrator voiceover with strong vocal gravity',
    calm: 'Calm, clear, articulate creator voiceover',
    energetic: 'Energetic, engaging short-form video narrator',
    news: 'Crisp, authoritative financial news anchor',
    storytelling: 'Warm, deep documentary storytelling voiceover',
  };

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: p.text,
            speechMetadata: {
              style: styleMap[p.style] || styleMap['clear-measured'],
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: apiVoiceId },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('No audio returned from Gemini TTS.');
  }

  return { buffer: Buffer.from(base64Audio, 'base64'), format: 'wav' };
}

export async function synthesizeLongScript(
  params: Omit<SynthesizeChunkParams, 'text'> & { text: string }
): Promise<{
  audioBuffer: Buffer;
  actualFormat: 'mp3' | 'wav';
  chunksCount: number;
}> {
  const chunks = splitScriptIntoChunks(params.text, 4800);
  if (chunks.length === 0) {
    throw new Error('Script text cannot be empty.');
  }

  const chunkResults: Array<{ buffer: Buffer; format: 'mp3' | 'wav' }> = [];

  for (const chunkText of chunks) {
    const chunkParams: SynthesizeChunkParams = { ...params, text: chunkText };
    let result: { buffer: Buffer; format: 'mp3' | 'wav' };

    switch (params.provider) {
      case 'google':
        result = await synthesizeGoogleChunk(chunkParams);
        break;
      case 'azure':
        result = await synthesizeAzureChunk(chunkParams);
        break;
      case 'openai':
        result = await synthesizeOpenAIChunk(chunkParams);
        break;
      case 'elevenlabs':
        result = await synthesizeElevenLabsChunk(chunkParams);
        break;
      case 'gemini':
        result = await synthesizeGeminiChunk(chunkParams);
        break;
      default:
        throw new Error(`Unsupported server TTS provider: ${params.provider}`);
    }

    chunkResults.push(result);
  }

  const actualFormat = chunkResults[0].format;
  const buffers = chunkResults.map((r) => r.buffer);
  const audioBuffer =
    actualFormat === 'wav' ? mergeWavBuffers(buffers) : mergeMp3Buffers(buffers);

  return {
    audioBuffer,
    actualFormat,
    chunksCount: chunks.length,
  };
}
