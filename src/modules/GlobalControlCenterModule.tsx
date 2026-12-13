import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Blocks,
  Code2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Orbit,
  Plus,
  Search,
  Server,
  Share2,
  ShieldCheck,
  Trash2,
  Workflow,
} from 'lucide-react';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  ExpansionAppDirectoryItem,
  ExpansionDeveloperAssetItem,
  MegaModuleConfigItem,
  ModuleId,
  SocialLinkItem,
} from '../types/ecosystem.ts';

export const GlobalControlCenterModule: React.FC<{
  onBackHome: () => void;
  onNavigate: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigate }) => {
  const { firebaseUser, isAdmin, isOwner } = useAuth();
  const canManage = isAdmin || isOwner;

  const [tab, setTab] = useState<'overview' | 'modules' | 'social' | 'developer' | 'apps'>('overview');
  const [devSubTab, setDevSubTab] = useState<
    | 'keys'
    | 'api_docs'
    | 'db'
    | 'code'
    | 'nocode'
    | 'lowcode'
    | 'plugins'
    | 'integrations'
    | 'monitoring'
  >('keys');

  const [modules, setModules] = useState<MegaModuleConfigItem[]>([]);
  const [modSearch, setModSearch] = useState('');
  const [devAssets, setDevAssets] = useState<ExpansionDeveloperAssetItem[]>([]);
  const [apps, setApps] = useState<ExpansionAppDirectoryItem[]>([]);
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>([]);
  const [dbTables, setDbTables] = useState<Array<{ table: string; rows: number; category: string }>>([]);
  const [runtime, setRuntime] = useState<{ uptimeSec: number; memoryRssMb: number; heapUsedMb: number; nodeVersion: string } | null>(null);
  const [notice, setNotice] = useState('');

  // Developer Code / No-Code / API Key Meta Editors
  const [selectedCodeId, setSelectedCodeId] = useState<number | null>(null);
  const [codeDraft, setCodeDraft] = useState('');
  const [nocodeBlocks, setNocodeBlocks] = useState<Array<{ id: string; type: string; title: string; body: string }>>([]);
  const [newAssetKind, setNewAssetKind] = useState<'api_key_meta' | 'source_code' | 'plugin'>('api_key_meta');
  const [newAssetTitle, setNewAssetTitle] = useState('');
  const [newAssetEnv, setNewAssetEnv] = useState('');
  const [newAssetDesc, setNewAssetDesc] = useState('');

  // App directory create form
  const [newAppName, setNewAppName] = useState('');
  const [newAppCategory, setNewAppCategory] = useState('Produktivitas');
  const [newAppUrl, setNewAppUrl] = useState('');
  const [newAppDesc, setNewAppDesc] = useState('');

  const loadAll = async () => {
    try {
      const [bootRes, megaBoot, devRes, appsRes, socialRes] = await Promise.all([
        megaApiFetch<{ runtime: typeof runtime }>('/api/expansion/bootstrap'),
        megaApiFetch<{ modules: MegaModuleConfigItem[] }>('/api/mega/bootstrap'),
        megaApiFetch<{ assets: ExpansionDeveloperAssetItem[] }>('/api/expansion/developer/assets'),
        megaApiFetch<{ apps: ExpansionAppDirectoryItem[] }>('/api/expansion/app-directory'),
        megaApiFetch<{ items: SocialLinkItem[] }>('/api/social-links'),
      ]);
      if (bootRes.runtime) setRuntime(bootRes.runtime);
      setModules(megaBoot.modules || []);
      setDevAssets(devRes.assets || []);
      setApps(appsRes.apps || []);
      setSocialLinks(socialRes.items || []);

      const codeAsset = (devRes.assets || []).find((a) => a.assetKind === 'source_code');
      if (codeAsset) {
        setSelectedCodeId(codeAsset.id);
        setCodeDraft(codeAsset.codeOrConfig);
      }
      const nocodeAsset = (devRes.assets || []).find((a) => a.assetKind === 'nocode_page');
      if (nocodeAsset) {
        try {
          setNocodeBlocks(JSON.parse(nocodeAsset.codeOrConfig));
        } catch {
          setNocodeBlocks([]);
        }
      }

      if (canManage) {
        const dbRes = await megaApiFetch<{ tables: typeof dbTables }>('/api/expansion/developer/db-stats');
        setDbTables(dbRes.tables || []);
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    loadAll();
  }, [firebaseUser, canManage]);

  const filteredModules = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q) ||
        m.categoryGroup.toLowerCase().includes(q)
    );
  }, [modules, modSearch]);

  const handleSaveDevCode = async () => {
    if (!selectedCodeId) return;
    setNotice('');
    try {
      const res = await megaApiFetch<{ asset: ExpansionDeveloperAssetItem }>(
        `/api/expansion/developer/assets/${selectedCodeId}`,
        { method: 'PATCH', body: JSON.stringify({ codeOrConfig: codeDraft }) }
      );
      setDevAssets((prev) => prev.map((a) => (a.id === selectedCodeId ? res.asset : a)));
      setNotice('Kode sumber / konfigurasi berhasil disimpan ke PostgreSQL.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan kode.');
    }
  };

  const handleSaveNocode = async () => {
    const nocodeAsset = devAssets.find((a) => a.assetKind === 'nocode_page');
    if (!nocodeAsset) return;
    setNotice('');
    try {
      const res = await megaApiFetch<{ asset: ExpansionDeveloperAssetItem }>(
        `/api/expansion/developer/assets/${nocodeAsset.id}`,
        { method: 'PATCH', body: JSON.stringify({ codeOrConfig: JSON.stringify(nocodeBlocks) }) }
      );
      setDevAssets((prev) => prev.map((a) => (a.id === nocodeAsset.id ? res.asset : a)));
      setNotice('Tata letak halaman No-Code tersimpan.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan No-Code.');
    }
  };

  const handleAddDevAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      const res = await megaApiFetch<{ asset: ExpansionDeveloperAssetItem }>('/api/expansion/developer/assets', {
        method: 'POST',
        body: JSON.stringify({
          assetKind: newAssetKind,
          title: newAssetTitle,
          envVarName: newAssetEnv,
          codeOrConfig: newAssetDesc,
        }),
      });
      setDevAssets((prev) => [...prev, res.asset]);
      setNewAssetTitle('');
      setNewAssetEnv('');
      setNewAssetDesc('');
      setNotice('Aset Developer Center berhasil ditambahkan.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Hanya admin yang dapat menambah aset.');
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const data = await megaApiFetch<Record<string, unknown>>('/api/expansion/developer/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pt-genvar-world-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Backup JSON ekosistem berhasil diunduh.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Hanya admin yang dapat mengunduh backup.');
    }
  };

  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      const res = await megaApiFetch<{ app: ExpansionAppDirectoryItem }>('/api/expansion/app-directory', {
        method: 'POST',
        body: JSON.stringify({
          name: newAppName,
          category: newAppCategory,
          officialUrl: newAppUrl,
          description: newAppDesc,
          integrationStatus: 'BELUM TERHUBUNG',
        }),
      });
      setApps((prev) => [...prev, res.app]);
      setNewAppName('');
      setNewAppUrl('');
      setNewAppDesc('');
      setNotice('Aplikasi baru berhasil ditambahkan ke Direktori Dunia.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Hanya admin yang dapat menambah aplikasi.');
    }
  };

  const apiKeyAssets = devAssets.filter((a) => a.assetKind === 'api_key_meta');
  const codeAssets = devAssets.filter((a) => a.assetKind === 'source_code');
  const pluginAssets = devAssets.filter((a) => a.assetKind === 'plugin');
  const integrationAssets = devAssets.filter((a) => a.assetKind === 'integration');
  const lowcodeAssets = devAssets.filter((a) => a.assetKind === 'lowcode_flow');

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 space-y-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Dashboard Utama
          </button>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-700 to-emerald-600 flex items-center justify-center text-white">
              <Orbit className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                PT GENVAR WORLD — GLOBAL CONTROL CENTER
              </h1>
              <p className="text-xs text-slate-300">
                Pusat Identitas Perusahaan · Kendali Seluruh Ekosistem ({modules.length}+ Modul) · Social Media Center · 16 Fitur Global Developer Center · Direktori Aplikasi Dunia
              </p>
            </div>
          </div>
          <p className="text-xs text-blue-300 font-medium">
            Email Resmi Holding: <strong>genvarpr@gmail.com</strong> · Platform Penyiaran: <strong>GJTV TELEVISIÓN HD</strong>
          </p>
        </div>
        <div className="lg:col-span-4 relative min-h-[160px]">
          <img
            src="/src/assets/images/expansion_control_center_1795590396906.jpg"
            alt="PT GENVAR WORLD Global Control Center"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1A33] via-transparent to-transparent" />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Primary Control Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: '1. Identitas & Sejarah PT GENVAR WORLD', icon: ShieldCheck },
          { id: 'modules', label: `2. Seluruh Modul (${modules.length}+)`, icon: Layers },
          { id: 'social', label: `3. Social Media Center (${socialLinks.length})`, icon: Share2 },
          { id: 'developer', label: '4. Global Developer Center (16 Fitur)', icon: Code2 },
          { id: 'apps', label: `5. Direktori Aplikasi Dunia (${apps.length})`, icon: Globe },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMPANY IDENTITY */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h2 className="text-base font-extrabold text-white">Profil & Sejarah PT GENVAR WORLD</h2>
            <p className="text-slate-300 leading-relaxed">
              <strong>PT GENVAR WORLD</strong> adalah perusahaan teknologi, penyiaran digital (GJTV TELEVISIÓN HD), dan kreativitas multidisiplin dari Indonesia untuk dunia. Bermula dari studio kreatif & jurnalisme independen, PT GENVAR WORLD tumbuh menjadi satu platform terpadu yang mencakup kecerdasan geospasial (GENBUMI), karier global (GENLOKER), arsitektur 3D (GENVAR BUILDING), keamanan digital (TRUST CENTER & VERIFIED), hiburan musik/gaming, edukasi, religi, kecantikan, hingga masa depan usaha.
            </p>
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-1">
              <p className="font-bold text-emerald-400">Visi & Misi Resmi</p>
              <p className="text-slate-300">
                Menghadirkan satu ekosistem digital kelas dunia yang jujur, aman, edukatif, mudah dipakai semua kalangan, dan transparan terhadap data nyata pengguna.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h2 className="text-base font-extrabold text-white">Struktur Organisasi & Tim Pengembang</h2>
            <div className="space-y-2">
              {[
                { div: 'Direksi & Pemilik Ekosistem', detail: 'PT GENVAR WORLD Holdings · genvarpr@gmail.com' },
                { div: 'GJTV TELEVISIÓN HD & Redaksi', detail: 'Penyiaran, Film, Animasi 2D/3D & Jurnalisme Terverifikasi' },
                { div: 'GENVAR Core Engineering & AI Lab', detail: 'Full-Stack TypeScript, PostgreSQL Cloud, Three.js 3D, Gemini AI SDK' },
                { div: 'Divisi Keamanan & Kepercayaan Digital', detail: 'RBAC 8 Role, SSRF Guard, Anti-Phishing Trust Analyzer' },
              ].map((row) => (
                <div key={row.div} className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="font-bold text-blue-300">{row.div}</p>
                  <p className="text-slate-300 mt-0.5">{row.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ALL 60+ MODULES GRID */}
      {tab === 'modules' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={modSearch}
                onChange={(e) => setModSearch(e.target.value)}
                placeholder="Cari di seluruh modul PT GENVAR WORLD..."
                className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] pl-9 pr-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('module_manager')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Buka Module Manager (Tambah Modul Baru)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredModules.map((mod) => (
              <div key={mod.slug} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-blue-300">{mod.categoryGroup}</span>
                    <span className={`text-[10px] font-bold ${mod.isEnabled ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {mod.isEnabled ? 'AKTIF' : 'NONAKTIF'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{mod.name}</h3>
                  <p className="text-slate-400 line-clamp-2">{mod.tagline}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.slug as ModuleId)}
                    className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-500 py-1.5 font-bold text-white cursor-pointer"
                  >
                    Buka Modul
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('mega_global_settings')}
                    className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    Pengaturan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SOCIAL MEDIA CENTER */}
      {tab === 'social' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Social Media Center Resmi PT GENVAR WORLD</h2>
              <p className="text-slate-400">Daftar tautan akun resmi perusahaan yang dikelola melalui database PostgreSQL.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('social_media')}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
            >
              Kelola & Edit di Social Media Center
            </button>
          </div>
          {socialLinks.length === 0 ? (
            <p className="text-slate-400">Belum ada akun media sosial yang ditautkan.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {socialLinks.map((s) => (
                <a
                  key={s.id}
                  href={s.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-slate-800 bg-[#071224] hover:border-blue-500 p-4 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-white">{s.platform}</p>
                    <p className="text-blue-300">{s.username}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: GLOBAL DEVELOPER CENTER (ALL 16 FEATURES) */}
      {tab === 'developer' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'keys', label: '1. API Key Manager (Aman)', icon: KeyRound },
              { id: 'api_docs', label: '2. API Documentation', icon: Server },
              { id: 'db', label: '3. Database Inspector', icon: Database },
              { id: 'code', label: '4. Code Editor', icon: Code2 },
              { id: 'nocode', label: '5. No-Code Builder', icon: Blocks },
              { id: 'lowcode', label: '6. Low-Code Workflow', icon: Workflow },
              { id: 'plugins', label: '7. Plugin & Security Guard', icon: ShieldCheck },
              { id: 'integrations', label: '8. Integration Status', icon: Cpu },
              { id: 'monitoring', label: '9. Monitoring & Backup', icon: Activity },
            ].map((st) => {
              const Icon = st.icon;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDevSubTab(st.id as typeof devSubTab)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    devSubTab === st.id
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {st.label}
                </button>
              );
            })}

            {/* Direct links to Website Builder, App Builder, Module Builder, Icon Library */}
            <button
              type="button"
              onClick={() => onNavigate('website_builder')}
              className="rounded-xl border border-blue-700 bg-blue-950/60 px-3 py-1.5 text-xs font-bold text-blue-200 hover:bg-blue-900/60 cursor-pointer"
            >
              Website & App Builder →
            </button>
            <button
              type="button"
              onClick={() => onNavigate('design_center')}
              className="rounded-xl border border-blue-700 bg-blue-950/60 px-3 py-1.5 text-xs font-bold text-blue-200 hover:bg-blue-900/60 cursor-pointer"
            >
              Icon & Design Studio →
            </button>
          </div>

          {devSubTab === 'keys' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
              <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3 text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Keamanan API Key:</strong> Nilai rahasia (`GEMINI_API_KEY`, kunci pembayaran, token Cloud API) disimpan secara eksklusif di panel Secrets server (`process.env`). Browser hanya menampilkan nama variabel dan status koneksi (`TERHUBUNG` / `BELUM TERHUBUNG`).
                </span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onNavigate('genvar_api_center')}
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 font-bold text-white shrink-0 cursor-pointer"
                  >
                    Buka GENVAR API CENTER →
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {apiKeyAssets.map((k) => (
                  <div key={k.id} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{k.title}</span>
                      <span className={`font-bold ${k.connectionStatus === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {k.connectionStatus}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-blue-300">ENV: {k.envVarName || '—'}</p>
                    <p className="text-slate-400">{k.codeOrConfig}</p>
                  </div>
                ))}
              </div>

              {canManage && (
                <form onSubmit={handleAddDevAsset} className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={newAssetKind}
                    onChange={(e) => setNewAssetKind(e.target.value as typeof newAssetKind)}
                    className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                  >
                    <option value="api_key_meta">Metadata API Key ENV</option>
                    <option value="source_code">Template Source Code</option>
                    <option value="plugin">Plugin / Guard</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={newAssetTitle}
                    onChange={(e) => setNewAssetTitle(e.target.value)}
                    placeholder="Nama Integrasi / Aset"
                    className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                  />
                  <input
                    type="text"
                    value={newAssetEnv}
                    onChange={(e) => setNewAssetEnv(e.target.value)}
                    placeholder="NAMA_VAR_ENV (opsional)"
                    className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer"
                  >
                    + Tambah Metadata
                  </button>
                </form>
              )}
            </div>
          )}

          {devSubTab === 'api_docs' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-white">API Documentation Resmi PT GENVAR WORLD</h3>
              {[
                { method: 'GET', path: '/api/expansion/genbumi/earthquakes', desc: 'Data gempa BMKG TEWS langsung + snapshot fallback & lokasi global.' },
                { method: 'GET', path: '/api/expansion/genbumi/weather?lat=&lon=', desc: 'Cuaca real-time & prakiraan 7 hari Open-Meteo.' },
                { method: 'GET', path: '/api/expansion/genbumi/space', desc: 'Telemetri orbit ISS, koordinat Matahari UTC, fase Bulan, & NASA APOD.' },
                { method: 'GET / POST', path: '/api/expansion/genloker/entries', desc: 'Lowongan global, CV privat user-scoped, direktori pemerintah & visa.' },
                { method: 'GET / POST', path: '/api/expansion/building/projects', desc: 'Arsitektur 3D, peralatan berat, estimasi RAB tersimpan & unggahan proyek.' },
                { method: 'GET / POST', path: '/api/expansion/verified/directory', desc: 'Direktori resmi centang biru 16 platform & pelacak pemeriksaan status.' },
                { method: 'POST', path: '/api/expansion/trust/scans', desc: 'Analisis indikator risiko URL/pesan penipuan & perlindungan digital.' },
                { method: 'GET / POST', path: '/api/expansion/account-health/logs', desc: 'Log kesehatan, jadwal posting & pendapatan kreator (strictly private, no passwords).' },
              ].map((ep) => (
                <div key={ep.path} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular font-bold text-emerald-400">{ep.method} {ep.path}</span>
                  <span className="text-slate-300">{ep.desc}</span>
                </div>
              ))}
            </div>
          )}

          {devSubTab === 'db' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white">PostgreSQL Database Manager (Cloud SQL Live Count)</h3>
              {!canManage ? (
                <p className="text-slate-400">Masuk sebagai Admin PT GENVAR WORLD (`genvarpr@gmail.com`) untuk melihat statistik baris PostgreSQL langsung.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {dbTables.map((t) => (
                    <div key={t.table} className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                      <p className="text-[10px] font-bold text-blue-300">{t.category}</p>
                      <p className="font-mono-tabular font-bold text-white mt-0.5">{t.table}</p>
                      <p className="text-lg font-extrabold font-mono-tabular text-emerald-400 mt-1">{t.rows} baris</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {devSubTab === 'code' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Source Code & Route Template Editor</h3>
                <select
                  value={selectedCodeId || ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setSelectedCodeId(id);
                    const found = codeAssets.find((a) => a.id === id);
                    if (found) setCodeDraft(found.codeOrConfig);
                  }}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-white outline-none"
                >
                  {codeAssets.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={10}
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#040B1A] p-4 font-mono text-xs text-cyan-200 outline-none"
              />
              {canManage && (
                <button
                  type="button"
                  onClick={handleSaveDevCode}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
                >
                  Simpan Perubahan Kode
                </button>
              )}
            </div>
          )}

          {devSubTab === 'nocode' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">No-Code Visual Block Builder</h3>
                {canManage && (
                  <button
                    type="button"
                    onClick={() =>
                      setNocodeBlocks((prev) => [
                        ...prev,
                        { id: `blk-${Date.now()}`, type: 'section', title: 'Blok Baru', body: 'Isi konten halaman No-Code' },
                      ])
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    + Tambah Blok Visual
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {nocodeBlocks.map((b, idx) => (
                  <div key={b.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-blue-300">{b.type}</span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setNocodeBlocks((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={b.title}
                      onChange={(e) =>
                        setNocodeBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-white font-bold outline-none"
                    />
                    <input
                      type="text"
                      value={b.body}
                      onChange={(e) =>
                        setNocodeBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, body: e.target.value } : x)))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 text-slate-300 outline-none"
                    />
                  </div>
                ))}
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={handleSaveNocode}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
                >
                  Simpan Tata Letak No-Code
                </button>
              )}
            </div>
          )}

          {devSubTab === 'lowcode' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white">Low-Code Automation Workflows</h3>
              {lowcodeAssets.map((wf) => (
                <div key={wf.id} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5">
                  <p className="font-bold text-emerald-400">{wf.title}</p>
                  <pre className="text-[11px] font-mono text-cyan-200 whitespace-pre-wrap">{wf.codeOrConfig}</pre>
                </div>
              ))}
            </div>
          )}

          {devSubTab === 'plugins' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {pluginAssets.map((pl) => (
                <div key={pl.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">{pl.title}</span>
                    <span className="font-bold text-emerald-400">{pl.connectionStatus}</span>
                  </div>
                  <p className="text-slate-300">{pl.codeOrConfig}</p>
                </div>
              ))}
            </div>
          )}

          {devSubTab === 'integrations' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {integrationAssets.map((ig) => (
                <div key={ig.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">{ig.title}</span>
                    <span className="font-bold text-emerald-400">{ig.connectionStatus}</span>
                  </div>
                  <p className="text-slate-400">{ig.category}</p>
                  <p className="text-slate-300">{ig.codeOrConfig}</p>
                </div>
              ))}
            </div>
          )}

          {devSubTab === 'monitoring' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Performance, Security & JSON Backup Center</h3>
                {canManage && (
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 font-bold text-white cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Ekspor Backup JSON Ekosistem
                  </button>
                )}
              </div>
              {runtime && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="text-slate-400">Server Uptime</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-emerald-400">{runtime.uptimeSec}s</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="text-slate-400">Memory RSS</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-white">{runtime.memoryRssMb} MB</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="text-slate-400">Heap Used</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-blue-300">{runtime.heapUsedMb} MB</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <p className="text-slate-400">Node Runtime</p>
                    <p className="text-lg font-extrabold font-mono-tabular text-cyan-300">{runtime.nodeVersion}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: GLOBAL APPLICATION DIRECTORY */}
      {tab === 'apps' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 text-xs text-slate-300">
            Direktori aplikasi eksternal & portal dunia menampilkan status integrasi jujur: <strong>TERHUBUNG</strong> hanya jika integrasi API nyata telah aktif, atau <strong>BELUM TERHUBUNG</strong> jika berupa tautan referensi portal resmi.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {apps.map((appItem) => (
              <div key={appItem.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-blue-300">{appItem.category}</span>
                    <span
                      className={`font-bold ${
                        appItem.integrationStatus === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {appItem.integrationStatus}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">{appItem.name}</h3>
                  <p className="text-slate-300 leading-relaxed">{appItem.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  {appItem.officialUrl && (
                    <a
                      href={appItem.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-bold text-blue-400 hover:text-blue-300"
                    >
                      Buka Portal Resmi <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        await megaApiFetch(`/api/expansion/app-directory/${appItem.id}`, { method: 'DELETE' });
                        setApps((prev) => prev.filter((x) => x.id !== appItem.id));
                      }}
                      className="text-slate-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {canManage && (
            <form onSubmit={handleAddApp} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h3 className="font-bold text-white">Tambah Aplikasi Baru ke Direktori (Admin)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="Nama Aplikasi / Platform"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                />
                <input
                  type="text"
                  value={newAppCategory}
                  onChange={(e) => setNewAppCategory(e.target.value)}
                  placeholder="Kategori"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                />
                <input
                  type="url"
                  required
                  value={newAppUrl}
                  onChange={(e) => setNewAppUrl(e.target.value)}
                  placeholder="URL Resmi (https://...)"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                />
              </div>
              <input
                type="text"
                value={newAppDesc}
                onChange={(e) => setNewAppDesc(e.target.value)}
                placeholder="Deskripsi singkat manfaat aplikasi"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
              >
                + Tambahkan ke Global Application Directory
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
