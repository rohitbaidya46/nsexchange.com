import type { Server as HttpServer } from 'node:http';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { verifyAuthToken } from './auth.ts';
import {
  buildTranscriptionPrompt,
  extractGroundingSources,
  normalizeAudioMimeType,
  sanitizeAiChatModel,
  sanitizeLiveVoiceName,
} from '../src/lib/aiHelpers.ts';
import type { ChatTurnMessage, GroundingSource } from '../src/lib/aiHelpers.ts';

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function transcribeAudioWithGemini(params: {
  audioBase64: string;
  mimeType: string;
  filename?: string;
  languageHint?: string;
  mode?: 'clean-script' | 'timestamps';
}): Promise<{ transcript: string; model: string }> {
  const ai = createGeminiClient();
  const normalizedMime = normalizeAudioMimeType(params.mimeType, params.filename);
  const prompt = buildTranscriptionPrompt(params.languageHint, params.mode);

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: normalizedMime,
            data: params.audioBase64,
          },
        },
        { text: prompt },
      ],
    },
  });

  const transcript = (response.text ?? '').trim();
  if (!transcript) {
    throw new Error('No speech could be transcribed from this audio.');
  }

  return {
    transcript,
    model: 'gemini-3.5-transcribe',
  };
}

export async function chatWithGeminiCreator(params: {
  messages: ChatTurnMessage[];
  model?: unknown;
  useGoogleSearch?: boolean;
  formatPreset?: 'youtube' | 'reels' | 'shorts' | 'general';
  language?: string;
  currentScript?: string;
}): Promise<{
  reply: string;
  model: string;
  sources: GroundingSource[];
}> {
  const ai = createGeminiClient();
  const selectedModel = sanitizeAiChatModel(params.model);

  const formatGuideMap: Record<string, string> = {
    youtube:
      'Focus on high-retention YouTube video narration scripts (strong 5-second hook, clear story beats, authoritative deep-voice pacing, and natural CTA).',
    reels:
      'Focus on punchy 30-60 second Instagram Reels scripts with an attention-grabbing opening hook and short rhythmic sentences built for heavy bass voiceover.',
    shorts:
      'Focus on fast-paced under-60-second YouTube Shorts scripts with crisp curiosity loops and clear spoken numbers.',
    general:
      'Help the creator write, refine, translate, or research voiceover scripts.',
  };

  const langLabel = params.language || 'Hindi / Hinglish / English';
  const contextSnippet = params.currentScript?.trim()
    ? `\n\nThe user currently has this script in the Studio editor:\n"""\n${params.currentScript.trim().slice(0, 3500)}\n"""`
    : '';

  const systemInstruction = [
    'You are the VoiceFree Creator Script Assistant.',
    formatGuideMap[params.formatPreset || 'general'] || formatGuideMap.general,
    `Target voiceover language preference: ${langLabel}.`,
    'When writing a voiceover script, format the speakable lines cleanly so they can be sent directly to Text-to-Speech without extra Markdown clutter.',
    contextSnippet,
  ]
    .filter(Boolean)
    .join(' ');

  const sanitizedContents = params.messages
    .filter((m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim())
    .slice(-16)
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text.trim() }],
    }));

  if (sanitizedContents.length === 0) {
    throw new Error('Please enter a message to start.');
  }

  const config: {
    systemInstruction: string;
    tools?: Array<{ googleSearch: Record<string, never> }>;
  } = {
    systemInstruction,
  };

  if (params.useGoogleSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: selectedModel,
    contents: sanitizedContents,
    config,
  });

  const reply = (response.text ?? '').trim();
  if (!reply) {
    throw new Error('Gemini returned an empty response.');
  }

  const sources = extractGroundingSources(
    response.candidates?.[0]?.groundingMetadata?.groundingChunks
  );

  return {
    reply,
    model: selectedModel,
    sources,
  };
}

function safeWsSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachLiveVoiceWebSocketServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname !== '/ws/live') {
        return;
      }

      const token = url.searchParams.get('token') || '';
      const auth = verifyAuthToken(token);
      if (!auth) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, url);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, _req: unknown, url: URL) => {
    const voiceName = sanitizeLiveVoiceName(url.searchParams.get('voice'));
    const preset = url.searchParams.get('preset') || 'youtube';
    const langHint = url.searchParams.get('lang') || 'Hindi, Hinglish, or English';

    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let closedByClient = false;

    try {
      const ai = createGeminiClient();
      const systemInstruction = [
        'You are VoiceFree Live Voice Coach—a collaborative creator partner for YouTube videos, Instagram Reels, and YouTube Shorts.',
        `Speak concisely and naturally in ${langHint} as preferred by the user.`,
        `Current format focus: ${preset}. Help brainstorm viral hooks, punchy voiceover lines, and pacing feedback in real time.`,
      ].join(' ');

      session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            safeWsSend(clientWs, { type: 'ready', voiceName, model: 'gemini-3.8-live' });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              safeWsSend(clientWs, {
                type: 'inputTranscript',
                text: content.inputTranscription.text,
              });
            }
            if (content.outputTranscription?.text) {
              safeWsSend(clientWs, {
                type: 'outputTranscript',
                text: content.outputTranscription.text,
              });
            }
            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeWsSend(clientWs, {
                  type: 'audio',
                  data: part.inlineData.data,
                });
              }
            }
            if (content.interrupted) {
              safeWsSend(clientWs, { type: 'interrupted' });
            }
            if (content.turnComplete) {
              safeWsSend(clientWs, { type: 'turnComplete' });
            }
          },
          onerror: (err: unknown) => {
            const msg =
              err instanceof Error
                ? err.message
                : typeof err === 'object' && err && 'message' in err
                  ? String((err as { message: unknown }).message)
                  : 'Live voice session encountered an error.';
            safeWsSend(clientWs, { type: 'error', error: msg });
          },
          onclose: () => {
            if (!closedByClient) {
              safeWsSend(clientWs, { type: 'closed' });
              if (clientWs.readyState === clientWs.OPEN) {
                clientWs.close();
              }
            }
          },
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Gemini Live Voice.';
      safeWsSend(clientWs, { type: 'error', error: msg });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
        };
        if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          session.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          session.sendRealtimeInput({
            text: msg.text.trim(),
          });
        } else if (msg.type === 'close') {
          closedByClient = true;
          session.close();
          clientWs.close();
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Invalid Live audio packet.';
        safeWsSend(clientWs, { type: 'error', error: errMsg });
      }
    });

    clientWs.on('close', () => {
      closedByClient = true;
      try {
        session?.close();
      } catch {
        // Ignore teardown errors
      }
    });
  });
}
