import React, { useState } from 'react';
import { Plus, Trash2, ArrowDownToLine } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { SnippetItem } from '../types';

interface LibraryViewProps {
  snippets: SnippetItem[];
  loading: boolean;
  onRefresh: () => void;
  onInsertSnippet: (content: string) => void;
}

const CATEGORIES = ['All', 'Hook', 'Outro', 'Disclaimer', 'Snippet'];

export const LibraryView: React.FC<LibraryViewProps> = ({
  snippets,
  loading,
  onRefresh,
  onInsertSnippet,
}) => {
  const [filterCat, setFilterCat] = useState('All');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Outro');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = snippets.filter(
    (s) => filterCat === 'All' || s.category.toLowerCase() === filterCat.toLowerCase()
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await apiRequest('/api/library', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          category,
          content: content.trim(),
        }),
      });
      setTitle('');
      setContent('');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save snippet.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setErrorMsg('');
    try {
      await apiRequest(`/api/library/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete snippet.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Script Library</h1>
          <p className="text-sm text-[#848E9C] mt-1">
            Save reusable hooks, intros, disclaimers, and outros like your 97% follow CTA and insert them in one click.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#181A20] border border-[#2B3139] rounded-xl overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterCat === cat
                  ? 'bg-[#F0B90B] text-[#0B0E11]'
                  : 'text-[#848E9C] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-white">Save New Reusable Snippet</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="snippet-title" className="block text-xs font-medium text-[#848E9C] mb-1.5">
              Snippet Name
            </label>
            <input
              id="snippet-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g. 97% Follow Outro'
              className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2.5 text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
            />
          </div>
          <div>
            <label htmlFor="snippet-category" className="block text-xs font-medium text-[#848E9C] mb-1.5">
              Category
            </label>
            <select
              id="snippet-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F0B90B]"
            >
              <option value="Outro">Outro</option>
              <option value="Hook">Hook</option>
              <option value="Disclaimer">Disclaimer</option>
              <option value="Snippet">Snippet</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="snippet-content" className="block text-xs font-medium text-[#848E9C] mb-1.5">
            Script Text (Hindi, English, or Hinglish)
          </label>
          <textarea
            id="snippet-content"
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste your reusable intro, CTA, or outro..."
            className="w-full rounded-xl bg-[#0B0E11] border border-[#2B3139] px-3.5 py-2.5 text-sm text-white placeholder-[#5E6673] focus:outline-none focus:border-[#F0B90B]"
          />
        </div>

        {errorMsg && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] disabled:opacity-50 text-[#0B0E11] font-bold px-5 py-2.5 text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Snippet'}</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 rounded-2xl bg-[#181A20] border border-[#2B3139] animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-8 text-center text-sm text-[#848E9C]">
          No snippets found in this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-[#848E9C] mt-0.5 tabular-nums">
                      {item.category} · {item.content.length} chars
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="p-2 rounded-lg text-[#848E9C] hover:text-red-400 hover:bg-[#0B0E11] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="mt-3 text-sm text-[#EAECEF] leading-relaxed whitespace-pre-line">
                  {item.content}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onInsertSnippet(item.content)}
                className="w-full rounded-xl bg-[#0B0E11] hover:border-[#F0B90B] text-[#F0B90B] border border-[#2B3139] font-semibold py-2 text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span>Insert into Script</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
