import { splitScriptIntoChunks } from './textProcessor';

export interface BrowserVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export function getBrowserVoices(): BrowserVoiceInfo[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices().map((v) => ({
    voiceURI: v.voiceURI,
    name: v.name,
    lang: v.lang,
    localService: v.localService,
  }));
}

export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function mapPitchToWebSpeech(pitchSemitones: number): number {
  // Map -20..+10 to 0.15..1.60 so ultra-deep YouTube/Reels/Shorts presets drop into deep chest bass
  if (pitchSemitones <= 0) {
    return Math.max(0.15, Math.min(1, 1 + pitchSemitones * 0.055));
  }
  return Math.max(1, Math.min(1.6, 1 + pitchSemitones * 0.06));
}

const MALE_VOICE_RE =
  /\b(male|madhur|prabhat|ravi|hemant|rishi|arjun|rahul|raghav|daniel|david|mark|alex|aaron|fred|thomas|oliver|george|guy|davis|brian|andrew|ryan|james|ben|liam)\b/i;

const FEMALE_VOICE_RE =
  /\b(female|हिन्दी|hindi|swara|neerja|kalpana|heera|lekha|veena|aditi|raveena|kajal|priya|ananya|zira|samantha|victoria|karen|serena|jenny|aria|sara|susan|hazel|moira|tessa|monica|amelie)\b/i;

export function inferBrowserVoiceGender(name: string): 'Male' | 'Female' {
  if (MALE_VOICE_RE.test(name)) return 'Male';
  if (FEMALE_VOICE_RE.test(name)) return 'Female';
  // Chrome's built-in "Google हिन्दी" and "Google US English" default voices are female
  if (/google/i.test(name) && !/male/i.test(name)) return 'Female';
  return 'Female';
}

export function hasMaleSystemVoiceForLocale(
  voices: Array<{ name: string; lang: string }>,
  locale: string
): boolean {
  const prefix = locale.split('-')[0].toLowerCase();
  return voices.some(
    (v) =>
      v.lang.toLowerCase().startsWith(prefix) && inferBrowserVoiceGender(v.name) === 'Male'
  );
}

function pickBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  params: {
    text?: string;
    voiceURI?: string;
    locale?: string;
    preferredGender?: 'Male' | 'Female';
  }
): SpeechSynthesisVoice | undefined {
  if (params.voiceURI && !params.voiceURI.startsWith('browser-')) {
    const exactUri = voices.find((v) => v.voiceURI === params.voiceURI);
    if (exactUri) return exactUri;
  }

  const localeLower = (params.locale || '').toLowerCase();
  const langPrefix = localeLower.split('-')[0];
  const localePool = voices.filter(
    (v) =>
      v.lang.toLowerCase() === localeLower ||
      (langPrefix && v.lang.toLowerCase().startsWith(langPrefix))
  );
  const pool = localePool.length > 0 ? localePool : voices;

  const hasDevanagari = Boolean(params.text && /[\u0900-\u097F]/.test(params.text));

  if (params.preferredGender === 'Male') {
    // 1. Prefer male voice in the exact locale/language pool
    const localMale = pool.find((v) => inferBrowserVoiceGender(v.name) === 'Male');
    if (localMale) return localMale;

    // 2. If script is Latin/Hinglish/English (no Devanagari), pick an Indian English or English male OS voice
    //    so it speaks in a genuine male voice rather than a Hindi female voice!
    if (!hasDevanagari) {
      const enInMale = voices.find(
        (v) =>
          v.lang.toLowerCase() === 'en-in' && inferBrowserVoiceGender(v.name) === 'Male'
      );
      if (enInMale) return enInMale;

      const anyMale = voices.find((v) => inferBrowserVoiceGender(v.name) === 'Male');
      if (anyMale) return anyMale;
    }
  } else if (params.preferredGender === 'Female') {
    const localFemale = pool.find((v) => inferBrowserVoiceGender(v.name) === 'Female');
    if (localFemale) return localFemale;
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === localeLower) ||
    voices.find((v) => langPrefix && v.lang.toLowerCase().startsWith(langPrefix))
  );
}

