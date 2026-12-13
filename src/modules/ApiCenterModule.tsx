import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  Sparkles,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import type { ModuleId } from '../types/ecosystem.ts';

type ApiCenterStatus =
  | 'CONNECTED'
  | 'ACTIVE'
  | 'INVALID'
  | 'EXPIRED'
  | 'NOT CONFIGURED'
  | 'CONNECTION ERROR';

interface ApiProviderRecord {
  key: string;
  name: string;
  category: string;
  status: ApiCenterStatus;
  keyPresent: boolean;
  configuredEnvVar: string | null;
  acceptedEnvVars: string[];
  sourceLayer: 'environment_secrets' | 'firebase_config' | 'encrypted_db' | 'none';
  maskedPreview: string;
  usedByModules: string[];
  publicFreeAvailable: boolean;
  freeTierNote: string;
  lastCheckedAt: string;
  lastMessage: string;
  supportsLiveTest: boolean;
}

interface ApiCenterOverviewResponse {
  ok: boolean;
  generatedAt: string;
  providers: ApiProviderRecord[];
  summary: {
    total: number;
    connectedOrActive: number;
    notConfigured: number;
    issues: number;
    geminiActive: boolean;
    databaseActive: boolean;
    firebaseActive: boolean;
    appUrlConfigured: boolean;
    encryptionPinned: boolean;
  };
  freeTierAdvisory: string[];
  sync?: {
    syncedAt: string;
    updatedDeveloperAssets: number;
    updatedConnectProviders: number;
  };
}

function statusBadgeClasses(status: ApiCenterStatus): string {
  switch (status) {
    case 'CONNECTED':
      return 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300';
    case 'ACTIVE':
      return 'border-sky-500/60 bg-sky-950/70 text-sky-300';
    case 'INVALID':
    case 'EXPIRED':
    case 'CONNECTION ERROR':
      return 'border-rose-500/60 bg-rose-950/70 text-rose-300';
    default:
      return 'border-amber-500/50 bg-amber-950/50 text-amber-300';
  }
}

function StatusIcon({ status }: { status: ApiCenterStatus }) {
  if (status === 'CONNECTED' || status === 'ACTIVE') {
    return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  }
  if (status === 'NOT CONFIGURED') {
    return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
  }
  return <XCircle className="w-3.5 h-3.5 shrink-0" />;
}

