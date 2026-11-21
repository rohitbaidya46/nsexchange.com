import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import {
  AUDIO_DIR,
  db,
  getDailyUsage,
  incrementDailyUsage,
  resolveSafeAudioPath,
  seedDefaultSnippetsIfEmpty,
} from './server/db.ts';
import type { SnippetRecord, VoiceoverRecord } from './server/db.ts';
import {
  loginUser,
  registerUser,
  requireAuth,
  signAuthToken,
  verifyAuthToken,
} from './server/auth.ts';
import type { AuthContext } from './server/auth.ts';
import {
  getProviderKeyStatus,
  synthesizeLongScript,
  translateWithProvider,
} from './server/providers.ts';
import type { ServerProviderId, TranslationProviderId } from './server/providers.ts';
import {
  cleanScriptForSpeech,
  estimateAudioSeconds,
  splitScriptIntoChunks,
} from './src/lib/textProcessor.ts';
import {
  attachLiveVoiceWebSocketServer,
  chatWithGeminiCreator,
  transcribeAudioWithGemini,
} from './server/geminiTools.ts';
import type { ChatTurnMessage } from './src/lib/aiHelpers.ts';

type AuthedRequest = Request & { auth: AuthContext };

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isDev = process.env.NODE_ENV === 'development';

app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'VoiceFree' });
});

// Auth endpoints
app.post('/api/auth/guest', (_req, res) => {
  const guestId = crypto.randomUUID();
  const ownerKey = `guest:${guestId}`;
  seedDefaultSnippetsIfEmpty(ownerKey);
  const token = signAuthToken({ ownerKey, email: null, isGuest: true });
  const usage = getDailyUsage(ownerKey, true);
  res.json({
    token,
    user: { email: null, isGuest: true },
    usage,
  });
});

