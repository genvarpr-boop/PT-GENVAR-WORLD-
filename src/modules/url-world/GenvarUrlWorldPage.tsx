import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Bot,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  Globe,
  History,
  Languages,
  Link2,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Mascot3DStage } from '../../components/Mascot3DStage.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenvarBookmarkItem,
  GenvarBrowserHistoryItem,
  GenvarCreatorLinkPage,
  GenvarDownloadItem,
  GenvarLinkFolder,
  GenvarLinkItem,
  GenvarPriceComparisonItem,
  GenvarUrlAdminConfig,
  GenvarUrlUserPreference,
  ModuleId,
} from '../../types/ecosystem.ts';
import { UrlWorldBrowser } from './UrlWorldBrowser.tsx';
import { UrlWorldShoppingAndVision } from './UrlWorldShoppingAndVision.tsx';
import {
  formatTimezoneClock,
  formatWorldCurrency,
  GenvarUrlWorldLogo,
  QrCodeModal,
  URL_WORLD_CATEGORIES_17,
  URL_WORLD_PRIMARY_BUTTONS,
  type UrlWorldTabId,
} from './UrlWorldShared.tsx';

interface GenvarUrlWorldPageProps {
  onBackHome: () => void;
  onNavigateEcosystem: (id: ModuleId) => void;
}

interface BootstrapPayload {
  categories: string[];
  folders: GenvarLinkFolder[];
  links: GenvarLinkItem[];
  bookmarks: GenvarBookmarkItem[];
  history: GenvarBrowserHistoryItem[];
  downloads: GenvarDownloadItem[];
  comparisons: GenvarPriceComparisonItem[];
  creatorPages: GenvarCreatorLinkPage[];
  preference: GenvarUrlUserPreference;
  adminSettings: GenvarUrlAdminConfig;
  fx: {
    base: string;
    date: string;
    rates: Record<string, number>;
    source: string;
    isLive: boolean;
  };
  isAdmin: boolean;
  aiStatus: { geminiConfigured: boolean };
}

