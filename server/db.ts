import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const AUDIO_DIR = path.resolve(DATA_DIR, 'audio');

fs.mkdirSync(AUDIO_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'voicefree.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS voiceovers (
    id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL,
    title TEXT NOT NULL,
    script TEXT NOT NULL,
    cleaned_script TEXT NOT NULL,
    language TEXT NOT NULL,
    provider TEXT NOT NULL,
    voice_id TEXT NOT NULL,
    voice_label TEXT NOT NULL,
    format TEXT NOT NULL,
    speed REAL NOT NULL,
    pitch REAL NOT NULL,
    pause_ms INTEGER NOT NULL,
    style TEXT NOT NULL,
    char_count INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL,
    chunks_count INTEGER NOT NULL,
    audio_filename TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS snippets (
    id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS usage_daily (
    owner_key TEXT NOT NULL,
    date_key TEXT NOT NULL,
    chars_used INTEGER NOT NULL DEFAULT 0,
    generations_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (owner_key, date_key)
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    owner_key TEXT PRIMARY KEY,
    default_provider TEXT NOT NULL DEFAULT 'web-speech',
    translation_provider TEXT NOT NULL DEFAULT 'libretranslate',
    default_format TEXT NOT NULL DEFAULT 'mp3',
    updated_at TEXT NOT NULL
  );
`);

export interface VoiceoverRecord {
  id: string;
  owner_key: string;
  title: string;
  script: string;
  cleaned_script: string;
  language: string;
  provider: string;
  voice_id: string;
  voice_label: string;
  format: string;
  speed: number;
  pitch: number;
  pause_ms: number;
  style: string;
  char_count: number;
  duration_sec: number;
  chunks_count: number;
  audio_filename: string | null;
  created_at: string;
}

export interface SnippetRecord {
  id: string;
  owner_key: string;
  title: string;
  category: string;
  content: string;
  created_at: string;
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyLimit(isGuest: boolean): number {
  const envVal = isGuest
    ? Number(process.env.GUEST_DAILY_LIMIT)
    : Number(process.env.USER_DAILY_LIMIT);
  if (Number.isFinite(envVal) && envVal > 0) return Math.floor(envVal);
  return isGuest ? 5000 : 25000;
}

export function getDailyUsage(ownerKey: string, isGuest: boolean): {
  charsUsed: number;
  generationsCount: number;
  dailyLimit: number;
  dateKey: string;
} {
  const dateKey = getTodayDateKey();
  const row = db
    .prepare('SELECT chars_used, generations_count FROM usage_daily WHERE owner_key = ? AND date_key = ?')
    .get(ownerKey, dateKey) as { chars_used: number; generations_count: number } | undefined;

  return {
    charsUsed: row?.chars_used ?? 0,
    generationsCount: row?.generations_count ?? 0,
    dailyLimit: getDailyLimit(isGuest),
    dateKey,
  };
}

export function incrementDailyUsage(ownerKey: string, charsDelta: number): void {
  const dateKey = getTodayDateKey();
  db.prepare(`
    INSERT INTO usage_daily (owner_key, date_key, chars_used, generations_count)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(owner_key, date_key) DO UPDATE SET
      chars_used = chars_used + excluded.chars_used,
      generations_count = generations_count + 1
  `).run(ownerKey, dateKey, Math.max(0, Math.round(charsDelta)));
}

export function seedDefaultSnippetsIfEmpty(ownerKey: string): void {
  const existing = db
    .prepare('SELECT COUNT(*) as cnt FROM snippets WHERE owner_key = ?')
    .get(ownerKey) as { cnt: number };

  if (existing.cnt > 0) return;

  const now = new Date().toISOString();
  const defaults = [
    {
      title: '97% Follow Outro (Hindi)',
      category: 'Outro',
      content:
        'अगर आप उन 97% लोगों में से नहीं बनना चाहते जो मार्केट में सिर्फ नुकसान उठाते हैं, तो अभी फॉलो बटन दबाएँ और रोज़ के क्रिप्टो अपडेट्स पाएं।',
    },
    {
      title: 'Crypto Breaking Hook (Hinglish)',
      category: 'Hook',
      content:
        'रुकिए! Bitcoin आज $64,000 के अहम लेवल पर है। अगले 30 सेकंड में जानिए स्मार्ट मनी क्या कर रही है।',
    },
    {
      title: 'YouTube Subscribe CTA (English)',
      category: 'Outro',
      content:
        'If this breakdown saved you time, hit subscribe and drop your next coin request in the comments.',
    },
  ];

  const insert = db.prepare(
    'INSERT INTO snippets (id, owner_key, title, category, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const item of defaults) {
    insert.run(crypto.randomUUID(), ownerKey, item.title, item.category, item.content, now);
  }
}

export function resolveSafeAudioPath(filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName !== filename) return null;
  const resolved = path.resolve(AUDIO_DIR, cleanName);
  if (!resolved.startsWith(AUDIO_DIR + path.sep)) return null;
  return resolved;
}