export function previewBrowserVoice(params: {
  text: string;
  voiceURI?: string;
  locale?: string;
  preferredGender?: 'Male' | 'Female';
  speed?: number;
  pitch?: number;
  onEnd?: () => void;
  onError?: (err: string) => void;
}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    params.onError?.('Browser speech synthesis is not supported in this browser.');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(params.text);
  const voices = window.speechSynthesis.getVoices();
  const chosen = pickBestBrowserVoice(voices, params);
  if (chosen) utterance.voice = chosen;

  utterance.lang = utterance.voice?.lang || params.locale || 'hi-IN';
  utterance.rate = Math.max(0.65, Math.min(1.5, params.speed ?? 1));
  utterance.pitch = mapPitchToWebSpeech(params.pitch ?? 0);

  utterance.onend = () => params.onEnd?.();
  utterance.onerror = (e) => {
    if (e.error !== 'interrupted' && e.error !== 'canceled') {
      params.onError?.(`Speech error: ${e.error}`);
    }
  };

  window.speechSynthesis.speak(utterance);
}

export async function speakScriptWithBrowser(params: {
  text: string;
  voiceURI?: string;
  locale: string;
  preferredGender?: 'Male' | 'Female';
  speed: number;
  pitch: number;
  pauseMs: number;
  signal: AbortSignal;
  onProgress?: (currentPart: number, totalParts: number) => void;
}): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    throw new Error('Browser Web Speech API is not supported in this browser.');
  }

  // Split by sentence/chunk so pauses between sentences work reliably
  const longChunks = splitScriptIntoChunks(params.text, 4800);
  const sentences: string[] = [];
  for (const chunk of longChunks) {
    const parts = chunk
      .split(/(?<=[।.?!\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) sentences.push(...parts);
    else sentences.push(chunk);
  }

  const voices = window.speechSynthesis.getVoices();
  const chosenVoice = pickBestBrowserVoice(voices, params);

  for (let i = 0; i < sentences.length; i++) {
    if (params.signal.aborted) {
      window.speechSynthesis.cancel();
      return;
    }

    params.onProgress?.(i + 1, sentences.length);

    await new Promise<void>((resolve, reject) => {
      const utter = new SpeechSynthesisUtterance(sentences[i]);
      if (chosenVoice) utter.voice = chosenVoice;
      utter.lang = chosenVoice?.lang || params.locale || 'hi-IN';
      utter.rate = Math.max(0.65, Math.min(1.5, params.speed));
      utter.pitch = mapPitchToWebSpeech(params.pitch);

      const onAbort = () => {
        window.speechSynthesis.cancel();
        resolve();
      };
      params.signal.addEventListener('abort', onAbort, { once: true });

      utter.onend = () => {
        params.signal.removeEventListener('abort', onAbort);
        resolve();
      };
      utter.onerror = (ev) => {
        params.signal.removeEventListener('abort', onAbort);
        if (ev.error === 'interrupted' || ev.error === 'canceled') {
          resolve();
        } else {
          reject(new Error(`Browser speech failed: ${ev.error}`));
        }
      };

      window.speechSynthesis.speak(utter);
    });

    if (i < sentences.length - 1 && params.pauseMs > 0 && !params.signal.aborted) {
      await new Promise((r) => setTimeout(r, Math.min(2000, params.pauseMs)));
    }
  }
}

export async function startTabAudioCapture(): Promise<{
  stopAndGetBlob: () => Promise<Blob>;
  cancelCapture: () => void;
}> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('Tab audio capture is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: true,
  });

  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error(
      'No audio track was shared. Please select "Share tab audio" in the browser prompt.'
    );
  }

  // Stop video track immediately? Wait: some browsers keep audio alive only while stream stays active; keep tracks until stop
  const audioOnlyStream = new MediaStream(audioTracks);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(audioOnlyStream);

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.start(200);

  return {
    stopAndGetBlob: () =>
      new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stream.getTracks().forEach((t) => t.stop());
          resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
        }
      }),
    cancelCapture: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
