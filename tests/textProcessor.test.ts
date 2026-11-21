import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanScriptForSpeech,
  integerToHindiWords,
  integerToEnglishWords,
  splitScriptIntoChunks,
  estimateAudioSeconds,
  buildSsmlForText,
} from '../src/lib/textProcessor.ts';
import { getBrowserVoicePresets, VOICE_CATALOG } from '../src/lib/languages.ts';
import {
  hasMaleSystemVoiceForLocale,
  inferBrowserVoiceGender,
  mapPitchToWebSpeech,
} from '../src/lib/webSpeech.ts';
import { mergeMp3Buffers, mergeWavBuffers, wrapPcmAsWav } from '../server/audioMerge.ts';
import { signAuthToken, verifyAuthToken } from '../server/auth.ts';
import { detectScriptLanguage } from '../server/providers.ts';

test('integerToHindiWords converts Indian numbers accurately', () => {
  assert.equal(integerToHindiWords(64000), 'चौंसठ हज़ार');
  assert.equal(integerToHindiWords(97), 'सत्तानवे');
  assert.equal(integerToHindiWords(125000), 'एक लाख पच्चीस हज़ार');
  assert.equal(integerToHindiWords(0), 'शून्य');
});

test('integerToEnglishWords converts numbers accurately', () => {
  assert.equal(integerToEnglishWords(64000), 'sixty-four thousand');
  assert.equal(integerToEnglishWords(97), 'ninety-seven');
});

test('cleanScriptForSpeech removes emojis, converts numbers, and preserves pauses', () => {
  const input = 'Bitcoin आज $64,000 🚀 पर है। 97% लोग यह गलती करते हैं!';
  const output = cleanScriptForSpeech(input, {
    convertNumbers: true,
    removeEmojis: true,
    naturalPauses: true,
    languageCode: 'hi',
  });

  assert.equal(output.includes('🚀'), false);
  assert.equal(output.includes('चौंसठ हज़ार डॉलर'), true);
  assert.equal(output.includes('सत्तानवे प्रतिशत'), true);
});

test('splitScriptIntoChunks splits long scripts >5,000 chars at sentence boundaries', () => {
  const sentence = 'बिटकॉइन आज नए स्तर पर है। ';
  const longScript = sentence.repeat(260); // > 6,000 chars
  assert.ok(longScript.length > 5000);

  const chunks = splitScriptIntoChunks(longScript, 4800);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 4800);
    assert.ok(c.endsWith('।'));
  }
});

test('estimateAudioSeconds returns positive seconds adjusted by speed', () => {
  const text = 'Hello creators. Welcome to VoiceFree Studio today.';
  const normal = estimateAudioSeconds(text, 1.0, 450);
  const fast = estimateAudioSeconds(text, 1.5, 450);
  assert.ok(normal >= fast);
  assert.ok(normal > 0);
});

test('buildSsmlForText escapes XML and inserts break pauses', () => {
  const ssml = buildSsmlForText('Bitcoin > Gold। Stay ready, friends!', {
    locale: 'hi-IN',
    voiceName: 'hi-IN-SwaraNeural',
    speed: 1.1,
    pitch: 2,
    pauseMs: 500,
    style: 'news',
    provider: 'azure',
  });

  assert.ok(ssml.includes('&gt;'));
  assert.ok(ssml.includes('<break time="500ms"/>'));
  assert.ok(ssml.includes('style="newscast"'));
});

