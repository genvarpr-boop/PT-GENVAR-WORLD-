import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Bot,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Home,
  Lock,
  Monitor,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sun,
  Moon,
  Trash2,
  X,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenvarBookmarkItem,
  GenvarLinkItem,
  GenvarUrlUserPreference,
  ModuleId,
} from '../../types/ecosystem.ts';

interface BrowserTab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
}

interface InspectionResult {
  url: string;
  domain: string;
  protocol: string;
  safetyStatus: 'safe' | 'caution' | 'blocked';
  safetyNotes: string;
  detectedCategory: string;
  marketplaceInfo: {
    marketplace: string;
    countryOrigin: string;
    productSlugGuess: string;
    isMarketplaceUrl: boolean;
  };
  reachable: boolean;
  statusCode: number | null;
  title: string;
  description: string;
  iframeAllowed: boolean;
  frameHeaderReason: string;
}

interface UrlWorldBrowserProps {
  initialUrl?: string;
  preference: GenvarUrlUserPreference;
  searchEngines: Array<{ name: string; searchTemplate: string; enabled: boolean }>;
  bookmarks: GenvarBookmarkItem[];
  recommendedLinks: GenvarLinkItem[];
  isSignedIn: boolean;
  onBookmarkAdded: (bm: GenvarBookmarkItem) => void;
  onHistoryRecorded: () => void;
  onClearHistory: () => Promise<void>;
  onTogglePrivacy: () => Promise<void>;
  onSendToSmartShopping: (url: string) => void;
  onAskAi: (url: string) => void;
  onOpenQr: (url: string, title?: string) => void;
  onQueueDownload: (url: string, title: string) => void;
  onNavigateEcosystem: (id: ModuleId) => void;
  onToast: (msg: string) => void;
}

