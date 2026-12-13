import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Crown,
  Database,
  Download,
  Edit3,
  Layers,
  Plus,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  MegaActivityLogItem,
  MegaModuleConfigItem,
  MegaModuleRecordItem,
  ModuleId,
} from '../types/ecosystem.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { MEGA_ROLE_LABELS, megaApiFetch } from '../components/mega/mega-types.ts';
import { Super2DChart, Super3DBarChart, type ChartDatum } from '../components/mega/SuperEcosystem3DCharts.tsx';

interface MasterOverviewResponse {
  modules: MegaModuleConfigItem[];
  users: Array<{
    id: number;
    email: string;
    displayName: string;
    role: string;
    creatorTier: string;
    createdAt: string;
  }>;
  divisions: MegaModuleRecordItem[];
  auditLogs: MegaActivityLogItem[];
  tableStats: Array<{ tableName: string; rowCount: number }>;
}

interface AnalyticsOverviewResponse {
  totals: { modules: number; records: number; users: number; unreadNotifications: number; events: number };
  modulesByCategory: ChartDatum[];
  recordsByModule: ChartDatum[];
  usersByRole: ChartDatum[];
}

export const GenvarMasterControlCenter: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
  onModulesChanged?: () => void;
}> = ({ onNavigateEcosystem, onModulesChanged }) => {
  const { firebaseUser, dbUser, isOwner, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'modules' | 'users' | 'divisions' | 'database' | 'audit'>('overview');
  const [master, setMaster] = useState<MasterOverviewResponse | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Add/Edit Module Modal
  const [showAddMod, setShowAddMod] = useState(false);
  const [modName, setModName] = useState('');
  const [modTagline, setModTagline] = useState('');
  const [modCategory, setModCategory] = useState('Teknologi & Inovasi');
  const [modColor, setModColor] = useState('#1D4ED8');
  const [modDesc, setModDesc] = useState('');
  const [editMod, setEditMod] = useState<MegaModuleConfigItem | null>(null);

  // Delete Module Confirm Modal
  const [confirmDeleteMod, setConfirmDeleteMod] = useState<MegaModuleConfigItem | null>(null);

  // New Division/Company entry
  const [divTitle, setDivTitle] = useState('');
  const [divDirector, setDivDirector] = useState('');
  const [divDesc, setDivDesc] = useState('');

  const canAccessMaster = isOwner || isAdmin || dbUser?.role === 'direktur';

  const loadMasterData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const anRes = await megaApiFetch<AnalyticsOverviewResponse>('/api/mega/analytics-overview');
      setAnalytics(anRes);
      if (firebaseUser && canAccessMaster) {
        const mRes = await megaApiFetch<MasterOverviewResponse>('/api/mega/master-overview');
        setMaster(mRes);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat Master Control Center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMasterData();
  }, [firebaseUser, canAccessMaster]);

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    try {
      await megaApiFetch('/api/mega/modules', {
        method: 'POST',
        body: JSON.stringify({
          name: modName.trim(),
          tagline: modTagline.trim() || 'Modul Ekosistem PT GENVAR WORLD',
          categoryGroup: modCategory,
          primaryColor: modColor,
          description: modDesc.trim(),
        }),
      });
      setModName('');
      setModTagline('');
      setModDesc('');
      setShowAddMod(false);
      setNotice('Modul baru berhasil dibuat dan diaktifkan di seluruh ekosistem.');
      onModulesChanged?.();
      loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah modul.');
    }
  };

  const handleToggleModule = async (m: MegaModuleConfigItem) => {
    try {
      await megaApiFetch(`/api/mega/modules/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !m.isEnabled }),
      });
      setNotice(`Modul "${m.name}" sekarang ${!m.isEnabled ? 'AKTIF' : 'NONAKTIF'}.`);
      onModulesChanged?.();
      loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status modul.');
    }
  };

  const handleSaveEditMod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMod) return;
    try {
      await megaApiFetch(`/api/mega/modules/${editMod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editMod.name,
          tagline: editMod.tagline,
          categoryGroup: editMod.categoryGroup,
          primaryColor: editMod.primaryColor,
          sortOrder: editMod.sortOrder,
        }),
      });
      setEditMod(null);
      setNotice('Pembaruan modul tersimpan.');
      onModulesChanged?.();
      loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui modul.');
    }
  };

  const confirmDeleteModule = async () => {
    if (!confirmDeleteMod) return;
    try {
      await megaApiFetch(`/api/mega/modules/${confirmDeleteMod.id}`, { method: 'DELETE' });
      setConfirmDeleteMod(null);
      setNotice(`Modul "${confirmDeleteMod.name}" berhasil dihapus.`);
      onModulesChanged?.();
      loadMasterData();
    } catch (err) {
      setConfirmDeleteMod(null);
      setErrorMsg(err instanceof Error ? err.message : 'Modul permanen tidak dapat dihapus.');
    }
  };

  const handleUpdateUserRole = async (userId: number, role: string) => {
    try {
      await megaApiFetch(`/api/mega/rbac/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setNotice('Role pengguna berhasil diperbarui.');
      loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah role pengguna.');
    }
  };

  const handleAddDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!divTitle.trim()) return;
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({
          moduleSlug: 'genvar_governance',
          recordKind: 'catalog',
          category: 'Divisi & Struktur',
          title: divTitle.trim(),
          subtitle: divDirector.trim() || 'Direktur Divisi Resmi',
          description: divDesc.trim(),
        }),
      });
      setDivTitle('');
      setDivDirector('');
      setDivDesc('');
      setNotice('Divisi / perusahaan resmi berhasil didaftarkan.');
      loadMasterData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah divisi.');
    }
  };

  const downloadJsonBackup = () => {
    if (!master) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'PT GENVAR WORLD Super Ecosystem',
      modulesCount: master.modules.length,
      usersCount: master.users.length,
      tableStats: master.tableStats,
      modules: master.modules,
      divisions: master.divisions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PT-GENVAR-WORLD-BACKUP-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Master Hero */}
      <section className="rounded-2xl border border-blue-500/40 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-emerald-950/40 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Crown className="w-4 h-4" />
            GENVAR MASTER CONTROL CENTER · PT GENVAR WORLD
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
            Pusat Kendali Ekosistem Digital Global
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Satu pusat administrasi untuk mengelola seluruh modul, perusahaan & divisi, hak akses 9 role, inspeksi Cloud SQL PostgreSQL, cadangan JSON, dan audit aktivitas sistem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canAccessMaster && (
            <>
              <button
                onClick={() => setShowAddMod(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" /> + TAMBAH MODUL
              </button>
              <button
                onClick={downloadJsonBackup}
                disabled={!master}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#071224] hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-blue-300 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Ekspor Backup JSON
              </button>
            </>
          )}
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {!canAccessMaster && (
        <div className="rounded-2xl border border-amber-700/60 bg-amber-950/40 p-5 text-xs text-amber-100 leading-relaxed">
          <strong>Akses Administrasi Penuh Terlindungi:</strong> Anda sedang melihat statistik ekosistem publik. Kontrol perubahan modul, pengguna, 9-role RBAC, dan inspeksi Cloud SQL hanya tersedia bagi <strong>Super Admin (Owner) / Direktur / Admin</strong> yang masuk.
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Ringkasan & Grafik 3D', icon: Activity },
          ...(canAccessMaster
            ? [
                { id: 'modules', label: `Kelola Modul (${master?.modules.length ?? 0})`, icon: Layers },
                { id: 'users', label: `Pengguna & 9 Role (${master?.users.length ?? 0})`, icon: Users },
                { id: 'divisions', label: `Perusahaan & Divisi (${master?.divisions.length ?? 0})`, icon: Building2 },
                { id: 'database', label: 'Inspeksi Cloud SQL', icon: Database },
                { id: 'audit', label: 'Audit Aktivitas', icon: Shield },
              ]
            : []),
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-xs text-slate-400">
          Menghubungkan ke pusat kendali PT GENVAR WORLD...
        </div>
      ) : (
        <>
          {/* TAB 1: Overview + 2D/3D Charts */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Modul Terdaftar', val: analytics?.totals.modules ?? 0, cls: 'text-white' },
                  { label: 'Total Rekaman DB', val: analytics?.totals.records ?? 0, cls: 'text-emerald-400' },
                  { label: 'Akun Pengguna', val: analytics?.totals.users ?? 0, cls: 'text-blue-400' },
                  { label: 'Agenda Kalender', val: analytics?.totals.events ?? 0, cls: 'text-amber-300' },
                  { label: 'Notifikasi Aktif', val: analytics?.totals.unreadNotifications ?? 0, cls: 'text-sky-300' },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                    <p className="text-[11px] text-slate-400">{k.label}</p>
                    <p className={`text-2xl font-extrabold font-mono-tabular mt-1 ${k.cls}`}>{k.val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Super3DBarChart
                  items={analytics?.modulesByCategory || []}
                  title="Grafik 3D Modul per Sektor Industri"
                />
                <Super2DChart
                  items={analytics?.recordsByModule || []}
                  title="Statistik 2D Data Tersimpan per Modul"
                  unitLabel="data"
                />
              </div>
            </div>
          )}

          {/* TAB 2: Modules Management */}
          {activeTab === 'modules' && canAccessMaster && master && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Daftar Seluruh Modul Ekosistem ({master.modules.length})
                </h3>
                <button
                  onClick={() => setShowAddMod(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Modul Baru
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">Urutan</th>
                      <th className="py-2 pr-3">Nama & Slug</th>
                      <th className="py-2 pr-3">Sektor</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {master.modules.map((m) => (
                      <tr key={m.id} className="border-b border-slate-800/60">
                        <td className="py-2.5 pr-3 font-mono-tabular text-slate-400">{m.sortOrder}</td>
                        <td className="py-2.5 pr-3">
                          <button
                            onClick={() => onNavigateEcosystem(m.slug as ModuleId)}
                            className="font-bold text-white hover:text-blue-400 text-left cursor-pointer"
                          >
                            {m.name}
                          </button>
                          <p className="text-[10px] font-mono-tabular text-slate-400">{m.slug}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">{m.categoryGroup}</td>
                        <td className="py-2.5 pr-3">
                          <button
                            onClick={() => handleToggleModule(m)}
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                              m.isEnabled
                                ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}
                          >
                            {m.isEnabled ? 'AKTIF' : 'NONAKTIF'}
                          </button>
                        </td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            onClick={() => setEditMod(m)}
                            className="text-blue-400 hover:text-blue-300 cursor-pointer"
                            title="Edit Modul"
                          >
                            <Edit3 className="w-4 h-4 inline" />
                          </button>
                          {!m.isCorePermanent && (
                            <button
                              onClick={() => setConfirmDeleteMod(m)}
                              className="text-rose-400 hover:text-rose-300 cursor-pointer"
                              title="Hapus Modul Kustom"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Users & 9-Role RBAC Console */}
          {activeTab === 'users' && canAccessMaster && master && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">
                Manajemen Pengguna & Hak Akses 9 Role (Super Admin Terkunci pada Pemilik)
              </h3>
              <div className="space-y-2">
                {master.users.map((u) => (
                  <div key={u.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-white">{u.displayName}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                        className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                      >
                        {Object.entries(MEGA_ROLE_LABELS).map(([roleKey, roleLabel]) => (
                          <option
                            key={roleKey}
                            value={roleKey}
                            disabled={roleKey === 'super_admin' && !isOwner}
                          >
                            {roleLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Companies & Divisions */}
          {activeTab === 'divisions' && canAccessMaster && master && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <form onSubmit={handleAddDivision} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Daftarkan Perusahaan / Divisi Baru</h3>
                <input
                  type="text"
                  required
                  value={divTitle}
                  onChange={(e) => setDivTitle(e.target.value)}
                  placeholder="Nama Perusahaan / Unit Usaha..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={divDirector}
                  onChange={(e) => setDivDirector(e.target.value)}
                  placeholder="Nama Direktur / Penanggung Jawab..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={divDesc}
                  onChange={(e) => setDivDesc(e.target.value)}
                  placeholder="Mandat operasional divisi..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
                />
                <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                  Simpan Divisi Resmi
                </button>
              </form>

              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white">Struktur Unit & Divisi Terdaftar ({master.divisions.length})</h3>
                {master.divisions.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                    <p className="font-bold text-white">{d.title}</p>
                    <p className="text-emerald-300 text-[11px]">{d.subtitle}</p>
                    <p className="text-slate-300 mt-1">{d.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: Cloud SQL Inspector */}
          {activeTab === 'database' && canAccessMaster && master && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Inspektur Tabel Cloud SQL PostgreSQL
                </h3>
                <button
                  onClick={downloadJsonBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh Snapshot JSON
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {master.tableStats.map((t) => (
                  <div key={t.tableName} className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="text-[11px] font-mono-tabular text-blue-300 truncate">{t.tableName}</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-white mt-1">
                      {t.rowCount.toLocaleString('id-ID')} baris
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: System Audit Logs */}
          {activeTab === 'audit' && canAccessMaster && master && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-white">Log Audit Keamanan & Perubahan Sistem</h3>
              <div className="space-y-1.5 max-h-96 overflow-y-auto">
                {master.auditLogs.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-bold text-emerald-400">{l.action}</span>
                      <span className="text-blue-300 ml-2">[{l.targetModule}]</span>
                      <p className="text-slate-300 mt-0.5">{l.details}</p>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      {new Date(l.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* + Add Module Modal */}
      {showAddMod && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateModule} className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Tambah Modul Ekosistem Baru</h3>
              <button type="button" onClick={() => setShowAddMod(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input type="text" required value={modName} onChange={(e) => setModName(e.target.value)} placeholder="Nama Modul (mis. GENVAR MARITIME)" className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <input type="text" value={modTagline} onChange={(e) => setModTagline(e.target.value)} placeholder="Tagline Modul" className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <div className="grid grid-cols-3 gap-2">
              <input type="text" value={modCategory} onChange={(e) => setModCategory(e.target.value)} placeholder="Sektor" className="col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
              <input type="color" value={modColor} onChange={(e) => setModColor(e.target.value)} className="w-full h-9 rounded border border-slate-700 bg-transparent" />
            </div>
            <textarea rows={2} value={modDesc} onChange={(e) => setModDesc(e.target.value)} placeholder="Deskripsi modul..." className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddMod(false)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">Batal</button>
              <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">Buat Modul</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Module Modal */}
      {editMod && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditMod} className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Edit Modul ({editMod.slug})</h3>
              <button type="button" onClick={() => setEditMod(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input type="text" required value={editMod.name} onChange={(e) => setEditMod({ ...editMod, name: e.target.value })} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <input type="text" value={editMod.tagline} onChange={(e) => setEditMod({ ...editMod, tagline: e.target.value })} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <div className="grid grid-cols-3 gap-2">
              <input type="text" value={editMod.categoryGroup} onChange={(e) => setEditMod({ ...editMod, categoryGroup: e.target.value })} className="col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
              <input type="number" value={editMod.sortOrder} onChange={(e) => setEditMod({ ...editMod, sortOrder: Number(e.target.value) || 0 })} className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditMod(null)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">Batal</button>
              <button type="submit" className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Custom Module */}
      {confirmDeleteMod && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-700 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Konfirmasi Hapus Modul</h3>
            <p className="text-xs text-slate-300">
              Apakah Anda yakin ingin menghapus modul <strong>"{confirmDeleteMod.name}"</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDeleteMod(null)} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300">Batal</button>
              <button onClick={confirmDeleteModule} className="rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
