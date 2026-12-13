import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch, MegaModuleIcon } from '../mega/mega-types.ts';
import type { Suite51ModuleDef } from '../../lib/suite-51-70-catalog.ts';
import type {
  ModuleId,
  SuiteActivityLogRecord,
  SuiteBrowserStateRecord,
  SuiteModuleItemRecord,
  SuiteModuleSettingsRecord,
} from '../../types/ecosystem.ts';

export interface SuiteModulePayload {
  module: Suite51ModuleDef;
  items: SuiteModuleItemRecord[];
  favoriteItemIds: number[];
  settings: SuiteModuleSettingsRecord | null;
  activityLogs: SuiteActivityLogRecord[];
  browserState: SuiteBrowserStateRecord[];
  aiStatus: {
    openaiConfigured: boolean;
    geminiConfigured: boolean;
  };
}

export type SuiteTabId = 'workspace' | 'directory' | 'detail' | 'favorites' | 'history' | 'settings';

interface SuiteModuleShellProps {
  moduleSlug: string;
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
  extraTabs?: Array<{ id: string; label: string }>;
  renderWorkspace: (ctx: {
    data: SuiteModulePayload;
    reload: () => Promise<void>;
    selectedItem: SuiteModuleItemRecord | null;
    openDetail: (item: SuiteModuleItemRecord) => void;
    openCreateModal: (presetCategory?: string) => void;
    activeExtraTab: string;
  }) => React.ReactNode;
}

