import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToBytes,
  buildTranscriptionPrompt,
  bytesToBase64,
  extractGroundingSources,
  float32ToPcm16Bytes,
  normalizeAudioMimeType,
  pcm16BytesToFloat32,
  resampleFloat32,
  sanitizeAiChatModel,
  sanitizeLiveVoiceName,
} from '../src/lib/aiHelpers.ts';

test('sanitizeAiChatModel restricts to free-tier chat models only', () => {
  assert.equal(sanitizeAiChatModel('gemini-4-hydrogen'), 'gemini-4-hydrogen');
  assert.equal(sanitizeAiChatModel('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
  assert.equal(sanitizeAiChatModel('gemini-4-carbon'), 'gemini-4-hydrogen');
  assert.equal(sanitizeAiChatModel('gemini-1.5-pro'), 'gemini-4-hydrogen');
  assert.equal(sanitizeAiChatModel(undefined), 'gemini-4-hydrogen');
});

test('sanitizeLiveVoiceName validates prebuilt voice options', () => {
  assert.equal(sanitizeLiveVoiceName('Charon'), 'Charon');
  assert.equal(sanitizeLiveVoiceName('Fenrir'), 'Fenrir');
  assert.equal(sanitizeLiveVoiceName('invalid'), 'Charon');
});

test('normalizeAudioMimeType normalizes browser and extension MIME types', () => {
  assert.equal(normalizeAudioMimeType('audio/mpeg'), 'audio/mp3');
  assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('', 'clip.m4a'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType('', 'note.flac'), 'audio/flac');
});

test('buildTranscriptionPrompt respects mode and language hints', () => {
  const cleanPrompt = buildTranscriptionPrompt('Hindi', 'clean-script');
  assert.match(cleanPrompt, /clean, ready-to-read voiceover/i);
  assert.match(cleanPrompt, /Hindi/);

  const tsPrompt = buildTranscriptionPrompt('auto', 'timestamps');
  assert.match(tsPrompt, /\[MM:SS\]/);
});

test('extractGroundingSources deduplicates and filters grounding chunks', () => {
  const sources = extractGroundingSources([
    { web: { uri: 'https://example.com/a', title: 'Source A' } },
    { web: { uri: 'https://example.com/a', title: 'Duplicate A' } },
    { web: { uri: 'https://example.com/b', title: '' } },
    { web: { uri: '' } },
    null,
  ]);
  assert.deepEqual(sources, [
    { title: 'Source A', uri: 'https://example.com/a' },
    { title: 'https://example.com/b', uri: 'https://example.com/b' },
  ]);
});

test('PCM16 & base64 round-trip preserves signal polarity and range', () => {
  const input = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const pcmBytes = float32ToPcm16Bytes(input);
  const b64 = bytesToBase64(pcmBytes);
  const restoredBytes = base64ToBytes(b64);
  const restoredFloat = pcm16BytesToFloat32(restoredBytes);

  assert.equal(restoredFloat.length, input.length);
  assert.ok(Math.abs(restoredFloat[0] - 0) < 0.001);
  assert.ok(Math.abs(restoredFloat[1] - 0.5) < 0.001);
  assert.ok(Math.abs(restoredFloat[2] + 0.5) < 0.001);
  assert.ok(restoredFloat[3] > 0.99);
  assert.ok(restoredFloat[4] < -0.99);
});

test('resampleFloat32 downsamples 48kHz to 16kHz by 3x cleanly', () => {
  const input = new Float32Array(4800).fill(0.25);
  const down = resampleFloat32(input, 48000, 16000);
  assert.equal(down.length, 1600);
  assert.ok(Math.abs(down[0] - 0.25) < 0.001);
});
