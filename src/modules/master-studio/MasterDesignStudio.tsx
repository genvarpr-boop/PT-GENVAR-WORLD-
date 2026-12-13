import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Database,
  Download,
  Eye,
  Film,
  FolderOpen,
  History,
  Image as ImageIcon,
  Layers,
  Layout,
  Menu,
  Monitor,
  MousePointerClick,
  Palette,
  PlusCircle,
  Redo2,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  Undo2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  DEFAULT_MASTER_STUDIO_CLIENT,
  useSiteConfig,
} from '../../context/SiteConfigContext.tsx';
import type {
  MasterStudioConfigItem,
  MasterStudioMediaItem,
  MasterStudioSlideItem,
  MasterStudioSlideshowRecord,
  ModuleId,
} from '../../types/ecosystem.ts';
import { LogoAndBgStudioPanel } from './LogoAndBgStudioPanel.tsx';
import { MediaSlideshowPanel } from './MediaSlideshowPanel.tsx';
import { ThemeFontPagePanel } from './ThemeFontPagePanel.tsx';

interface MasterDesignStudioProps {
  onBackHome: () => void;
  onNavigateEcosystem?: (module: ModuleId) => void;
}

type StudioSection =
  | 'dashboard'
  | 'logo'
  | 'background'
  | 'theme'
  | 'gallery'
  | 'video'
  | 'slideshow'
  | 'welcome'
  | 'page_designer'
  | 'fonts'
  | 'buttons'
  | 'effects_3d'
  | 'media_library'
  | 'live_preview'
  | 'backup'
  | 'settings';

const SIDEBAR_ITEMS: Array<{
  id: StudioSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: '1. Dashboard Studio', icon: Sliders },
  { id: 'logo', label: '2. Logo Editor', icon: Sparkles },
  { id: 'background', label: '3. Background Editor', icon: ImageIcon },
  { id: 'theme', label: '4. Color & Theme', icon: Palette },
  { id: 'gallery', label: '5. Gallery Import', icon: FolderOpen },
  { id: 'video', label: '6. Video Editor', icon: Video },
  { id: 'slideshow', label: '7. Slideshow Studio', icon: Film },
  { id: 'welcome', label: '8. Welcome Page', icon: Layout },
  { id: 'page_designer', label: '9. Page Designer', icon: Layers },
  { id: 'fonts', label: '10. Font Editor', icon: Type },
  { id: 'buttons', label: '11. Button & Icon', icon: MousePointerClick },
  { id: 'effects_3d', label: '12. 3D Animation', icon: Sparkles },
  { id: 'media_library', label: '13. Media Library', icon: Database },
  { id: 'live_preview', label: '14. Live Preview', icon: Eye },
  { id: 'backup', label: '15. Backup & Auto-Modul', icon: History },
  { id: 'settings', label: '16. Settings Studio', icon: Settings },
];