export const GenvarUrlWorldPage: React.FC<GenvarUrlWorldPageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { firebaseUser, dbUser, isAdmin, signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [activeTab, setActiveTab] = useState<UrlWorldTabId>('browser');
  const [showMascot3D, setShowMascot3D] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [clockText, setClockText] = useState('');

  // Cross-tab handoffs
  const [browserInitialUrl, setBrowserInitialUrl] = useState('');
  const [shoppingInitialInput, setShoppingInitialInput] = useState('');
  const [qrTarget, setQrTarget] = useState<{ text: string; title?: string } | null>(null);

  // Paste URL Quick Panel
  const [pasteInput, setPasteInput] = useState('');
  const [pasteResult, setPasteResult] = useState<{
    url: string;
    domain: string;
    safetyStatus: string;
    safetyNotes: string;
    detectedCategory: string;
    title: string;
    marketplaceInfo: { marketplace: string; isMarketplaceUrl: boolean };
  } | null>(null);
  const [pasteLoading, setPasteLoading] = useState(false);

  // Link Center state
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [selectedFolderId, setSelectedFolderId] = useState<number | 'ALL'>('ALL');
  const [linkSearch, setLinkSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkCategory, setNewLinkCategory] = useState('Website');
  const [newLinkDesc, setNewLinkDesc] = useState('');

  // Global Language & FX Converter state
  const [fxAmount, setFxAmount] = useState('100');
  const [fxFrom, setFxFrom] = useState('USD');
  const [fxTo, setFxTo] = useState('IDR');
  const [translateInput, setTranslateInput] = useState('');
  const [translateTargetLang, setTranslateTargetLang] = useState('English');
  const [translateOutput, setTranslateOutput] = useState('');
  const [translating, setTranslating] = useState(false);

  // Global Search state
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalCountryFilter, setGlobalCountryFilter] = useState('ALL');

  // Download Center form
  const [dlName, setDlName] = useState('');
  const [dlUrl, setDlUrl] = useState('');
  const [dlType, setDlType] = useState('PDF');

  // AI Link Assistant state
  const [aiAction, setAiAction] = useState('explain_link');
  const [aiUrl, setAiUrl] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Creator Link Builder state
  const [creatorTitle, setCreatorTitle] = useState('');
  const [creatorSlug, setCreatorSlug] = useState('');
  const [creatorDesc, setCreatorDesc] = useState('');
  const [creatorColor, setCreatorColor] = useState('#2563EB');
  const [creatorLinksDraft, setCreatorLinksDraft] = useState<Array<{ title: string; url: string }>>([
    { title: 'Website Resmi PT GENVAR WORLD', url: 'https://genvar.world' },
  ]);
  const [previewCreatorSlug, setPreviewCreatorSlug] = useState<string>('');
  const [publicCreatorData, setPublicCreatorData] = useState<GenvarCreatorLinkPage | null>(null);

  // Report & Admin state
  const [reportUrl, setReportUrl] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [adminRecTitle, setAdminRecTitle] = useState('');
  const [adminRecUrl, setAdminRecUrl] = useState('');
  const [adminRecCategory, setAdminRecCategory] = useState('Website');
  const [adminAnnouncement, setAdminAnnouncement] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 3600);
  };

  const loadBootstrap = async () => {
    try {
      const res = await megaApiFetch<BootstrapPayload>('/api/url-world/bootstrap');
      setData(res);
      setAdminAnnouncement(res.adminSettings?.announcements || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat GENVAR URL WORLD');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  useEffect(() => {
    const tz = data?.preference?.timezone || 'Asia/Jakarta';
    setClockText(formatTimezoneClock(tz));
    const timer = setInterval(() => {
      setClockText(formatTimezoneClock(tz));
    }, 1000);
    return () => clearInterval(timer);
  }, [data?.preference?.timezone]);

  const pref = data?.preference || {
    id: 0,
    userId: 0,
    countryCode: 'ID',
    languageCode: 'id',
    currencyCode: 'IDR',
    timezone: 'Asia/Jakarta',
    defaultSearchEngine: 'Google',
    themeMode: 'dark' as const,
    desktopMode: false,
    privacyNoHistory: false,
    homepageTitle: 'GENVAR DISCOVER',
    homepageUrl: 'https://genvar.world',
    updatedAt: '',
  };

  const fxRates = data?.fx?.rates || { USD: 1, IDR: 15850 };

  const savePreferencePatch = async (patch: Partial<GenvarUrlUserPreference>) => {
    if (!firebaseUser) {
      showToast('Masuk dengan akun Google PT GENVAR WORLD untuk menyimpan pengaturan.');
      return;
    }
    try {
      const next = { ...pref, ...patch };
      const res = await megaApiFetch<{ preference: GenvarUrlUserPreference }>(
        '/api/url-world/preferences',
        { method: 'PUT', body: JSON.stringify(next) }
      );
      setData((prev) => (prev ? { ...prev, preference: res.preference } : prev));
      showToast('Pengaturan tersimpan ke database!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    }
  };

  const handleNavClick = async (btnId: UrlWorldTabId) => {
    if (btnId === 'copy_link') {
      const val = browserInitialUrl || pref.homepageUrl || 'https://genvar.world';
      try {
        await navigator.clipboard.writeText(val);
        showToast(`Tautan disalin: ${val}`);
      } catch {
        showToast(`Tautan aktif: ${val}`);
      }
      return;
    }
    setActiveTab(btnId);
  };

  // Paste URL inspector handler
  const handleInspectPaste = async (targetRaw: string) => {
    const clean = targetRaw.trim();
    if (!clean) return;
    setPasteLoading(true);
    try {
      const res = await megaApiFetch<typeof pasteResult>('/api/url-world/inspect', {
        method: 'POST',
        body: JSON.stringify({ url: clean }),
      });
      setPasteResult(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'URL tidak valid.');
    } finally {
      setPasteLoading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return showToast('Silakan masuk terlebih dahulu.');
    if (!newFolderName.trim()) return;
    try {
      const res = await megaApiFetch<{ folder: GenvarLinkFolder }>('/api/url-world/folders', {
        method: 'POST',
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      setData((prev) => (prev ? { ...prev, folders: [...prev.folders, res.folder] } : prev));
      setNewFolderName('');
      showToast('Folder tautan dibuat!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat folder.');
    }
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return showToast('Silakan masuk untuk menyimpan tautan.');
    try {
      const res = await megaApiFetch<{ link: GenvarLinkItem }>('/api/url-world/links', {
        method: 'POST',
        body: JSON.stringify({
          title: newLinkTitle,
          url: newLinkUrl,
          category: newLinkCategory,
          folderId: selectedFolderId === 'ALL' ? null : selectedFolderId,
          description: newLinkDesc,
          isPublic: true,
        }),
      });
      setData((prev) => (prev ? { ...prev, links: [res.link, ...prev.links] } : prev));
      setNewLinkTitle('');
      setNewLinkUrl('');
      setNewLinkDesc('');
      showToast('Tautan & Short Link berhasil disimpan!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan tautan.');
    }
  };

  const handleCheckLinkReachability = async (id: number) => {
    try {
      const res = await megaApiFetch<{ link: GenvarLinkItem; inspection: { statusCode: number | null; reachable: boolean } }>(
        `/api/url-world/links/${id}/check`,
        { method: 'POST' }
      );
      setData((prev) =>
        prev
          ? { ...prev, links: prev.links.map((l) => (l.id === id ? res.link : l)) }
          : prev
      );
      showToast(
        res.inspection.reachable
          ? `Tautan aktif & dapat diakses (HTTP ${res.inspection.statusCode || 200}).`
          : 'Tautan tidak merespons saat pemeriksaan otomatis.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memeriksa tautan.');
    }
  };

  const handleDeleteLink = async (id: number) => {
    try {
      await megaApiFetch(`/api/url-world/links/${id}`, { method: 'DELETE' });
      setData((prev) => (prev ? { ...prev, links: prev.links.filter((l) => l.id !== id) } : prev));
      showToast('Tautan dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus tautan.');
    }
  };

  const handleQueueDownload = async (fileUrl: string, fileName: string, fileType = 'Dokumen', isUserCreated = false) => {
    if (!firebaseUser) return showToast('Masuk terlebih dahulu untuk mencatat ke Download Center.');
    try {
      const res = await megaApiFetch<{ download: GenvarDownloadItem }>('/api/url-world/downloads', {
        method: 'POST',
        body: JSON.stringify({
          fileName: fileName || 'berkas-genvar',
          fileUrl,
          fileType,
          fileSizeLabel: '1.2 MB',
          progressPct: 35,
          status: 'downloading',
          isUserCreated,
        }),
      });
      setData((prev) => (prev ? { ...prev, downloads: [res.download, ...prev.downloads] } : prev));
      showToast('Ditambahkan ke Download Center!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan unduhan.');
    }
  };

  const handleAdvanceOrToggleDownload = async (dl: GenvarDownloadItem) => {
    if (!firebaseUser) return showToast('Masuk untuk mengelola unduhan.');
    const nextStatus =
      dl.status === 'downloading'
        ? 'paused'
        : dl.status === 'paused'
        ? 'downloading'
        : 'completed';
    const nextProgress =
      nextStatus === 'downloading' ? Math.min(100, dl.progressPct + 35) : dl.progressPct;
    try {
      const res = await megaApiFetch<{ download: GenvarDownloadItem }>(
        `/api/url-world/downloads/${dl.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            progressPct: nextProgress,
            status: nextProgress >= 100 ? 'completed' : nextStatus,
          }),
        }
      );
      setData((prev) =>
        prev
          ? { ...prev, downloads: prev.downloads.map((d) => (d.id === dl.id ? res.download : d)) }
          : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status unduhan.');
    }
  };

  const handleRunAiAssistant = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!firebaseUser) return showToast('Masuk dengan akun Google PT GENVAR WORLD untuk memakai AI Link Assistant.');
    setAiLoading(true);
    try {
      const res = await megaApiFetch<{ reply: string }>('/api/url-world/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          action: aiAction,
          url: aiUrl,
          prompt: aiPrompt,
          targetLanguage: translateTargetLang,
        }),
      });
      setAiReply(res.reply);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memanggil AI Assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRunTranslate = async () => {
    if (!firebaseUser) return showToast('Masuk untuk memakai penerjemah AI.');
    if (!translateInput.trim()) return;
    setTranslating(true);
    try {
      const res = await megaApiFetch<{ reply: string }>('/api/url-world/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          action: 'translate',
          prompt: `Terjemahkan teks berikut secara akurat ke bahasa ${translateTargetLang}:\n\n${translateInput}`,
          targetLanguage: translateTargetLang,
        }),
      });
      setTranslateOutput(res.reply);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menerjemahkan teks.');
    } finally {
      setTranslating(false);
    }
  };

  const handleCreateCreatorPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return showToast('Masuk untuk membuat Creator Link.');
    try {
      const res = await megaApiFetch<{ creatorPage: GenvarCreatorLinkPage }>(
        '/api/url-world/creator-pages',
        {
          method: 'POST',
          body: JSON.stringify({
            title: creatorTitle,
            slug: creatorSlug,
            description: creatorDesc,
            themeColor: creatorColor,
            linksJson: creatorLinksDraft.filter((x) => x.url.trim()),
            isPublic: true,
          }),
        }
      );
      setData((prev) =>
        prev ? { ...prev, creatorPages: [res.creatorPage, ...prev.creatorPages] } : prev
      );
      setCreatorTitle('');
      setCreatorSlug('');
      setCreatorDesc('');
      showToast(`Creator Link /${res.creatorPage.slug} berhasil diterbitkan!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat halaman Creator Link.');
    }
  };

  const handleViewPublicCreator = async (slug: string) => {
    try {
      const res = await megaApiFetch<{ creatorPage: GenvarCreatorLinkPage }>(
        `/api/url-world/creator-pages/public/${encodeURIComponent(slug)}`
      );
      setPublicCreatorData(res.creatorPage);
      setPreviewCreatorSlug(slug);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Halaman kreator tidak ditemukan.');
    }
  };

  const filteredLinks = useMemo(() => {
    if (!data) return [];
    const q = linkSearch.trim().toLowerCase();
    return data.links.filter((l) => {
      if (selectedCategory !== 'SEMUA' && l.category !== selectedCategory) return false;
      if (selectedFolderId !== 'ALL' && l.folderId !== selectedFolderId) return false;
      if (q) {
        const hay = `${l.title} ${l.url} ${l.domain} ${l.category} ${l.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, selectedCategory, selectedFolderId, linkSearch]);

  const convertedFxResult = useMemo(() => {
    const amt = Number(fxAmount) || 0;
    const rateFrom = fxRates[fxFrom] || 1;
    const rateTo = fxRates[fxTo] || 1;
    const inUsd = amt / rateFrom;
    return inUsd * rateTo;
  }, [fxAmount, fxFrom, fxTo, fxRates]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#071224] flex flex-col items-center justify-center gap-4 text-white p-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 animate-spin" />
        <p className="text-sm font-bold text-sky-300">Memuat GENVAR URL WORLD — Global Internet & Smart Link Center...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#071224] text-slate-100 pb-16">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-emerald-400/50 bg-[#0B1A33] px-4 py-3 text-xs font-bold text-emerald-200 shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* QR Code Modal */}
      {qrTarget && (
        <QrCodeModal
          text={qrTarget.text}
          title={qrTarget.title}
          onClose={() => setQrTarget(null)}
        />
      )}

      {/* Top Hero Header */}
      <div className="relative overflow-hidden border-b border-blue-500/30 bg-gradient-to-br from-[#071224] via-[#0B1E3D] to-[#062229] px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 hover:border-blue-400 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Dashboard Utama
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-blue-600/25 border border-blue-400/40 text-[11px] font-extrabold text-sky-300">
                PT GENVAR WORLD
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-600/25 border border-emerald-400/40 text-[11px] font-extrabold text-emerald-300">
                POWERED BY GENVAR AI
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <GenvarUrlWorldLogo size="lg" />
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  GENVAR URL WORLD
                </h1>
                <p className="text-xs sm:text-sm font-bold text-emerald-300 tracking-wide">
                  ONE WORLD. ONE LINK. UNLIMITED ACCESS.
                </p>
              </div>
            </div>

            {data?.adminSettings?.announcements && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-blue-400/30 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{data.adminSettings.announcements}</span>
              </div>
            )}
          </div>

          {/* Right Status + 3D Mascot Toggle */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-sky-300">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{clockText}</span>
                <span className="text-slate-400">({pref.countryCode}/{pref.currencyCode})</span>
              </div>
              <button
                onClick={() => setShowMascot3D((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 hover:border-emerald-400 cursor-pointer"
              >
                {showMascot3D ? 'Sembunyikan Maskot 3D' : 'Tampilkan Maskot 3D'}
              </button>
              {!firebaseUser ? (
                <button
                  onClick={() => signInWithGoogle()}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs font-extrabold text-white shadow cursor-pointer"
                >
                  Masuk Akun PT GENVAR WORLD
                </button>
              ) : (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-bold text-emerald-200">
                  {dbUser?.displayName || firebaseUser.email}
                </div>
              )}
            </div>

            {showMascot3D && (
              <div className="w-full sm:w-[320px] rounded-2xl overflow-hidden border border-blue-500/30 bg-slate-950/80">
                <Mascot3DStage compact initialAction="wave" showControls={false} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 15 PRIMARY NAVIGATION BUTTONS BAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        <div className="rounded-2xl border border-blue-500/25 bg-[#0B1A33]/90 p-3 shadow-xl">
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 gap-2">
            {URL_WORLD_PRIMARY_BUTTONS.map((btn) => {
              const Icon = btn.icon;
              const isActive = activeTab === btn.id;
              return (
                <button
                  key={btn.id}
                  onClick={() => handleNavClick(btn.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-600 border-emerald-300 text-white shadow-lg'
                      : 'bg-slate-950/70 border-slate-800 hover:border-blue-400/60 text-slate-200'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-emerald-400'}`} />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black truncate">{btn.label}</div>
                    <div className="text-[10px] opacity-75 truncate hidden sm:block">{btn.shortDesc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT BODY */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* 1. BROWSER */}
        {activeTab === 'browser' && (
          <UrlWorldBrowser
            initialUrl={browserInitialUrl}
            preference={pref}
            searchEngines={data?.adminSettings?.searchEnginesJson || []}
            bookmarks={data?.bookmarks || []}
            recommendedLinks={(data?.links || []).filter((l) => l.isRecommended || l.ecosystemModuleId)}
            isSignedIn={Boolean(firebaseUser)}
            onBookmarkAdded={(bm) =>
              setData((prev) => (prev ? { ...prev, bookmarks: [bm, ...prev.bookmarks] } : prev))
            }
            onHistoryRecorded={() => loadBootstrap()}
            onClearHistory={async () => {
              if (!firebaseUser) return showToast('Masuk untuk menghapus riwayat akun.');
              await megaApiFetch('/api/url-world/history', { method: 'DELETE' });
              setData((prev) => (prev ? { ...prev, history: [] } : prev));
              showToast('Riwayat penjelajahan & cache sesi dibersihkan.');
            }}
            onTogglePrivacy={() => savePreferencePatch({ privacyNoHistory: !pref.privacyNoHistory })}
            onSendToSmartShopping={(url) => {
              setShoppingInitialInput(url);
              setActiveTab('smart_shopping');
            }}
            onAskAi={(url) => {
              setAiUrl(url);
              setAiAction('explain_link');
              setActiveTab('ai_assistant');
            }}
            onOpenQr={(url, title) => setQrTarget({ text: url, title })}
            onQueueDownload={(url, title) => handleQueueDownload(url, title, 'Dokumen')}
            onNavigateEcosystem={onNavigateEcosystem}
            onToast={showToast}
          />
        )}

        {/* 2. TEMPEL URL (Smart Paste & Security Inspector) */}
        {activeTab === 'paste_url' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600/25 text-xs font-extrabold text-sky-300">
                <ClipboardPaste className="w-3.5 h-3.5" /> TEMPEL URL & PEMERIKSA TAUTAN CERDAS
              </span>
              <h2 className="text-xl font-black text-white mt-2">
                Tempel Tautan Website, Sosial Media, Berita, atau Produk Marketplace
              </h2>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Tempel URL di sini (https://...)"
                className="flex-1 rounded-2xl bg-slate-950 border border-blue-500/40 px-4 py-3 text-sm text-white"
              />
              <button
                onClick={async () => {
                  try {
                    const txt = await navigator.clipboard.readText();
                    if (txt.trim()) {
                      setPasteInput(txt.trim());
                      handleInspectPaste(txt.trim());
                    }
                  } catch {
                    showToast('Tekan Ctrl+V langsung pada kolom input URL.');
                  }
                }}
                className="px-4 py-3 rounded-2xl bg-slate-900 border border-slate-700 text-xs font-bold text-emerald-300 cursor-pointer"
              >
                Baca Clipboard
              </button>
              <button
                onClick={() => handleInspectPaste(pasteInput)}
                disabled={pasteLoading}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs font-extrabold text-white cursor-pointer"
              >
                {pasteLoading ? 'Memeriksa...' : 'Analisis Tautan'}
              </button>
            </div>

            {pasteResult && (
              <div className="rounded-2xl border border-emerald-500/40 bg-slate-950/80 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-400">
                      Kategori Otomatis: {pasteResult.detectedCategory} • Domain: {pasteResult.domain}
                    </div>
                    <h3 className="text-lg font-black text-white">{pasteResult.title || pasteResult.url}</h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                      pasteResult.safetyStatus === 'safe'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {pasteResult.safetyStatus === 'safe' ? 'AMAN (HTTPS)' : 'PERLU KEWASPADAAN'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{pasteResult.safetyNotes}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setBrowserInitialUrl(pasteResult.url);
                      setActiveTab('browser');
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka di Browser Internal
                  </button>
                  <button
                    onClick={() => {
                      setShoppingInitialInput(pasteResult.url);
                      setActiveTab('smart_shopping');
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-bold text-white cursor-pointer"
                  >
                    {pasteResult.marketplaceInfo.isMarketplaceUrl
                      ? `Banding Harga (${pasteResult.marketplaceInfo.marketplace})`
                      : 'Cek di Smart Shopping'}
                  </button>
                  <button
                    onClick={() => setQrTarget({ text: pasteResult.url, title: pasteResult.title })}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-emerald-300 cursor-pointer"
                  >
                    Buat QR Code
                  </button>
                  <button
                    onClick={() => {
                      setNewLinkTitle(pasteResult.title || pasteResult.domain);
                      setNewLinkUrl(pasteResult.url);
                      setNewLinkCategory(pasteResult.detectedCategory);
                      setActiveTab('link_center');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-sky-300 cursor-pointer"
                  >
                    Simpan ke Link Center
                  </button>
                  <a
                    href={pasteResult.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-white"
                  >
                    Buka Browser Eksternal <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. LINK CENTER (17 Kategori, Folders, Short Link, QR, Check) */}
        {activeTab === 'link_center' && (
          <div className="space-y-6">
            {/* Add Link & Folder Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <form
                onSubmit={handleCreateLink}
                className="lg:col-span-2 rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-5 space-y-3"
              >
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-emerald-400" /> Simpan Tautan Baru + Buat Short Link Otomatis
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={newLinkTitle}
                    onChange={(e) => setNewLinkTitle(e.target.value)}
                    placeholder="Nama / Judul Tautan"
                    required
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  />
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="Tempel URL (https://...)"
                    required
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  />
                  <select
                    value={newLinkCategory}
                    onChange={(e) => setNewLinkCategory(e.target.value)}
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  >
                    {URL_WORLD_CATEGORIES_17.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newLinkDesc}
                    onChange={(e) => setNewLinkDesc(e.target.value)}
                    placeholder="Deskripsi singkat / catatan"
                    className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Simpan Tautan & Generate Short Link
                </button>
              </form>

              <form
                onSubmit={handleCreateFolder}
                className="rounded-3xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
              >
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-sky-400" /> Folder Tautan
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Nama folder baru"
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white cursor-pointer"
                  >
                    Buat
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      selectedFolderId === 'ALL'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    Semua Folder
                  </button>
                  {(data?.folders || []).map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() => setSelectedFolderId(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        selectedFolderId === f.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-300'
                      }`}
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
              </form>
            </div>

            {/* 17 Categories Filter + Search */}
            <div className="rounded-3xl border border-blue-500/25 bg-[#081326] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-black text-white">
                  Direktori Link Center (17 Kategori Resmi)
                </h3>
                <div className="flex items-center gap-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 w-full sm:w-72">
                  <Search className="w-4 h-4 text-emerald-400" />
                  <input
                    type="text"
                    value={linkSearch}
                    onChange={(e) => setLinkSearch(e.target.value)}
                    placeholder="Cari nama, domain, kategori..."
                    className="w-full bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSelectedCategory('SEMUA')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    selectedCategory === 'SEMUA'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  Semua ({data?.links.length || 0})
                </button>
                {URL_WORLD_CATEGORIES_17.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-blue-500/50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Links Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredLinks.map((link) => {
                  const shortUrl = link.shortCode
                    ? `${window.location.origin}/api/url-world/s/${link.shortCode}`
                    : link.url;
                  return (
                    <div
                      key={link.id}
                      className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-3 hover:border-blue-500/60 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0"
                              style={{ backgroundColor: link.faviconColor || '#2563EB' }}
                            >
                              {link.faviconInitials}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-white truncate">{link.title}</div>
                              <div className="text-[11px] text-emerald-400 font-semibold truncate">
                                {link.category} • {link.domain}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              link.isReachable
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {link.isReachable ? 'AKTIF' : 'CEK ULANG'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 line-clamp-2">{link.description}</p>
                        {link.shortCode && (
                          <div className="text-[10px] text-sky-300 truncate bg-slate-950/70 px-2 py-1 rounded-lg">
                            Short Link: /api/url-world/s/{link.shortCode}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {link.ecosystemModuleId ? (
                          <button
                            onClick={() => onNavigateEcosystem(link.ecosystemModuleId as ModuleId)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Buka Modul
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setBrowserInitialUrl(link.url);
                              setActiveTab('browser');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Buka Browser
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            await navigator.clipboard.writeText(shortUrl);
                            showToast(`Disalin: ${shortUrl}`);
                          }}
                          className="p-1.5 rounded-lg bg-slate-800 text-sky-300 hover:bg-slate-700 cursor-pointer"
                          title="Salin Short Link"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setQrTarget({ text: link.url, title: link.title })}
                          className="p-1.5 rounded-lg bg-slate-800 text-emerald-300 hover:bg-slate-700 cursor-pointer"
                          title="QR Code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleCheckLinkReachability(link.id)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
                          title="Cek Status Hidup Tautan"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                          title="Buka Eksternal"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {((dbUser && link.userId === dbUser.id) || isAdmin) && (
                          <button
                            onClick={() => handleDeleteLink(link.id)}
                            className="p-1.5 rounded-lg bg-slate-800 text-rose-400 hover:bg-rose-950 cursor-pointer"
                            title="Hapus Tautan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 5. SMART SHOPPING & 6. CARI DARI SCREENSHOT */}
        {(activeTab === 'smart_shopping' || activeTab === 'image_search') && (
          <UrlWorldShoppingAndVision
            mode={activeTab}
            initialQueryOrUrl={shoppingInitialInput}
            currencyCode={pref.currencyCode}
            fxRates={fxRates}
            connectors={data?.adminSettings?.marketplaceConnectorsJson || []}
            comparisons={data?.comparisons || []}
            isSignedIn={Boolean(firebaseUser)}
            onComparisonCreated={(item) =>
              setData((prev) =>
                prev ? { ...prev, comparisons: [item, ...prev.comparisons] } : prev
              )
            }
            onComparisonUpdated={(item) =>
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      comparisons: prev.comparisons.map((c) => (c.id === item.id ? item : c)),
                    }
                  : prev
              )
            }
            onComparisonDeleted={async (id) => {
              await megaApiFetch(`/api/url-world/smart-shopping/${id}`, { method: 'DELETE' });
              setData((prev) =>
                prev ? { ...prev, comparisons: prev.comparisons.filter((c) => c.id !== id) } : prev
              );
              showToast('Daftar perbandingan dihapus.');
            }}
            onOpenInBrowser={(url) => {
              setBrowserInitialUrl(url);
              setActiveTab('browser');
            }}
            onToast={showToast}
          />
        )}

        {/* 7. GLOBAL SEARCH */}
        {activeTab === 'global_search' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-white">GLOBAL SEARCH & GENVAR DISCOVER</h2>
                <p className="text-xs text-slate-300">
                  Temukan portal berita, edukasi, peta, cuaca, hiburan, teknologi & ekosistem PT GENVAR WORLD lintas negara.
                </p>
              </div>
              <button
                onClick={() => onNavigateEcosystem('genvar_google_world')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-extrabold text-white cursor-pointer"
              >
                Buka Modul GENVAR Search & Maps
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Cari website internasional, berita, video, musik, pendidikan, teknologi..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-4 py-2.5 text-sm text-white"
              />
              <select
                value={globalCountryFilter}
                onChange={(e) => setGlobalCountryFilter(e.target.value)}
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs font-bold text-white"
              >
                <option value="ALL">Semua Negara</option>
                <option value="ID">Indonesia (ID)</option>
                <option value="US">Amerika Serikat (US)</option>
                <option value="GB">Inggris (GB)</option>
                <option value="CN">Tiongkok (CN)</option>
                <option value="GLOBAL">Global</option>
              </select>
              <button
                onClick={() => {
                  setBrowserInitialUrl(globalQuery ? `https://www.google.com/search?q=${encodeURIComponent(globalQuery)}` : 'genvar://discover');
                  setActiveTab('browser');
                }}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-xs font-extrabold text-white cursor-pointer"
              >
                Cari Web
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(data?.links || [])
                .filter((l) => {
                  if (globalCountryFilter !== 'ALL' && l.country !== globalCountryFilter) return false;
                  if (globalQuery.trim()) {
                    const q = globalQuery.toLowerCase();
                    return `${l.title} ${l.category} ${l.description} ${l.domain}`.toLowerCase().includes(q);
                  }
                  return true;
                })
                .slice(0, 15)
                .map((item) => (
                  <div key={item.id} className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400">
                      <span>{item.category}</span>
                      <span>{item.country} • {item.language}</span>
                    </div>
                    <div className="text-sm font-extrabold text-white">{item.title}</div>
                    <p className="text-xs text-slate-400 line-clamp-2">{item.description}</p>
                    <button
                      onClick={() => {
                        if (item.ecosystemModuleId) {
                          onNavigateEcosystem(item.ecosystemModuleId as ModuleId);
                        } else {
                          setBrowserInitialUrl(item.url);
                          setActiveTab('browser');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white cursor-pointer"
                    >
                      {item.ecosystemModuleId ? 'Buka di Ekosistem' : 'Buka Halaman'}
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 8. GLOBAL LANGUAGE, CURRENCY & TRANSLATE */}
        {activeTab === 'global_language' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-4">
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Languages className="w-5 h-5 text-emerald-400" /> Pengaturan Negara, Bahasa, Zona Waktu & Kurs Dunia
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-400 font-bold block mb-1">Negara</label>
                  <select
                    value={pref.countryCode}
                    onChange={(e) => {
                      const c = data?.adminSettings.supportedCountriesJson.find((x) => x.code === e.target.value);
                      if (c) {
                        savePreferencePatch({
                          countryCode: c.code,
                          currencyCode: c.currency,
                          timezone: c.timezone,
                        });
                      }
                    }}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  >
                    {(data?.adminSettings.supportedCountriesJson || []).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 font-bold block mb-1">Bahasa Antarmuka / AI</label>
                  <select
                    value={pref.languageCode}
                    onChange={(e) => savePreferencePatch({ languageCode: e.target.value })}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                  >
                    {(data?.adminSettings.supportedLanguagesJson || []).map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-emerald-400">
                    Konverter Kurs Global ({data?.fx?.source || 'ECB'})
                  </span>
                  <span className="text-slate-400">
                    {data?.fx?.isLive ? 'Kurs Live' : 'Referensi Fallback'} • {data?.fx?.date}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <input
                    type="number"
                    value={fxAmount}
                    onChange={(e) => setFxAmount(e.target.value)}
                    className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                  />
                  <select
                    value={fxFrom}
                    onChange={(e) => setFxFrom(e.target.value)}
                    className="rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-2 text-white"
                  >
                    {Object.keys(fxRates).map((cur) => (
                      <option key={cur}>{cur}</option>
                    ))}
                  </select>
                  <select
                    value={fxTo}
                    onChange={(e) => setFxTo(e.target.value)}
                    className="rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-2 text-white"
                  >
                    {Object.keys(fxRates).map((cur) => (
                      <option key={cur}>{cur}</option>
                    ))}
                  </select>
                </div>
                <div className="text-xl font-black text-emerald-300">
                  = {convertedFxResult.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {fxTo}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-500/30 bg-[#0B1A33] p-6 space-y-4">
              <h3 className="text-lg font-black text-white">Penerjemah Teks & Halaman Instan (GENVAR AI)</h3>
              <select
                value={translateTargetLang}
                onChange={(e) => setTranslateTargetLang(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {(data?.adminSettings.supportedLanguagesJson || []).map((l) => (
                  <option key={l.code} value={l.name}>
                    Terjemahkan ke: {l.name}
                  </option>
                ))}
              </select>
              <textarea
                rows={4}
                value={translateInput}
                onChange={(e) => setTranslateInput(e.target.value)}
                placeholder="Tempel teks atau deskripsi produk marketplace asing yang ingin diterjemahkan..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-white"
              />
              <button
                onClick={handleRunTranslate}
                disabled={translating}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs font-extrabold text-white cursor-pointer"
              >
                {translating ? 'Menerjemahkan...' : 'Terjemahkan Sekarang'}
              </button>
              {translateOutput && (
                <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 text-xs text-slate-100 whitespace-pre-wrap">
                  {translateOutput}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 9. DOWNLOAD CENTER */}
        {activeTab === 'download_center' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-5">
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-400" /> DOWNLOAD CENTER — Sumber Resmi, Legal & Aman
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Mendukung PDF, Dokumen, Gambar, Audio/Video legal, ZIP, Installer resmi & hasil ekspor karya Anda. Tidak mendukung unduhan bajakan atau bypass paywall.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQueueDownload(dlUrl, dlName, dlType, false);
                setDlName('');
                setDlUrl('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs"
            >
              <input
                type="text"
                value={dlName}
                onChange={(e) => setDlName(e.target.value)}
                placeholder="Nama Berkas (misal: Panduan.pdf)"
                required
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
              />
              <input
                type="url"
                value={dlUrl}
                onChange={(e) => setDlUrl(e.target.value)}
                placeholder="URL Sumber Resmi (https://...)"
                required
                className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white sm:col-span-2"
              />
              <div className="flex gap-2">
                <select
                  value={dlType}
                  onChange={(e) => setDlType(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                >
                  <option>PDF</option>
                  <option>Dokumen</option>
                  <option>Gambar</option>
                  <option>Musik Legal</option>
                  <option>Video Legal</option>
                  <option>ZIP</option>
                  <option>Installer Resmi</option>
                  <option>Karya Pengguna</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 font-extrabold text-white cursor-pointer"
                >
                  Unduh
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {(data?.downloads || []).map((dl) => (
                <div
                  key={dl.id}
                  className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-white truncate">{dl.fileName}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-600/20 text-[10px] font-bold text-sky-300">
                        {dl.fileType} • {dl.fileSizeLabel}
                      </span>
                      <span className="text-[10px] text-slate-400">Domain: {dl.sourceDomain}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
                        style={{ width: `${dl.progressPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-amber-300">{dl.safetyWarning}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {dl.status !== 'completed' && dbUser && dl.userId === dbUser.id && (
                      <button
                        onClick={() => handleAdvanceOrToggleDownload(dl)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white cursor-pointer"
                      >
                        {dl.status === 'downloading' ? (
                          <>
                            <Pause className="w-3.5 h-3.5" /> Jeda / Lanjut ({dl.progressPct}%)
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" /> Lanjutkan
                          </>
                        )}
                      </button>
                    )}
                    <a
                      href={dl.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold text-white"
                    >
                      Buka <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {dbUser && dl.userId === dbUser.id && (
                      <button
                        onClick={async () => {
                          await megaApiFetch(`/api/url-world/downloads/${dl.id}`, { method: 'DELETE' });
                          setData((prev) =>
                            prev ? { ...prev, downloads: prev.downloads.filter((x) => x.id !== dl.id) } : prev
                          );
                        }}
                        className="p-1.5 rounded-lg bg-slate-800 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. AI LINK ASSISTANT */}
        {activeTab === 'ai_assistant' && (
          <div className="rounded-3xl border border-emerald-500/30 bg-[#0B1A33] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-xs font-extrabold text-emerald-300">
                  <Bot className="w-4 h-4" /> GENVAR AI LINK ASSISTANT
                </span>
                <h2 className="text-xl font-black text-white mt-2">
                  Asisten Cerdas Analisis Tautan, Keamanan, Ringkasan & Belanja
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'explain_link', label: 'Jelaskan Isi Link' },
                { id: 'safety_check', label: 'Periksa Keamanan Link' },
                { id: 'find_cheaper', label: 'Cari Produk Lebih Murah' },
                { id: 'alternative_stores', label: 'Cari Toko Alternatif' },
                { id: 'compare_two', label: 'Bandingkan 2 Produk' },
                { id: 'summarize', label: 'Ringkas Artikel' },
                { id: 'find_official', label: 'Cari Website Resmi' },
                { id: 'folder_suggestion', label: 'Sarankan Folder Tautan' },
              ].map((act) => (
                <button
                  key={act.id}
                  onClick={() => setAiAction(act.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    aiAction === act.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 border border-slate-700 text-slate-300'
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleRunAiAssistant} className="space-y-3">
              <input
                type="text"
                value={aiUrl}
                onChange={(e) => setAiUrl(e.target.value)}
                placeholder="URL opsional untuk diinspeksi langsung (https://...)"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-2.5 text-xs text-white"
              />
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Tulis perintah Anda untuk GENVAR AI Link Assistant..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-white"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs font-extrabold text-white cursor-pointer"
                >
                  {aiLoading ? 'Memproses GENVAR AI...' : 'Jalankan GENVAR AI'}
                </button>
                {aiUrl && (
                  <button
                    type="button"
                    onClick={() => setQrTarget({ text: aiUrl, title: 'QR Code dari Asisten AI' })}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-bold text-emerald-300 cursor-pointer"
                  >
                    Buat QR Code Tautan Ini
                  </button>
                )}
              </div>
            </form>

            {aiReply && (
              <div className="rounded-2xl border border-blue-500/40 bg-slate-950/90 p-5 text-xs sm:text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                {aiReply}
              </div>
            )}
          </div>
        )}

        {/* 11. BOOKMARK & 12. RIWAYAT */}
        {activeTab === 'bookmark' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Bookmark className="w-5 h-5 text-amber-400" /> Bookmark & Pintasan Homepage
            </h2>
            {(data?.bookmarks || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada bookmark. Buka situs pada Browser lalu tekan ikon bintang Bookmark!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(data?.bookmarks || []).map((bm) => (
                  <div key={bm.id} className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 space-y-2">
                    <div className="text-sm font-extrabold text-white truncate">{bm.title}</div>
                    <div className="text-[11px] text-sky-400 truncate">{bm.url}</div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        onClick={() => {
                          setBrowserInitialUrl(bm.url);
                          setActiveTab('browser');
                        }}
                        className="px-3 py-1 rounded-lg bg-blue-600 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Buka
                      </button>
                      <button
                        onClick={async () => {
                          const res = await megaApiFetch<{ bookmark: GenvarBookmarkItem }>(
                            `/api/url-world/bookmarks/${bm.id}`,
                            {
                              method: 'PATCH',
                              body: JSON.stringify({ isHomepageShortcut: !bm.isHomepageShortcut }),
                            }
                          );
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  bookmarks: prev.bookmarks.map((x) =>
                                    x.id === bm.id ? res.bookmark : x
                                  ),
                                }
                              : prev
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          bm.isHomepageShortcut
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {bm.isHomepageShortcut ? 'Di Beranda ★' : 'Sematkan ke Beranda'}
                      </button>
                      <button
                        onClick={async () => {
                          await megaApiFetch(`/api/url-world/bookmarks/${bm.id}`, { method: 'DELETE' });
                          setData((prev) =>
                            prev
                              ? { ...prev, bookmarks: prev.bookmarks.filter((x) => x.id !== bm.id) }
                              : prev
                          );
                        }}
                        className="p-1.5 rounded-lg bg-slate-800 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <History className="w-5 h-5 text-sky-400" /> Riwayat Pencarian & Kunjungan
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => savePreferencePatch({ privacyNoHistory: !pref.privacyNoHistory })}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    pref.privacyNoHistory ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-200 border border-slate-700'
                  }`}
                >
                  Mode Privasi: {pref.privacyNoHistory ? 'AKTIF' : 'Nonaktif'}
                </button>
                <button
                  onClick={async () => {
                    if (!firebaseUser) return;
                    await megaApiFetch('/api/url-world/history', { method: 'DELETE' });
                    setData((prev) => (prev ? { ...prev, history: [] } : prev));
                    showToast('Semua riwayat berhasil dihapus.');
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-xs font-bold text-white cursor-pointer"
                >
                  Hapus Semua Riwayat
                </button>
              </div>
            </div>
            {(data?.history || []).length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada riwayat penjelajahan tersimpan.</p>
            ) : (
              <div className="space-y-2">
                {(data?.history || []).map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{h.title}</div>
                      <div className="text-[11px] text-sky-400 truncate">
                        {h.url} • {h.searchEngine} • {new Date(h.visitedAt).toLocaleString('id-ID')}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setBrowserInitialUrl(h.url);
                        setActiveTab('browser');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 font-bold text-white shrink-0 cursor-pointer"
                    >
                      Buka Ulang
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 13. CREATOR LINK (Link-in-Bio Page Builder + QR) */}
        {activeTab === 'creator_link' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleCreateCreatorPage}
              className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-4"
            >
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-400" /> Buat Halaman Creator Link (Link-in-Bio)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  value={creatorTitle}
                  onChange={(e) => setCreatorTitle(e.target.value)}
                  placeholder="Nama Profil / Brand Kreator"
                  required
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                />
                <input
                  type="text"
                  value={creatorSlug}
                  onChange={(e) => setCreatorSlug(e.target.value)}
                  placeholder="Slug Unik (misal: studio-genvar)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-white"
                />
              </div>
              <textarea
                rows={2}
                value={creatorDesc}
                onChange={(e) => setCreatorDesc(e.target.value)}
                placeholder="Bio singkat atau deskripsi tautan..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-white"
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                  <span>Daftar Tautan Bio</span>
                  <button
                    type="button"
                    onClick={() => setCreatorLinksDraft((p) => [...p, { title: '', url: '' }])}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-emerald-300 cursor-pointer"
                  >
                    + Tambah Baris
                  </button>
                </div>
                {creatorLinksDraft.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) =>
                        setCreatorLinksDraft((p) =>
                          p.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r))
                        )
                      }
                      placeholder="Label Tombol"
                      className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    />
                    <input
                      type="url"
                      value={row.url}
                      onChange={(e) =>
                        setCreatorLinksDraft((p) =>
                          p.map((r, i) => (i === idx ? { ...r, url: e.target.value } : r))
                        )
                      }
                      placeholder="https://..."
                      className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-300 font-bold">Warna Tema:</span>
                <input
                  type="color"
                  value={creatorColor}
                  onChange={(e) => setCreatorColor(e.target.value)}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent"
                />
                <button
                  type="submit"
                  className="ml-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 font-extrabold text-white cursor-pointer"
                >
                  Terbitkan Halaman Creator Link
                </button>
              </div>
            </form>

            <div className="rounded-3xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
              <h3 className="text-base font-black text-white">Halaman Creator Link Terdaftar</h3>
              <div className="space-y-3">
                {(data?.creatorPages || []).map((cp) => {
                  const shareUrl = `${window.location.origin}/api/url-world/creator-pages/public/${cp.slug}`;
                  return (
                    <div
                      key={cp.id}
                      className="p-4 rounded-2xl border border-slate-800 bg-slate-950/80 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-black text-white">{cp.title}</div>
                          <div className="text-[11px] text-emerald-400">
                            /{cp.slug} • {cp.viewCount} kunjungan • {cp.linksJson.length} tautan
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => handleViewPublicCreator(cp.slug)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Pratinjau
                          </button>
                          <button
                            onClick={() => setQrTarget({ text: shareUrl, title: `QR ${cp.title}` })}
                            className="p-1.5 rounded-lg bg-slate-800 text-emerald-300 cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {publicCreatorData && (
                <div
                  className="rounded-2xl p-5 border border-emerald-400/50 text-center space-y-3"
                  style={{
                    background: `linear-gradient(135deg, ${publicCreatorData.themeColor}44, #071224)`,
                  }}
                >
                  <div className="text-xs font-bold text-emerald-300">
                    PRATINJAU PUBLIK /{previewCreatorSlug} ({publicCreatorData.viewCount} views)
                  </div>
                  <h4 className="text-lg font-black text-white">{publicCreatorData.title}</h4>
                  <p className="text-xs text-slate-300">{publicCreatorData.description}</p>
                  <div className="space-y-2 max-w-sm mx-auto">
                    {publicCreatorData.linksJson.map((lnk, i) => (
                      <a
                        key={i}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white"
                      >
                        {lnk.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 14. PERSONAL CENTER */}
        {activeTab === 'personal_center' && (
          <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center font-black text-lg text-white">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-white">
                    {dbUser?.displayName || 'Pengguna Tamu PT GENVAR WORLD'}
                  </h2>
                  <p className="text-xs text-emerald-300">
                    {dbUser ? `${dbUser.email} • Sinkronisasi Akun Aktif` : 'Masuk dengan Google untuk menyinkronkan semua data'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Bookmark', val: data?.bookmarks.length || 0 },
                { label: 'Folder Tautan', val: data?.folders.length || 0 },
                { label: 'Riwayat', val: data?.history.length || 0 },
                { label: 'Download', val: data?.downloads.length || 0 },
                { label: 'Perbandingan Harga', val: data?.comparisons.length || 0 },
                { label: 'Creator Pages', val: data?.creatorPages.length || 0 },
              ].map((st) => (
                <div key={st.label} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
                  <div className="text-2xl font-black text-emerald-400">{st.val}</div>
                  <div className="text-[11px] font-bold text-slate-300 mt-0.5">{st.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 15. SETTINGS & ADMIN CENTER */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* User Browser & Privacy Settings */}
              <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-6 space-y-4">
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-400" /> Pengaturan Browser & Homepage Pribadi
                </h2>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-400 font-bold block mb-1">Judul Homepage Browser</label>
                    <input
                      type="text"
                      defaultValue={pref.homepageTitle}
                      onBlur={(e) => savePreferencePatch({ homepageTitle: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 font-bold block mb-1">URL Homepage Default</label>
                    <input
                      type="url"
                      defaultValue={pref.homepageUrl}
                      onBlur={(e) => savePreferencePatch({ homepageUrl: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 font-bold block mb-1">Mesin Pencari Default</label>
                    <select
                      value={pref.defaultSearchEngine}
                      onChange={(e) => savePreferencePatch({ defaultSearchEngine: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    >
                      {(data?.adminSettings.searchEnginesJson || []).map((se) => (
                        <option key={se.name} value={se.name}>
                          {se.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Report Suspicious Link */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!firebaseUser) return showToast('Masuk untuk mengirim laporan keamanan.');
                  await megaApiFetch('/api/url-world/reports', {
                    method: 'POST',
                    body: JSON.stringify({ url: reportUrl, reason: reportReason }),
                  });
                  setReportUrl('');
                  setReportReason('');
                  showToast('Laporan tautan mencurigakan dikirim ke Admin PT GENVAR WORLD.');
                }}
                className="rounded-3xl border border-rose-500/30 bg-[#0B1A33] p-6 space-y-3"
              >
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-400" /> Laporkan Tautan Berbahaya / Penipuan
                </h3>
                <input
                  type="text"
                  value={reportUrl}
                  onChange={(e) => setReportUrl(e.target.value)}
                  placeholder="URL mencurigakan (https://...)"
                  required
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Alasan (phishing, malware, tautan palsu, dll.)"
                  required
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white cursor-pointer"
                >
                  Kirim Laporan Keamanan
                </button>
              </form>
            </div>

            {/* ADMIN CENTER (Only Owner / Admin) */}
            {(isAdmin || data?.isAdmin) && (
              <div className="rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0B1E3D] to-[#062124] p-6 space-y-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-lg font-black text-white">
                    ADMIN CENTER — GENVAR URL WORLD
                  </h3>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2">
                    <label className="font-bold text-emerald-300 block">Pengumuman Global URL World</label>
                    <textarea
                      rows={2}
                      value={adminAnnouncement}
                      onChange={(e) => setAdminAnnouncement(e.target.value)}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-white"
                    />
                    <button
                      onClick={async () => {
                        await megaApiFetch('/api/url-world/admin/settings', {
                          method: 'PATCH',
                          body: JSON.stringify({ announcements: adminAnnouncement }),
                        });
                        showToast('Pengumuman URL World diperbarui!');
                        loadBootstrap();
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 font-bold text-white cursor-pointer"
                    >
                      Simpan Pengumuman Admin
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await megaApiFetch('/api/url-world/admin/recommended-site', {
                        method: 'POST',
                        body: JSON.stringify({
                          title: adminRecTitle,
                          url: adminRecUrl,
                          category: adminRecCategory,
                        }),
                      });
                      setAdminRecTitle('');
                      setAdminRecUrl('');
                      showToast('Situs rekomendasi resmi ditambahkan!');
                      loadBootstrap();
                    }}
                    className="space-y-2"
                  >
                    <label className="font-bold text-sky-300 block">Tambah Situs Rekomendasi Resmi</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={adminRecTitle}
                        onChange={(e) => setAdminRecTitle(e.target.value)}
                        placeholder="Nama Situs"
                        required
                        className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                      />
                      <select
                        value={adminRecCategory}
                        onChange={(e) => setAdminRecCategory(e.target.value)}
                        className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                      >
                        {URL_WORLD_CATEGORIES_17.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="url"
                      value={adminRecUrl}
                      onChange={(e) => setAdminRecUrl(e.target.value)}
                      placeholder="https://..."
                      required
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 font-bold text-white cursor-pointer"
                    >
                      Terbitkan Situs Rekomendasi
                    </button>
                  </form>
                </div>

                {/* Danger Reports Queue */}
                {(data?.adminSettings.dangerReportsJson || []).length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-amber-300">
                      Antrean Laporan Keamanan Tautan ({data?.adminSettings.dangerReportsJson.length})
                    </div>
                    {data?.adminSettings.dangerReportsJson.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{rep.url}</div>
                          <div className="text-slate-400">
                            {rep.reason} • Oleh: {rep.reporterEmail} ({rep.status})
                          </div>
                        </div>
                        {rep.status !== 'resolved' && (
                          <button
                            onClick={async () => {
                              await megaApiFetch(`/api/url-world/admin/reports/${rep.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: 'resolved' }),
                              });
                              loadBootstrap();
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 font-bold text-white cursor-pointer shrink-0"
                          >
                            Tandai Selesai
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