app.post('/api/auth/register', (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const { token, user } = registerUser(email, password);
    const ownerKey = `user:${user.id}`;
    seedDefaultSnippetsIfEmpty(ownerKey);
    const usage = getDailyUsage(ownerKey, false);

    return res.json({
      token,
      user: { email: user.email, isGuest: false },
      usage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const { token, user } = loginUser(email, password);
    const ownerKey = `user:${user.id}`;
    seedDefaultSnippetsIfEmpty(ownerKey);
    const usage = getDailyUsage(ownerKey, false);

    return res.json({
      token,
      user: { email: user.email, isGuest: false },
      usage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid credentials.';
    return res.status(401).json({ error: message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  const ctx = verifyAuthToken(header.slice(7).trim());
  if (!ctx) {
    return res.status(401).json({ error: 'Invalid session.' });
  }
  const usage = getDailyUsage(ctx.ownerKey, ctx.isGuest);
  return res.json({
    user: { email: ctx.email, isGuest: ctx.isGuest },
    usage,
  });
});

// Settings & Provider Readiness (never returns API key values)
app.get('/api/settings', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const row = db
    .prepare(
      'SELECT default_provider, translation_provider, default_format FROM user_settings WHERE owner_key = ?'
    )
    .get(ownerKey) as
    | { default_provider: string; translation_provider: string; default_format: string }
    | undefined;

  res.json({
    settings: {
      defaultProvider: row?.default_provider ?? 'web-speech',
      translationProvider: row?.translation_provider ?? 'libretranslate',
      defaultFormat: row?.default_format ?? 'mp3',
    },
    providerStatus: getProviderKeyStatus(),
  });
});

app.put('/api/settings', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const allowedProviders = new Set(['web-speech', 'google', 'azure', 'openai', 'elevenlabs', 'gemini']);
  const allowedTranslation = new Set(['libretranslate', 'google-translate']);
  const allowedFormats = new Set(['mp3', 'wav']);

  const defaultProvider = allowedProviders.has(req.body?.defaultProvider)
    ? req.body.defaultProvider
    : 'web-speech';
  const translationProvider = allowedTranslation.has(req.body?.translationProvider)
    ? req.body.translationProvider
    : 'libretranslate';
  const defaultFormat = allowedFormats.has(req.body?.defaultFormat)
    ? req.body.defaultFormat
    : 'mp3';

  db.prepare(`
    INSERT INTO user_settings (owner_key, default_provider, translation_provider, default_format, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(owner_key) DO UPDATE SET
      default_provider = excluded.default_provider,
      translation_provider = excluded.translation_provider,
      default_format = excluded.default_format,
      updated_at = excluded.updated_at
  `).run(ownerKey, defaultProvider, translationProvider, defaultFormat, new Date().toISOString());

  res.json({
    settings: { defaultProvider, translationProvider, defaultFormat },
  });
});

// Translation endpoint
app.post('/api/translate', requireAuth, async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const sourceLang = typeof req.body?.sourceLang === 'string' ? req.body.sourceLang : 'auto';
    const targetLang = typeof req.body?.targetLang === 'string' ? req.body.targetLang : 'hi';
    const provider: TranslationProviderId =
      req.body?.provider === 'google-translate' ? 'google-translate' : 'libretranslate';

    if (!text) {
      return res.status(400).json({ error: 'Please enter text to translate.' });
    }
    if (text.length > 20000) {
      return res.status(400).json({ error: 'Translation input cannot exceed 20,000 characters.' });
    }

    const result = await translateWithProvider({
      text,
      sourceLang,
      targetLang,
      provider,
    });

    return res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Translation failed.';
    return res.status(502).json({ error: msg });
  }
});

// Server-side TTS Generation + History Persistence
app.post('/api/tts/generate', requireAuth, async (req, res) => {
  try {
    const { ownerKey, isGuest } = (req as AuthedRequest).auth;
    const rawScript = typeof req.body?.script === 'string' ? req.body.script.trim() : '';
    if (!rawScript) {
      return res.status(400).json({ error: 'Script cannot be empty.' });
    }
    if (rawScript.length > 50000) {
      return res.status(400).json({ error: 'Script cannot exceed 50,000 characters.' });
    }

    const usage = getDailyUsage(ownerKey, isGuest);
    if (usage.charsUsed + rawScript.length > usage.dailyLimit) {
      return res.status(429).json({
        error: `Daily free limit reached (${usage.charsUsed}/${usage.dailyLimit} characters). Sign in for a higher limit or try again tomorrow.`,
        usage,
      });
    }

    const provider = req.body?.provider as ServerProviderId;
    const allowedProviders = new Set(['google', 'azure', 'openai', 'elevenlabs', 'gemini']);
    if (!allowedProviders.has(provider)) {
      return res.status(400).json({ error: 'Invalid server TTS provider.' });
    }

    const language = typeof req.body?.language === 'string' ? req.body.language : 'hi';
    const locale = typeof req.body?.locale === 'string' ? req.body.locale : 'hi-IN';
    const voiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId : 'hi-IN-Neural2-A';
    const voiceLabel = typeof req.body?.voiceLabel === 'string' ? req.body.voiceLabel : voiceId;
    const format: 'mp3' | 'wav' = req.body?.format === 'wav' ? 'wav' : 'mp3';
    const speed = Math.max(0.7, Math.min(1.5, Number(req.body?.speed) || 1));
    const pitch = Math.max(-18, Math.min(10, Number(req.body?.pitch) || 0));
    const pauseMs = Math.max(150, Math.min(2000, Math.round(Number(req.body?.pauseMs) || 450)));
    const style = typeof req.body?.style === 'string' ? req.body.style : 'news';
    const stability = Math.max(0, Math.min(1, Number(req.body?.stability) || 0.5));
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : rawScript.slice(0, 48).replace(/\s+/g, ' ');

    const autoClean = req.body?.autoClean !== false;
    const cleanedScript = autoClean
      ? cleanScriptForSpeech(rawScript, {
          convertNumbers: req.body?.convertNumbers !== false,
          removeEmojis: req.body?.removeEmojis !== false,
          naturalPauses: req.body?.naturalPauses !== false,
          languageCode: language,
        })
      : rawScript;

    const { audioBuffer, actualFormat, chunksCount } = await synthesizeLongScript({
      provider,
      text: cleanedScript,
      voiceId,
      locale,
      speed,
      pitch,
      pauseMs,
      style,
      stability,
      format,
    });

    const id = crypto.randomUUID();
    const audioFilename = `${id}.${actualFormat}`;
    const safePath = resolveSafeAudioPath(audioFilename);
    if (!safePath) {
      return res.status(500).json({ error: 'Invalid audio storage path.' });
    }
    fs.writeFileSync(safePath, audioBuffer);

    const durationSec = estimateAudioSeconds(cleanedScript, speed, pauseMs);
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO voiceovers (
        id, owner_key, title, script, cleaned_script, language, provider,
        voice_id, voice_label, format, speed, pitch, pause_ms, style,
        char_count, duration_sec, chunks_count, audio_filename, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      ownerKey,
      title,
      rawScript,
      cleanedScript,
      language,
      provider,
      voiceId,
      voiceLabel,
      actualFormat,
      speed,
      pitch,
      pauseMs,
      style,
      rawScript.length,
      durationSec,
      chunksCount,
      audioFilename,
      createdAt
    );

    incrementDailyUsage(ownerKey, rawScript.length);
    const updatedUsage = getDailyUsage(ownerKey, isGuest);

    return res.json({
      voiceover: {
        id,
        title,
        script: rawScript,
        cleanedScript,
        language,
        provider,
        voiceId,
        voiceLabel,
        format: actualFormat,
        speed,
        pitch,
        pauseMs,
        style,
        charCount: rawScript.length,
        durationSec,
        chunksCount,
        hasAudio: true,
        createdAt,
      },
      usage: updatedUsage,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Speech generation failed.';
    return res.status(502).json({ error: msg });
  }
});

// Save Browser-Recorded Web Speech Audio + Usage Log
app.post('/api/tts/record-browser', requireAuth, (req, res) => {
  try {
    const { ownerKey, isGuest } = (req as AuthedRequest).auth;
    const rawScript = typeof req.body?.script === 'string' ? req.body.script.trim() : '';
    if (!rawScript) {
      return res.status(400).json({ error: 'Script cannot be empty.' });
    }

    const usage = getDailyUsage(ownerKey, isGuest);
    if (usage.charsUsed + rawScript.length > usage.dailyLimit) {
      return res.status(429).json({
        error: `Daily free limit reached (${usage.charsUsed}/${usage.dailyLimit} characters). Sign in for more free characters.`,
        usage,
      });
    }

    const cleanedScript =
      typeof req.body?.cleanedScript === 'string' && req.body.cleanedScript.trim()
        ? req.body.cleanedScript.trim()
        : rawScript;
    const language = typeof req.body?.language === 'string' ? req.body.language : 'hi';
    const voiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId : 'browser-default';
    const voiceLabel =
      typeof req.body?.voiceLabel === 'string' ? req.body.voiceLabel : 'Browser Free Voice';
    const format: 'mp3' | 'wav' = req.body?.format === 'mp3' ? 'mp3' : 'wav';
    const speed = Math.max(0.7, Math.min(1.5, Number(req.body?.speed) || 1));
    const pitch = Math.max(-10, Math.min(10, Number(req.body?.pitch) || 0));
    const pauseMs = Math.max(150, Math.min(2000, Math.round(Number(req.body?.pauseMs) || 450)));
    const style = typeof req.body?.style === 'string' ? req.body.style : 'calm';
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : rawScript.slice(0, 48).replace(/\s+/g, ' ');

    const id = crypto.randomUUID();
    let audioFilename: string | null = null;

    if (typeof req.body?.audioBase64 === 'string' && req.body.audioBase64.length > 0) {
      const ext = req.body?.mimeType?.includes('webm') ? 'webm' : format;
      const candidateName = `${id}.${ext}`;
      const safePath = resolveSafeAudioPath(candidateName);
      if (safePath) {
        fs.writeFileSync(safePath, Buffer.from(req.body.audioBase64, 'base64'));
        audioFilename = candidateName;
      }
    }

    const chunksCount = splitScriptIntoChunks(cleanedScript, 4800).length;
    const durationSec = estimateAudioSeconds(cleanedScript, speed, pauseMs);
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO voiceovers (
        id, owner_key, title, script, cleaned_script, language, provider,
        voice_id, voice_label, format, speed, pitch, pause_ms, style,
        char_count, duration_sec, chunks_count, audio_filename, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      ownerKey,
      title,
      rawScript,
      cleanedScript,
      language,
      'web-speech',
      voiceId,
      voiceLabel,
      audioFilename ? path.extname(audioFilename).slice(1) : format,
      speed,
      pitch,
      pauseMs,
      style,
      rawScript.length,
      durationSec,
      chunksCount,
      audioFilename,
      createdAt
    );

    incrementDailyUsage(ownerKey, rawScript.length);
    const updatedUsage = getDailyUsage(ownerKey, isGuest);

    return res.json({
      voiceover: {
        id,
        title,
        script: rawScript,
        cleanedScript,
        language,
        provider: 'web-speech',
        voiceId,
        voiceLabel,
        format: audioFilename ? path.extname(audioFilename).slice(1) : format,
        speed,
        pitch,
        pauseMs,
        style,
        charCount: rawScript.length,
        durationSec,
        chunksCount,
        hasAudio: Boolean(audioFilename),
        createdAt,
      },
      usage: updatedUsage,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to save browser voiceover.';
    return res.status(500).json({ error: msg });
  }
});

// Audio file download/playback (authenticated + owner-checked)
app.get('/api/audio/:id', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const row = db
    .prepare('SELECT audio_filename, title, format FROM voiceovers WHERE id = ? AND owner_key = ?')
    .get(String(req.params.id), ownerKey) as
    | { audio_filename: string | null; title: string; format: string }
    | undefined;

  if (!row || !row.audio_filename) {
    return res.status(404).json({ error: 'Audio file not found.' });
  }

  const safePath = resolveSafeAudioPath(row.audio_filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'Audio file missing on disk.' });
  }

  const ext = path.extname(row.audio_filename).slice(1) || row.format;
  const mime =
    ext === 'mp3' ? 'audio/mpeg' : ext === 'webm' ? 'audio/webm' : 'audio/wav';
  res.setHeader('Content-Type', mime);
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${row.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.${ext}"`
  );
  return res.sendFile(safePath);
});

// History CRUD
app.get('/api/history', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const rows = db
    .prepare('SELECT * FROM voiceovers WHERE owner_key = ? ORDER BY created_at DESC LIMIT 200')
    .all(ownerKey) as unknown as VoiceoverRecord[];

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      script: r.script,
      cleanedScript: r.cleaned_script,
      language: r.language,
      provider: r.provider,
      voiceId: r.voice_id,
      voiceLabel: r.voice_label,
      format: r.format,
      speed: r.speed,
      pitch: r.pitch,
      pauseMs: r.pause_ms,
      style: r.style,
      charCount: r.char_count,
      durationSec: r.duration_sec,
      chunksCount: r.chunks_count,
      hasAudio: Boolean(r.audio_filename),
      createdAt: r.created_at,
    })),
  });
});

