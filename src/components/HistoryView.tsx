import React, { useState } from 'react';
import {
  Play,
  Square,
  Download,
  Pencil,
  Trash2,
  RotateCcw,
  Search,
  Check,
  X,
  FileText,
} from 'lucide-react';
import { apiRequest, fetchProtectedAudioBlob } from '../lib/api';
import { getLanguageByCode } from '../lib/languages';
import { formatDuration } from '../lib/textProcessor';
import { previewBrowserVoice, stopBrowserSpeech } from '../lib/webSpeech';
import {
  convertBlobToMp3,
  convertBlobToWav,
  downloadTextFile,
  triggerBlobDownload,
} from '../lib/wavEncoder';
import type { VoiceoverItem } from '../types';

interface HistoryViewProps {
  items: VoiceoverItem[];
  loading: boolean;
  onRefresh: () => void;
  onRegenerate: (item: VoiceoverItem) => void;
  onGoToStudio: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  items,
  loading,
  onRefresh,
  onRegenerate,
  onGoToStudio,
}) => {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.script.toLowerCase().includes(q) ||
      item.voiceLabel.toLowerCase().includes(q) ||
      item.language.toLowerCase().includes(q)
    );
  });

  function stopPlayback() {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    stopBrowserSpeech();
    setPlayingId(null);
  }

  async function handlePlay(item: VoiceoverItem) {
    setErrorMsg('');
    if (playingId === item.id) {
      stopPlayback();
      return;
    }
    stopPlayback();

    if (item.hasAudio) {
      try {
        const { objectUrl } = await fetchProtectedAudioBlob(item.id);
        const audio = new Audio(objectUrl);
        audio.onended = () => {
          URL.revokeObjectURL(objectUrl);
          setPlayingId(null);
        };
        setAudioEl(audio);
        setPlayingId(item.id);
        await audio.play();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to play audio.');
        setPlayingId(null);
      }
    } else {
      const lang = getLanguageByCode(item.language);
      setPlayingId(item.id);
      previewBrowserVoice({
        text: item.cleanedScript || item.script,
        voiceURI: item.voiceId,
        locale: lang.speechLocale,
        speed: item.speed,
        pitch: item.pitch,
        onEnd: () => setPlayingId(null),
        onError: (msg) => {
          setErrorMsg(msg);
          setPlayingId(null);
        },
      });
    }
  }

  async function handleDownload(item: VoiceoverItem, targetFormat: 'mp3' | 'wav') {
    setErrorMsg('');
    if (!item.hasAudio) {
      setErrorMsg(
        'This free browser voiceover does not have a saved audio file yet. Click Regenerate and use Record & Download Audio (or a server provider).'
      );
      return;
    }
    try {
      const { blob, objectUrl } = await fetchProtectedAudioBlob(item.id);
      URL.revokeObjectURL(objectUrl);
      const safeName = item.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'voiceover';
      if (targetFormat === 'mp3') {
        const mp3Blob = item.format === 'mp3' ? blob : await convertBlobToMp3(blob);
        triggerBlobDownload(mp3Blob, `${safeName}.mp3`);
      } else {
        const wavBlob = item.format === 'wav' ? blob : await convertBlobToWav(blob);
        triggerBlobDownload(wavBlob, `${safeName}.wav`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  async function handleRenameSubmit(id: string) {
    if (!editTitle.trim()) return;
    try {
      await apiRequest(`/api/history/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editTitle.trim() }),
      });
      setEditingId(null);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to rename.');
    }
  }

  async function handleDelete(id: string) {
    try {
      if (playingId === id) stopPlayback();
      await apiRequest(`/api/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Voiceover History</h1>
          <p className="text-sm text-[#848E9C] mt-1">
            Play, download, rename, delete, or load any saved script back into the studio.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#848E9C] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, voice, script..."
            className="w-full rounded-xl bg-[#181A20] border border-[#2B3139] pl-10 pr-4 py-2 text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-[#181A20] border border-[#2B3139] animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-10 text-center">
          <h2 className="text-base font-semibold text-white">
            {items.length === 0 ? 'No voiceovers generated yet' : 'No matching voiceovers'}
          </h2>
          <p className="text-sm text-[#848E9C] mt-1.5 max-w-md mx-auto">
            {items.length === 0
              ? 'Generate your first Hindi, English, or Hinglish voiceover in the Studio and it will appear here.'
              : 'Try a different search keyword.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-5 rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] font-bold px-5 py-2.5 text-sm transition-colors cursor-pointer"
            >
              Open Voice Studio
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const lang = getLanguageByCode(item.language);
            const isPlaying = playingId === item.id;
            const dateStr = new Date(item.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#3c444f] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  {editingId === item.id ? (
                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 rounded-lg bg-[#0B0E11] border border-[#F0B90B] px-3 py-1.5 text-sm text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(item.id)}
                        aria-label="Save title"
                        className="p-2 rounded-lg bg-[#F0B90B] text-[#0B0E11] cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="p-2 rounded-lg bg-[#2B3139] text-[#EAECEF] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <h3 className="text-base font-semibold text-white truncate">
                      {item.title}
                    </h3>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#848E9C] tabular-nums">
                    <span>{dateStr}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lang.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.voiceLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.charCount.toLocaleString()} chars</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(item.durationSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{item.format}</span>
                  </div>

                  <p className="text-xs text-[#B7BDC6] line-clamp-2 pt-0.5">
                    {item.script}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePlay(item)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isPlaying
                        ? 'bg-[#F0B90B] text-[#0B0E11]'
                        : 'bg-[#0B0E11] text-white border border-[#2B3139] hover:border-[#F0B90B]'
                    }`}
                  >
                    {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Stop' : 'Play'}</span>
                  </button>

                  {item.hasAudio && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownload(item, 'mp3')}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B0E11] text-[#F0B90B] border border-[#2B3139] hover:border-[#F0B90B] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>MP3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item, 'wav')}
                        className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B0E11] text-[#EAECEF] border border-[#2B3139] hover:border-[#F0B90B] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>WAV</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const safeName = item.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'script';
                      downloadTextFile(item.cleanedScript || item.script, `${safeName}.txt`);
                    }}
                    title="Download script as .txt"
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B0E11] text-[#848E9C] border border-[#2B3139] hover:text-white hover:border-[#F0B90B] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>TXT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRegenerate(item)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#0B0E11] text-[#EAECEF] border border-[#2B3139] hover:border-[#F0B90B] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Regenerate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(item.id);
                      setEditTitle(item.title);
                    }}
                    aria-label="Rename"
                    title="Rename"
                    className="p-2 rounded-xl bg-[#0B0E11] text-[#848E9C] border border-[#2B3139] hover:text-white transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete"
                    title="Delete"
                    className="p-2 rounded-xl bg-[#0B0E11] text-[#848E9C] border border-[#2B3139] hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