export const ApiCenterModule: React.FC<{
  onBackHome: () => void;
  onNavigate?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigate }) => {
  const { firebaseUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const canAccess = isOwner || isAdmin;

  const [overview, setOverview] = useState<ApiCenterOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE_CONNECTED' | 'NOT_CONFIGURED' | 'ISSUES'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadOverview = useCallback(async () => {
    if (!firebaseUser || !canAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await megaApiFetch<ApiCenterOverviewResponse>('/api/api-center/overview');
      setOverview(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat GENVAR API CENTER.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, canAccess]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSync = async () => {
    setSyncing(true);
    setNotice('');
    setErrorMsg('');
    try {
      const data = await megaApiFetch<ApiCenterOverviewResponse>('/api/api-center/sync', {
        method: 'POST',
      });
      setOverview(data);
      setNotice(
        `Registry & Database tersinkron (${data.sync?.updatedDeveloperAssets ?? 0} aset developer, ${data.sync?.updatedConnectProviders ?? 0} provider Connect diperbarui).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sinkronisasi gagal.');
    } finally {
      setSyncing(false);
    }
  };

  const handleLiveTest = async (providerKey: string) => {
    setTestingKey(providerKey);
    setNotice('');
    setErrorMsg('');
    try {
      const data = await megaApiFetch<
        ApiCenterOverviewResponse & {
          result: { status: ApiCenterStatus; message: string; checkedAt: string };
        }
      >(`/api/api-center/test/${encodeURIComponent(providerKey)}`, {
        method: 'POST',
      });
      setOverview(data);
      setNotice(`[${providerKey}] ${data.result.status} — ${data.result.message}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pengujian koneksi gagal.');
    } finally {
      setTestingKey(null);
    }
  };

  const categories = useMemo(() => {
    if (!overview) return ['ALL'];
    return ['ALL', ...Array.from(new Set(overview.providers.map((p) => p.category)))];
  }, [overview]);

  const filteredProviders = useMemo(() => {
    if (!overview) return [];
    return overview.providers.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (statusFilter === 'ACTIVE_CONNECTED') {
        return p.status === 'CONNECTED' || p.status === 'ACTIVE';
      }
      if (statusFilter === 'NOT_CONFIGURED') {
        return p.status === 'NOT CONFIGURED';
      }
      if (statusFilter === 'ISSUES') {
        return p.status === 'INVALID' || p.status === 'EXPIRED' || p.status === 'CONNECTION ERROR';
      }
      return true;
    });
  }, [overview, statusFilter, categoryFilter]);

  if (!firebaseUser || !canAccess) {
    return (
      <div className="rounded-2xl border border-blue-500/30 bg-[#0B1A33] p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center mx-auto text-white shadow-lg">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-extrabold font-display text-white">
          GENVAR API CENTER — Khusus Owner & Super Admin
        </h2>
        <p className="text-xs text-slate-300 max-w-xl mx-auto leading-relaxed">
          Seluruh API key ekosistem PT GENVAR WORLD dikelola terpusat secara aman di server oleh Owner. Pengunjung publik tetap bebas menikmati seluruh fitur ekosistem secara gratis tanpa harus mengisi API key apa pun.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {!firebaseUser && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              Masuk dengan Akun Owner / Admin
            </button>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-xl border border-slate-700 bg-[#071224] hover:bg-slate-800 px-5 py-2.5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-[#0B1A33] via-[#0F2447] to-[#071224] p-6 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Dashboard Utama
            </button>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white shadow-md">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                  GENVAR API CENTER — Pusat Manajemen API & Secrets Server
                </h1>
                <p className="text-xs text-slate-300">
                  Kontrol terpusat satu pintu untuk seluruh integrasi AI, Database, Firebase, Peta, Nomerin, WhatsApp, Pembayaran & Keamanan Sesi.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sinkronkan Registry & DB
            </button>
            <button
              type="button"
              onClick={() => handleLiveTest('gemini_ai')}
              disabled={testingKey === 'gemini_ai'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {testingKey === 'gemini_ai' ? 'Menguji Gemini...' : 'Uji Live Gemini AI'}
            </button>
          </div>
        </div>

        {/* Security Architecture Notice */}
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-100 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-white">
              Arsitektur Zero-Prompt Publik & Penyimpanan Server-Side Aman
            </p>
            <p className="text-emerald-200/90 leading-relaxed">
              Seluruh API key dibaca langsung dari <strong>Secrets Environment Server</strong> dan tidak pernah dikirim utuh ke browser maupun ditagihkan ke pengunjung. Jika ingin menambah atau mengganti key permanen, atur di panel <strong>Settings → Secrets</strong> proyek Anda lalu tekan <em>Sinkronkan Registry & DB</em>.
            </p>
          </div>
        </div>
      </section>

      {notice && (
        <div className="rounded-xl border border-emerald-600/60 bg-emerald-950/50 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-600/60 bg-rose-950/50 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-xs text-slate-300">
          Memeriksa status seluruh penyedia API di server PT GENVAR WORLD...
        </div>
      ) : overview ? (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-blue-400" />
                Total Penyedia
              </p>
              <p className="mt-1 text-2xl font-extrabold font-mono-tabular text-white">
                {overview.summary.total}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-700/40 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                CONNECTED / ACTIVE
              </p>
              <p className="mt-1 text-2xl font-extrabold font-mono-tabular text-emerald-400">
                {overview.summary.connectedOrActive}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-700/40 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                NOT CONFIGURED (Opsional)
              </p>
              <p className="mt-1 text-2xl font-extrabold font-mono-tabular text-amber-300">
                {overview.summary.notConfigured}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-700/40 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-rose-400" />
                INVALID / EXPIRED / ERROR
              </p>
              <p className="mt-1 text-2xl font-extrabold font-mono-tabular text-rose-300">
                {overview.summary.issues}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                Kunci Sesi Permanen
              </p>
              <p
                className={`mt-1 text-sm font-extrabold uppercase ${
                  overview.summary.encryptionPinned ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {overview.summary.encryptionPinned ? 'ACTIVE (PINNED)' : 'RUNTIME EPHEMERAL'}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0B1A33] p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: `Semua (${overview.providers.length})` },
                { id: 'ACTIVE_CONNECTED', label: `Aktif / Terhubung (${overview.summary.connectedOrActive})` },
                { id: 'NOT_CONFIGURED', label: `Belum Disetel (${overview.summary.notConfigured})` },
                { id: 'ISSUES', label: `Bermasalah (${overview.summary.issues})` },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setStatusFilter(btn.id as typeof statusFilter)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    statusFilter === btn.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#071224] text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'Semua Kategori Layanan' : cat}
                </option>
              ))}
            </select>
          </div>

          {/* Providers Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredProviders.map((prov) => (
              <div
                key={prov.key}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                        {prov.category}
                      </span>
                      <h3 className="text-sm font-extrabold text-white mt-0.5">{prov.name}</h3>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-extrabold tracking-wide shrink-0 ${statusBadgeClasses(
                        prov.status
                      )}`}
                    >
                      <StatusIcon status={prov.status} />
                      {prov.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{prov.lastMessage}</p>

                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400">Variabel Aktif:</span>
                      <p className="font-mono text-sky-300 truncate">
                        {prov.configuredEnvVar || prov.acceptedEnvVars[0]}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Pratinjau Aman (Owner):</span>
                      <p className="font-mono text-emerald-300 truncate">
                        {prov.maskedPreview || 'Belum disetel'}
                      </p>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 space-y-1">
                    <p>
                      <strong className="text-slate-200">Modul Pengguna:</strong>{' '}
                      {prov.usedByModules.join(' · ')}
                    </p>
                    <p>
                      <strong className="text-slate-200">Info Kuota & Akses Gratis:</strong>{' '}
                      {prov.freeTierNote}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  <span className="text-[10px] font-mono text-slate-500">
                    Dicek: {new Date(prov.lastCheckedAt).toLocaleTimeString('id-ID')}
                  </span>
                  <div className="flex items-center gap-2">
                    {prov.supportsLiveTest && (
                      <button
                        type="button"
                        onClick={() => handleLiveTest(prov.key)}
                        disabled={testingKey === prov.key}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        {testingKey === prov.key ? 'Menguji...' : 'Uji Koneksi'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Free Tier & Operations Advisory */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Catatan Kuota Gratis, Skala Publik & Keamanan Secrets
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5">
              {overview.freeTierAdvisory.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {onNavigate && (
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('global_control_center')}
                  className="rounded-xl border border-slate-700 bg-[#071224] hover:border-blue-500 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Buka Global Control Center →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('asset_preservation')}
                  className="rounded-xl border border-slate-700 bg-[#071224] hover:border-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Buka Asset Preservation & Readiness →
                </button>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