export const MasterDesignStudio: React.FC<MasterDesignStudioProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { isOwner, isAdmin, getToken } = useAuth();
  const {
    setPreviewMasterDraft,
    refreshMasterStudio,
    refreshSiteConfig,
  } = useSiteConfig();

  const [activeSection, setActiveSection] = useState<StudioSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [draft, setDraft] = useState<MasterStudioConfigItem>(DEFAULT_MASTER_STUDIO_CLIENT);
  const [undoStack, setUndoStack] = useState<MasterStudioConfigItem[]>([]);
  const [redoStack, setRedoStack] = useState<MasterStudioConfigItem[]>([]);
  const [history, setHistory] = useState<MasterStudioConfigItem[]>([]);
  const [mediaItems, setMediaItems] = useState<MasterStudioMediaItem[]>([]);
  const [totalMediaBytes, setTotalMediaBytes] = useState(0);
  const [slideshows, setSlideshows] = useState<MasterStudioSlideshowRecord[]>([]);
  const [modulesCount, setModulesCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'tablet' | 'desktop'>('desktop');

  // Auto Module Sync Form
  const [autoModSlug, setAutoModSlug] = useState('');
  const [autoModName, setAutoModName] = useState('');
  const [autoModTagline, setAutoModTagline] = useState('');
  const [autoModColor, setAutoModColor] = useState('#2563EB');

  // Optional AI Design Advisor
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const authFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await getToken();
      return fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });
    },
    [getToken]
  );

  const loadBootstrap = useCallback(async () => {
    if (!isOwner && !isAdmin) {
      setLoading(false);
      return;
    }
    try {
      const res = await authFetch('/api/master-studio/studio-bootstrap');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat Master Studio');

      const base = data.draft || data.published || DEFAULT_MASTER_STUDIO_CLIENT;
      setDraft({
        ...DEFAULT_MASTER_STUDIO_CLIENT,
        ...base,
        logoConfigJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.logoConfigJson, ...(base.logoConfigJson || {}) },
        backgroundConfigJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.backgroundConfigJson, ...(base.backgroundConfigJson || {}) },
        colorThemeJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.colorThemeJson, ...(base.colorThemeJson || {}) },
        welcomeConfigJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.welcomeConfigJson, ...(base.welcomeConfigJson || {}) },
        typographyJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.typographyJson, ...(base.typographyJson || {}) },
        buttonIconJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.buttonIconJson, ...(base.buttonIconJson || {}) },
        effects3dJson: { ...DEFAULT_MASTER_STUDIO_CLIENT.effects3dJson, ...(base.effects3dJson || {}) },
      });
      setHistory(data.history || []);
      setMediaItems(data.media || []);
      setTotalMediaBytes(data.totalMediaBytes || 0);
      setSlideshows(data.slideshows || []);
      setModulesCount((data.modules || []).length);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat Master Studio.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, isAdmin, isOwner]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const updateDraftWithUndo = (
    updater: (prev: MasterStudioConfigItem) => MasterStudioConfigItem
  ) => {
    setDraft((prev) => {
      const next = updater(prev);
      setUndoStack((u) => [...u.slice(-19), prev]);
      setRedoStack([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prevState = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, draft]);
    setUndoStack((u) => u.slice(0, -1));
    setDraft(prevState);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const nextState = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, draft]);
    setRedoStack((r) => r.slice(0, -1));
    setDraft(nextState);
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/master-studio/draft', {
        method: 'POST',
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan draft');
      setBannerMsg('Draft desain berhasil disimpan ke PostgreSQL (belum dipublikasikan ke publik).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan draft');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishWebsite = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/master-studio/publish', {
        method: 'POST',
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal publish');
      setShowPublishConfirm(false);
      setPreviewMasterDraft(null);
      await Promise.all([refreshMasterStudio(), refreshSiteConfig(), loadBootstrap()]);
      setBannerMsg(
        `SUKSES PUBLISH! Tampilan v${data.versionNumber} kini aktif secara global untuk seluruh pengguna PT GENVAR WORLD.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mempublikasikan desain');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefault = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/master-studio/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal reset');
      setPreviewMasterDraft(null);
      await Promise.all([refreshMasterStudio(), refreshSiteConfig(), loadBootstrap()]);
      setBannerMsg('Desain website berhasil direset ke tampilan resmi PT GENVAR WORLD default.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadMedia = async (payload: {
    folder: string;
    title: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    mediaUrl: string;
    usedInSlots: string[];
  }) => {
    const res = await authFetch('/api/master-studio/media', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal mengunggah media.');
      return;
    }
    setMediaItems((prev) => [data.item, ...prev]);
    setTotalMediaBytes((b) => b + (data.item.sizeBytes || 0));
  };

  const handleRenameMedia = async (id: number, title: string, folder: string) => {
    const res = await authFetch(`/api/master-studio/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title, folder }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setMediaItems((prev) => prev.map((m) => (m.id === id ? data.item : m)));
    }
  };

  const handleDeleteMedia = async (
    id: number,
    confirmInUse = false
  ): Promise<{ inUseWarning?: boolean; usedInSlots?: string[] }> => {
    const res = await authFetch(
      `/api/master-studio/media/${id}${confirmInUse ? '?confirmInUse=true' : ''}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    if (res.status === 409 && data.inUseWarning) {
      return { inUseWarning: true, usedInSlots: data.usedInSlots || [] };
    }
    if (res.ok) {
      setMediaItems((prev) => prev.filter((m) => m.id !== id));
    }
    return {};
  };

  const handleSaveSlideshow = async (payload: {
    id?: number;
    name: string;
    targetSlot: string;
    slidesJson: MasterStudioSlideItem[];
    audioUrl: string;
    isActive: boolean;
  }) => {
    const res = await authFetch('/api/master-studio/slideshows', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.slideshow) {
      setSlideshows((prev) => [data.slideshow, ...prev]);
      await refreshMasterStudio();
    }
  };

  const handleDeleteSlideshow = async (id: number) => {
    const res = await authFetch(`/api/master-studio/slideshows/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSlideshows((prev) => prev.filter((s) => s.id !== id));
      await refreshMasterStudio();
    }
  };

  const handleAutoSyncModule = async () => {
    if (!autoModSlug.trim() || !autoModName.trim()) {
      setErrorMsg('Isi slug dan nama modul sebelum sinkronisasi otomatis.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch('/api/master-studio/auto-module', {
        method: 'POST',
        body: JSON.stringify({
          slug: autoModSlug,
          name: autoModName,
          tagline: autoModTagline,
          primaryColor: autoModColor,
          isEnabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal sinkronisasi modul');
      setBannerMsg(
        `Modul "${data.module.name}" (${data.module.slug}) berhasil ${
          data.action === 'created' ? 'ditambahkan' : 'diperbarui'
        } otomatis di database ekosistem!`
      );
      setAutoModSlug('');
      setAutoModName('');
      setAutoModTagline('');
      await loadBootstrap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal auto sync modul');
    } finally {
      setBusy(false);
    }
  };

  const handleExportBackup = async () => {
    const res = await authFetch('/api/master-studio/backup');
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pt-genvar-world-master-studio-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBannerMsg('File backup konfigurasi Master Studio berhasil diekspor.');
  };

  const handleRestoreBackupFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const res = await authFetch('/api/master-studio/restore', {
          method: 'POST',
          body: JSON.stringify(parsed),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Restore gagal');
        await Promise.all([refreshMasterStudio(), refreshSiteConfig(), loadBootstrap()]);
        setBannerMsg('Desain website berhasil dipulihkan dari file backup JSON!');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'File backup JSON tidak valid.');
      }
    };
    reader.readAsText(file);
  };

  const handleRollbackVersion = async (id: number) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/master-studio/rollback/${id}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rollback gagal');
      await Promise.all([refreshMasterStudio(), refreshSiteConfig(), loadBootstrap()]);
      setBannerMsg(`Berhasil memulihkan desain ke versi v${data.config.versionNumber}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rollback gagal');
    } finally {
      setBusy(false);
    }
  };

  const handleAiSuggest = async () => {
    if (!aiPrompt.trim()) return;
    setAiBusy(true);
    try {
      const res = await authFetch('/api/master-studio/ai-suggest', {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      setAiReply(data.suggestion || data.error || '');
    } finally {
      setAiBusy(false);
    }
  };

  if (!isOwner && !isAdmin) {
    return (
      <div className="rounded-2xl border border-red-800/70 bg-[#0B1A33] p-8 text-center space-y-4 max-w-xl mx-auto mt-8">
        <ShieldAlert className="w-12 h-12 text-red-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">
          Akses Terbatas — Administrator PT GENVAR WORLD
        </h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Tab <strong>🎨 EDIT WEBSITE + MASTER STUDIO</strong> dilindungi sistem RBAC resmi. Silakan masuk dengan akun Owner / Super Admin untuk mengedit tampilan global website.
        </p>
        <button
          onClick={onBackHome}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="rounded-2xl border border-blue-500/40 bg-gradient-to-r from-[#071224] via-[#0B1A33] to-[#08203E] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackHome}
            className="p-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:text-white cursor-pointer"
            title="Kembali ke Dashboard Utama"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-extrabold font-display text-white">
                🎨 EDIT WEBSITE + MASTER STUDIO
              </h1>
              <span className="rounded-md bg-emerald-600/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                MANUAL EDIT MODE
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              GENVAR WORLD MASTER DESIGN STUDIO — Versi Aktif v{draft.versionNumber} · Kendali Penuh Mobile & Desktop
            </p>
          </div>
        </div>

        {/* Action Toolbar: UNDO | REDO | SAVE DRAFT | PREVIEW | RESET | PUBLISH */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            disabled={!undoStack.length}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 disabled:opacity-40 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            disabled={!redoStack.length}
            onClick={handleRedo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 disabled:opacity-40 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            disabled={busy}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/60 bg-blue-950/60 px-3 py-1.5 font-semibold text-blue-200 hover:bg-blue-900/60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Draft
          </button>
          <button
            onClick={() => {
              setPreviewMasterDraft(draft);
              setActiveSection('live_preview');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/60 bg-cyan-950/60 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-900/60 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Pratinjau
          </button>
          <button
            disabled={busy}
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            disabled={busy}
            onClick={() => setShowPublishConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 font-bold text-white shadow-lg cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Terapkan / Publish
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg('')} className="text-emerald-300 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-500/60 bg-red-950/50 px-4 py-2.5 text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-red-300 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 16-Item Sidebar Menu */}
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } lg:block lg:col-span-3 rounded-2xl border border-slate-800 bg-[#0B1A33] p-2.5 space-y-1`}
        >
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-[#071224] hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-cyan-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Studio Workspace */}
        <div className="lg:col-span-9 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 sm:p-5 min-h-[520px]">
          {loading ? (
            <p className="text-xs text-slate-400 py-12 text-center">
              Memuat GENVAR WORLD MASTER DESIGN STUDIO...
            </p>
          ) : activeSection === 'dashboard' ? (
            <div className="space-y-5 text-xs">
              <div>
                <h2 className="text-base font-bold text-white">
                  1. Dashboard Studio — Pusat Kendali Tampilan PT GENVAR WORLD
                </h2>
                <p className="text-xs text-slate-400">
                  Edit logo, background, tema warna, slideshow, welcome page, font, tombol, efek 3D, serta tambah modul baru secara otomatis.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Versi Desain</p>
                  <p className="text-xl font-extrabold text-white mt-1">v{draft.versionNumber}</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">File Media Library</p>
                  <p className="text-xl font-extrabold text-cyan-400 mt-1">{mediaItems.length}</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Slideshow Aktif</p>
                  <p className="text-xl font-extrabold text-emerald-400 mt-1">{slideshows.length}</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Modul Terdaftar</p>
                  <p className="text-xl font-extrabold text-blue-400 mt-1">{modulesCount}</p>
                </div>
              </div>

              {/* Optional AI Design Assistant (strictly manual click) */}
              <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-white flex items-center gap-2">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    Asisten Ide Desain AI (Opsional — Mode Manual Tetap Utama)
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Minta saran palet warna atau konsep tata letak (mis. tema teknologi laut dalam)..."
                    className="flex-1 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
                  />
                  <button
                    disabled={aiBusy}
                    onClick={handleAiSuggest}
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    {aiBusy ? 'Memproses...' : 'Minta Saran AI'}
                  </button>
                </div>
                {aiReply && (
                  <pre className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-[#0B1A33] p-3 text-[11px] text-slate-200 font-sans">
                    {aiReply}
                  </pre>
                )}
              </div>

              {onNavigateEcosystem && (
                <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-white">Integrasi Ekosistem Penuh</p>
                    <p className="text-[11px] text-slate-400">
                      Ingin membuat aset poster/logo cetak 300 DPI atau membuka Engineering 3D Studio?
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => onNavigateEcosystem('design_center')}
                      className="rounded-xl border border-amber-500/60 bg-amber-950/50 px-3 py-1.5 font-semibold text-amber-200 cursor-pointer"
                    >
                      Buka GJ STUDIO Print Pro
                    </button>
                    <button
                      onClick={() => onNavigateEcosystem('genvar_engineering_world')}
                      className="rounded-xl border border-cyan-500/60 bg-cyan-950/50 px-3 py-1.5 font-semibold text-cyan-200 cursor-pointer"
                    >
                      Buka Engineering World
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : activeSection === 'logo' || activeSection === 'background' || activeSection === 'welcome' ? (
            <LogoAndBgStudioPanel
              section={activeSection}
              draft={draft}
              onChange={updateDraftWithUndo}
              onSaveMedia={handleUploadMedia}
            />
          ) : activeSection === 'gallery' ||
            activeSection === 'video' ||
            activeSection === 'slideshow' ||
            activeSection === 'media_library' ? (
            <MediaSlideshowPanel
              section={activeSection}
              draft={draft}
              onChange={updateDraftWithUndo}
              mediaItems={mediaItems}
              totalMediaBytes={totalMediaBytes}
              slideshows={slideshows}
              onUploadMedia={handleUploadMedia}
              onRenameMedia={handleRenameMedia}
              onDeleteMedia={handleDeleteMedia}
              onSaveSlideshow={handleSaveSlideshow}
              onDeleteSlideshow={handleDeleteSlideshow}
            />
          ) : activeSection === 'theme' ||
            activeSection === 'page_designer' ||
            activeSection === 'fonts' ||
            activeSection === 'buttons' ||
            activeSection === 'effects_3d' ? (
            <ThemeFontPagePanel
              section={activeSection}
              draft={draft}
              onChange={updateDraftWithUndo}
            />
          ) : activeSection === 'live_preview' ? (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">14. Live Multi-Device Preview</h2>
                  <p className="text-xs text-slate-400">
                    Simulasikan tampilan hasil rancangan Anda di HP, Tablet, atau Komputer sebelum Publish.
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setPreviewDevice('phone')}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                      previewDevice === 'phone' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> HP
                  </button>
                  <button
                    onClick={() => setPreviewDevice('tablet')}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                      previewDevice === 'tablet' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    <Tablet className="w-3.5 h-3.5" /> Tablet
                  </button>
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                      previewDevice === 'desktop' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Desktop
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 flex justify-center overflow-x-auto">
                <div
                  style={{
                    width:
                      previewDevice === 'phone'
                        ? '360px'
                        : previewDevice === 'tablet'
                        ? '720px'
                        : '100%',
                    backgroundColor: draft.colorThemeJson.backgroundColor,
                    fontFamily: draft.typographyJson.fontFamily,
                    color: draft.colorThemeJson.textColor,
                  }}
                  className="rounded-2xl border border-slate-700 overflow-hidden transition-all shadow-2xl"
                >
                  <div
                    style={{
                      backgroundColor: draft.colorThemeJson.navColor,
                      borderBottom: `1px solid ${draft.colorThemeJson.borderColor}`,
                    }}
                    className={`px-4 py-3 flex items-center ${
                      draft.logoConfigJson.position === 'center'
                        ? 'justify-center'
                        : 'justify-between'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {draft.logoConfigJson.mainLogoUrl && (
                        <img
                          src={draft.logoConfigJson.mainLogoUrl}
                          alt="Preview Logo"
                          style={{ height: `${Math.min(44, draft.logoConfigJson.sizePx)}px` }}
                          className="object-contain"
                        />
                      )}
                      <span className="font-extrabold text-sm">PT GENVAR WORLD</span>
                    </div>
                    <span
                      style={{
                        backgroundColor: draft.colorThemeJson.buttonColor,
                        borderRadius: `${draft.buttonIconJson.borderRadiusPx}px`,
                      }}
                      className="px-3 py-1 text-[11px] font-bold text-white"
                    >
                      Dashboard Aktif
                    </span>
                  </div>

                  <div className="p-6 space-y-4">
                    <p
                      style={{ color: draft.colorThemeJson.secondaryColor }}
                      className="text-[11px] font-bold uppercase tracking-widest"
                    >
                      {draft.welcomeConfigJson.heading}
                    </p>
                    <h3 className="text-2xl font-extrabold">{draft.welcomeConfigJson.subtitle}</h3>
                    <p className="text-xs opacity-80">{draft.welcomeConfigJson.tagline}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        style={{
                          backgroundColor: draft.colorThemeJson.primaryColor,
                          borderRadius: `${draft.buttonIconJson.borderRadiusPx}px`,
                        }}
                        className="px-4 py-2 text-xs font-bold text-white"
                      >
                        {draft.welcomeConfigJson.buttonText}
                      </button>
                      <button
                        style={{
                          borderColor: draft.colorThemeJson.glowColor,
                          borderRadius: `${draft.buttonIconJson.borderRadiusPx}px`,
                        }}
                        className="border px-4 py-2 text-xs font-bold"
                      >
                        Jelajahi 70+ Modul
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : activeSection === 'backup' ? (
            <div className="space-y-5 text-xs">
              <div>
                <h2 className="text-base font-bold text-white">
                  15. Backup, Restore Versi & Auto-Register Modul Ekosistem
                </h2>
                <p className="text-xs text-slate-400">
                  Ekspor/impor file cadangan JSON, pulihkan versi sebelumnya, atau tambahkan/perbarui modul baru langsung secara otomatis.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                  <p className="font-bold text-white">Backup & Restore Konfigurasi JSON</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleExportBackup}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 font-bold text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh Backup Desain (.JSON)
                    </button>
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-950/60 px-3 py-2 font-bold text-emerald-200 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Restore dari File JSON
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => handleRestoreBackupFile(e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  <div className="pt-3 border-t border-slate-800 space-y-2 max-h-60 overflow-y-auto">
                    <p className="font-bold text-slate-300">Riwayat Versi Publikasi ({history.length})</p>
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1A33] px-3 py-2"
                      >
                        <div>
                          <p className="font-bold text-white">
                            v{h.versionNumber} {h.isPublished ? '(AKTIF)' : h.isDraft ? '(DRAFT)' : ''}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {h.authorEmail || 'system'} · {new Date(h.updatedAt).toLocaleString('id-ID')}
                          </p>
                        </div>
                        {!h.isPublished && (
                          <button
                            onClick={() => handleRollbackVersion(h.id)}
                            className="rounded-lg bg-slate-800 hover:bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Pulihkan
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Automatic Module Creator / Updater */}
                <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4 text-emerald-400" />
                    Update atau Tambah Modul Langsung Secara Otomatis
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Masukkan slug modul (baru atau yang sudah ada) untuk langsung mendaftarkan atau memperbaruinya di dashboard & sidebar tanpa merusak modul lama.
                  </p>
                  <input
                    type="text"
                    value={autoModSlug}
                    onChange={(e) => setAutoModSlug(e.target.value)}
                    placeholder="Slug modul (mis. genvar_aviation_pro)"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    value={autoModName}
                    onChange={(e) => setAutoModName(e.target.value)}
                    placeholder="Nama Modul Tampil (mis. GENVAR AVIATION PRO)"
                    className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    value={autoModTagline}
                    onChange={(e) => setAutoModTagline(e.target.value)}
                    placeholder="Tagline / Deskripsi singkat..."
                    className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
                  />
                  <div className="flex items-center gap-3">
                    <label className="text-[11px] text-slate-400">Warna Aksen:</label>
                    <input
                      type="color"
                      value={autoModColor}
                      onChange={(e) => setAutoModColor(e.target.value)}
                      className="w-10 h-8 rounded bg-transparent cursor-pointer"
                    />
                    <button
                      disabled={busy}
                      onClick={handleAutoSyncModule}
                      className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 font-bold text-white cursor-pointer"
                    >
                      Sinkronkan / Tambah Modul Sekarang
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // Settings Studio (16)
            <div className="space-y-4 text-xs">
              <div>
                <h2 className="text-base font-bold text-white">16. Settings Master Design Studio</h2>
                <p className="text-xs text-slate-400">
                  Konfigurasi kontrol manual, konfirmasi publikasi, dan batas upload media administrator.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1A33] cursor-pointer">
                  <span>Prioritaskan Mode Edit Manual Penuh (Non-Otomatis AI)</span>
                  <input
                    type="checkbox"
                    checked={draft.studioSettingsJson?.manualEditMode !== false}
                    onChange={(e) =>
                      updateDraftWithUndo((prev) => ({
                        ...prev,
                        studioSettingsJson: {
                          ...prev.studioSettingsJson,
                          manualEditMode: e.target.checked,
                        },
                      }))
                    }
                  />
                </label>
                <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1A33] cursor-pointer">
                  <span>Sinkronisasi Otomatis Modul Baru ke Dashboard & Sidebar</span>
                  <input
                    type="checkbox"
                    checked={draft.studioSettingsJson?.autoSyncNewModules !== false}
                    onChange={(e) =>
                      updateDraftWithUndo((prev) => ({
                        ...prev,
                        studioSettingsJson: {
                          ...prev.studioSettingsJson,
                          autoSyncNewModules: e.target.checked,
                        },
                      }))
                    }
                  />
                </label>
                <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1A33] cursor-pointer">
                  <span>Wajib Modal Konfirmasi Sebelum Publish Perubahan ke Publik</span>
                  <input
                    type="checkbox"
                    checked={draft.studioSettingsJson?.requirePublishConfirm !== false}
                    onChange={(e) =>
                      updateDraftWithUndo((prev) => ({
                        ...prev,
                        studioSettingsJson: {
                          ...prev.studioSettingsJson,
                          requirePublishConfirm: e.target.checked,
                        },
                      }))
                    }
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Publish Confirmation Modal */}
      {showPublishConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-emerald-500/60 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Konfirmasi Publikasi Global Website PT GENVAR WORLD
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Seluruh perubahan logo, warna tema, background, halaman pembuka, tipografi, dan tata letak akan langsung diterapkan ke seluruh pengguna secara global dan tersimpan di riwayat versi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowPublishConfirm(false)}
                className="rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                disabled={busy}
                onClick={handlePublishWebsite}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                {busy ? 'Mempublikasikan...' : 'Ya, Terapkan ke Website'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
