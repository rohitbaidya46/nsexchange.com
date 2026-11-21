export interface CleanUpOptions {
  convertNumbers: boolean;
  removeEmojis: boolean;
  naturalPauses: boolean;
  languageCode: string;
}

const HINDI_UNITS = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सतासी', 'अठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const EN_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];

const EN_TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

export function integerToHindiWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  const num = Math.floor(n);
  if (num < 100) return HINDI_UNITS[num];
  if (num < 1000) {
    const hundreds = Math.floor(num / 100);
    const rem = num % 100;
    return rem === 0
      ? `${HINDI_UNITS[hundreds]} सौ`
      : `${HINDI_UNITS[hundreds]} सौ ${integerToHindiWords(rem)}`;
  }
  if (num < 100000) {
    const thousands = Math.floor(num / 1000);
    const rem = num % 1000;
    return rem === 0
      ? `${integerToHindiWords(thousands)} हज़ार`
      : `${integerToHindiWords(thousands)} हज़ार ${integerToHindiWords(rem)}`;
  }
  if (num < 10000000) {
    const lakhs = Math.floor(num / 100000);
    const rem = num % 100000;
    return rem === 0
      ? `${integerToHindiWords(lakhs)} लाख`
      : `${integerToHindiWords(lakhs)} लाख ${integerToHindiWords(rem)}`;
  }
  if (num < 1000000000) {
    const crores = Math.floor(num / 10000000);
    const rem = num % 10000000;
    return rem === 0
      ? `${integerToHindiWords(crores)} करोड़`
      : `${integerToHindiWords(crores)} करोड़ ${integerToHindiWords(rem)}`;
  }
  return String(num);
}

export function integerToEnglishWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  const num = Math.floor(n);
  if (num < 20) return EN_ONES[num];
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const rem = num % 10;
    return rem === 0 ? EN_TENS[tens] : `${EN_TENS[tens]}-${EN_ONES[rem]}`;
  }
  if (num < 1000) {
    const hundreds = Math.floor(num / 100);
    const rem = num % 100;
    return rem === 0
      ? `${EN_ONES[hundreds]} hundred`
      : `${EN_ONES[hundreds]} hundred ${integerToEnglishWords(rem)}`;
  }
  if (num < 1000000) {
    const thousands = Math.floor(num / 1000);
    const rem = num % 1000;
    return rem === 0
      ? `${integerToEnglishWords(thousands)} thousand`
      : `${integerToEnglishWords(thousands)} thousand ${integerToEnglishWords(rem)}`;
  }
  if (num < 1000000000) {
    const millions = Math.floor(num / 1000000);
    const rem = num % 1000000;
    return rem === 0
      ? `${integerToEnglishWords(millions)} million`
      : `${integerToEnglishWords(millions)} million ${integerToEnglishWords(rem)}`;
  }
  return String(num);
}

export function convertNumberTokenToWords(rawNumber: string, languageCode: string): string {
  const normalized = rawNumber.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return rawNumber;

  const isHindi = languageCode === 'hi' || languageCode.startsWith('hi-');
  const [intPart, decPart] = normalized.split('.');
  const intNum = Number(intPart);
  if (!Number.isSafeInteger(intNum) || intNum > 999999999) {
    return rawNumber;
  }

  if (isHindi) {
    const intWords = integerToHindiWords(intNum);
    if (!decPart) return intWords;
    const decWords = decPart
      .split('')
      .map((d) => HINDI_UNITS[Number(d)] ?? d)
      .join(' ');
    return `${intWords} दशमलव ${decWords}`;
  }

  const intWords = integerToEnglishWords(intNum);
  if (!decPart) return intWords;
  const decWords = decPart
    .split('')
    .map((d) => EN_ONES[Number(d)] ?? d)
    .join(' ');
  return `${intWords} point ${decWords}`;
}

export function stripEmojis(text: string): string {
  return text
    .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\u200D\uFE0F\uFE0E]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\n/g, '\n')
    .trim();
}

