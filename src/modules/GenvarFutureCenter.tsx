import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Bot,
  Box,
  Briefcase,
  Calculator,
  CalendarDays,
  CloudSun,
  Coins,
  Compass,
  Download,
  FolderKanban,
  GraduationCap,
  Layers,
  ListChecks,
  LogIn,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import { Future3DAnalytics } from '../components/future/Future3DAnalytics.tsx';
import { FuturePlannerAndFinance } from '../components/future/FuturePlannerAndFinance.tsx';
import { FutureCalculatorsAndCalendar } from '../components/future/FutureCalculatorsAndCalendar.tsx';
import { FutureKnowledgeSkillsAndCollections } from '../components/future/FutureKnowledgeSkillsAndCollections.tsx';
import { FutureProductivityAndWriting } from '../components/future/FutureProductivityAndWriting.tsx';
import { FutureAdminBuilder } from '../components/future/FutureAdminBuilder.tsx';
import {
  formatIdr,
  futureApiFetch,
  type FutureCalculatorDef,
  type FutureCustomModule,
  type FutureKnowledgeItem,
  type FutureOverviewResponse,
  type FutureSettingsData,
} from '../components/future/future-types.ts';
import type { FutureSkillTrack } from '../lib/future-seed-data.ts';
import type { ModuleId } from '../types/ecosystem.ts';

type FutureTabId =
  | 'dashboard'
  | 'dreams'
  | 'planner'
  | 'business'
  | 'finance'
  | 'knowledge'
  | 'calendar'
  | 'calculators'
  | 'productivity'
  | 'skills'
  | 'collections'
  | 'ai_writing'
  | 'admin_builder'
  | `custom:${string}`;

interface Props {
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
  initialSharedDocToken?: string;
}

interface WeatherState {
  loading: boolean;
  available: boolean;
  temperatureC?: number | null;
  humidityPct?: number | null;
  windSpeedKmh?: number | null;
  source?: string;
  reason?: string;
}