export const UrlWorldBrowser: React.FC<UrlWorldBrowserProps> = ({
  initialUrl,
  preference,
  searchEngines,
  bookmarks,
  recommendedLinks,
  isSignedIn,
  onBookmarkAdded,
  onHistoryRecorded,
  onClearHistory,
  onTogglePrivacy,
  onSendToSmartShopping,
  onAskAi,
  onOpenQr,
  onQueueDownload,
  onNavigateEcosystem,
  onToast,
}) => {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    {
      id: 'tab-1',
      title: preference.homepageTitle || 'GENVAR DISCOVER',
      url: initialUrl || 'genvar://discover',
      history: [initialUrl || 'genvar://discover'],
      historyIndex: 0,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [addressInput, setAddressInput] = useState(initialUrl || 'genvar://discover');
  const [selectedEngine, setSelectedEngine] = useState(preference.defaultSearchEngine || 'Google');
  const [desktopView, setDesktopView] = useState(preference.desktopMode || false);
  const [readerLight, setReaderLight] = useState(preference.themeMode === 'light');
  const [inspecting, setInspecting] = useState(false);
  const [inspection, setInspection] = useState<InspectionResult | null>(null);
  const [inspectError, setInspectError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  useEffect(() => {
    if (initialUrl && initialUrl.trim()) {
      navigateTab(initialUrl.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  const updateActiveTab = (updater: (t: BrowserTab) => BrowserTab) => {
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? updater(t) : t)));
  };

  const inspectAndLoadUrl = async (target: string, searchQuery = '') => {
    setInspectError('');
    if (target.startsWith('genvar://')) {
      setInspection(null);
      return;
    }
    setInspecting(true);
    try {
      const result = await megaApiFetch<InspectionResult>('/api/url-world/inspect', {
        method: 'POST',
        body: JSON.stringify({ url: target }),
      });
      setInspection(result);
      updateActiveTab((t) => ({
        ...t,
        title: result.title || result.domain || t.title,
        url: result.url,
      }));
      setAddressInput(result.url);

      if (isSignedIn && !preference.privacyNoHistory) {
        megaApiFetch('/api/url-world/history', {
          method: 'POST',
          body: JSON.stringify({
            title: result.title || result.domain,
            url: result.url,
            searchQuery,
            searchEngine: selectedEngine,
            visitType: searchQuery ? 'search' : 'visit',
          }),
        })
          .then(() => onHistoryRecorded())
          .catch(() => {});
      }
    } catch (err) {
      setInspection(null);
      setInspectError(err instanceof Error ? err.message : 'Gagal memeriksa URL.');
    } finally {
      setInspecting(false);
    }
  };

  const navigateTab = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    let finalUrl = trimmed;
    let searchQuery = '';
    const looksLikeDomainOrUrl =
      trimmed.startsWith('genvar://') ||
      /^https?:\/\//i.test(trimmed) ||
      (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$|\?)/i.test(trimmed) && !trimmed.includes(' '));

    if (!looksLikeDomainOrUrl) {
      searchQuery = trimmed;
      const engine =
        searchEngines.find((e) => e.name === selectedEngine) ||
        searchEngines[0] || {
          name: 'Google',
          searchTemplate: 'https://www.google.com/search?q={query}',
        };
      if (engine.searchTemplate.startsWith('genvar://')) {
        finalUrl = `genvar://discover?q=${encodeURIComponent(trimmed)}`;
      } else {
        finalUrl = engine.searchTemplate.replace('{query}', encodeURIComponent(trimmed));
      }
    } else if (!trimmed.startsWith('genvar://') && !/^https?:\/\//i.test(trimmed)) {
      finalUrl = `https://${trimmed}`;
    }

    updateActiveTab((t) => {
      const sliced = t.history.slice(0, t.historyIndex + 1);
      const nextHistory = [...sliced, finalUrl];
      return {
        ...t,
        url: finalUrl,
        title: finalUrl.startsWith('genvar://') ? 'GENVAR DISCOVER' : finalUrl,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
      };
    });
    setAddressInput(finalUrl);
    inspectAndLoadUrl(finalUrl, searchQuery);
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const prevUrl = activeTab.history[nextIdx];
    updateActiveTab((t) => ({ ...t, historyIndex: nextIdx, url: prevUrl }));
    setAddressInput(prevUrl);
    inspectAndLoadUrl(prevUrl);
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    updateActiveTab((t) => ({ ...t, historyIndex: nextIdx, url: nextUrl }));
    setAddressInput(nextUrl);
    inspectAndLoadUrl(nextUrl);
  };

  const handleAddTab = () => {
    const id = `tab-${Date.now()}`;
    const newTab: BrowserTab = {
      id,
      title: 'Tab Baru',
      url: 'genvar://discover',
      history: ['genvar://discover'],
      historyIndex: 0,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(id);
    setAddressInput('genvar://discover');
    setInspection(null);
    setInspectError('');
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length === 1) {
      navigateTab('genvar://discover');
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) {
      const next = remaining[Math.max(0, idx - 1)];
      setActiveTabId(next.id);
      setAddressInput(next.url);
      inspectAndLoadUrl(next.url);
    }
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        setAddressInput(clip.trim());
        navigateTab(clip.trim());
        onToast('URL dari clipboard ditempel & diperiksa.');
      } else {
        onToast('Clipboard kosong. Tempel URL langsung pada kotak alamat.');
      }
    } catch {
      onToast('Izin clipboard browser dibatasi — tekan Ctrl+V pada kotak alamat.');
    }
  };

  const handleCopy = async () => {
    const val = activeTab.url.startsWith('genvar://')
      ? preference.homepageUrl || 'https://genvar.world'
      : activeTab.url;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedUrl(true);
      onToast('Tautan aktif berhasil disalin ke clipboard.');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      onToast('Gagal menyalin otomatis. Gunakan salin manual dari kotak alamat.');
    }
  };

  const handleShare = async () => {
    const val = activeTab.url.startsWith('genvar://') ? 'https://genvar.world' : activeTab.url;
    if (navigator.share) {
      try {
        await navigator.share({ title: activeTab.title, url: val });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  const handleBookmarkCurrent = async () => {
    if (!isSignedIn) {
      onToast('Silakan masuk dengan akun Google PT GENVAR WORLD untuk menyimpan Bookmark.');
      return;
    }
    const targetUrl = activeTab.url.startsWith('genvar://')
      ? preference.homepageUrl || 'https://genvar.world'
      : activeTab.url;
    try {
      const res = await megaApiFetch<{ bookmark: GenvarBookmarkItem }>('/api/url-world/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          title: inspection?.title || activeTab.title || targetUrl,
          url: targetUrl,
          category: inspection?.detectedCategory || 'Website',
          folderName: 'Bookmark Browser',
          isHomepageShortcut: false,
        }),
      });
      onBookmarkAdded(res.bookmark);
      onToast('Halaman ditambahkan ke Bookmark!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan bookmark.');
    }
  };

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const discoverSearchFilter = activeTab.url.startsWith('genvar://discover?q=')
    ? decodeURIComponent(activeTab.url.split('?q=')[1] || '').toLowerCase()
    : '';

  return (
    <div className="rounded-3xl border border-blue-500/30 bg-[#081326] shadow-2xl overflow-hidden">
      {/* Multi-Tab Strip */}
      <div className="flex items-center gap-1.5 px-3 pt-3 pb-2 bg-[#050D1A] border-b border-slate-800 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => {
                setActiveTabId(tab.id);
                setAddressInput(tab.url);
                inspectAndLoadUrl(tab.url);
              }}
              className={`group flex items-center gap-2 px-3 py-2 rounded-t-xl text-xs font-semibold cursor-pointer min-w-[140px] max-w-[220px] transition-colors ${
                isActive
                  ? 'bg-[#0D1E3A] text-white border-t-2 border-emerald-400'
                  : 'bg-slate-900/60 text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate flex-1">{tab.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseTab(tab.id);
                }}
                className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                title="Tutup Tab"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
        <button
          onClick={handleAddTab}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/40 text-blue-300 text-xs font-bold cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Tab Baru
        </button>
      </div>

      {/* Main Browser Toolbar */}
      <div className="p-3 bg-[#0B1A33] border-b border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              onClick={handleBack}
              disabled={activeTab.historyIndex <= 0}
              className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-200 disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
              title="Mundur"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleForward}
              disabled={activeTab.historyIndex >= activeTab.history.length - 1}
              className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-200 disabled:opacity-40 hover:bg-slate-800 cursor-pointer"
              title="Maju"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => inspectAndLoadUrl(activeTab.url)}
              className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
              title="Segarkan"
            >
              <RefreshCw className={`w-4 h-4 ${inspecting ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
            <button
              onClick={() => navigateTab('genvar://discover')}
              className="p-2 rounded-xl bg-slate-900/90 border border-slate-700 text-emerald-300 hover:bg-slate-800 cursor-pointer"
              title={`Beranda (${preference.homepageTitle})`}
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <select
            value={selectedEngine}
            onChange={(e) => setSelectedEngine(e.target.value)}
            className="rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-2 text-xs font-semibold text-sky-300 focus:outline-none focus:border-blue-500"
            title="Pilih Mesin Pencari"
          >
            {searchEngines
              .filter((e) => e.enabled !== false)
              .map((eng) => (
                <option key={eng.name} value={eng.name}>
                  {eng.name}
                </option>
              ))}
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateTab(addressInput);
            }}
            className="flex-1 min-w-[230px] flex items-center gap-1.5 rounded-xl bg-slate-950 border border-blue-500/40 px-3 py-1.5"
          >
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Ketik kata kunci pencarian atau tempel URL (https://...) lalu Enter"
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-gradient-to-r from-blue-600 to-emerald-600 text-xs font-bold text-white hover:opacity-95 cursor-pointer shrink-0"
            >
              Buka
            </button>
          </form>

          {/* Action cluster */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handlePaste}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-emerald-400 text-xs font-bold text-emerald-300 cursor-pointer"
              title="Tempel URL dari Clipboard"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Tempel</span>
            </button>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-blue-400 text-xs font-bold text-blue-300 cursor-pointer"
              title="Salin URL Aktif"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">Salin</span>
            </button>
            <button
              onClick={handleBookmarkCurrent}
              className={`p-2 rounded-xl border cursor-pointer ${
                isBookmarked
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-amber-300'
              }`}
              title="Simpan Bookmark"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              onClick={handleShare}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              title="Bagikan Tautan"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                onOpenQr(
                  activeTab.url.startsWith('genvar://') ? 'https://genvar.world' : activeTab.url,
                  activeTab.title
                )
              }
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-emerald-300 hover:bg-slate-800 cursor-pointer"
              title="Buat QR Code Tautan Ini"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Secondary Mode Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setDesktopView((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer ${
                desktopView
                  ? 'bg-blue-600/20 border-blue-400 text-blue-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {desktopView ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              Mode: {desktopView ? 'Desktop View' : 'Mobile View'}
            </button>
            <button
              onClick={() => setReaderLight((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
            >
              {readerLight ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-sky-400" />}
              Kanvas: {readerLight ? 'Terang' : 'Gelap'}
            </button>
            <button
              onClick={onTogglePrivacy}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer ${
                preference.privacyNoHistory
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Privasi: {preference.privacyNoHistory ? 'Aktif (Tanpa Riwayat)' : 'Standar'}
            </button>
            <button
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 hover:border-rose-400 text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Riwayat & Cache
            </button>
          </div>

          {!activeTab.url.startsWith('genvar://') && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onSendToSmartShopping(activeTab.url)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" /> Cek di Smart Shopping
              </button>
              <button
                onClick={() => onAskAi(activeTab.url)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" /> Tanya GENVAR AI
              </button>
              <button
                onClick={() => onQueueDownload(activeTab.url, activeTab.title)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Simpan ke Download Center
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Browser Viewport Area */}
      <div
        className={`p-4 sm:p-6 min-h-[460px] transition-colors ${
          readerLight ? 'bg-slate-100 text-slate-900' : 'bg-[#061021] text-slate-100'
        }`}
      >
        {activeTab.url.startsWith('genvar://') ? (
          <div className="space-y-6">
            {/* Internal Discover Homepage */}
            <div className="rounded-2xl bg-gradient-to-br from-blue-900/90 via-[#0B1A33] to-emerald-900/70 border border-blue-400/30 p-6 text-white shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-300">
                    GENVAR DISCOVER START PAGE
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black mt-2">{preference.homepageTitle || 'GENVAR DISCOVER'}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1">
                    Cari informasi global, tempel URL marketplace, atau lompat ke seluruh modul ekosistem PT GENVAR WORLD.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onNavigateEcosystem('genvar_app_world')}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka GENVAR APP WORLD
                  </button>
                  <button
                    onClick={() => onNavigateEcosystem('genvar_gaming')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka GENVAR GAME WORLD
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigateTab(addressInput.startsWith('genvar://') ? '' : addressInput);
                }}
                className="mt-4 flex flex-col sm:flex-row gap-2"
              >
                <div className="flex-1 flex items-center gap-2 rounded-xl bg-slate-950/90 border border-blue-400/40 px-4 py-2.5">
                  <Search className="w-4 h-4 text-emerald-400" />
                  <input
                    type="text"
                    value={addressInput.startsWith('genvar://') ? '' : addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder={`Cari di ${selectedEngine} atau ketik alamat situs...`}
                    className="w-full bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 font-extrabold text-sm text-white hover:opacity-95 cursor-pointer"
                >
                  Cari Global
                </button>
              </form>
            </div>

            {/* Homepage Shortcuts from Bookmarks */}
            {bookmarks.some((b) => b.isHomepageShortcut) && (
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-2.5">
                  Pintasan Beranda Anda
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                  {bookmarks
                    .filter((b) => b.isHomepageShortcut)
                    .map((bm) => (
                      <button
                        key={bm.id}
                        onClick={() => navigateTab(bm.url)}
                        className="text-left p-3 rounded-xl border border-blue-500/30 bg-[#0B1A33] text-white hover:border-emerald-400 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-bold truncate">{bm.title}</div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">{bm.url}</div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Recommended Sites & Discover Search Match */}
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-blue-400 mb-3">
                {discoverSearchFilter
                  ? `Hasil Pencarian GENVAR Discover untuk "${discoverSearchFilter}"`
                  : 'Portal Terverifikasi & Rekomendasi Dunia'}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recommendedLinks
                  .filter(
                    (item) =>
                      !discoverSearchFilter ||
                      item.title.toLowerCase().includes(discoverSearchFilter) ||
                      item.category.toLowerCase().includes(discoverSearchFilter) ||
                      item.description.toLowerCase().includes(discoverSearchFilter) ||
                      item.url.toLowerCase().includes(discoverSearchFilter)
                  )
                  .slice(0, 12)
                  .map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border transition-colors ${
                        readerLight
                          ? 'bg-white border-slate-200 hover:border-blue-500'
                          : 'bg-[#0B1A33]/90 border-slate-800 hover:border-blue-500/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0"
                            style={{ backgroundColor: item.faviconColor || '#2563EB' }}
                          >
                            {item.faviconInitials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">{item.title}</div>
                            <div className="text-[11px] text-emerald-500 font-semibold">{item.category}</div>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] opacity-80 mt-2 line-clamp-2">{item.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.ecosystemModuleId ? (
                          <button
                            onClick={() => onNavigateEcosystem(item.ecosystemModuleId as ModuleId)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Buka Modul
                          </button>
                        ) : (
                          <button
                            onClick={() => navigateTab(item.url)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Pratinjau Browser
                          </button>
                        )}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-semibold"
                        >
                          <ExternalLink className="w-3 h-3" /> Eksternal
                        </a>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ) : inspectError ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-6 text-rose-100 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 text-rose-400" />
              URL Diblokir atau Tidak Dapat Diperiksa
            </div>
            <p className="text-xs text-rose-200">{inspectError}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Safety & Metadata Strip */}
            {inspection && (
              <div
                className={`rounded-2xl border p-4 ${
                  inspection.safetyStatus === 'safe'
                    ? 'border-emerald-500/40 bg-emerald-950/25'
                    : 'border-amber-500/40 bg-amber-950/25'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                          inspection.safetyStatus === 'safe'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {inspection.safetyStatus === 'safe' ? (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        {inspection.safetyStatus === 'safe' ? 'TAUTAN AMAN (HTTPS)' : 'PERLU KEWASPADAAN'}
                      </span>
                      <span className="text-xs font-bold text-sky-300">{inspection.detectedCategory}</span>
                      {inspection.statusCode && (
                        <span className="text-[11px] text-slate-400">HTTP {inspection.statusCode}</span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold">
                      {inspection.title || inspection.domain}
                    </h3>
                    <p className="text-xs opacity-80">{inspection.description || inspection.safetyNotes}</p>
                  </div>
                  <a
                    href={inspection.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 text-xs font-extrabold text-white shadow-lg"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Buka di Browser Eksternal
                  </a>
                </div>
              </div>
            )}

            {/* Honest Iframe Preview or External Fallback */}
            {inspecting ? (
              <div className="h-[380px] rounded-2xl border border-slate-800 bg-slate-900/70 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
                <p className="text-xs font-semibold text-slate-300">
                  Memeriksa keamanan tautan, metadata halaman & kebijakan frame server tujuan...
                </p>
              </div>
            ) : inspection && !inspection.iframeAllowed ? (
              <div className="rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-6 sm:p-8 text-center space-y-4">
                <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
                <h4 className="text-base font-extrabold text-white">
                  Pratinjau Frame Internal Dibatasi oleh Server Tujuan
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto">
                  {inspection.frameHeaderReason} Demi menjaga keamanan dan kepatuhan standar web modern,
                  GENVAR URL WORLD tidak memaksa bypass proteksi keamanan situs tujuan.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={inspection.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs sm:text-sm font-extrabold text-white shadow-lg"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Buka di Browser Eksternal
                  </a>
                  {inspection.marketplaceInfo.isMarketplaceUrl && (
                    <button
                      onClick={() => onSendToSmartShopping(inspection.url)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-xs sm:text-sm font-extrabold text-white cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Analisis di Smart Shopping ({inspection.marketplaceInfo.marketplace})
                    </button>
                  )}
                  <button
                    onClick={() => onAskAi(inspection.url)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-blue-200 cursor-pointer"
                  >
                    <Bot className="w-4 h-4" />
                    Jelaskan Tautan via GENVAR AI
                  </button>
                </div>
              </div>
            ) : inspection ? (
              <div className="flex justify-center">
                <div
                  className={`rounded-2xl border border-slate-700 bg-white overflow-hidden transition-all ${
                    desktopView ? 'w-full' : 'w-full max-w-[420px]'
                  }`}
                >
                  <iframe
                    src={inspection.url}
                    title={inspection.title || inspection.domain}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full h-[460px] bg-white"
                  />
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
