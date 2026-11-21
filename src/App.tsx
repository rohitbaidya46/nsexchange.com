import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Play,
  Square,
  Download,
  Sparkles,
  Languages,
  Undo2,
  ArrowRightLeft,
  History as HistoryIcon,
  BookOpen,
  Settings as SettingsIcon,
  User as UserIcon,
  LogOut,
  ChevronDown,
  ChevronUp,
  Mic,
  FileText,
  MessageSquare,
  FileAudio,
  Radio,
} from 'lucide-react';
import { apiRequest, fetchProtectedAudioBlob, setAuthToken, setSessionRefresher } from './lib/api';
import {
  DELIVERY_STYLE_OPTIONS,
  LANGUAGES,
  PROVIDER_META,
  VOICE_CATALOG,
  getBrowserVoicePresets,
  getLanguageByCode,
} from './lib/languages';
import type { ProviderId, VoiceOption, VoiceStyle } from './lib/languages';
import {
  cleanScriptForSpeech,
  estimateAudioSeconds,
  formatDuration,
  splitScriptIntoChunks,
} from './lib/textProcessor';
import {
  getBrowserVoices,
  hasMaleSystemVoiceForLocale,
  inferBrowserVoiceGender,
  previewBrowserVoice,
  speakScriptWithBrowser,
  startTabAudioCapture,
  stopBrowserSpeech,
} from './lib/webSpeech';
import type { BrowserVoiceInfo } from './lib/webSpeech';
import {
  convertBlobToMp3,
  convertBlobToWav,
  downloadTextFile,
  triggerBlobDownload,
} from './lib/wavEncoder';
import { AuthModal } from './components/AuthModal';
import { HistoryView } from './components/HistoryView';
import { LibraryView } from './components/LibraryView';
import { SettingsView } from './components/SettingsView';
import { AboutPage, PrivacyPage, TermsPage } from './components/StaticPages';
import { CreatorAiToolsView } from './components/CreatorAiToolsView';
import type {
  AiToolTab,
  AuthUser,
  DailyUsage,
  PageId,
  ProviderStatusMap,
  SnippetItem,
  StudioSettings,
  VoiceoverItem,
} from './types';

const DEFAULT_SCRIPT =
  'नमस्ते दोस्तों! Bitcoin आज $64,000 के अहम लेवल पर ट्रेड कर रहा है। अगर आप उन 97% लोगों में से नहीं बनना चाहते जो मार्केट में सिर्फ नुकसान उठाते हैं, तो अभी फॉलो बटन दबाएँ।';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio file.'));
    reader.readAsDataURL(blob);
  });
}