export const GenvarFutureCenter: React.FC<Props> = ({
  onBackHome,
  onNavigateEcosystem,
  initialSharedDocToken,
}) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const canAdmin = isOwner || isAdmin;
  const isAuthenticated = Boolean(firebaseUser && dbUser);

  const [activeTab, setActiveTab] = useState<FutureTabId>('dashboard');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<FutureSettingsData | null>(null);
  const [knowledge, setKnowledge] = useState<FutureKnowledgeItem[]>([]);
  const [calculators, setCalculators] = useState<FutureCalculatorDef[]>([]);
  const [customModules, setCustomModules] = useState<FutureCustomModule[]>([]);
  const [skillTracks, setSkillTracks] = useState<FutureSkillTrack[]>([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [overview, setOverview] = useState<FutureOverviewResponse | null>(null);
  const [backupNotice, setBackupNotice] = useState('');

  // Public shared document state (when ?future_doc=<token>)
  const [sharedDoc, setSharedDoc] = useState<{
    docType: string;
    title: string;
    content: string;
    updatedAt: string;
  } | null>(null);

  // Live Digital Clock & Automatic Date
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Optional Real Weather via Open-Meteo
  const [weather, setWeather] = useState<WeatherState>({
    loading: false,
    available: false,
    reason: 'Klik Cek Cuaca untuk membaca cuaca nyata lokasi Anda.',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const boot = await futureApiFetch<{
        settings: FutureSettingsData | null;
        knowledge: FutureKnowledgeItem[];
        calculators: FutureCalculatorDef[];
        customModules: FutureCustomModule[];
        skillTracks: FutureSkillTrack[];
        aiConfigured: boolean;
      }>('/bootstrap');

      setSettings(boot.settings);
      setKnowledge(boot.knowledge || []);
      setCalculators(boot.calculators || []);
      setCustomModules(boot.customModules || []);
      setSkillTracks(boot.skillTracks || []);
      setAiConfigured(Boolean(boot.aiConfigured));

      if (firebaseUser) {
        const ov = await futureApiFetch<FutureOverviewResponse>('/overview');
        setOverview(ov);
      } else {
        setOverview(null);
      }
    } catch (err) {
      console.error('[FUTURE] Load failed:', err);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!initialSharedDocToken) return;
    fetch(`/api/future/documents/share/${encodeURIComponent(initialSharedDocToken)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.document) setSharedDoc(d.document);
      })
      .catch(() => undefined);
  }, [initialSharedDocToken]);

  const fetchRealWeather = () => {
    if (!('geolocation' in navigator)) {
      setWeather({
        loading: false,
        available: false,
        reason: 'Browser tidak mendukung geolokasi.',
      });
      return;
    }
    setWeather({ loading: true, available: false });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await futureApiFetch<WeatherState>(
            `/weather?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          setWeather({ ...data, loading: false });
        } catch {
          setWeather({
            loading: false,
            available: false,
            reason: 'Gagal terhubung ke API cuaca.',
          });
        }
      },
      () => {
        setWeather({
          loading: false,
          available: false,
          reason: 'Izin lokasi ditolak pengguna.',
        });
      },
      { timeout: 6000 }
    );
  };

  const handleExportBackup = async () => {
    if (!isAuthenticated) {
      signInWithGoogle();
      return;
    }
    try {
      const data = await futureApiFetch<Record<string, unknown>>('/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GENVAR-FUTURE-BACKUP-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice('Cadangan data JSON berhasil diunduh.');
    } catch (err: unknown) {
      setBackupNotice(err instanceof Error ? err.message : 'Gagal membuat cadangan.');
    }
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAuthenticated) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const res = await futureApiFetch<{ restoredCount: number }>('/backup/restore', {
          method: 'POST',
          body: JSON.stringify(parsed),
        });
        setBackupNotice(`Pemulihan selesai: ${res.restoredCount} entri berhasil dipulihkan.`);
        await loadAll();
      } catch {
        setBackupNotice('Format berkas cadangan JSON tidak valid.');
      }
    };
    reader.readAsText(file);
  };

  const customCategoriesByGroup = useMemo(() => {
    const cats = settings?.customCategoriesJson || [];
    return {
      planner: cats.filter((c) => c.group === 'planner').map((c) => c.name),
      knowledge: cats.filter((c) => c.group === 'knowledge').map((c) => c.name),
      collection: cats.filter((c) => c.group === 'collection').map((c) => c.name),
    };
  }, [settings]);

  const timeString = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateString = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const navTabs: Array<{ id: FutureTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard Masa Depan', icon: Box },
    { id: 'dreams', label: 'Pusat Impian', icon: Sparkles },
    { id: 'planner', label: 'Perencana Sukses', icon: Compass },
    { id: 'business', label: 'Kesuksesan Bisnis', icon: Briefcase },
    { id: 'finance', label: 'Perencana Keuangan', icon: Coins },
    { id: 'knowledge', label: 'Pengetahuan', icon: BookOpen },
    { id: 'ai_writing', label: 'Future AI & Menulis', icon: Bot },
    { id: 'calendar', label: 'Kalender', icon: CalendarDays },
    { id: 'calculators', label: '14 Kalkulator', icon: Calculator },
    { id: 'productivity', label: 'Produktivitas', icon: ListChecks },
    { id: 'skills', label: 'Skill & Sertifikat', icon: GraduationCap },
    { id: 'collections', label: 'Kotak Koleksi', icon: FolderKanban },
  ];

  const publishedCustomModules = customModules.filter((m) => m.isActive && (m.isPublished || canAdmin));
  const selectedCustomModule = activeTab.startsWith('custom:')
    ? publishedCustomModules.find((m) => `custom:${m.moduleSlug}` === activeTab) || null
    : null;

  const m = overview?.metrics;

  if (sharedDoc) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="rounded-2xl border border-blue-700/60 bg-[#0B1A33] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-emerald-400">
              DOKUMEN PUBLIK GENVAR FUTURE · {sharedDoc.docType}
            </span>
            <button
              onClick={() => setSharedDoc(null)}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Masuk ke Ekosistem Utama
            </button>
          </div>
          <h1 className="text-2xl font-bold text-white">{sharedDoc.title}</h1>
          <pre className="text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
            {sharedDoc.content}
          </pre>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Official Hero Header */}
      <header className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-[#08203E] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <DivisionEmblem divisionId="genvar_future" size={56} className="shrink-0" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-emerald-400">
                <span>{settings?.parentCompany || 'PT GENVAR WORLD — GJTV TELEVISIÓN HD'}</span>
                <span>·</span>
                <button
                  onClick={onBackHome}
                  className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" /> Kembali ke Beranda
                </button>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight text-white">
                {settings?.brandName || 'GENVAR FUTURE & SUCCESS CENTER'}
              </h1>
              <p className="text-xs font-semibold tracking-wider text-blue-300">
                {settings?.slogan || 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.'}
              </p>
            </div>
          </div>

          {/* Live Clock, Date & Optional Weather */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-slate-700/80 bg-[#071224] px-4 py-2.5 text-right">
              <p className="text-lg font-bold font-mono tabular-nums text-white leading-none">
                {timeString}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{dateString}</p>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-[#071224] px-3.5 py-2 text-xs">
              {weather.available ? (
                <div className="flex items-center gap-2">
                  <CloudSun className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <p className="font-mono tabular-nums font-bold text-white">
                      {weather.temperatureC}°C · Lembap {weather.humidityPct}%
                    </p>
                    <p className="text-[10px] text-emerald-400">{weather.source}</p>
                  </div>
                </div>
              ) : (
                <button
                  onClick={fetchRealWeather}
                  disabled={weather.loading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-white cursor-pointer"
                  title={weather.reason}
                >
                  <CloudSun className="w-4 h-4 text-blue-400" />
                  <span>{weather.loading ? 'Mengambil Cuaca...' : 'Cek Cuaca Nyata'}</span>
                </button>
              )}
            </div>

            {!isAuthenticated && (
              <button
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <LogIn className="w-4 h-4" /> Masuk untuk Simpan Data
              </button>
            )}
          </div>
        </div>

        {/* Sub-module Horizontal Navigation */}
        <nav className="mt-5 pt-4 border-t border-slate-800/90 flex items-center gap-1.5 overflow-x-auto pb-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#071224] text-slate-300 border border-slate-800 hover:border-blue-500/60 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          {publishedCustomModules.map((cm) => {
            const cKey: FutureTabId = `custom:${cm.moduleSlug}`;
            const active = activeTab === cKey;
            return (
              <button
                key={cm.id}
                onClick={() => setActiveTab(cKey)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                  active
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-[#071224] border-emerald-700/50 text-emerald-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{cm.title}</span>
              </button>
            );
          })}

          {canAdmin && (
            <button
              onClick={() => setActiveTab('admin_builder')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                activeTab === 'admin_builder'
                  ? 'bg-cyan-500 border-cyan-400 text-[#071224]'
                  : 'bg-[#071224] border-cyan-600/60 text-cyan-300 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Admin & Module Builder</span>
            </button>
          )}
        </nav>
      </header>

      {/* Active Workspace Views */}
      {loading && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300">
          Memuat ruang kerja GENVAR FUTURE & SUCCESS CENTER...
        </div>
      )}

      {/* 1. DASHBOARD MASA DEPAN */}
      {!loading && activeTab === 'dashboard' && (
        <div className="space-y-6">
          {!isAuthenticated && (
            <div className="rounded-2xl border border-blue-700/60 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-200">
                Masuk dengan akun Anda untuk mencatat impian, keuangan nyata, kalender, bisnis, dan melihat grafik 3D pribadi Anda. Seluruh angka statistik dimulai dari <strong>0</strong> (tanpa data palsu).
              </p>
              <button
                onClick={signInWithGoogle}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Masuk Sekarang
              </button>
            </div>
          )}

          {/* 5 Core Real-Data KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Perkembangan Hidup</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {m?.plansPct ?? 0}%
              </p>
              <p className="text-[11px] text-blue-300 mt-1">
                {m?.completedPlans ?? 0}/{m?.plansTotal ?? 0} rencana selesai
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Perkembangan Usaha</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {formatIdr(m?.businessNetProfitIdr ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {m?.businessCount ?? 0} proyek bisnis nyata
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Target Keuangan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {m?.wealthProgressPct ?? 0}%
              </p>
              <p className="text-[11px] text-emerald-300 mt-1">
                Kas bersih {formatIdr(m?.netCashflowIdr ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Produktivitas Kerja</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-blue-400 mt-1">
                {m?.productivityPct ?? 0}%
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {m?.completedTodos ?? 0}/{m?.todosTotal ?? 0} tugas selesai
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">Pencapaian Impian</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                {m?.dreamAvgPct ?? 0}%
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {m?.achievedDreams ?? 0}/{m?.dreamsTotal ?? 0} impian tercapai
              </p>
            </div>
          </div>

          {/* Interactive 3D & 2D Analytics */}
          <Future3DAnalytics
            overview={overview}
            onQuickJump={(tab) => setActiveTab(tab as FutureTabId)}
          />

          {/* Reminders, Tasks, & Backup */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400" />
                  Kalender & Pengingat Otomatis
                </h3>
                <button
                  onClick={() => setActiveTab('calendar')}
                  className="text-xs text-blue-400 hover:underline cursor-pointer"
                >
                  Kelola Kalender →
                </button>
              </div>
              {!overview || overview.activeReminders.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">
                  Belum ada jadwal mendatang. Tambahkan rapat, tenggat bisnis, atau ulang tahun di menu Kalender.
                </p>
              ) : (
                <div className="space-y-2">
                  {overview.activeReminders.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-white truncate">{ev.title}</span>
                      <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                        {ev.eventDate} {ev.eventTime}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Statistik Ekosistem & Cadangan Data (Backup / Restore)
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums bg-[#071224] rounded-xl p-3">
                <div>
                  <span className="text-[10px] text-slate-400 block font-sans">Koleksi Kotak</span>
                  <span className="text-white font-bold">{m?.collectionBoxesTotal ?? 0}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-sans">Item Koleksi</span>
                  <span className="text-white font-bold">{m?.collectionItemsTotal ?? 0}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-sans">Sertifikat Skill</span>
                  <span className="text-emerald-400 font-bold">{m?.passedSkills ?? 0}/9</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-sans">Dokumen</span>
                  <span className="text-blue-400 font-bold">{m?.documentsTotal ?? 0}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Backup Data (JSON)
                </button>
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-500 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Restore Cadangan</span>
                  <input type="file" accept="application/json,.json" onChange={handleRestoreBackup} className="hidden" />
                </label>
                {backupNotice && <span className="text-xs text-emerald-300">{backupNotice}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2..5 DREAMS, PLANNER, BUSINESS, FINANCE */}
      {!loading &&
        (activeTab === 'dreams' ||
          activeTab === 'planner' ||
          activeTab === 'business' ||
          activeTab === 'finance') && (
          <FuturePlannerAndFinance
            activeSection={activeTab}
            overview={overview}
            customPlannerCategories={customCategoriesByGroup.planner}
            isAuthenticated={isAuthenticated}
            onRequireLogin={signInWithGoogle}
            onRefresh={loadAll}
          />
        )}

      {/* 8 & 9 CALCULATORS & CALENDAR */}
      {!loading && (activeTab === 'calculators' || activeTab === 'calendar') && (
        <FutureCalculatorsAndCalendar
          activeSection={activeTab}
          overview={overview}
          customCalculators={calculators}
          isAuthenticated={isAuthenticated}
          onRequireLogin={signInWithGoogle}
          onRefresh={loadAll}
        />
      )}

      {/* 6, 11, 12 KNOWLEDGE, SKILLS, COLLECTIONS */}
      {!loading &&
        (activeTab === 'knowledge' ||
          activeTab === 'skills' ||
          activeTab === 'collections') && (
          <FutureKnowledgeSkillsAndCollections
            activeSection={activeTab}
            knowledge={knowledge}
            skillTracks={skillTracks}
            overview={overview}
            customKnowledgeCategories={customCategoriesByGroup.knowledge}
            customCollectionCategories={customCategoriesByGroup.collection}
            userName={dbUser?.displayName || firebaseUser?.email || 'Pengguna PT GENVAR WORLD'}
            isAdmin={canAdmin}
            isAuthenticated={isAuthenticated}
            onRequireLogin={signInWithGoogle}
            onRefresh={loadAll}
          />
        )}

      {/* 7, 10, 14 PRODUCTIVITY & AI AUTOMATIC WRITING */}
      {!loading && (activeTab === 'productivity' || activeTab === 'ai_writing') && (
        <FutureProductivityAndWriting
          activeSection={activeTab}
          overview={overview}
          aiConfigured={aiConfigured}
          isAuthenticated={isAuthenticated}
          onRequireLogin={signInWithGoogle}
          onRefresh={loadAll}
          onNavigateEcosystem={onNavigateEcosystem}
        />
      )}

      {/* 15. SUPER ADMIN & MODULE BUILDER */}
      {!loading && activeTab === 'admin_builder' && canAdmin && (
        <FutureAdminBuilder
          settings={settings}
          customModules={customModules}
          customCalculators={calculators}
          onRefresh={loadAll}
          onJumpToCollections={() => setActiveTab('collections')}
        />
      )}

      {/* DYNAMIC RENDERING OF ADMIN-BUILT CUSTOM MODULES */}
      {!loading && selectedCustomModule && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
            {selectedCustomModule.imageUrl && (
              <img
                src={selectedCustomModule.imageUrl}
                alt={selectedCustomModule.title}
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover"
              />
            )}
            <div className="p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                MODUL DINAMIS PT GENVAR WORLD
              </p>
              <h2 className="text-xl font-bold text-white mt-1" style={{ color: selectedCustomModule.primaryColor }}>
                {selectedCustomModule.title}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{selectedCustomModule.subtitle}</p>
            </div>
          </div>

          <div className="space-y-4">
            {selectedCustomModule.pagesJson.map((page) => (
              <div key={page.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-white">{page.title}</h3>
                  <p className="text-xs text-slate-400">{page.description}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {page.features.map((feat) => (
                    <div key={feat.id} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5">
                      <p className="text-xs font-bold text-blue-300">{feat.title}</p>
                      <p className="text-xs text-slate-200 whitespace-pre-line">{feat.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