export function convertNumbersInText(text: string, languageCode: string): string {
  const isHindi = languageCode === 'hi' || languageCode.startsWith('hi-');

  let out = text;

  // Currency prefix + number, e.g. $64,000 or ₹1,25,000
  out = out.replace(/([$₹])(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)/g, (_, symbol: string, num: string) => {
    const words = convertNumberTokenToWords(num, languageCode);
    if (symbol === '$') {
      return isHindi ? `${words} डॉलर` : `${words} dollars`;
    }
    return isHindi ? `${words} रुपये` : `${words} rupees`;
  });

  // Percentages, e.g. 97%
  out = out.replace(/(\d{1,3}(?:,\d{2,3})*(?:\.\d+)?|\d+(?:\.\d+)?)%/g, (_, num: string) => {
    const words = convertNumberTokenToWords(num, languageCode);
    return isHindi ? `${words} प्रतिशत` : `${words} percent`;
  });

  // Standalone numbers (including comma-separated like 64,000 or 1,25,000)
  out = out.replace(/\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b|\b\d+(?:\.\d+)?\b/g, (match: string) => {
    return convertNumberTokenToWords(match, languageCode);
  });

  return out;
}

export function addNaturalPauses(text: string): string {
  return text
    .replace(/\s*([।.?!,])\s*/g, '$1 ')
    .replace(/([।.?!])\s+(?=\S)/g, '$1\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function cleanScriptForSpeech(text: string, options: CleanUpOptions): string {
  let result = text;
  if (options.removeEmojis) {
    result = stripEmojis(result);
  }
  if (options.convertNumbers) {
    result = convertNumbersInText(result, options.languageCode);
  }
  if (options.naturalPauses) {
    result = addNaturalPauses(result);
  }
  return result.trim();
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSsmlForText(
  text: string,
  params: {
    locale: string;
    voiceName: string;
    speed: number;
    pitch: number;
    pauseMs: number;
    style?: string;
    provider: 'google' | 'azure';
  }
): string {
  const ratePct = `${Math.round(params.speed * 100)}%`;
  const clampedPitch = Math.max(-18, Math.min(10, Math.round(params.pitch)));
  const pitchStr = `${clampedPitch >= 0 ? '+' : ''}${clampedPitch}st`;
  const sentencePause = Math.max(150, Math.min(2000, Math.round(params.pauseMs)));
  const commaPause = Math.max(100, Math.round(sentencePause * 0.45));

  const escaped = escapeXml(text)
    .replace(/([।.?!])\s*/g, `$1<break time="${sentencePause}ms"/> `)
    .replace(/,\s*/g, `,<break time="${commaPause}ms"/> `)
    .replace(/\n+/g, `<break time="${sentencePause}ms"/> `);

  if (params.provider === 'azure') {
    const azureStyle =
      params.style === 'news'
        ? 'newscast'
        : params.style === 'energetic'
          ? 'cheerful'
          : params.style === 'deep-dramatic' ||
              params.style === 'youtube-deep' ||
              params.style === 'reels-bass-hook'
            ? 'narration-professional'
            : 'calm';

    return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${escapeXml(params.locale)}"><voice name="${escapeXml(params.voiceName)}"><mstts:express-as style="${azureStyle}"><prosody rate="${ratePct}" pitch="${pitchStr}">${escaped}</prosody></mstts:express-as></voice></speak>`;
  }

  return `<speak><prosody rate="${ratePct}" pitch="${pitchStr}">${escaped}</prosody></speak>`;
}

export function estimateAudioSeconds(text: string, speed = 1, pauseMs = 450): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const sentenceStops = (trimmed.match(/[।.?!]/g) || []).length;
  const baseWpm = 145 * Math.max(0.7, Math.min(1.5, speed));
  const speechSeconds = (words / baseWpm) * 60;
  const pauseSeconds = (sentenceStops * pauseMs) / 1000;
  return Math.max(1, Math.round(speechSeconds + pauseSeconds));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function splitScriptIntoChunks(text: string, maxChars = 4800): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let remaining = normalized;

  while (remaining.length > maxChars) {
    const windowSlice = remaining.slice(0, maxChars);
    let splitIdx = -1;

    // Prefer sentence terminators (Hindi purna viram, period, question, exclamation, newline)
    for (let i = windowSlice.length - 1; i >= Math.floor(maxChars * 0.4); i--) {
      const ch = windowSlice[i];
      if (ch === '।' || ch === '.' || ch === '?' || ch === '!' || ch === '\n') {
        splitIdx = i + 1;
        break;
      }
    }

    // Fallback to whitespace boundary
    if (splitIdx === -1) {
      const lastSpace = windowSlice.lastIndexOf(' ');
      splitIdx = lastSpace > Math.floor(maxChars * 0.3) ? lastSpace + 1 : maxChars;
    }

    const piece = remaining.slice(0, splitIdx).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}