export function App() {
  const [page, setPage] = useState<PageId>(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page') as PageId | null;
    if (p && ['home', 'ai-tools', 'history', 'library', 'settings', 'about', 'privacy', 'terms'].includes(p)) {
      return p;
    }
    return 'home';
  });
  const [aiToolTab, setAiToolTab] = useState<AiToolTab>('chat');

  // Auth & Usage
  const [user, setUser] = useState<AuthUser>({ email: null, isGuest: true });
  const [usage, setUsage] = useState<DailyUsage>({
    charsUsed: 0,
    generationsCount: 0,
    dailyLimit: 5000,
    dateKey: new Date().toISOString().slice(0, 10),
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  // Settings & Data
  const [settings, setSettings] = useState<StudioSettings>({
    defaultProvider: 'web-speech',
    translationProvider: 'libretranslate',
    defaultFormat: 'mp3',
  });
  const [providerStatus, setProviderStatus] = useState<ProviderStatusMap | null>(null);
  const [historyItems, setHistoryItems] = useState<VoiceoverItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [snippets, setSnippets] = useState<SnippetItem[]>([]);
  const [snippetsLoading, setSnippetsLoading] = useState(false);

  // Studio Editor State
  const [title, setTitle] = useState('');
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [previousScript, setPreviousScript] = useState<string | null>(null);
  const [language, setLanguage] = useState('hi');
  const [provider, setProvider] = useState<ProviderId>('web-speech');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Female' | 'Male'>('All');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('');
  const [browserVoices, setBrowserVoices] = useState<BrowserVoiceInfo[]>([]);

  // Voice Controls
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);
  const [pauseMs, setPauseMs] = useState(450);
  const [style, setStyle] = useState<VoiceStyle>('clear-measured');
  const [stability, setStability] = useState(0.55);
  const [outputFormat, setOutputFormat] = useState<'mp3' | 'wav'>('mp3');

  // Auto Clean-Up toggles
  const [convertNumbers, setConvertNumbers] = useState(true);
  const [removeEmojis, setRemoveEmojis] = useState(true);
  const [naturalPauses, setNaturalPauses] = useState(true);

  // Built-in Translator State
  const [translatorOpen, setTranslatorOpen] = useState(true);
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('en-IN');
  const [translatedText, setTranslatedText] = useState('');
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');

  // Generation & Playback State
  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
  const [activeAudioBlob, setActiveAudioBlob] = useState<Blob | null>(null);
  const [activeAudioFormat, setActiveAudioFormat] = useState<'mp3' | 'wav' | 'webm'>('mp3');
  const [activeAudioTitle, setActiveAudioTitle] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState<'mp3' | 'wav' | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Load browser speechSynthesis voices
  useEffect(() => {
    const syncVoices = () => {
      const list = getBrowserVoices();
      setBrowserVoices(list);
    };
    syncVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = syncVoices;
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const loadUserData = useCallback(async () => {
    setHistoryLoading(true);
    setSnippetsLoading(true);
    try {
      const [histRes, libRes, setRes] = await Promise.all([
        apiRequest<{ items: VoiceoverItem[] }>('/api/history'),
        apiRequest<{ items: SnippetItem[] }>('/api/library'),
        apiRequest<{ settings: StudioSettings; providerStatus: ProviderStatusMap }>(
          '/api/settings'
        ),
      ]);
      setHistoryItems(histRes.items);
      setSnippets(libRes.items);
      setSettings(setRes.settings);
      setProviderStatus(setRes.providerStatus);
      setProvider(setRes.settings.defaultProvider);
      setOutputFormat(setRes.settings.defaultFormat);
    } catch (err) {
      console.error('Failed loading studio data:', err);
    } finally {
      setHistoryLoading(false);
      setSnippetsLoading(false);
    }
  }, []);

  const userRef = useRef<AuthUser>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    setSessionRefresher(async () => {
      if (!userRef.current.isGuest) {
        setAuthModalOpen(true);
        return false;
      }
      try {
        const res = await apiRequest<{
          token: string;
          user: AuthUser;
          usage: DailyUsage;
        }>('/api/auth/guest', { method: 'POST' }, false);
        setAuthToken(res.token);
        setUser(res.user);
        setUsage(res.usage);
        return true;
      } catch {
        return false;
      }
    });
    return () => setSessionRefresher(null);
  }, []);

  // Initialize guest session on first load
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          token: string;
          user: AuthUser;
          usage: DailyUsage;
        }>('/api/auth/guest', { method: 'POST' }, false);
        if (!active) return;
        setAuthToken(res.token);
        setUser(res.user);
        setUsage(res.usage);
        setSessionReady(true);
        await loadUserData();
      } catch (err) {
        console.error('Session initialization error:', err);
        if (active) setSessionReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadUserData]);

  // Filtered voices for active provider + language
  const visibleVoices = useMemo(() => {
    if (provider === 'web-speech') {
      const targetLangPrefix = language.split('-')[0].toLowerCase();
      const matched = browserVoices.filter((v) =>
        v.lang.toLowerCase().startsWith(targetLangPrefix)
      );

      const presetVoices = getBrowserVoicePresets(language);
      const osVoices: VoiceOption[] = matched.map((bv): VoiceOption => {
        const inferredGender = inferBrowserVoiceGender(bv.name);
        return {
          id: bv.voiceURI,
          label: `${bv.name} (${bv.lang})`,
          provider: 'web-speech',
          languageCode: bv.lang.split('-')[0],
          locale: bv.lang,
          gender: inferredGender,
          description: bv.localService
            ? 'On-device system voice'
            : 'System network voice',
          sampleText:
            bv.lang.toLowerCase().startsWith('hi')
              ? 'नमस्ते, मैं वॉइसफ्री की आवाज़ हूँ। आज हम क्रिप्टो अपडेट्स की बात करेंगे।'
              : 'Hi, this is a free voice preview from VoiceFree Studio.',
        };
      });

      const combined = [...presetVoices, ...osVoices];
      return combined.filter((v) => genderFilter === 'All' || v.gender === genderFilter);
    }

    const providerVoices = VOICE_CATALOG.filter((v) => v.provider === provider);
    const exactLang = providerVoices.filter((v) => v.languageCode === language);
    const familyLang = providerVoices.filter(
      (v) =>
        v.languageCode !== language &&
        v.languageCode.split('-')[0] === language.split('-')[0]
    );
    const otherLang = providerVoices.filter(
      (v) =>
        v.languageCode !== language &&
        v.languageCode.split('-')[0] !== language.split('-')[0]
    );
    const orderedPool =
      exactLang.length > 0 || familyLang.length > 0
        ? [...exactLang, ...familyLang, ...(exactLang.length + familyLang.length < 6 ? otherLang : [])]
        : providerVoices;
    return orderedPool.filter((v) => genderFilter === 'All' || v.gender === genderFilter);
  }, [provider, language, browserVoices, genderFilter]);

  // Keep selectedVoiceId valid when provider/language changes
  useEffect(() => {
    if (visibleVoices.length === 0) {
      setSelectedVoiceId('');
      return;
    }
    if (!visibleVoices.some((v) => v.id === selectedVoiceId)) {
      setSelectedVoiceId(visibleVoices[0].id);
    }
  }, [visibleVoices, selectedVoiceId]);

  const selectedVoice = useMemo(
    () => visibleVoices.find((v) => v.id === selectedVoiceId) || visibleVoices[0] || null,
    [visibleVoices, selectedVoiceId]
  );

  // Live Analytics
  const safeScript = script ?? '';
  const charCount = safeScript.length;
  const wordCount = useMemo(
    () => safeScript.trim().split(/\s+/).filter(Boolean).length,
    [safeScript]
  );
  const estSeconds = useMemo(
    () => estimateAudioSeconds(safeScript, speed, pauseMs),
    [safeScript, speed, pauseMs]
  );
  const chunkCount = useMemo(
    () => Math.max(1, splitScriptIntoChunks(safeScript, 4800).length),
    [safeScript]
  );

  const usagePercent = Math.min(
    100,
    Math.round((usage.charsUsed / Math.max(1, usage.dailyLimit)) * 100)
  );

  function handleCleanUpNow() {
    setPreviousScript(safeScript);
    const cleaned = cleanScriptForSpeech(safeScript, {
      convertNumbers,
      removeEmojis,
      naturalPauses,
      languageCode: language,
    });
    setScript(cleaned);
  }

  function handleUndoClean() {
    if (previousScript !== null) {
      setScript(previousScript);
      setPreviousScript(null);
    }
  }

  async function handleTranslate() {
    if (!safeScript.trim()) {
      setTranslateError('Enter script text first to translate.');
      return;
    }
    setTranslating(true);
    setTranslateError('');
    try {
      const res = await apiRequest<{ translatedText?: string }>('/api/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: safeScript,
          sourceLang,
          targetLang,
          provider: settings.translationProvider,
        }),
      });
      if (typeof res?.translatedText !== 'string' || !res.translatedText.trim()) {
        throw new Error('Translation service returned an empty result.');
      }
      setTranslatedText(res.translatedText);
    } catch (err) {
      setTranslateError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  }

  function handleUseTranslation() {
    const nextTranslated = translatedText ?? '';
    if (!nextTranslated.trim()) return;
    setPreviousScript(safeScript);
    setScript(nextTranslated);
    setLanguage(targetLang);
  }

  function computeEffectiveTuning(voice: VoiceOption | null) {
    const stylePitchShift =
      style === 'deep-dramatic'
        ? -4
        : style === 'reels-bass-hook' || style === 'youtube-deep'
          ? -3
          : 0;
    const effectivePitch = Math.max(
      -18,
      Math.min(10, pitch + (voice?.pitchOffset ?? 0) + stylePitchShift)
    );
    const effectiveSpeed = Math.max(
      0.65,
      Math.min(1.5, Number((speed * (voice?.rateMultiplier ?? 1)).toFixed(2)))
    );
    return { effectivePitch, effectiveSpeed };
  }

  function handlePreviewVoice(voice: VoiceOption) {
    setErrorMsg('');
    if (previewingVoiceId === voice.id) {
      stopBrowserSpeech();
      setPreviewingVoiceId(null);
      return;
    }

    setPreviewingVoiceId(voice.id);
    const langMeta = getLanguageByCode(language);
    const { effectivePitch, effectiveSpeed } = computeEffectiveTuning(voice);
    previewBrowserVoice({
      text: voice.sampleText,
      voiceURI:
        voice.provider === 'web-speech' && !voice.id.startsWith('browser-')
          ? voice.id
          : undefined,
      locale: voice.locale || langMeta.speechLocale,
      preferredGender: voice.gender,
      speed: effectiveSpeed,
      pitch: effectivePitch,
      onEnd: () => setPreviewingVoiceId(null),
      onError: (err) => {
        setErrorMsg(err);
        setPreviewingVoiceId(null);
      },
    });
  }

  function handleStopGeneration() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    stopBrowserSpeech();
    setGenerating(false);
    setProgressText('');
  }

  async function handleGenerateVoice(forceCaptureTab = false) {
    setErrorMsg('');
    if (!safeScript.trim()) {
      setErrorMsg('Please paste or type a script before generating voice.');
      return;
    }

    if (usage.charsUsed + script.length > usage.dailyLimit) {
      setErrorMsg(
        `Daily free limit reached (${usage.charsUsed.toLocaleString()} / ${usage.dailyLimit.toLocaleString()} chars). Sign in for 25,000 chars/day.`
      );
      return;
    }

    const cleanedText = cleanScriptForSpeech(script, {
      convertNumbers,
      removeEmojis,
      naturalPauses,
      languageCode: language,
    });
    const langMeta = getLanguageByCode(language);

    if (provider === 'web-speech') {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setGenerating(true);
      setProgressText('Preparing browser voice...');

      const shouldCapture = forceCaptureTab;
      const { effectivePitch, effectiveSpeed } = computeEffectiveTuning(selectedVoice);
      let captureHandle: Awaited<ReturnType<typeof startTabAudioCapture>> | null = null;
      try {
        if (shouldCapture) {
          setProgressText('Select "This Tab" & check "Share tab audio" to record downloadable audio...');
          captureHandle = await startTabAudioCapture();
        }

        await speakScriptWithBrowser({
          text: cleanedText,
          voiceURI:
            selectedVoice?.id && !selectedVoice.id.startsWith('browser-')
              ? selectedVoice.id
              : undefined,
          locale: selectedVoice?.locale || langMeta.speechLocale,
          preferredGender: selectedVoice?.gender,
          speed: effectiveSpeed,
          pitch: effectivePitch,
          pauseMs,
          signal: controller.signal,
          onProgress: (cur, tot) => {
            setProgressText(`Speaking part ${cur} of ${tot}...`);
          },
        });

        let audioBase64: string | undefined;
        let finalMime: string | undefined;
        let recordedBlob: Blob | null = null;

        if (captureHandle) {
          setProgressText('Finalizing WAV recording...');
          const rawBlob = await captureHandle.stopAndGetBlob();
          try {
            recordedBlob = await convertBlobToWav(rawBlob);
            finalMime = 'audio/wav';
          } catch {
            recordedBlob = rawBlob;
            finalMime = rawBlob.type || 'audio/webm';
          }
          audioBase64 = await blobToBase64(recordedBlob);
        }

        if (!controller.signal.aborted) {
          const saved = await apiRequest<{
            voiceover: VoiceoverItem;
            usage: DailyUsage;
          }>('/api/tts/record-browser', {
            method: 'POST',
            body: JSON.stringify({
              title: (title ?? '').trim() || undefined,
              script,
              cleanedScript: cleanedText,
              language,
              voiceId: selectedVoice?.id || 'browser-default',
              voiceLabel: selectedVoice?.label || `Browser Free (${langMeta.speechLocale})`,
              format: 'wav',
              speed,
              pitch,
              pauseMs,
              style,
              audioBase64,
              mimeType: finalMime,
            }),
          });

          setUsage(saved.usage);
          setHistoryItems((prev) => [saved.voiceover, ...prev]);

          if (recordedBlob) {
            if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);
            const url = URL.createObjectURL(recordedBlob);
            setActiveAudioUrl(url);
            setActiveAudioBlob(recordedBlob);
            setActiveAudioFormat(finalMime?.includes('wav') ? 'wav' : 'webm');
            setActiveAudioTitle(saved.voiceover.title);
          }
          setProgressText(
            recordedBlob
              ? 'Voiceover recorded and saved to History.'
              : 'Finished speaking. Saved to History.'
          );
        }
      } catch (err) {
        captureHandle?.cancelCapture();
        setErrorMsg(err instanceof Error ? err.message : 'Browser speech failed.');
        setProgressText('');
      } finally {
        setGenerating(false);
        abortControllerRef.current = null;
      }
      return;
    }

    // Server AI Providers (Google Cloud, Azure, OpenAI, ElevenLabs, Gemini)
    const { effectivePitch, effectiveSpeed } = computeEffectiveTuning(selectedVoice);
    setGenerating(true);
    setProgressText(
      chunkCount > 1
        ? `Generating ${chunkCount} parts and merging into one ${outputFormat.toUpperCase()} file...`
        : `Synthesizing ${outputFormat.toUpperCase()} audio...`
    );

    try {
      const res = await apiRequest<{
        voiceover: VoiceoverItem;
        usage: DailyUsage;
      }>('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          title: (title ?? '').trim() || undefined,
          script,
          provider,
          language,
          locale: selectedVoice?.locale || langMeta.speechLocale,
          voiceId: selectedVoice?.id,
          voiceLabel: selectedVoice?.label,
          format: outputFormat,
          speed: effectiveSpeed,
          pitch: Math.max(-10, Math.min(10, effectivePitch)),
          pauseMs,
          style,
          stability,
          autoClean: true,
          convertNumbers,
          removeEmojis,
          naturalPauses,
        }),
      });

      setUsage(res.usage);
      setHistoryItems((prev) => [res.voiceover, ...prev]);

      const { blob, objectUrl } = await fetchProtectedAudioBlob(res.voiceover.id);
      if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);
      setActiveAudioUrl(objectUrl);
      setActiveAudioBlob(blob);
      setActiveAudioFormat(res.voiceover.format);
      setActiveAudioTitle(res.voiceover.title);
      setProgressText(
        `Ready (${res.voiceover.chunksCount} ${res.voiceover.chunksCount === 1 ? 'part' : 'parts'}).`
      );

      setTimeout(() => {
        audioPlayerRef.current?.play().catch(() => {});
      }, 100);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Speech generation failed.');
      setProgressText('');
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownloadActiveAudio(targetFormat: 'mp3' | 'wav') {
    if (!activeAudioBlob) return;
    setErrorMsg('');
    setDownloadingFormat(targetFormat);
    try {
      const safeName = (activeAudioTitle || title || 'voiceover').replace(/[^a-zA-Z0-9_-]+/g, '_');
      if (targetFormat === 'mp3') {
        const mp3Blob =
          activeAudioFormat === 'mp3' ? activeAudioBlob : await convertBlobToMp3(activeAudioBlob);
        triggerBlobDownload(mp3Blob, `${safeName}.mp3`);
      } else {
        const wavBlob =
          activeAudioFormat === 'wav' ? activeAudioBlob : await convertBlobToWav(activeAudioBlob);
        triggerBlobDownload(wavBlob, `${safeName}.wav`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio conversion failed.');
    } finally {
      setDownloadingFormat(null);
    }
  }

  function handleDownloadScriptTxt() {
    const safeName = (title || 'voiceover-script').replace(/[^a-zA-Z0-9_-]+/g, '_');
    downloadTextFile(script, `${safeName}.txt`);
  }

  function handleInsertSnippet(content: string) {
    const safeContent = content ?? '';
    setPreviousScript(safeScript);
    setScript((prev) => {
      const safePrev = (prev ?? '').trim();
      return safePrev ? `${safePrev}\n\n${safeContent}` : safeContent;
    });
    setPage('home');
  }

  function handleRegenerateFromHistory(item: VoiceoverItem) {
    setTitle(item.title ?? '');
    setScript(item.script ?? '');
    setLanguage(item.language || 'hi');
    setProvider(item.provider || 'web-speech');
    setSelectedVoiceId(item.voiceId || '');
    setSpeed(item.speed || 1);
    setPitch(item.pitch || 0);
    setPauseMs(item.pauseMs || 450);
    setStyle(item.style || 'clear-measured');
    if (item.format === 'mp3' || item.format === 'wav') {
      setOutputFormat(item.format);
    }
    setPage('home');
  }

  async function handleSignOut() {
    try {
      const res = await apiRequest<{
        token: string;
        user: AuthUser;
        usage: DailyUsage;
      }>('/api/auth/guest', { method: 'POST' });
      setAuthToken(res.token);
      setUser(res.user);
      setUsage(res.usage);
      await loadUserData();
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }

  const navItems: Array<{ id: PageId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Studio', icon: <Mic className="w-4 h-4" /> },
    { id: 'ai-tools', label: 'AI Tools', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'history', label: 'History', icon: <HistoryIcon className="w-4 h-4" /> },
    { id: 'library', label: 'Library', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <SettingsIcon className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E11] text-[#EAECEF]">
      {/* Top Bar Contract: Brand — Single-line Nav — Primary Account Action */}
      <header className="sticky top-0 z-30 bg-[#0B0E11]/95 backdrop-blur-md border-b border-[#2B3139]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setPage('home')}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-5 h-5 text-[#F0B90B]" />
            <span>
              Voice<span className="text-[#F0B90B]">Free</span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  page === item.id
                    ? 'text-[#F0B90B] border-[#F0B90B]'
                    : 'text-[#848E9C] border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage('about')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                page === 'about'
                  ? 'text-[#F0B90B] border-[#F0B90B]'
                  : 'text-[#848E9C] border-transparent hover:text-white'
              }`}
            >
              About
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user.isGuest ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-[#848E9C] max-w-[160px] truncate">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3 py-2 rounded-xl bg-[#181A20] border border-[#2B3139] hover:border-[#F0B90B] text-xs font-semibold text-white whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Bottom-Row Nav inside header */}
        <div className="md:hidden border-t border-[#2B3139] px-3 py-1.5 flex items-center justify-around gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                page === item.id ? 'text-[#F0B90B] bg-[#181A20]' : 'text-[#848E9C]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Daily Usage Progress Bar */}
        <section
          aria-label="Daily Free Quota"
          className="rounded-2xl bg-[#181A20] border border-[#2B3139] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center justify-between sm:justify-start gap-4 text-xs">
            <span className="font-semibold text-white">
              {user.isGuest ? 'Guest Daily Free Quota' : 'Creator Daily Free Quota'}
            </span>
            <span className="font-mono text-[#F0B90B] tabular-nums">
              {usage.charsUsed.toLocaleString()} / {usage.dailyLimit.toLocaleString()} chars
            </span>
          </div>
          <div className="flex-1 max-w-md w-full h-2 rounded-full bg-[#0B0E11] overflow-hidden border border-[#2B3139]">
            <div
              className="h-full bg-[#F0B90B] transition-all duration-300"
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          <p className="text-[11px] text-[#848E9C]">
            Free to start. Premium voices use your own API key and may cost money after the provider&apos;s free limit.
          </p>
        </section>

        {!sessionReady ? (
          <div className="h-64 rounded-2xl bg-[#181A20] border border-[#2B3139] animate-pulse" />
        ) : page === 'ai-tools' ? (
          <CreatorAiToolsView
            activeTab={aiToolTab}
            onTabChange={setAiToolTab}
            currentScript={safeScript}
            currentLanguage={language}
            onReplaceStudioScript={(nextText) => {
              setPreviousScript(safeScript);
              setScript(nextText);
              setPage('home');
            }}
            onAppendStudioScript={(nextText) => {
              handleInsertSnippet(nextText);
            }}
            onBackToStudio={() => setPage('home')}
          />
        ) : page === 'history' ? (
          <HistoryView
            items={historyItems}
            loading={historyLoading}
            onRefresh={loadUserData}
            onRegenerate={handleRegenerateFromHistory}
            onGoToStudio={() => setPage('home')}
          />
        ) : page === 'library' ? (
          <LibraryView
            snippets={snippets}
            loading={snippetsLoading}
            onRefresh={loadUserData}
            onInsertSnippet={handleInsertSnippet}
          />
        ) : page === 'settings' ? (
          <SettingsView
            settings={settings}
            providerStatus={providerStatus}
            onUpdateSettings={(next) => {
              setSettings(next);
              setProvider(next.defaultProvider);
              setOutputFormat(next.defaultFormat);
            }}
          />
        ) : page === 'about' ? (
          <AboutPage onGoHome={() => setPage('home')} />
        ) : page === 'privacy' ? (
          <PrivacyPage />
        ) : page === 'terms' ? (
          <TermsPage />
        ) : (
          <>
            {/* HOME STUDIO WORKSPACE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Script Box + Auto Clean-Up + Side-by-Side Translator */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
                  {/* Script Textarea */}
                  <div>
                    <textarea
                      id="studio-script-input"
                      rows={8}
                      value={script}
                      onChange={(e) => setScript(e.target.value)}
                      placeholder="Paste or type your Hindi (देवनागरी), English, or Hinglish script here..."
                      className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-4 py-3.5 text-sm sm:text-base text-white leading-relaxed placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B] resize-y"
                    />

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#848E9C] tabular-nums">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>{charCount.toLocaleString()} chars</span>
                        <span aria-hidden="true">·</span>
                        <span>{wordCount.toLocaleString()} words</span>
                        <span aria-hidden="true">·</span>
                        <span>Est. {formatDuration(estSeconds)}</span>
                        <span aria-hidden="true">·</span>
                        <span className={chunkCount > 1 ? 'text-[#F0B90B] font-semibold' : ''}>
                          {chunkCount} {chunkCount === 1 ? 'part' : 'parts (auto-merged >5,000 chars)'}
                        </span>
                      </div>

                      {previousScript !== null && (
                        <button
                          type="button"
                          onClick={handleUndoClean}
                          className="text-xs text-[#F0B90B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Undo clean-up</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Auto Clean-Up Bar */}
                  <div className="pt-3 border-t border-[#2B3139] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#EAECEF]">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={convertNumbers}
                          onChange={(e) => setConvertNumbers(e.target.checked)}
                          className="rounded border-[#2B3139] accent-[#F0B90B]"
                        />
                        <span>Numbers → Words</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={removeEmojis}
                          onChange={(e) => setRemoveEmojis(e.target.checked)}
                          className="rounded border-[#2B3139] accent-[#F0B90B]"
                        />
                        <span>Remove Emojis</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={naturalPauses}
                          onChange={(e) => setNaturalPauses(e.target.checked)}
                          className="rounded border-[#2B3139] accent-[#F0B90B]"
                        />
                        <span>Natural Pauses (। . , ? !)</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleCleanUpNow}
                        className="px-3.5 py-2 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-xs font-semibold text-[#F0B90B] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Auto Clean Script</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadScriptTxt}
                        title="Download script as .txt"
                        className="px-3 py-2 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-xs font-semibold text-[#EAECEF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>.TXT</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Free AI Creator Bar */}
                  <div className="pt-3 border-t border-[#2B3139] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#848E9C]">
                      Free Creator AI:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAiToolTab('chat');
                          setPage('ai-tools');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#EAECEF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#F0B90B]" />
                        <span>AI Script + Search</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiToolTab('transcribe');
                          setPage('ai-tools');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#EAECEF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <FileAudio className="w-3.5 h-3.5 text-[#F0B90B]" />
                        <span>Transcribe Audio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiToolTab('live');
                          setPage('ai-tools');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#EAECEF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Radio className="w-3.5 h-3.5 text-[#F0B90B]" />
                        <span>Live Voice</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Built-in Side-by-Side Translator (50+ Languages) */}
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Languages className="w-4 h-4 text-[#F0B90B]" />
                      <h2 className="text-base font-semibold text-white">
                        Side-by-Side Translator (50+ Languages)
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTranslatorOpen(!translatorOpen)}
                      className="text-xs text-[#848E9C] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{translatorOpen ? 'Collapse' : 'Expand'}</span>
                      {translatorOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {translatorOpen && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Source language"
                          value={sourceLang}
                          onChange={(e) => setSourceLang(e.target.value)}
                          className="rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B]"
                        >
                          <option value="auto">Auto Detect</option>
                          {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.name === l.nativeName || l.nativeName.startsWith('English')
                                ? l.name
                                : `${l.name} (${l.nativeName})`}
                            </option>
                          ))}
                        </select>

                        <ArrowRightLeft className="w-4 h-4 text-[#848E9C]" />

                        <select
                          aria-label="Target language"
                          value={targetLang}
                          onChange={(e) => setTargetLang(e.target.value)}
                          className="rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B]"
                        >
                          {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.name === l.nativeName || l.nativeName.startsWith('English')
                                ? l.name
                                : `${l.name} (${l.nativeName})`}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={handleTranslate}
                          disabled={translating}
                          className="ml-auto px-4 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {translating ? 'Translating...' : 'Translate Script'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-[#0B0E11] border border-[#2B3139] p-3">
                          <div className="text-[11px] font-semibold text-[#848E9C] mb-1.5">
                            Original Script
                          </div>
                          <p className="text-xs text-[#EAECEF] leading-relaxed max-h-36 overflow-y-auto whitespace-pre-line">
                            {script || 'Your script appears here...'}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#0B0E11] border border-[#2B3139] p-3 flex flex-col justify-between">
                          <div>
                            <div className="text-[11px] font-semibold text-[#F0B90B] mb-1.5">
                              Translated Output ({getLanguageByCode(targetLang).name})
                            </div>
                            <textarea
                              rows={4}
                              value={translatedText ?? ''}
                              onChange={(e) => setTranslatedText(e.target.value)}
                              placeholder="Translation will appear here..."
                              className="w-full bg-transparent text-xs text-white leading-relaxed focus:outline-none resize-none"
                            />
                          </div>
                          {(translatedText ?? '').trim() && (
                            <button
                              type="button"
                              onClick={handleUseTranslation}
                              className="mt-2 w-full py-1.5 rounded-lg bg-[#181A20] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#F0B90B] cursor-pointer"
                            >
                              Use Translation for Voice
                            </button>
                          )}
                        </div>
                      </div>

                      {translateError && (
                        <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-400">
                          {translateError}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Voice Selection + Controls + One Big Generate Voice CTA */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="studio-provider" className="block text-xs font-medium text-[#848E9C] mb-1.5">
                        Voice Engine
                      </label>
                      <select
                        id="studio-provider"
                        value={provider}
                        onChange={(e) => setProvider(e.target.value as ProviderId)}
                        className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#F0B90B]"
                      >
                        <option value="web-speech">Browser Web Speech (Free)</option>
                        <option value="google">Google Cloud TTS (Own Key)</option>
                        <option value="azure">Azure Speech (Own Key)</option>
                        <option value="openai">OpenAI TTS (Own Key)</option>
                        <option value="elevenlabs">ElevenLabs (Own Key)</option>
                        <option value="gemini">Gemini AI Voice (Own Key)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="studio-language" className="block text-xs font-medium text-[#848E9C] mb-1.5">
                        Voice Language
                      </label>
                      <select
                        id="studio-language"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#F0B90B]"
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.name} ({l.speechLocale})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Voice & Delivery Style Quick Dropdowns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="studio-voice-select" className="block text-xs font-medium text-[#848E9C] mb-1.5">
                        Voice
                      </label>
                      <select
                        id="studio-voice-select"
                        value={selectedVoice?.id || ''}
                        onChange={(e) => setSelectedVoiceId(e.target.value)}
                        className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#F0B90B]"
                      >
                        {visibleVoices.map((voice) => (
                          <option key={voice.id} value={voice.id}>
                            {voice.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="studio-delivery-style" className="block text-xs font-medium text-[#848E9C] mb-1.5">
                        Delivery Style
                      </label>
                      <select
                        id="studio-delivery-style"
                        value={style}
                        onChange={(e) => setStyle(e.target.value as VoiceStyle)}
                        className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#F0B90B]"
                      >
                        {DELIVERY_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Deep Creator Format Presets (YouTube / IG Reels / YT Shorts) */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#848E9C]">Deep Format</span>
                    <div
                      role="group"
                      aria-label="Deep creator presets"
                      className="inline-flex items-center rounded-xl bg-[#0B0E11] p-1 border border-[#2B3139]"
                    >
                      {[
                        {
                          id: 'youtube',
                          label: 'YouTube Deep',
                          style: 'youtube-deep' as VoiceStyle,
                          pitch: -4,
                          speed: 0.95,
                          pause: 450,
                        },
                        {
                          id: 'reels',
                          label: 'IG Reels Bass',
                          style: 'reels-bass-hook' as VoiceStyle,
                          pitch: -6,
                          speed: 1,
                          pause: 300,
                        },
                        {
                          id: 'shorts',
                          label: 'YT Shorts Hook',
                          style: 'deep-dramatic' as VoiceStyle,
                          pitch: -7,
                          speed: 1.05,
                          pause: 250,
                        },
                      ].map((preset) => {
                        const isActive = style === preset.style && pitch === preset.pitch;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => {
                              setGenderFilter('Male');
                              setStyle(preset.style);
                              setPitch(preset.pitch);
                              setSpeed(preset.speed);
                              setPauseMs(preset.pause);
                            }}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-[#F0B90B] text-[#0B0E11]'
                                : 'text-[#848E9C] hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Playback Speed Presets */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#848E9C]">Playback Speed</span>
                    <div
                      role="group"
                      aria-label="Playback speed presets"
                      className="inline-flex items-center rounded-xl bg-[#0B0E11] p-1 border border-[#2B3139]"
                    >
                      {[0.75, 0.9, 1, 1.15, 1.35].map((preset) => {
                        const isActive = Math.abs(speed - preset) < 0.025;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setSpeed(preset)}
                            className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#F0B90B] text-[#0B0E11]'
                                : 'text-[#848E9C] hover:text-white'
                            }`}
                          >
                            {preset}x
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Gender Filter & Selected Voice Preview */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 p-0.5 bg-[#0B0E11] border border-[#2B3139] rounded-lg">
                        {(['All', 'Female', 'Male'] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setGenderFilter(g)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                              genderFilter === g
                                ? 'bg-[#F0B90B] text-[#0B0E11]'
                                : 'text-[#848E9C] hover:text-white'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>

                      {selectedVoice && (
                        <button
                          type="button"
                          aria-label={`${previewingVoiceId === selectedVoice.id ? 'Stop' : 'Preview'} ${selectedVoice.label}`}
                          onClick={() => handlePreviewVoice(selectedVoice)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            previewingVoiceId === selectedVoice.id
                              ? 'bg-[#F0B90B] text-[#0B0E11]'
                              : 'bg-[#0B0E11] text-[#EAECEF] border border-[#2B3139] hover:border-[#F0B90B]'
                          }`}
                        >
                          {previewingVoiceId === selectedVoice.id ? (
                            <Square className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                          <span>{previewingVoiceId === selectedVoice.id ? 'Stop Preview' : 'Preview Voice'}</span>
                        </button>
                      )}
                    </div>

                    {selectedVoice && (
                      <p className="text-[11px] text-[#848E9C] leading-relaxed">
                        {selectedVoice.gender} · {selectedVoice.locale}
                        {selectedVoice.pitchOffset && selectedVoice.pitchOffset <= -5
                          ? ` · Very Deep (${selectedVoice.pitchOffset} st)`
                          : selectedVoice.pitchOffset && selectedVoice.pitchOffset <= -2
                            ? ` · Deep (${selectedVoice.pitchOffset} st)`
                            : ''}{' '}
                        · {selectedVoice.description}
                      </p>
                    )}

                    {provider === 'web-speech' &&
                      selectedVoice?.gender === 'Male' &&
                      browserVoices.length > 0 &&
                      !hasMaleSystemVoiceForLocale(
                        browserVoices,
                        getLanguageByCode(language).speechLocale
                      ) && (
                        <p className="text-[11px] text-[#848E9C] leading-relaxed">
                          Note: Your browser only ships a female system voice for {getLanguageByCode(language).name}, so deep pitch tuning is applied. Hinglish/English scripts automatically switch to a male OS voice, or pick <span className="text-[#F0B90B]">Gemini AI / Azure (Madhur) / Google Cloud</span> for native Hindi male voices.
                        </p>
                      )}
                  </div>

                  {/* Fine Speed, Pitch, Pause, Format */}
                  <div className="pt-3 border-t border-[#2B3139] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label htmlFor="speed-range" className="text-[#848E9C]">Fine Speed</label>
                          <span className="font-mono text-[#F0B90B] tabular-nums">
                            {speed.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          id="speed-range"
                          type="range"
                          min={0.7}
                          max={1.5}
                          step={0.05}
                          value={speed}
                          onChange={(e) => setSpeed(Number(e.target.value))}
                          className="w-full cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label htmlFor="pitch-range" className="text-[#848E9C]">Pitch Offset</label>
                          <span className="font-mono text-[#F0B90B] tabular-nums">
                            {pitch > 0 ? `+${pitch}` : pitch} st
                          </span>
                        </div>
                        <input
                          id="pitch-range"
                          type="range"
                          min={-15}
                          max={10}
                          step={1}
                          value={pitch}
                          onChange={(e) => setPitch(Number(e.target.value))}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label htmlFor="pause-range" className="text-[#848E9C]">Sentence Pause</label>
                          <span className="font-mono text-[#F0B90B] tabular-nums">
                            {pauseMs} ms
                          </span>
                        </div>
                        <input
                          id="pause-range"
                          type="range"
                          min={200}
                          max={1500}
                          step={50}
                          value={pauseMs}
                          onChange={(e) => setPauseMs(Number(e.target.value))}
                          className="w-full cursor-pointer"
                        />
                      </div>

                      <div>
                        <span className="block text-xs text-[#848E9C] mb-1.5">Download Format</span>
                        <div role="group" aria-label="Download format" className="flex rounded-xl bg-[#0B0E11] p-1 border border-[#2B3139]">
                          {(['mp3', 'wav'] as const).map((fmt) => (
                            <button
                              key={fmt}
                              type="button"
                              aria-pressed={outputFormat === fmt}
                              onClick={() => setOutputFormat(fmt)}
                              className={`flex-1 py-1.5 text-[11px] font-semibold rounded-lg uppercase transition-colors cursor-pointer ${
                                outputFormat === fmt
                                  ? 'bg-[#F0B90B] text-[#0B0E11]'
                                  : 'text-[#848E9C] hover:text-white'
                              }`}
                            >
                              {fmt}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {provider === 'elevenlabs' && (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <label htmlFor="stability-range" className="text-[#848E9C]">Stability</label>
                          <span className="font-mono text-[#F0B90B] tabular-nums">
                            {Math.round(stability * 100)}%
                          </span>
                        </div>
                        <input
                          id="stability-range"
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={stability}
                          onChange={(e) => setStability(Number(e.target.value))}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    )}
                  </div>

                  {/* Provider Status Notice */}
                  {provider !== 'web-speech' &&
                    providerStatus &&
                    !providerStatus[provider]?.configured && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-300">
                        {PROVIDER_META[provider].name} requires a server environment API key. Switch to{' '}
                        <button
                          type="button"
                          onClick={() => setProvider('web-speech')}
                          className="underline font-semibold cursor-pointer"
                        >
                          Browser Web Speech (Free)
                        </button>{' '}
                        or configure the env key in Settings.
                      </div>
                    )}

                  {errorMsg && (
                    <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-400">
                      {errorMsg}
                    </div>
                  )}

                  {/* ONE BIG PRIMARY CTA */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerateVoice(false)}
                      disabled={generating}
                      className="flex-1 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-60 text-[#0B0E11] font-extrabold py-4 px-6 text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-lg shadow-[#F0B90B]/10"
                    >
                      <Volume2 className="w-5 h-5" />
                      <span>{generating ? 'Generating Voice...' : 'Generate Voice'}</span>
                    </button>

                    {generating && (
                      <button
                        type="button"
                        onClick={handleStopGeneration}
                        className="px-4 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-red-400 text-red-400 font-semibold text-sm cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                  </div>

                  {progressText && (
                    <p className="text-xs text-[#F0B90B] text-center">{progressText}</p>
                  )}

                  {/* Quick Record & Download Bar for Free Browser Speech */}
                  {provider === 'web-speech' && !activeAudioUrl && (
                    <div className="pt-3 border-t border-[#2B3139] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => handleGenerateVoice(true)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0B0E11] border border-[#F0B90B]/50 hover:border-[#F0B90B] disabled:opacity-50 text-[#F0B90B] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        <span>Record &amp; Download MP3 / WAV</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadScriptTxt}
                        className="px-3.5 py-2.5 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-[#EAECEF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Script .TXT</span>
                      </button>
                    </div>
                  )}

                  {/* Audio Player & Download MP3 / WAV / TXT */}
                  {activeAudioUrl && (
                    <div className="pt-4 border-t border-[#2B3139] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate max-w-[180px]">
                          {activeAudioTitle || 'Generated Voiceover'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={downloadingFormat !== null}
                            onClick={() => handleDownloadActiveAudio('mp3')}
                            className="px-3 py-1.5 rounded-lg bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingFormat === 'mp3' ? 'Encoding...' : 'Download MP3'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingFormat !== null}
                            onClick={() => handleDownloadActiveAudio('wav')}
                            className="px-3 py-1.5 rounded-lg bg-[#0B0E11] border border-[#F0B90B]/50 text-[#F0B90B] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F0B90B]/10 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingFormat === 'wav' ? 'Encoding...' : 'Download WAV'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadScriptTxt}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0B0E11] border border-[#2B3139] text-[#EAECEF] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#F0B90B] whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>TXT</span>
                          </button>
                        </div>
                      </div>
                      <audio
                        ref={audioPlayerRef}
                        controls
                        src={activeAudioUrl}
                        className="w-full h-10"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* SEO LANDING SECTION (H1 + Features + FAQ) */}
            <section className="pt-8 border-t border-[#2B3139] space-y-8">
              <div className="max-w-3xl space-y-3">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  Free Text to Speech &amp; Translator
                </h1>
                <p className="text-sm sm:text-base text-[#848E9C] leading-relaxed">
                  Create crisp Hindi, English, and Hinglish voiceovers for YouTube videos, Instagram Reels, and Shorts. Clean up numbers into Hindi words automatically, translate across 50+ languages side by side, and export MP3 or WAV audio.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                  <h2 className="text-sm font-bold text-white">Hindi, English &amp; Hinglish</h2>
                  <p className="text-xs text-[#848E9C] leading-relaxed">
                    Supports Devanagari scripts, Indian English accents (en-IN), and mixed Hinglish creator narration.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                  <h2 className="text-sm font-bold text-white">50+ Language Translator</h2>
                  <p className="text-xs text-[#848E9C] leading-relaxed">
                    Translate scripts side-by-side with free LibreTranslate or optional Google Translate before generating voice.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                  <h2 className="text-sm font-bold text-white">Auto Script Clean-Up</h2>
                  <p className="text-xs text-[#848E9C] leading-relaxed">
                    Turns numbers like 64,000 into चौंसठ हज़ार, strips emojis, and inserts natural pauses after ।, ., ?, !.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                  <h2 className="text-sm font-bold text-white">Long Scripts &amp; Library</h2>
                  <p className="text-xs text-[#848E9C] leading-relaxed">
                    Auto-splits scripts over 5,000 characters, merges audio into one file, and saves reusable hooks &amp; outros.
                  </p>
                </div>
              </div>

              {/* FAQ */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                    <h3 className="text-sm font-semibold text-white">Is it free?</h3>
                    <p className="text-xs text-[#848E9C] leading-relaxed">
                      Yes. VoiceFree is free to start using your browser&apos;s built-in Web Speech voices and LibreTranslate with zero API keys. Optional premium voices in Settings use your own API key and may cost money after the provider&apos;s free limit.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                    <h3 className="text-sm font-semibold text-white">Which languages are supported?</h3>
                    <p className="text-xs text-[#848E9C] leading-relaxed">
                      Hindi (hi-IN), English (en-IN, en-US, en-GB), Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Punjabi, Urdu, Spanish, French, Arabic, and 50+ global languages.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                    <h3 className="text-sm font-semibold text-white">Can I use it for YouTube?</h3>
                    <p className="text-xs text-[#848E9C] leading-relaxed">
                      Yes. You can create voiceovers for YouTube videos, Instagram Reels, and YouTube Shorts, subject to the license terms of the voice provider you choose.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-1.5">
                    <h3 className="text-sm font-semibold text-white">How do I download MP3 or WAV?</h3>
                    <p className="text-xs text-[#848E9C] leading-relaxed">
                      With server providers (Google Cloud, Azure, OpenAI, ElevenLabs), choose MP3 or WAV and click Generate Voice to download immediately. With free Browser Web Speech, click &ldquo;Record &amp; Download MP3 / WAV&rdquo; below Generate Voice.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#2B3139] mt-12 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#848E9C]">
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button type="button" onClick={() => setPage('about')} className="hover:text-[#F0B90B] cursor-pointer">
              About
            </button>
            <button type="button" onClick={() => setPage('privacy')} className="hover:text-[#F0B90B] cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setPage('terms')} className="hover:text-[#F0B90B] cursor-pointer">
              Terms
            </button>
            <button type="button" onClick={() => setPage('settings')} className="hover:text-[#F0B90B] cursor-pointer">
              Settings
            </button>
          </div>
          <p className="text-center">
            VoiceFree · Free to start. Premium voices use your own API key and may cost money after the provider&apos;s free limit.
          </p>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={async (nextUser, nextUsage) => {
          setUser(nextUser);
          setUsage(nextUsage);
          await loadUserData();
        }}
      />
    </div>
  );
}

export default App;