test('mergeWavBuffers combines PCM payloads and updates RIFF sizes', () => {
  const wav1 = wrapPcmAsWav(Buffer.from([1, 2, 3, 4]), 24000, 1, 16);
  const wav2 = wrapPcmAsWav(Buffer.from([5, 6, 7, 8]), 24000, 1, 16);
  const merged = mergeWavBuffers([wav1, wav2]);

  assert.equal(merged.toString('ascii', 0, 4), 'RIFF');
  assert.equal(merged.readUInt32LE(40), 8); // 4 + 4 bytes of PCM
  assert.deepEqual(Array.from(merged.subarray(44)), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('mergeMp3Buffers strips duplicate ID3 headers on subsequent parts', () => {
  const id3Header = Buffer.concat([
    Buffer.from('ID3'),
    Buffer.from([3, 0, 0, 0, 0, 0, 2]), // 2-byte syncsafe size
    Buffer.from([0xaa, 0xbb]),
  ]);
  const frame1 = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
  const frame2 = Buffer.from([0xff, 0xfb, 0x90, 0x01]);

  const part1 = Buffer.concat([id3Header, frame1]);
  const part2 = Buffer.concat([id3Header, frame2]);
  const merged = mergeMp3Buffers([part1, part2]);

  assert.equal(merged.length, part1.length + frame2.length);
});

test('browser presets include ultra-deep YouTube, Reels & Shorts male bass options', () => {
  const presets = getBrowserVoicePresets('hi');
  const males = presets.filter((v) => v.gender === 'Male');
  assert.ok(males.length >= 10);

  const raghav = males.find((v) => v.label.includes('Raghav Rao'));
  assert.ok(raghav && (raghav.pitchOffset ?? 0) <= -10);
  assert.ok(mapPitchToWebSpeech(raghav.pitchOffset!) <= 0.45);

  const vikram = males.find((v) => v.label.includes('Vikram'));
  assert.ok(vikram && (vikram.pitchOffset ?? 0) <= -13);
  assert.ok(mapPitchToWebSpeech(-15) < 0.25);

  const rahul = males.find((v) => v.label.includes('Rahul'));
  assert.ok(rahul && (rahul.pitchOffset ?? 0) <= -8);

  assert.ok(males.some((v) => v.label.includes('Samar')));
  assert.ok(males.some((v) => v.label.includes('Karan')));
  assert.ok(males.some((v) => v.label.includes('Veer')));
  assert.ok(males.some((v) => v.label.includes('Charon')));
});

test('inferBrowserVoiceGender accurately separates Google Hindi female vs Indian male voices', () => {
  assert.equal(inferBrowserVoiceGender('Google हिन्दी'), 'Female');
  assert.equal(inferBrowserVoiceGender('Microsoft Swara Online (Natural) - Hindi'), 'Female');
  assert.equal(inferBrowserVoiceGender('Microsoft Madhur Online (Natural) - Hindi'), 'Male');
  assert.equal(inferBrowserVoiceGender('Microsoft Prabhat - English (India)'), 'Male');
  assert.equal(inferBrowserVoiceGender('Google UK English Male'), 'Male');

  assert.equal(
    hasMaleSystemVoiceForLocale([{ name: 'Google हिन्दी', lang: 'hi-IN' }], 'hi-IN'),
    false
  );
  assert.equal(
    hasMaleSystemVoiceForLocale([{ name: 'Microsoft Madhur', lang: 'hi-IN' }], 'hi-IN'),
    true
  );
});

test('all server TTS providers offer at least 6 male voiceover options', () => {
  const providers = ['google', 'azure', 'openai', 'elevenlabs', 'gemini'] as const;
  for (const p of providers) {
    const males = VOICE_CATALOG.filter((v) => v.provider === p && v.gender === 'Male');
    assert.ok(males.length >= 6, `Expected >= 6 male options for ${p}, got ${males.length}`);
  }
});

test('signAuthToken and verifyAuthToken round-trip guest and user payloads', () => {
  const token = signAuthToken({
    ownerKey: 'guest:test-123',
    email: null,
    isGuest: true,
  });
  const ctx = verifyAuthToken(token);
  assert.deepEqual(ctx, {
    ownerKey: 'guest:test-123',
    email: null,
    isGuest: true,
  });
  assert.equal(verifyAuthToken(`${token}tampered`), null);
});

test('detectScriptLanguage detects Devanagari Hindi vs English text', () => {
  assert.equal(detectScriptLanguage('कोई छोटा हो या बड़ा, हर डील वेलकम है।'), 'hi');
  assert.equal(detectScriptLanguage('Every deal is welcome starting at $100.'), 'en');
});
