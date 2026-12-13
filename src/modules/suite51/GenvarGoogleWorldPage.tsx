import React, { useState } from 'react';
import {
  Bookmark,
  Bot,
  Clock,
  ExternalLink,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Mic,
  Newspaper,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ModuleId } from '../../types/ecosystem.ts';

interface SearchTab {
  id: string;
  title: string;
  query: string;
  searchType: 'web' | 'images' | 'videos' | 'news';
  isPrivate: boolean;
  result: SearchResponse | null;
}

interface SearchResponse {
  query: string;
  searchType: string;
  ecosystemHits: Array<{
    id: number;
    moduleSlug: string;
    title: string;
    subtitle: string;
    summary: string;
    sourceUrl: string;
    category: string;
  }>;
  megaHits: Array<{
    id: number;
    moduleSlug: string;
    title: string;
    subtitle: string;
    description: string;
    category: string;
  }>;
  webResults: Array<{
    title: string;
    snippet: string;
    url: string;
    source: string;
    imageUrl?: string;
  }>;
  aiSummary: string;
  groundedLinks: Array<{ title: string; uri: string }>;
  aiProvider: string;
  transparencyNote: string;
  searchedAt: string;
}

export const GenvarGoogleWorldPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const { firebaseUser } = useAuth();
  const [tabs, setTabs] = useState<SearchTab[]>(() => {
    let initialQuery = '';
    if (typeof window !== 'undefined') {
      try {
        initialQuery = window.sessionStorage.getItem('genvar_url_world_handoff') || '';
        if (initialQuery) window.sessionStorage.removeItem('genvar_url_world_handoff');
      } catch {
        // ignore storage errors
      }
    }
    return [
      {
        id: 'tab-1',
        title: 'Tab 1 — Pencarian Dunia',
        query: initialQuery,
        searchType: 'web',
        isPrivate: false,
        result: null,
      },
    ];
  });
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [searching, setSearching] = useState(false);
  const [includeAi, setIncludeAi] = useState(true);
  const [searchError, setSearchError] = useState('');
  const [listeningVoice, setListeningVoice] = useState(false);

  // AI Research Assistant
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiProviderLabel, setAiProviderLabel] = useState('');
  const [askingAi, setAskingAi] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const updateActiveTab = (patch: Partial<SearchTab>) => {
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, ...patch } : t)));
  };

  const addNewTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      {
        id,
        title: `Tab ${prev.length + 1}`,
        query: '',
        searchType: 'web',
        isPrivate: false,
        result: null,
      },
    ]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length <= 1) return;
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id && remaining[0]) {
      setActiveTabId(remaining[0].id);
    }
  };

  const executeSearch = async (reloadModule: () => Promise<void>, overrideQuery?: string) => {
    const q = (overrideQuery ?? activeTab.query).trim();
    if (q.length < 2) {
      setSearchError('Masukkan minimal 2 karakter kata kunci pencarian.');
      return;
    }
    setSearching(true);
    setSearchError('');
    try {
      const res = await megaApiFetch<SearchResponse>('/api/suite51/search', {
        method: 'POST',
        body: JSON.stringify({
          query: q,
          searchType: activeTab.searchType,
          isPrivateMode: activeTab.isPrivate,
          includeAi,
        }),
      });
      updateActiveTab({ query: q, title: q.slice(0, 26), result: res });
      if (firebaseUser && !activeTab.isPrivate) {
        await reloadModule();
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Gagal menjalankan pencarian.');
    } finally {
      setSearching(false);
    }
  };

  const startVoiceSearch = (reloadModule: () => Promise<void>) => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSearchError('Browser ini belum mendukung Web Speech Voice Recognition.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'id-ID';
    setListeningVoice(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        updateActiveTab({ query: transcript });
        executeSearch(reloadModule, transcript);
      }
    };
    rec.onerror = () => {
      setListeningVoice(false);
      setSearchError('Tidak dapat menangkap suara mikrofon.');
    };
    rec.onend = () => setListeningVoice(false);
    rec.start();
  };

  const handleAddBookmark = async (title: string, url: string, reload: () => Promise<void>) => {
    if (!firebaseUser) {
      setSearchError('Login terlebih dahulu untuk menyimpan bookmark ke akun Anda.');
      return;
    }
    try {
      await megaApiFetch('/api/suite51/browser-state', {
        method: 'POST',
        body: JSON.stringify({
          stateKind: 'bookmark',
          title,
          url,
          query: title,
          searchType: 'web',
        }),
      });
      await reload();
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Gagal menyimpan bookmark.');
    }
  };

  const handleDeleteBrowserState = async (id: number, reload: () => Promise<void>) => {
    try {
      await megaApiFetch(`/api/suite51/browser-state/${id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setSearchError('Login terlebih dahulu untuk menggunakan Asisten AI Riset.');
      return;
    }
    if (!aiQuestion.trim()) return;
    setAskingAi(true);
    setSearchError('');
    try {
      const res = await megaApiFetch<{ text: string; providerLabel: string }>(
        '/api/suite51/ai-assist',
        {
          method: 'POST',
          body: JSON.stringify({
            prompt: aiQuestion,
            mode: 'search_assistant',
            moduleSlug: 'genvar_google_world',
          }),
        }
      );
      setAiAnswer(res.text);
      setAiProviderLabel(res.providerLabel);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Asisten AI belum merespons.');
    } finally {
      setAskingAi(false);
    }
  };

  return (
    <SuiteModuleShell
      moduleSlug="genvar_google_world"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[{ id: 'ai_assistant', label: 'Asisten Pencarian AI' }]}
      renderWorkspace={({ data, reload, activeExtraTab, openDetail }) => {
        const bookmarks = data.browserState.filter((b) => b.stateKind === 'bookmark');
        const histories = data.browserState.filter((b) => b.stateKind === 'history');

        if (activeExtraTab === 'ai_assistant') {
          return (
            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Bot className="w-5 h-5 text-cyan-400" />
                    GENVAR AI Search Assistant
                  </h2>
                  <p className="text-xs text-slate-400">
                    Tanya riset informasi, rangkuman topik, dan panduan sumber resmi.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-300">
                  {data.aiStatus.openaiConfigured
                    ? 'OpenAI API Terhubung'
                    : data.aiStatus.geminiConfigured
                    ? 'Gemini Server Aktif (OpenAI Key belum disetel)'
                    : 'AI BELUM TERHUBUNG'}
                </span>
              </div>

              <form onSubmit={handleAskAi} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Contoh: Jelaskan sejarah perkembangan teknologi satelit Indonesia..."
                  className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-4 py-2.5 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={askingAi}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {askingAi ? 'Mencari Jawaban...' : 'Tanya AI'}
                </button>
              </form>

              {aiAnswer && (
                <div className="rounded-xl border border-cyan-700/50 bg-[#071224] p-4 space-y-2">
                  <p className="text-[11px] text-cyan-300 font-semibold">{aiProviderLabel}</p>
                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">{aiAnswer}</p>
                </div>
              )}
            </section>
          );
        }

        return (
          <div className="space-y-5">
            {/* Multi-Tab Browser Shell */}
            <section className="rounded-2xl border border-slate-700/80 bg-[#0B1A33] overflow-hidden shadow-xl">
              {/* Browser Tabs Bar */}
              <div className="flex items-center gap-1.5 bg-[#071224] px-3 pt-2.5 pb-2 border-b border-slate-800 overflow-x-auto">
                {tabs.map((t) => {
                  const active = t.id === activeTab.id;
                  return (
                    <div
                      key={t.id}
                      className={`inline-flex items-center gap-2 rounded-t-xl px-3 py-1.5 text-xs font-semibold border whitespace-nowrap ${
                        active
                          ? 'bg-[#0B1A33] border-slate-700 text-white'
                          : 'bg-slate-900/50 border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <button
                        onClick={() => setActiveTabId(t.id)}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {t.isPrivate ? (
                          <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Globe className="w-3.5 h-3.5 text-cyan-400" />
                        )}
                        <span className="max-w-[140px] truncate">{t.title}</span>
                      </button>
                      {tabs.length > 1 && (
                        <button
                          onClick={() => closeTab(t.id)}
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Tutup Tab"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  onClick={addNewTab}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-blue-700 px-2.5 py-1.5 text-xs font-bold text-slate-200 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tab Baru
                </button>
              </div>

              {/* Search Bar & Modes */}
              <div className="p-4 sm:p-5 space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeSearch(reload);
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={activeTab.query}
                      onChange={(e) => updateActiveTab({ query: e.target.value })}
                      placeholder="Ketik kata kunci pencarian web, gambar, berita, atau portal PT GENVAR WORLD..."
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-10 py-3 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => startVoiceSearch(reload)}
                      title="Voice Search (Pencarian Suara)"
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg cursor-pointer ${
                        listeningVoice ? 'bg-rose-600 text-white animate-pulse' : 'text-slate-400 hover:text-cyan-300'
                      }`}
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3 text-xs font-extrabold text-white whitespace-nowrap cursor-pointer shadow"
                  >
                    {searching ? 'Mencari...' : 'Cari Sekarang'}
                  </button>
                </form>

                {/* Type Selectors & Private Mode */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'web', label: 'Semua & Web', icon: Globe },
                        { id: 'images', label: 'Gambar (Wikimedia)', icon: ImageIcon },
                        { id: 'videos', label: 'Video & Media', icon: Video },
                        { id: 'news', label: 'Berita & Info', icon: Newspaper },
                      ] as const
                    ).map((mode) => {
                      const Icon = mode.icon;
                      const active = activeTab.searchType === mode.id;
                      return (
                        <button
                          key={mode.id}
                          onClick={() => updateActiveTab({ searchType: mode.id })}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeAi}
                        onChange={(e) => setIncludeAi(e.target.checked)}
                      />
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                      Ringkasan AI Grounding
                    </label>
                    <button
                      type="button"
                      onClick={() => updateActiveTab({ isPrivate: !activeTab.isPrivate })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        activeTab.isPrivate
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-900 border border-slate-700 text-slate-300'
                      }`}
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      {activeTab.isPrivate ? 'Mode Privat AKTIF' : 'Mode Normal'}
                    </button>
                  </div>
                </div>

                {searchError && (
                  <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800 rounded-lg px-3 py-2">
                    {searchError}
                  </p>
                )}
              </div>
            </section>

            {/* Search Results Area */}
            {activeTab.result && (
              <section className="space-y-4">
                <div className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>{activeTab.result.transparencyNote}</span>
                  <span className="font-mono-tabular text-cyan-400">
                    {new Date(activeTab.result.searchedAt).toLocaleTimeString('id-ID')}
                  </span>
                </div>

                {/* AI Summary & Grounded Sources */}
                {activeTab.result.aiSummary && (
                  <div className="rounded-2xl border border-cyan-700/50 bg-gradient-to-br from-blue-950/60 to-[#0B1A33] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        Ringkasan Cerdas ({activeTab.result.aiProvider})
                      </h3>
                    </div>
                    <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                      {activeTab.result.aiSummary}
                    </p>
                    {activeTab.result.groundedLinks.length > 0 && (
                      <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                        {activeTab.result.groundedLinks.map((lnk, idx) => (
                          <a
                            key={idx}
                            href={lnk.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-700/50 bg-[#071224] px-2.5 py-1 text-xs text-cyan-300 hover:text-white"
                          >
                            {lnk.title}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Web / Media Results */}
                {activeTab.result.webResults.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Hasil Web & Media Terbuka ({activeTab.result.webResults.length})
                    </h3>
                    <div
                      className={
                        activeTab.searchType === 'images'
                          ? 'grid grid-cols-2 md:grid-cols-4 gap-3'
                          : 'space-y-2.5'
                      }
                    >
                      {activeTab.result.webResults.map((r, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-2"
                        >
                          {r.imageUrl && (
                            <img
                              src={r.imageUrl}
                              alt={r.title}
                              className="w-full h-36 rounded-lg object-cover border border-slate-800"
                            />
                          )}
                          <div className="space-y-1">
                            <p className="text-[11px] text-emerald-400 font-semibold">{r.source}</p>
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-bold text-blue-300 hover:underline inline-flex items-center gap-1.5"
                            >
                              {r.title}
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                            <p className="text-xs text-slate-300 line-clamp-3">{r.snippet}</p>
                          </div>
                          <div className="flex justify-end">
                            <button
                              onClick={() => handleAddBookmark(r.title, r.url, reload)}
                              className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
                            >
                              <Bookmark className="w-3 h-3" />
                              Bookmark
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Internal Ecosystem Matches */}
                {(activeTab.result.ecosystemHits.length > 0 || activeTab.result.megaHits.length > 0) && (
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-bold text-white">Hasil Terintegrasi di PT GENVAR WORLD</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeTab.result.ecosystemHits.map((hit) => (
                        <div
                          key={`suite-${hit.id}`}
                          className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3.5 space-y-1"
                        >
                          <p className="text-[11px] text-cyan-400 font-semibold">
                            {hit.moduleSlug} • {hit.category}
                          </p>
                          <p className="text-sm font-bold text-white">{hit.title}</p>
                          <p className="text-xs text-slate-300 line-clamp-2">{hit.summary}</p>
                        </div>
                      ))}
                      {activeTab.result.megaHits.map((hit) => (
                        <div
                          key={`mega-${hit.id}`}
                          className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3.5 space-y-1"
                        >
                          <p className="text-[11px] text-emerald-400 font-semibold">
                            {hit.moduleSlug} • {hit.category}
                          </p>
                          <p className="text-sm font-bold text-white">{hit.title}</p>
                          <p className="text-xs text-slate-300 line-clamp-2">{hit.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Website Discovery + Bookmarks & Search History */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  Website Discovery & Portal Terkurasi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="text-[11px] text-cyan-400 font-semibold">{item.category}</p>
                        <button
                          onClick={() => openDetail(item)}
                          className="text-left text-xs font-bold text-white hover:text-cyan-300 mt-0.5 cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">{item.summary}</p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        {item.sourceUrl && (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline inline-flex items-center gap-1"
                          >
                            Kunjungi Situs <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          onClick={() => handleAddBookmark(item.title, item.sourceUrl, reload)}
                          className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          + Bookmark
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-emerald-400" />
                    Bookmark Saya ({bookmarks.length})
                  </h3>
                  {bookmarks.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Belum ada bookmark tersimpan. Simpan situs hasil pencarian ke sini.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {bookmarks.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-lg border border-slate-800 bg-[#071224] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <a
                            href={b.url || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-cyan-300 hover:underline truncate"
                          >
                            {b.title}
                          </a>
                          <button
                            onClick={() => handleDeleteBrowserState(b.id, reload)}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-400" />
                    Riwayat Pencarian ({histories.length})
                  </h3>
                  {histories.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Riwayat tersimpan saat Mode Normal (Mode Privat tidak mencatat riwayat).
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {histories.map((h) => (
                        <div
                          key={h.id}
                          className="rounded-lg border border-slate-800 bg-[#071224] px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            onClick={() => {
                              updateActiveTab({ query: h.query });
                              executeSearch(reload, h.query);
                            }}
                            className="text-slate-200 hover:text-cyan-300 truncate text-left cursor-pointer"
                          >
                            {h.query} <span className="text-slate-500">({h.searchType})</span>
                          </button>
                          <button
                            onClick={() => handleDeleteBrowserState(h.id, reload)}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        );
      }}
    />
  );
};