app.patch('/api/history/:id', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
  if (!title) {
    return res.status(400).json({ error: 'Title cannot be empty.' });
  }
  const result = db
    .prepare('UPDATE voiceovers SET title = ? WHERE id = ? AND owner_key = ?')
    .run(title, String(req.params.id), ownerKey);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Voiceover not found.' });
  }
  return res.json({ ok: true, title });
});

app.delete('/api/history/:id', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const itemId = String(req.params.id);
  const row = db
    .prepare('SELECT audio_filename FROM voiceovers WHERE id = ? AND owner_key = ?')
    .get(itemId, ownerKey) as { audio_filename: string | null } | undefined;
  if (!row) {
    return res.status(404).json({ error: 'Voiceover not found.' });
  }

  db.prepare('DELETE FROM voiceovers WHERE id = ? AND owner_key = ?').run(
    itemId,
    ownerKey
  );

  if (row.audio_filename) {
    const safePath = resolveSafeAudioPath(row.audio_filename);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
  }
  return res.json({ ok: true });
});

// Script Library CRUD
app.get('/api/library', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  seedDefaultSnippetsIfEmpty(ownerKey);
  const rows = db
    .prepare('SELECT * FROM snippets WHERE owner_key = ? ORDER BY created_at DESC')
    .all(ownerKey) as unknown as SnippetRecord[];

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      content: r.content,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/library', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
  const category =
    typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'Snippet';
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (!title || !content) {
    return res.status(400).json({ error: 'Snippet title and content are required.' });
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO snippets (id, owner_key, title, category, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, ownerKey, title, category || 'Snippet', content, createdAt);

  res.status(201).json({
    item: { id, title, category: category || 'Snippet', content, createdAt },
  });
});