export const SuiteModuleShell: React.FC<SuiteModuleShellProps> = ({
  moduleSlug,
  onBackHome,
  extraTabs = [],
  renderWorkspace,
}) => {
  const { firebaseUser, dbUser, isAdmin, isOwner, signInWithGoogle } = useAuth();
  const [data, setData] = useState<SuiteModulePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const [activeTab, setActiveTab] = useState<SuiteTabId | string>('workspace');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedItem, setSelectedItem] = useState<SuiteModuleItemRecord | null>(null);

  // CRUD Modal State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingItem, setEditingItem] = useState<SuiteModuleItemRecord | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formCategory, setFormCategory] = useState('Umum');
  const [formSummary, setFormSummary] = useState('');
  const [formBody, setFormBody] = useState('');
  const [formRegion, setFormRegion] = useState('Indonesia');
  const [formCountryCode, setFormCountryCode] = useState('ID');
  const [formPeriodLabel, setFormPeriodLabel] = useState('2026');
  const [formSourceName, setFormSourceName] = useState('');
  const [formSourceUrl, setFormSourceUrl] = useState('');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formDocumentUrl, setFormDocumentUrl] = useState('');
  const [formDocumentName, setFormDocumentName] = useState('');
  const [formIsPrivate, setFormIsPrivate] = useState(false);
  const [savingForm, setSavingForm] = useState(false);

  // Delete Confirmation Modal
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<SuiteModuleItemRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Module Settings Form (Admin)
  const [cfgName, setCfgName] = useState('');
  const [cfgTagline, setCfgTagline] = useState('');
  const [cfgAccent, setCfgAccent] = useState('#2563EB');
  const [cfgHeaderUrl, setCfgHeaderUrl] = useState('');
  const [cfgShowDisclaimer, setCfgShowDisclaimer] = useState(true);
  const [cfgNotes, setCfgNotes] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  const loadModule = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await megaApiFetch<SuiteModulePayload>(
        `/api/suite51/module/${encodeURIComponent(moduleSlug)}`
      );
      setData(res);
      setSelectedItem((prev) => {
        if (prev) {
          const found = res.items.find((i) => i.id === prev.id);
          if (found) return found;
        }
        return res.items[0] || null;
      });
      if (res.settings) {
        setCfgName(res.settings.displayName || res.module.name);
        setCfgTagline(res.settings.tagline || res.module.tagline);
        setCfgAccent(res.settings.accentColor || res.module.accentColor);
        setCfgHeaderUrl(res.settings.customHeaderUrl || '');
        setCfgShowDisclaimer(res.settings.showDisclaimer);
        setCfgNotes(res.settings.notes || '');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat modul.');
    } finally {
      setLoading(false);
    }
  }, [moduleSlug]);

  useEffect(() => {
    loadModule();
    setActiveTab('workspace');
    setSelectedCategory('Semua');
    setSearchQuery('');
  }, [loadModule]);

  const canModifyItem = (item: SuiteModuleItemRecord) => {
    if (isAdmin || isOwner) return true;
    if (!dbUser) return false;
    return item.ownerUserId === dbUser.id;
  };

  const openDetail = (item: SuiteModuleItemRecord) => {
    setSelectedItem(item);
    setActiveTab('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCreateModal = (presetCategory?: string) => {
    if (!firebaseUser) {
      setErrorMsg('Silakan login dengan akun Google terlebih dahulu untuk menambah atau mengedit konten.');
      return;
    }
    const cats = data?.module.categories.filter((c) => c !== 'Semua') || ['Umum'];
    setEditingItem(null);
    setFormTitle('');
    setFormSubtitle('');
    setFormCategory(presetCategory && presetCategory !== 'Semua' ? presetCategory : cats[0] || 'Umum');
    setFormSummary('');
    setFormBody('');
    setFormRegion('Indonesia');
    setFormCountryCode('ID');
    setFormPeriodLabel('2026');
    setFormSourceName(dbUser?.displayName || 'Kontributor GENVAR');
    setFormSourceUrl('');
    setFormMediaUrl('');
    setFormDocumentUrl('');
    setFormDocumentName('');
    setFormIsPrivate(false);
    setShowFormModal(true);
  };

  const openEditModal = (item: SuiteModuleItemRecord) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormSubtitle(item.subtitle);
    setFormCategory(item.category);
    setFormSummary(item.summary);
    setFormBody(item.body);
    setFormRegion(item.region);
    setFormCountryCode(item.countryCode);
    setFormPeriodLabel(item.periodLabel);
    setFormSourceName(item.sourceName);
    setFormSourceUrl(item.sourceUrl);
    setFormMediaUrl(item.mediaUrl);
    setFormDocumentUrl(item.documentUrl);
    setFormDocumentName(item.documentName);
    setFormIsPrivate(item.isPrivate);
    setShowFormModal(true);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'media' | 'document' | 'header'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      setErrorMsg('Ukuran file maksimal 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      if (target === 'media') setFormMediaUrl(result);
      else if (target === 'header') setCfgHeaderUrl(result);
      else {
        setFormDocumentUrl(result);
        setFormDocumentName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setErrorMsg('');
    try {
      const payload = {
        moduleSlug,
        title: formTitle,
        subtitle: formSubtitle,
        category: formCategory,
        summary: formSummary,
        body: formBody,
        region: formRegion,
        countryCode: formCountryCode,
        periodLabel: formPeriodLabel,
        sourceName: formSourceName,
        sourceUrl: formSourceUrl,
        mediaUrl: formMediaUrl,
        documentUrl: formDocumentUrl,
        documentName: formDocumentName,
        isPrivate: formIsPrivate,
      };
      if (editingItem) {
        await megaApiFetch(`/api/suite51/items/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNoticeMsg('Konten berhasil diperbarui.');
      } else {
        await megaApiFetch('/api/suite51/items', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNoticeMsg('Konten baru berhasil ditambahkan.');
      }
      setShowFormModal(false);
      await loadModule();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      await megaApiFetch(`/api/suite51/items/${confirmDeleteItem.id}`, {
        method: 'DELETE',
      });
      setConfirmDeleteItem(null);
      setNoticeMsg('Konten berhasil dihapus.');
      if (selectedItem?.id === confirmDeleteItem.id) {
        setSelectedItem(null);
      }
      await loadModule();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus konten.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleFavorite = async (item: SuiteModuleItemRecord) => {
    if (!firebaseUser) {
      setErrorMsg('Login diperlukan untuk menyimpan favorit ke akun Anda.');
      return;
    }
    try {
      await megaApiFetch('/api/suite51/favorites/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemId: item.id, moduleSlug }),
      });
      await loadModule();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui favorit.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    setErrorMsg('');
    try {
      await megaApiFetch(`/api/suite51/settings/${encodeURIComponent(moduleSlug)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: cfgName,
          tagline: cfgTagline,
          accentColor: cfgAccent,
          customHeaderUrl: cfgHeaderUrl,
          showDisclaimer: cfgShowDisclaimer,
          notes: cfgNotes,
        }),
      });
      setNoticeMsg('Pengaturan modul berhasil disimpan ke PostgreSQL.');
      await loadModule();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan modul.');
    } finally {
      setSavingCfg(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.items.filter((item) => {
      const catOk = selectedCategory === 'Semua' || item.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, selectedCategory]);

  const favoriteItems = useMemo(() => {
    if (!data) return [];
    const favSet = new Set(data.favoriteItemIds);
    return data.items.filter((i) => favSet.has(i.id));
  }, [data]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center">
        <div className="inline-flex h-10 w-10 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
        <p className="mt-3 text-sm text-slate-300">Memuat ruang kerja modul PT GENVAR WORLD...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-800/70 bg-rose-950/30 p-6 space-y-3">
        <p className="text-sm font-semibold text-rose-200">{errorMsg || 'Modul gagal dimuat.'}</p>
        <button
          onClick={onBackHome}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Halaman Utama
        </button>
      </div>
    );
  }

  const modDef = data.module;
  const favSet = new Set(data.favoriteItemIds);
  const displayName = data.settings?.displayName || modDef.name;
  const displayTagline = data.settings?.tagline || modDef.tagline;
  const aiStatusLabel = data.aiStatus.openaiConfigured
    ? 'GENVAR AI — OpenAI TERHUBUNG'
    : data.aiStatus.geminiConfigured
    ? 'GENVAR AI (Gemini Server Aktif • OpenAI BELUM TERHUBUNG)'
    : 'GENVAR AI — BELUM TERHUBUNG';

  const coreTabs: Array<{ id: string; label: string }> = [
    { id: 'workspace', label: 'Ruang Kerja Utama' },
    ...extraTabs,
    { id: 'directory', label: `Direktori (${data.items.length})` },
    { id: 'detail', label: 'Halaman Detail' },
    { id: 'favorites', label: `Favorit (${favoriteItems.length})` },
    { id: 'history', label: 'Riwayat' },
    { id: 'settings', label: 'Pengaturan' },
  ];

  const isCustomWorkspaceTab =
    activeTab === 'workspace' || extraTabs.some((t) => t.id === activeTab);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section
        className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-[#0B1A33] via-[#0F2447] to-[#071224] p-5 sm:p-6 shadow-xl"
        style={
          data.settings?.customHeaderUrl
            ? {
                backgroundImage: `linear-gradient(rgba(7,18,36,0.86), rgba(7,18,36,0.92)), url(${data.settings.customHeaderUrl})`,
                backgroundSize: 'cover',
              }
            : undefined
        }
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0 border border-white/15"
              style={{
                background: `linear-gradient(135deg, ${modDef.primaryColor}, ${
                  data.settings?.accentColor || modDef.accentColor
                })`,
              }}
            >
              <MegaModuleIcon iconKey={modDef.iconKey} className="w-7 h-7" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
                <span className="rounded bg-blue-950/90 border border-blue-500/40 px-2 py-0.5 font-bold text-cyan-300">
                  MODUL {modDef.moduleNumber}
                </span>
                <span className="text-slate-400">• {modDef.categoryGroup}</span>
                <span className="text-emerald-400">• {aiStatusLabel}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white tracking-tight">
                {displayName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">{displayTagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => openCreateModal(selectedCategory)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              + Tambah Konten
            </button>
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-900/90 hover:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-100 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400" />
              Kembali ke Halaman Utama
            </button>
          </div>
        </div>

        {/* Disclaimer / Source Transparency */}
        {(data.settings?.showDisclaimer !== false) && modDef.disclaimer && (
          <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-950/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{modDef.disclaimer}</p>
          </div>
        )}
      </section>

      {/* Feedback Notifications */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-100 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <div className="flex items-center gap-2">
            {!firebaseUser && (
              <button
                onClick={signInWithGoogle}
                className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white cursor-pointer whitespace-nowrap"
              >
                Login Google
              </button>
            )}
            <button onClick={() => setErrorMsg('')} className="p-1 text-rose-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button onClick={() => setNoticeMsg('')} className="p-1 text-emerald-300 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Local Module Navigation Bar */}
      <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
        {coreTabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content By Tab */}
      {isCustomWorkspaceTab &&
        renderWorkspace({
          data,
          reload: loadModule,
          selectedItem,
          openDetail,
          openCreateModal,
          activeExtraTab: activeTab,
        })}

      {activeTab === 'directory' && (
        <section className="space-y-4">
          {/* Search & Category Filter */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Cari data di ${modDef.name}...`}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                onClick={() => openCreateModal(selectedCategory)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                + Tambah Konten
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {modDef.categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'bg-cyan-500 text-[#071224] font-bold'
                      : 'bg-slate-900 text-slate-300 border border-slate-700/80 hover:border-blue-500/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Cards Grid */}
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-sm text-slate-400">
              Belum ada konten yang sesuai filter. Klik <strong className="text-white">+ Tambah Konten</strong> untuk membuat entri baru.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const isFav = favSet.has(item.id);
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-blue-500/60 transition-colors p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      {item.mediaUrl && (
                        <img
                          src={item.mediaUrl}
                          alt={item.title}
                          className="w-full h-36 rounded-xl object-cover border border-slate-800"
                        />
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold text-cyan-300">
                          {item.category}
                          {item.periodLabel ? ` • ${item.periodLabel}` : ''}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.isPrivate && (
                            <span title="Privat" className="text-amber-400">
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <button
                            onClick={() => handleToggleFavorite(item)}
                            title={isFav ? 'Hapus Favorit' : 'Simpan Favorit'}
                            className={`p-1 rounded-lg cursor-pointer ${
                              isFav ? 'text-rose-400' : 'text-slate-400 hover:text-rose-300'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => openDetail(item)}
                        className="text-left block w-full cursor-pointer group"
                      >
                        <h3 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-2">
                          {item.title}
                        </h3>
                        {item.subtitle && (
                          <p className="text-xs text-blue-300 mt-0.5 line-clamp-1">{item.subtitle}</p>
                        )}
                      </button>

                      <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                        {item.summary || item.body}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2">
                      <button
                        onClick={() => openDetail(item)}
                        className="text-xs font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
                      >
                        Buka Detail →
                      </button>
                      <div className="flex items-center gap-1.5">
                        {canModifyItem(item) && (
                          <>
                            <button
                              onClick={() => openEditModal(item)}
                              title="Edit Konten"
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-blue-700 text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirmDeleteItem(item)}
                              title="Hapus Konten"
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'detail' && (
        <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 sm:p-6 space-y-5">
          {!selectedItem ? (
            <p className="text-sm text-slate-400">
              Pilih salah satu kartu dari Direktori untuk membaca detail lengkapnya.
            </p>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-semibold">
                    <span>{selectedItem.category}</span>
                    {selectedItem.region && <span>• {selectedItem.region}</span>}
                    {selectedItem.periodLabel && <span>• {selectedItem.periodLabel}</span>}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                    {selectedItem.title}
                  </h2>
                  {selectedItem.subtitle && (
                    <p className="text-sm text-blue-300">{selectedItem.subtitle}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggleFavorite(selectedItem)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      favSet.has(selectedItem.id)
                        ? 'bg-rose-600 text-white'
                        : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${favSet.has(selectedItem.id) ? 'fill-current' : ''}`}
                    />
                    {favSet.has(selectedItem.id) ? 'Tersimpan di Favorit' : 'Simpan Favorit'}
                  </button>
                  {canModifyItem(selectedItem) && (
                    <>
                      <button
                        onClick={() => openEditModal(selectedItem)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => setConfirmDeleteItem(selectedItem)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </>
                  )}
                </div>
              </div>

              {selectedItem.mediaUrl && (
                <img
                  src={selectedItem.mediaUrl}
                  alt={selectedItem.title}
                  className="w-full max-h-96 rounded-2xl object-cover border border-slate-800"
                />
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 space-y-4">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
                      Ringkasan
                    </h3>
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {selectedItem.summary}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-2">
                      Uraian & Referensi Lengkap
                    </h3>
                    <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {selectedItem.body}
                    </p>
                  </div>
                </div>

                <aside className="lg:col-span-4 space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2.5 text-xs">
                    <h4 className="font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      Metadata & Sumber
                    </h4>
                    <p className="text-slate-300">
                      <strong className="text-white">Sumber:</strong> {selectedItem.sourceName || 'PT GENVAR WORLD'}
                    </p>
                    <p className="text-slate-300">
                      <strong className="text-white">Negara / Wilayah:</strong> {selectedItem.countryCode} • {selectedItem.region}
                    </p>
                    <p className="text-slate-300">
                      <strong className="text-white">Status:</strong>{' '}
                      {selectedItem.verificationStatus === 'verified_reference'
                        ? 'Referensi Terkurasi'
                        : 'Kontribusi Pengguna'}
                    </p>
                    <p className="text-slate-400">
                      Diperbarui: {new Date(selectedItem.updatedAt).toLocaleString('id-ID')}
                    </p>
                    {selectedItem.sourceUrl && (
                      <a
                        href={selectedItem.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-semibold pt-1"
                      >
                        Buka Sumber Resmi
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {selectedItem.documentUrl && (
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2 text-xs">
                      <h4 className="font-bold text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-400" />
                        Lampiran Dokumen
                      </h4>
                      <p className="text-slate-300 truncate">
                        {selectedItem.documentName || 'Dokumen Terlampir'}
                      </p>
                      <a
                        href={selectedItem.documentUrl}
                        download={selectedItem.documentName || 'dokumen-genvar'}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh Dokumen
                      </a>
                    </div>
                  )}
                </aside>
              </div>
            </>
          )}
        </section>
      )}

      {activeTab === 'favorites' && (
        <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-rose-400" />
              Daftar Favorit Tersimpan ({favoriteItems.length})
            </h2>
          </div>
          {favoriteItems.length === 0 ? (
            <p className="text-sm text-slate-400">
              Belum ada konten yang ditandai favorit pada modul ini.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {favoriteItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex items-start justify-between gap-3"
                >
                  <button onClick={() => openDetail(item)} className="text-left min-w-0 flex-1 cursor-pointer">
                    <p className="text-xs text-cyan-400 font-semibold">{item.category}</p>
                    <p className="text-sm font-bold text-white truncate">{item.title}</p>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{item.summary}</p>
                  </button>
                  <button
                    onClick={() => handleToggleFavorite(item)}
                    className="p-2 text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                    title="Hapus dari favorit"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'history' && (
        <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            Riwayat Aktivitas Modul
          </h2>
          {data.activityLogs.length === 0 ? (
            <p className="text-sm text-slate-400">Belum ada riwayat aktivitas tercatat.</p>
          ) : (
            <div className="space-y-2">
              {data.activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-cyan-300 mr-2">{log.action}</span>
                    <span className="font-semibold text-white">{log.targetTitle}</span>
                    {log.details && <span className="text-slate-400 ml-2">— {log.details}</span>}
                  </div>
                  <span className="text-slate-500 font-mono-tabular">
                    {new Date(log.createdAt).toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'settings' && (
        <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-blue-400" />
              Pengaturan Modul ({modDef.name})
            </h2>
            {!isAdmin && !isOwner && (
              <span className="text-xs text-amber-300">Mode Baca (Hanya Admin/Owner yang dapat menyimpan perubahan)</span>
            )}
          </div>
          <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">Nama Tampilan Modul</span>
              <input
                type="text"
                value={cfgName}
                onChange={(e) => setCfgName(e.target.value)}
                disabled={!isAdmin && !isOwner}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">Warna Aksen</span>
              <input
                type="color"
                value={cfgAccent}
                onChange={(e) => setCfgAccent(e.target.value)}
                disabled={!isAdmin && !isOwner}
                className="w-full h-10 rounded-xl border border-slate-700 bg-[#071224] p-1"
              />
            </label>
            <label className="space-y-1 text-xs md:col-span-2">
              <span className="text-slate-300 font-semibold">Tagline Modul</span>
              <input
                type="text"
                value={cfgTagline}
                onChange={(e) => setCfgTagline(e.target.value)}
                disabled={!isAdmin && !isOwner}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
              />
            </label>
            <div className="space-y-1 text-xs md:col-span-2">
              <span className="text-slate-300 font-semibold">Gambar Banner Header Modul (Upload atau URL)</span>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={cfgHeaderUrl}
                  onChange={(e) => setCfgHeaderUrl(e.target.value)}
                  disabled={!isAdmin && !isOwner}
                  placeholder="https://... atau upload gambar"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                />
                {(isAdmin || isOwner) && (
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Banner
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, 'header')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-200 md:col-span-2">
              <input
                type="checkbox"
                checked={cfgShowDisclaimer}
                onChange={(e) => setCfgShowDisclaimer(e.target.checked)}
                disabled={!isAdmin && !isOwner}
              />
              Tampilkan catatan sumber & transparansi pada header modul
            </label>
            {(isAdmin || isOwner) && (
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingCfg}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  {savingCfg ? 'Menyimpan...' : 'Simpan Pengaturan Modul'}
                </button>
              </div>
            )}
          </form>
        </section>
      )}

      {/* Footer Brand Integrity */}
      <footer className="rounded-xl border border-slate-800/80 bg-[#071224] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          <strong className="text-slate-200">PT GENVAR WORLD</strong> • GJTV TELEVISIÓN HD • GENVAR AI — POWERED BY OPENAI
        </span>
        <span>ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.</span>
      </footer>

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                {editingItem ? 'Edit Konten Modul' : `Tambah Konten di ${modDef.name}`}
              </h3>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-slate-300 font-semibold">Judul *</span>
                  <input
                    required
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">Kategori</span>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  >
                    {modDef.categories
                      .filter((c) => c !== 'Semua')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">Subjudul</span>
                  <input
                    type="text"
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">Wilayah / Daerah</span>
                  <input
                    type="text"
                    value={formRegion}
                    onChange={(e) => setFormRegion(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">Periode / Tahun</span>
                  <input
                    type="text"
                    value={formPeriodLabel}
                    onChange={(e) => setFormPeriodLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-slate-300 font-semibold">Ringkasan</span>
                <textarea
                  rows={2}
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-slate-300 font-semibold">Isi / Uraian Lengkap</span>
                <textarea
                  rows={4}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">Nama Sumber / Referensi</span>
                  <input
                    type="text"
                    value={formSourceName}
                    onChange={(e) => setFormSourceName(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-300 font-semibold">URL Sumber Resmi (Opsional)</span>
                  <input
                    type="url"
                    value={formSourceUrl}
                    onChange={(e) => setFormSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-slate-300 font-semibold block">Upload Gambar</span>
                  <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-600 bg-[#071224] px-3 py-2 text-slate-300 cursor-pointer hover:border-blue-500">
                    <ImageIcon className="w-4 h-4 text-cyan-400" />
                    <span className="truncate">{formMediaUrl ? 'Gambar terpasang' : 'Pilih Gambar (maks 3.5MB)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileUpload(e, 'media')}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-300 font-semibold block">Upload Dokumen (PDF/TXT/DOCX)</span>
                  <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-600 bg-[#071224] px-3 py-2 text-slate-300 cursor-pointer hover:border-emerald-500">
                    <FolderOpen className="w-4 h-4 text-emerald-400" />
                    <span className="truncate">{formDocumentName || 'Pilih File Dokumen'}</span>
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv,.json,.doc,.docx,image/*"
                      onChange={(e) => handleFileUpload(e, 'document')}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 text-slate-200 pt-1">
                <input
                  type="checkbox"
                  checked={formIsPrivate}
                  onChange={(e) => setFormIsPrivate(e.target.checked)}
                />
                Simpan sebagai catatan privat (hanya tampil untuk akun Anda & admin)
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-bold text-white cursor-pointer"
                >
                  {savingForm ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Konten'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-800 bg-[#0B1A33] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">Konfirmasi Hapus Konten</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong className="text-white">{confirmDeleteItem.title}</strong> secara permanen?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteItem(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
