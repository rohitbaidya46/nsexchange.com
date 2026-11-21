import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileAudio,
  Globe,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  Send,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { apiRequest, getAuthToken } from '../lib/api';
import {
  FREE_CHAT_MODELS,
  LIVE_VOICE_OPTIONS,
  base64ToBytes,
  bytesToBase64,
  float32ToPcm16Bytes,
  pcm16BytesToFloat32,
  resampleFloat32,
} from '../lib/aiHelpers';
import type { FreeAiChatModel, GroundingSource } from '../lib/aiHelpers';
import type { AiToolTab } from '../types';

interface CreatorAiToolsViewProps {
  activeTab: AiToolTab;
  onTabChange: (tab: AiToolTab) => void;
  currentScript: string;
  currentLanguage: string;
  onReplaceStudioScript: (text: string) => void;
  onAppendStudioScript: (text: string) => void;
  onBackToStudio: () => void;
}

interface ChatUiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
  sources?: GroundingSource[];
}

interface LiveTranscriptEntry {
  id: string;
  speaker: 'you' | 'coach';
  text: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

export function CreatorAiToolsView({
  activeTab,
  onTabChange,
  currentScript,
  currentLanguage,
  onReplaceStudioScript,
  onAppendStudioScript,
  onBackToStudio,
}: CreatorAiToolsViewProps) {
  // 1. Creator AI Chat + Google Search State
  const [chatModel, setChatModel] = useState<FreeAiChatModel>('gemini-4-hydrogen');
  const [formatPreset, setFormatPreset] = useState<'youtube' | 'reels' | 'shorts' | 'general'>('youtube');
  const [useGoogleSearch, setUseGoogleSearch] = useState(true);
  const [includeStudioContext, setIncludeStudioContext] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatUiMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 2. Audio Transcription State
  const [recordingMic, setRecordingMic] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioFile, setAudioFile] = useState<{
    name: string;
    mimeType: string;
    blob: Blob;
    previewUrl: string;
  } | null>(null);
  const [transcribeLangHint, setTranscribeLangHint] = useState('auto');
  const [transcribeMode, setTranscribeMode] = useState<'clean-script' | 'timestamps'>('clean-script');
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptOutput, setTranscriptOutput] = useState('');
  const [transcribeError, setTranscribeError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // 3. Live Voice Coach State
  const [liveVoice, setLiveVoice] = useState<'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr'>('Charon');
  const [livePreset, setLivePreset] = useState<'youtube' | 'reels' | 'shorts'>('reels');
  const [liveLang, setLiveLang] = useState('Hindi, Hinglish, or English');
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [micCaptureActive, setMicCaptureActive] = useState(false);
  const [liveTextPrompt, setLiveTextPrompt] = useState('');
  const [liveError, setLiveError] = useState('');
  const [liveLogs, setLiveLogs] = useState<LiveTranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const liveMicStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeAudioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micMutedRef = useRef(false);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  const stopLiveSession = () => {
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'close' }));
      }
      wsRef.current?.close();
    } catch {
      // Ignore WS teardown error
    }
    wsRef.current = null;

    for (const src of activeAudioSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
    }
    activeAudioSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (liveMicStreamRef.current) {
      liveMicStreamRef.current.getTracks().forEach((t) => t.stop());
      liveMicStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    setMicCaptureActive(false);
    setLiveStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopLiveSession();
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  function handleCopyText(id: string, text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    }).catch(() => {});
  }

  // --- CHAT HANDLERS ---
  async function handleSendChat(promptOverride?: string) {
    const promptText = (promptOverride ?? chatInput).trim();
    if (!promptText || chatLoading) return;

    setChatError('');
    const userMsg: ChatUiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText,
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!promptOverride) setChatInput('');
    setChatLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        model: string;
        sources: GroundingSource[];
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          model: chatModel,
          useGoogleSearch,
          formatPreset,
          language: currentLanguage,
          currentScript: includeStudioContext ? currentScript : undefined,
        }),
      });

      const modelMsg: ChatUiMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.reply,
        model: res.model,
        sources: res.sources || [],
      };
      setChatMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Creator AI chat failed.');
    } finally {
      setChatLoading(false);
    }
  }

  // --- TRANSCRIPTION HANDLERS ---
  async function handleStartMicRecording() {
    setTranscribeError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setTranscribeError('Microphone recording is not supported in this browser. Please upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        if (audioFile?.previewUrl) URL.revokeObjectURL(audioFile.previewUrl);
        const previewUrl = URL.createObjectURL(blob);
        setAudioFile({
          name: `voice-note-${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.webm`,
          mimeType,
          blob,
          previewUrl,
        });
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      };

      recorder.start(250);
      setRecordingMic(true);
      setRecordSeconds(0);
      if (recordTimerRef.current !== null) window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Could not access microphone.'
      );
    }
  }

  function handleStopMicRecording() {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecordingMic(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }

  function handleUploadAudioFile(e: React.ChangeEvent<HTMLInputElement>) {
    setTranscribeError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setTranscribeError('Audio file exceeds 15 MB limit. Please upload a shorter clip.');
      return;
    }
    if (audioFile?.previewUrl) URL.revokeObjectURL(audioFile.previewUrl);
    const previewUrl = URL.createObjectURL(file);
    setAudioFile({
      name: file.name,
      mimeType: file.type || 'audio/mp3',
      blob: file,
      previewUrl,
    });
  }

  async function handleRunTranscription() {
    if (!audioFile) {
      setTranscribeError('Please record or upload an audio file first.');
      return;
    }
    setTranscribing(true);
    setTranscribeError('');
    try {
      const audioBase64 = await blobToBase64(audioFile.blob);
      const res = await apiRequest<{ transcript: string; model: string }>(
        '/api/ai/transcribe',
        {
          method: 'POST',
          body: JSON.stringify({
            audioBase64,
            mimeType: audioFile.mimeType,
            filename: audioFile.name,
            languageHint: transcribeLangHint,
            mode: transcribeMode,
          }),
        }
      );
      setTranscriptOutput(res.transcript);
    } catch (err) {
      setTranscribeError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  }

  // --- LIVE VOICE HANDLERS ---
  function schedulePcm24kPlayback(base64Data: string) {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;
    const bytes = base64ToBytes(base64Data);
    const float32 = pcm16BytesToFloat32(bytes);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;

    activeAudioSourcesRef.current.add(source);
    source.onended = () => {
      activeAudioSourcesRef.current.delete(source);
    };
  }

  function appendLiveTranscript(speaker: 'you' | 'coach', chunk: string) {
    if (!chunk) return;
    setLiveLogs((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${last.text.endsWith(' ') || chunk.startsWith(' ') ? '' : ''}${chunk}`,
        };
        return updated;
      }
      return [...prev, { id: `${speaker}-${Date.now()}-${Math.random()}`, speaker, text: chunk }];
    });
  }

  async function handleStartLiveVoice() {
    if (liveStatus !== 'idle') return;
    setLiveError('');
    setLiveStatus('connecting');

    try {
      // Ensure auth token is valid (refreshes guest token automatically if needed)
      await apiRequest('/api/auth/me');
      const token = getAuthToken();
      if (!token) {
        throw new Error('Authentication required for Live Voice.');
      }

      const outputCtx = new AudioContext({ sampleRate: 24000 });
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume().catch(() => {});
      }
      outputAudioCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/live?token=${encodeURIComponent(
        token
      )}&voice=${encodeURIComponent(liveVoice)}&preset=${encodeURIComponent(
        livePreset
      )}&lang=${encodeURIComponent(liveLang)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            error?: string;
          };
          if (msg.type === 'ready') {
            setLiveStatus('connected');
          } else if (msg.type === 'audio' && msg.data) {
            schedulePcm24kPlayback(msg.data);
          } else if (msg.type === 'interrupted') {
            for (const src of activeAudioSourcesRef.current) {
              try {
                src.stop();
              } catch {
                // Ignore
              }
            }
            activeAudioSourcesRef.current.clear();
            if (outputAudioCtxRef.current) {
              nextPlayTimeRef.current = outputAudioCtxRef.current.currentTime;
            }
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendLiveTranscript('you', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendLiveTranscript('coach', msg.text);
          } else if (msg.type === 'error' && msg.error) {
            setLiveError(msg.error);
          } else if (msg.type === 'closed') {
            stopLiveSession();
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        setLiveError('Live Voice WebSocket connection failed.');
        stopLiveSession();
      };

      ws.onclose = () => {
        setLiveStatus('idle');
      };

      // Try attaching 16kHz microphone capture
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          liveMicStreamRef.current = stream;
          const inputCtx = new AudioContext({ sampleRate: 16000 });
          inputAudioCtxRef.current = inputCtx;

          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            const activeWs = wsRef.current;
            if (!activeWs || activeWs.readyState !== WebSocket.OPEN || micMutedRef.current) {
              return;
            }
            const rawFloat = e.inputBuffer.getChannelData(0);
            const resampled = resampleFloat32(rawFloat, inputCtx.sampleRate, 16000);
            const pcmBytes = float32ToPcm16Bytes(resampled);
            const base64 = bytesToBase64(pcmBytes);
            activeWs.send(JSON.stringify({ type: 'audio', data: base64 }));
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
          setMicCaptureActive(true);
        } catch {
          setMicCaptureActive(false);
          setLiveError(
            'Microphone unavailable or denied—connected in text-prompt + speaker mode.'
          );
        }
      }
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to start Live Voice.');
      stopLiveSession();
    }
  }

  function handleSendLiveTextNudge(e: React.FormEvent) {
    e.preventDefault();
    const text = liveTextPrompt.trim();
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text }));
    appendLiveTranscript('you', text);
    setLiveTextPrompt('');
  }

  const tabs: Array<{ id: AiToolTab; label: string; badge: string; icon: React.ReactNode }> = [
    {
      id: 'chat',
      label: 'Creator Chat + Search',
      badge: 'Free',
      icon: <MessageSquare className="w-4 h-4" />,
    },
    {
      id: 'transcribe',
      label: 'Transcribe Audio',
      badge: 'Free',
      icon: <FileAudio className="w-4 h-4" />,
    },
    {
      id: 'live',
      label: 'Live Voice Coach',
      badge: 'Free',
      icon: <Radio className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F0B90B]" />
            <h1 className="text-xl font-bold text-white">Creator AI Tools (Free Tier)</h1>
          </div>
          <p className="text-xs text-[#848E9C]">
            Write Search-grounded YouTube &amp; Reels scripts, transcribe voice notes, or brainstorm live by voice—then send straight to your Deep Voiceover Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Creator AI tool modes"
            className="inline-flex flex-wrap items-center rounded-xl bg-[#0B0E11] p-1 border border-[#2B3139] gap-1"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTabChange(tab.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#F0B90B] text-[#0B0E11]'
                      : 'text-[#848E9C] hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onBackToStudio}
            className="px-3 py-2 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-xs font-semibold text-[#EAECEF] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Studio</span>
          </button>
        </div>
      </div>

      {/* TAB 1: CREATOR AI CHAT + GOOGLE SEARCH GROUNDING */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Sidebar */}
          <div className="lg:col-span-4 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white">Script Writer Settings</h2>

            <div>
              <label htmlFor="ai-chat-model" className="block text-xs font-medium text-[#848E9C] mb-1.5">
                Gemini Model (Free Tier)
              </label>
              <select
                id="ai-chat-model"
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as FreeAiChatModel)}
                className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#F0B90B]"
              >
                {FREE_CHAT_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#848E9C] mb-1.5">Video Format</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'youtube', label: 'YouTube Video' },
                    { id: 'reels', label: 'Instagram Reels' },
                    { id: 'shorts', label: 'YouTube Shorts' },
                    { id: 'general', label: 'General Script' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormatPreset(fmt.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      formatPreset === fmt.id
                        ? 'bg-[#F0B90B] text-[#0B0E11] border-[#F0B90B]'
                        : 'bg-[#0B0E11] text-[#848E9C] border-[#2B3139] hover:text-white'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#2B3139] space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer text-[#EAECEF]">
                <input
                  type="checkbox"
                  checked={useGoogleSearch}
                  onChange={(e) => setUseGoogleSearch(e.target.checked)}
                  className="mt-0.5 rounded border-[#2B3139] accent-[#F0B90B]"
                />
                <span>
                  <span className="font-semibold text-white inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#F0B90B]" />
                    <span>Use Google Search Data</span>
                  </span>
                  <span className="block text-[11px] text-[#848E9C]">
                    Fetch live web facts, crypto prices, and citations when writing scripts.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer text-[#EAECEF]">
                <input
                  type="checkbox"
                  checked={includeStudioContext}
                  onChange={(e) => setIncludeStudioContext(e.target.checked)}
                  className="mt-0.5 rounded border-[#2B3139] accent-[#F0B90B]"
                />
                <span>
                  <span className="font-semibold text-white block">Include Studio Script Context</span>
                  <span className="text-[11px] text-[#848E9C]">
                    Let AI read your current Studio script for rewrites or hooks.
                  </span>
                </span>
              </label>
            </div>

            <div className="pt-2 border-t border-[#2B3139] space-y-2">
              <span className="block text-[11px] font-semibold text-[#848E9C] uppercase tracking-wide">
                Quick Prompts
              </span>
              {[
                'Write a punchy 40-second Instagram Reels script in Hindi with a bold opening hook.',
                'Search latest crypto & Bitcoin market news today and turn it into a crisp YouTube Shorts script.',
                'Rewrite my current Studio script with stronger tension and natural Hindi voiceover pauses.',
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => handleSendChat(starter)}
                  disabled={chatLoading}
                  className="w-full text-left px-3 py-2 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] text-[#EAECEF] leading-snug cursor-pointer disabled:opacity-50"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Thread */}
          <div className="lg:col-span-8 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 flex flex-col min-h-[520px] max-h-[700px]">
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {chatMessages.length === 0 ? (
                <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-4 space-y-2">
                  <MessageSquare className="w-8 h-8 text-[#F0B90B]" />
                  <h3 className="text-sm font-bold text-white">Creator Script Chatbot Ready</h3>
                  <p className="text-xs text-[#848E9C] max-w-md">
                    Ask for a Hindi, Hinglish, or English YouTube/Reels/Shorts script, or toggle Google Search to pull live facts with citations.
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-4 space-y-2.5 ${
                      msg.role === 'user'
                        ? 'bg-[#0B0E11] border border-[#2B3139] ml-6 sm:ml-12'
                        : 'bg-[#0B0E11] border border-[#F0B90B]/30 mr-4 sm:mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#848E9C]">
                      <span className="font-semibold text-[#F0B90B]">
                        {msg.role === 'user' ? 'You' : `VoiceFree AI (${msg.model || chatModel})`}
                      </span>
                      {msg.role === 'model' && (
                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.id, msg.text)}
                          className="inline-flex items-center gap-1 text-[#848E9C] hover:text-white cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                    </div>

                    <div className="text-xs sm:text-sm text-[#EAECEF] leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </div>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2 border-t border-[#2B3139] space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#848E9C] flex items-center gap-1">
                          <Globe className="w-3 h-3 text-[#F0B90B]" />
                          <span>Google Search Sources</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-[#181A20] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] text-[#F0B90B] truncate max-w-[240px]"
                            >
                              {src.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {msg.role === 'model' && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onReplaceStudioScript(msg.text)}
                          className="px-3 py-1.5 rounded-lg bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] text-[11px] font-bold cursor-pointer"
                        >
                          Use as Studio Script
                        </button>
                        <button
                          type="button"
                          onClick={() => onAppendStudioScript(msg.text)}
                          className="px-3 py-1.5 rounded-lg bg-[#181A20] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#EAECEF] cursor-pointer"
                        >
                          Append to Script
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="rounded-xl bg-[#0B0E11] border border-[#2B3139] p-4 text-xs text-[#F0B90B] animate-pulse">
                  {useGoogleSearch
                    ? 'Searching Google & writing your creator script...'
                    : 'Writing your creator script...'}
                </div>
              )}
            </div>

            {chatError && (
              <div className="mt-3 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs text-red-400">
                {chatError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="mt-4 pt-3 border-t border-[#2B3139] flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask for a YouTube hook, Reels script, or live Google Search topic..."
                className="flex-1 rounded-xl bg-[#0B0E11] border border-[#2B3139] px-4 py-2.5 text-xs sm:text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: AUDIO TRANSCRIPTION */}
      {activeTab === 'transcribe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white">Record or Upload Audio</h2>
            <p className="text-xs text-[#848E9C]">
              Turn voice memos, rough takes, or interview clips into clean editable voiceover scripts using <span className="text-[#EAECEF]">gemini-3.5-transcribe</span>.
            </p>

            {/* Mic Recorder */}
            <div className="rounded-xl bg-[#0B0E11] border border-[#2B3139] p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-white">Voice Memo Recorder</div>
                <div className="text-[11px] text-[#848E9C]">
                  {recordingMic
                    ? `Recording... ${String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:${String(
                        recordSeconds % 60
                      ).padStart(2, '0')}`
                    : 'Record directly from your microphone'}
                </div>
              </div>
              {recordingMic ? (
                <button
                  type="button"
                  onClick={handleStopMicRecording}
                  className="px-3.5 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartMicRecording}
                  className="px-3.5 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Record Mic</span>
                </button>
              )}
            </div>

            {/* File Upload */}
            <label className="block rounded-xl bg-[#0B0E11] border border-dashed border-[#2B3139] hover:border-[#F0B90B] p-4 text-center cursor-pointer transition-colors">
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg,.aac,.flac"
                onChange={handleUploadAudioFile}
                className="sr-only"
              />
              <Upload className="w-5 h-5 text-[#F0B90B] mx-auto mb-1.5" />
              <div className="text-xs font-semibold text-white">
                {audioFile ? audioFile.name : 'Upload Audio File (MP3, WAV, M4A, WEBM)'}
              </div>
              <div className="text-[11px] text-[#848E9C] mt-0.5">Up to 15 MB per clip</div>
            </label>

            {audioFile && (
              <audio controls src={audioFile.previewUrl} className="w-full h-9" />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="transcribe-lang" className="block text-xs font-medium text-[#848E9C] mb-1">
                  Language Hint
                </label>
                <select
                  id="transcribe-lang"
                  value={transcribeLangHint}
                  onChange={(e) => setTranscribeLangHint(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B]"
                >
                  <option value="auto">Auto Detect</option>
                  <option value="Hindi (Devanagari) & Hinglish">Hindi / Hinglish</option>
                  <option value="English (India)">English (India)</option>
                  <option value="English (US)">English (US)</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Marathi">Marathi</option>
                </select>
              </div>

              <div>
                <label htmlFor="transcribe-mode" className="block text-xs font-medium text-[#848E9C] mb-1">
                  Output Format
                </label>
                <select
                  id="transcribe-mode"
                  value={transcribeMode}
                  onChange={(e) =>
                    setTranscribeMode(e.target.value === 'timestamps' ? 'timestamps' : 'clean-script')
                  }
                  className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B]"
                >
                  <option value="clean-script">Clean Voiceover Script</option>
                  <option value="timestamps">Speaker + [MM:SS] Timestamps</option>
                </select>
              </div>
            </div>

            {transcribeError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs text-red-400">
                {transcribeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunTranscription}
              disabled={transcribing || !audioFile}
              className="w-full py-3 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] text-xs font-extrabold cursor-pointer"
            >
              {transcribing ? 'Transcribing Audio...' : 'Transcribe Audio to Script'}
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Transcribed Script Output</h2>
              {transcriptOutput.trim() && (
                <button
                  type="button"
                  onClick={() => handleCopyText('transcript', transcriptOutput)}
                  className="text-xs text-[#848E9C] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'transcript' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'transcript' ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>

            <textarea
              rows={12}
              value={transcriptOutput}
              onChange={(e) => setTranscriptOutput(e.target.value)}
              placeholder="Your transcribed Hindi, English, or Hinglish script will appear here..."
              className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-4 py-3 text-sm text-white leading-relaxed placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
            />

            {transcriptOutput.trim() && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onReplaceStudioScript(transcriptOutput)}
                  className="px-4 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] text-xs font-bold cursor-pointer"
                >
                  Use as Studio Script
                </button>
                <button
                  type="button"
                  onClick={() => onAppendStudioScript(transcriptOutput)}
                  className="px-4 py-2 rounded-xl bg-[#0B0E11] border border-[#2B3139] hover:border-[#F0B90B] text-xs font-semibold text-[#EAECEF] cursor-pointer"
                >
                  Append to Studio Script
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LIVE VOICE COACH */}
      {activeTab === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Real-Time Live Voice</h2>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                  liveStatus === 'connected'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : liveStatus === 'connecting'
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-[#0B0E11] text-[#848E9C]'
                }`}
              >
                {liveStatus === 'connected'
                  ? 'Live Audio Connected'
                  : liveStatus === 'connecting'
                    ? 'Connecting...'
                    : 'Disconnected'}
              </span>
            </div>

            <p className="text-xs text-[#848E9C]">
              Talk naturally in real time with <span className="text-[#EAECEF]">gemini-3.8-live</span> (16kHz mic input, 24kHz gapless voice reply + live transcript) to brainstorm hooks and test pacing.
            </p>

            <div>
              <label htmlFor="live-voice-select" className="block text-xs font-medium text-[#848E9C] mb-1">
                AI Coach Voice
              </label>
              <select
                id="live-voice-select"
                value={liveVoice}
                disabled={liveStatus !== 'idle'}
                onChange={(e) =>
                  setLiveVoice(
                    e.target.value as 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr'
                  )
                }
                className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B] disabled:opacity-60"
              >
                {LIVE_VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="live-preset-select" className="block text-xs font-medium text-[#848E9C] mb-1">
                  Creator Focus
                </label>
                <select
                  id="live-preset-select"
                  value={livePreset}
                  disabled={liveStatus !== 'idle'}
                  onChange={(e) =>
                    setLivePreset(e.target.value as 'youtube' | 'reels' | 'shorts')
                  }
                  className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B] disabled:opacity-60"
                >
                  <option value="reels">Instagram Reels</option>
                  <option value="shorts">YouTube Shorts</option>
                  <option value="youtube">YouTube Long Video</option>
                </select>
              </div>

              <div>
                <label htmlFor="live-lang-select" className="block text-xs font-medium text-[#848E9C] mb-1">
                  Language
                </label>
                <select
                  id="live-lang-select"
                  value={liveLang}
                  disabled={liveStatus !== 'idle'}
                  onChange={(e) => setLiveLang(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F0B90B] disabled:opacity-60"
                >
                  <option value="Hindi, Hinglish, or English">Hindi / Hinglish</option>
                  <option value="Hindi">Hindi</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>

            {liveError && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-300">
                {liveError}
              </div>
            )}

            <div className="flex gap-2">
              {liveStatus === 'idle' ? (
                <button
                  type="button"
                  onClick={handleStartLiveVoice}
                  className="flex-1 py-3 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>Start Live Voice Session</span>
                </button>
              ) : (
                <>
                  {micCaptureActive && (
                    <button
                      type="button"
                      onClick={() => setMicMuted((m) => !m)}
                      className={`px-4 py-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        micMuted
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-[#0B0E11] border-[#2B3139] text-white'
                      }`}
                    >
                      {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      <span>{micMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={stopLiveSession}
                    className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    <span>End Session</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Live Transcript Panel */}
          <div className="lg:col-span-7 rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 flex flex-col min-h-[420px] max-h-[580px]">
            <div className="flex items-center justify-between pb-3 border-b border-[#2B3139]">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#F0B90B]" />
                <h2 className="text-sm font-bold text-white">Live Voice Transcript</h2>
              </div>
              {liveLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLiveLogs([])}
                  className="text-xs text-[#848E9C] hover:text-white cursor-pointer"
                >
                  Clear Log
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {liveLogs.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4 space-y-2">
                  <Radio className="w-7 h-7 text-[#F0B90B]" />
                  <p className="text-xs text-[#848E9C] max-w-sm">
                    Start a Live Voice session to talk directly with Gemini Live, hear spoken feedback in 24kHz audio, and save generated hooks to your Studio Script.
                  </p>
                </div>
              ) : (
                liveLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-xl p-3.5 space-y-2 ${
                      entry.speaker === 'you'
                        ? 'bg-[#0B0E11] border border-[#2B3139] ml-8'
                        : 'bg-[#0B0E11] border border-[#F0B90B]/30 mr-8'
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-[#F0B90B]">
                      {entry.speaker === 'you' ? 'You' : `Voice Coach (${liveVoice})`}
                    </div>
                    <p className="text-xs sm:text-sm text-[#EAECEF] leading-relaxed whitespace-pre-wrap">
                      {entry.text}
                    </p>
                    {entry.speaker === 'coach' && entry.text.trim() && (
                      <button
                        type="button"
                        onClick={() => onReplaceStudioScript(entry.text.trim())}
                        className="px-2.5 py-1 rounded-lg bg-[#181A20] border border-[#2B3139] hover:border-[#F0B90B] text-[11px] font-semibold text-[#F0B90B] cursor-pointer"
                      >
                        Send to Studio Script
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendLiveTextNudge}
              className="pt-3 border-t border-[#2B3139] flex gap-2"
            >
              <input
                type="text"
                value={liveTextPrompt}
                disabled={liveStatus !== 'connected'}
                onChange={(e) => setLiveTextPrompt(e.target.value)}
                placeholder={
                  liveStatus === 'connected'
                    ? 'Optional: type a quick prompt for the Live Voice Coach...'
                    : 'Connect Live Voice first to speak or send prompts...'
                }
                className="flex-1 rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2 text-xs text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={liveStatus !== 'connected' || !liveTextPrompt.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] text-xs font-bold cursor-pointer"
              >
                Ask Live
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