app.delete('/api/library/:id', requireAuth, (req, res) => {
  const { ownerKey } = (req as AuthedRequest).auth;
  const result = db
    .prepare('DELETE FROM snippets WHERE id = ? AND owner_key = ?')
    .run(String(req.params.id), ownerKey);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Snippet not found.' });
  }
  return res.json({ ok: true });
});

// Free-tier Gemini Creator AI Tools (Transcribe Audio & Search-Grounded Script Chat)
app.post('/api/ai/transcribe', requireAuth, async (req, res) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : '';
    const languageHint = typeof req.body?.languageHint === 'string' ? req.body.languageHint : 'auto';
    const mode = req.body?.mode === 'timestamps' ? 'timestamps' : 'clean-script';

    if (!audioBase64) {
      return res.status(400).json({ error: 'Please record or upload an audio clip to transcribe.' });
    }
    if (audioBase64.length > 22_000_000) {
      return res.status(400).json({ error: 'Audio file is too large (max ~15 MB).' });
    }

    const result = await transcribeAudioWithGemini({
      audioBase64,
      mimeType,
      filename,
      languageHint,
      mode,
    });
    return res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Audio transcription failed.';
    return res.status(502).json({ error: msg });
  }
});

app.post('/api/ai/chat', requireAuth, async (req, res) => {
  try {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const messages: ChatTurnMessage[] = rawMessages
      .filter(
        (m: unknown): m is ChatTurnMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as ChatTurnMessage).role === 'user' || (m as ChatTurnMessage).role === 'model') &&
          typeof (m as ChatTurnMessage).text === 'string'
      );

    if (messages.length === 0) {
      return res.status(400).json({ error: 'Please enter a prompt for Creator AI Chat.' });
    }

    const formatPreset =
      req.body?.formatPreset === 'reels' ||
      req.body?.formatPreset === 'shorts' ||
      req.body?.formatPreset === 'general'
        ? req.body.formatPreset
        : 'youtube';

    const result = await chatWithGeminiCreator({
      messages,
      model: req.body?.model,
      useGoogleSearch: Boolean(req.body?.useGoogleSearch),
      formatPreset,
      language: typeof req.body?.language === 'string' ? req.body.language : undefined,
      currentScript: typeof req.body?.currentScript === 'string' ? req.body.currentScript : undefined,
    });
    return res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Creator AI chat failed.';
    return res.status(502).json({ error: msg });
  }
});

// Serve Vite in development or built static dist in production
async function startServer() {
  if (isDev) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`VoiceFree Studio running on http://0.0.0.0:${PORT}`);
  });
  attachLiveVoiceWebSocketServer(httpServer);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
