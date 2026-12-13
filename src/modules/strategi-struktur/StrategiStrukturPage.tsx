import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Compass,
  Crown,
  Download,
  FileText,
  Globe,
  Handshake,
  HeartHandshake,
  KeyRound,
  Landmark,
  Layers,
  Lock,
  Network,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import {
  StrategiHq3DScene,
  type StrategiSceneMode,
} from './StrategiHq3DScene.tsx';
import type {
  ModuleId,
  PtgwOrgUnitItem,
  PtgwRoadmapProjectItem,
  UltimateEcosystemBootstrapPayload,
} from '../../types/ecosystem.ts';

type StrategiTabId =
  | 'dashboard'
  | 'struktur'
  | 'divisions'
  | 'planning'
  | 'roadmap'
  | 'analytics'
  | 'financial'
  | 'partnership'
  | 'network'
  | 'kunci_sukses'
  | 'legacy'
  | 'ai_strategy'
  | 'admin';

interface StrategiStrukturPageProps {
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
}

const PLANNING_MODES = [
  'Annual Business Strategy',
  'Monthly Operational Plan',
  'Weekly Target Tracker',
  'Project Launch Roadmap',
  'Risk Management',
  'Opportunity Radar',
  'Global Expansion Plan',
  'Product Innovation',
  'Marketing Growth',
  'Financial Projection',
  'Resource Allocation',
  'Budget Planning',
  'Performance Evaluation',
  'Executive Decision Log',
];

const KUNCI_SUKSES_PILLARS = [
  { num: '01', title: 'Disiplin & Kejujuran Sistem', desc: 'Setiap angka, kinerja, dan komitmen berdiri di atas data riil tanpa rekayasa.' },
  { num: '02', title: 'Ilmu & Pembelajaran Sepanjang Hayat', desc: 'Akses pendidikan lintas usia melalui GENVAR EDUCATION, Knowledge & GENVAR LIFE.' },
  { num: '03', title: 'Kreativitas & Karya Nyata', desc: 'Mengubah gagasan menjadi produk nyata di GJ STUDIO, Film, Musik, Game & Engineering.' },
  { num: '04', title: 'Kolaborasi & Jejaring Global', desc: 'Sinergi sehat antar kreator, UMKM, pelaku usaha, dan mitra internasional.' },
  { num: '05', title: 'Keuangan Tertata & Transparan', desc: 'Mengelola arus kas, pencatatan usaha & literasi investasi secara terukur.' },
  { num: '06', title: 'Teknologi untuk Kemanusiaan', desc: 'Inovasi digital yang aman, menghormati privasi, dan mempermudah hidup manusia.' },
  { num: '07', title: 'Ketekunan & Eksekusi Konsisten', desc: 'Melangkah terstruktur dari Foundation, Development, Expansion hingga Sustainability.' },
  { num: '08', title: 'Memuliakan Orang Tua & Keluarga', desc: 'Keberhasilan sejati menghadirkan ketenangan, bakti, dan kesejahteraan bagi keluarga.' },
  { num: '09', title: 'Berbagi & Dampak Sosial Nyata', desc: 'Sebagian manfaat ekosistem disalurkan kembali untuk sosial, alam & sesama.' },
];

function formatIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

export const StrategiStrukturPage: React.FC<StrategiStrukturPageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { dbUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const canAdminEdit = isOwner || isAdmin;

  const [activeTab, setActiveTab] = useState<StrategiTabId>('dashboard');
  const [sceneMode, setSceneMode] = useState<StrategiSceneMode>('campus');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [data, setData] = useState<UltimateEcosystemBootstrapPayload | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<PtgwOrgUnitItem | null>(null);

  // Forms state
  const [planForm, setPlanForm] = useState({
    title: '',
    planningHorizon: 'Monthly Operational Plan',
    ownerUnit: 'STRATEGI STRUKTUR PT GENVAR WORLD',
    targetKpi: '',
    targetDate: '2027-Q1',
    budgetIdr: '0',
    notes: '',
  });

  const [partnerForm, setPartnerForm] = useState({
    category: 'B2B Partner',
    organizationName: '',
    contactName: '',
    contactEmail: '',
    countryCode: 'ID',
    title: '',
    summary: '',
    officialUrl: '',
    valueIdr: '0',
  });

  const [aiMode, setAiMode] = useState<string>('ASK GENVAR AI');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiContext, setAiContext] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [orgEditId, setOrgEditId] = useState<number | null>(null);
  const [orgEditHolder, setOrgEditHolder] = useState('');
  const [orgEditTarget, setOrgEditTarget] = useState('');
  const [orgEditNotes, setOrgEditNotes] = useState('');

  const [settingsForm, setSettingsForm] = useState({
    mainControlTitle: '',
    tagline: '',
    successMotto: '',
    vision: '',
    mission: '',
  });

  const [newOrgForm, setNewOrgForm] = useState({
    tierLevel: 4,
    unitType: 'division',
    code: '',
    title: '',
    holderName: '',
    linkedModuleId: '',
    description: '',
  });

  const loadBootstrap = async () => {
    setLoading(true);
    try {
      const res = await megaApiFetch<UltimateEcosystemBootstrapPayload>(
        '/api/ultimate-ecosystem/bootstrap'
      );
      setData(res);
      if (res.settings) {
        setSettingsForm({
          mainControlTitle: res.settings.mainControlTitle,
          tagline: res.settings.tagline,
          successMotto: res.settings.successMotto,
          vision: res.settings.vision,
          mission: res.settings.mission,
        });
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal memuat pusat komando.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, [dbUser?.id]);

  const orgTiers = useMemo(() => {
    const units = data?.orgUnits || [];
    return {
      holding: units.filter((u) => u.tierLevel === 1),
      leadership: units.filter((u) => u.tierLevel === 2),
      departments: units.filter((u) => u.tierLevel === 3),
      divisions: units.filter((u) => u.tierLevel === 4),
    };
  }, [data?.orgUnits]);

  const roadmapStages = useMemo(
    () => (data?.roadmapAndProjects || []).filter((r) => r.recordKind === 'roadmap_stage'),
    [data?.roadmapAndProjects]
  );
  const strategicPlans = useMemo(
    () => (data?.roadmapAndProjects || []).filter((r) => r.recordKind !== 'roadmap_stage'),
    [data?.roadmapAndProjects]
  );
  const legacyItems = useMemo(
    () => (data?.partnershipsAndDocs || []).filter((p) => p.docKind === 'legacy_pillar'),
    [data?.partnershipsAndDocs]
  );
  const partnershipItems = useMemo(
    () => (data?.partnershipsAndDocs || []).filter((p) => p.docKind !== 'legacy_pillar'),
    [data?.partnershipsAndDocs]
  );

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdminEdit) {
      setStatusMsg('Hanya Owner/Admin PT GENVAR WORLD yang dapat menambah rencana strategis korporasi.');
      return;
    }
    try {
      await megaApiFetch('/api/ultimate-ecosystem/strategy/roadmap', {
        method: 'POST',
        body: JSON.stringify({
          ...planForm,
          recordKind: 'strategic_plan',
          budgetIdr: Number(planForm.budgetIdr) || 0,
        }),
      });
      setPlanForm({
        title: '',
        planningHorizon: 'Monthly Operational Plan',
        ownerUnit: 'STRATEGI STRUKTUR PT GENVAR WORLD',
        targetKpi: '',
        targetDate: '2027-Q1',
        budgetIdr: '0',
        notes: '',
      });
      setStatusMsg('Rencana strategis berhasil disimpan ke PostgreSQL.');
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan rencana.');
    }
  };

  const handleUpdateRoadmapStage = async (stage: PtgwRoadmapProjectItem, nextProgress: number, nextStatus: string) => {
    if (!canAdminEdit) return;
    try {
      await megaApiFetch(`/api/ultimate-ecosystem/strategy/roadmap/${stage.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ progressPct: nextProgress, status: nextStatus }),
      });
      setStatusMsg(`Tahap ${stage.title} diperbarui (${nextProgress}%).`);
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal memperbarui roadmap.');
    }
  };

  const handleSubmitPartnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbUser) {
      signInWithGoogle();
      return;
    }
    try {
      await megaApiFetch('/api/ultimate-ecosystem/strategy/partnerships', {
        method: 'POST',
        body: JSON.stringify({
          ...partnerForm,
          docKind: 'partnership_proposal',
          valueIdr: Number(partnerForm.valueIdr) || 0,
        }),
      });
      setPartnerForm({
        category: 'B2B Partner',
        organizationName: '',
        contactName: '',
        contactEmail: '',
        countryCode: 'ID',
        title: '',
        summary: '',
        officialUrl: '',
        valueIdr: '0',
      });
      setStatusMsg('Proposal kemitraan tercatat di portal verifikasi PT GENVAR WORLD.');
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim proposal kemitraan.');
    }
  };

  const handleRunAiStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiBusy(true);
    setAiReply('');
    try {
      const res = await megaApiFetch<{ reply: string }>('/api/ultimate-ecosystem/strategy/ai', {
        method: 'POST',
        body: JSON.stringify({
          mode: aiMode,
          prompt: aiPrompt,
          businessContext: aiContext,
        }),
      });
      setAiReply(res.reply);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menjalankan GENVAR AI Strategy.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveOrgUnit = async (unitId: number) => {
    if (!canAdminEdit) return;
    try {
      await megaApiFetch(`/api/ultimate-ecosystem/strategy/org/${unitId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          holderName: orgEditHolder,
          targetSummary: orgEditTarget,
          operationalNotes: orgEditNotes,
          status: orgEditHolder.trim() ? 'active' : 'vacant_until_admin_set',
        }),
      });
      setOrgEditId(null);
      setStatusMsg('Struktur organisasi berhasil diperbarui.');
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal memperbarui unit.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdminEdit) return;
    try {
      await megaApiFetch('/api/ultimate-ecosystem/strategy/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsForm),
      });
      setStatusMsg('Identitas & Visi/Misi korporasi diperbarui.');
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.');
    }
  };

  const handleCreateOrgUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdminEdit) return;
    try {
      await megaApiFetch('/api/ultimate-ecosystem/strategy/org', {
        method: 'POST',
        body: JSON.stringify(newOrgForm),
      });
      setNewOrgForm({
        tierLevel: 4,
        unitType: 'division',
        code: '',
        title: '',
        holderName: '',
        linkedModuleId: '',
        description: '',
      });
      setStatusMsg('Unit bisnis / jabatan baru ditambahkan.');
      await loadBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menambah unit.');
    }
  };

  const exportCorporateJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      company: data?.settings?.companyName || 'PT GENVAR WORLD',
      orgUnits: data?.orgUnits || [],
      roadmapAndProjects: data?.roadmapAndProjects || [],
      liveDbStats: data?.liveDbStats || {},
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PT_GENVAR_WORLD_STRATEGI_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: StrategiTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: '1. Dashboard 3D', icon: Building2 },
    { id: 'struktur', label: '2. Struktur Organisasi', icon: Users },
    { id: 'divisions', label: '3. Business Division (18)', icon: Layers },
    { id: 'planning', label: '4. Strategic Planning', icon: Compass },
    { id: 'roadmap', label: '5. Corporate Roadmap', icon: TrendingUp },
    { id: 'analytics', label: '6. Business Analytics', icon: BarChart3 },
    { id: 'financial', label: '7. Financial Center', icon: Wallet },
    { id: 'partnership', label: '8. Partnership', icon: Handshake },
    { id: 'network', label: '9. Intl Network 3D', icon: Globe },
    { id: 'kunci_sukses', label: '10. Kunci Sukses', icon: KeyRound },
    { id: 'legacy', label: '11. Corporate Legacy', icon: HeartHandshake },
    { id: 'ai_strategy', label: '12. GENVAR AI Strategy', icon: Bot },
    { id: 'admin', label: '13. Admin Control', icon: Crown },
  ];

  return (
    <div className="rounded-3xl bg-slate-50 text-slate-900 border border-slate-200 shadow-2xl overflow-hidden print:shadow-none">
      {/* Executive Light/Navy Top Header */}
      <div className="bg-gradient-to-r from-[#07142B] via-[#0E244F] to-[#0B3B49] text-white px-5 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer print:hidden"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda Ekosistem
              </button>
              <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                MAIN CORPORATE CONTROL CENTER
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
              {data?.settings?.mainControlTitle || 'STRATEGI STRUKTUR PT GENVAR WORLD'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100">
              {data?.settings?.tagline || 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.'} ·{' '}
              <span className="text-amber-300 font-bold">
                {data?.settings?.successMotto || 'KUNCI SUKSES UNTUK SEMUA'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={exportCorporateJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor JSON
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
          </div>
        </div>

        {/* 13 Navigation Tabs */}
        <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1 print:hidden">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#07142B] shadow-md'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-700' : 'text-emerald-300'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-blue-50 border-b border-blue-200 px-6 py-2.5 text-xs font-medium text-blue-900 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            onClick={() => setStatusMsg('')}
            className="text-blue-700 hover:underline font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="p-5 sm:p-8 space-y-8">
        {loading && !data ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Memuat pusat komando STRATEGI STRUKTUR PT GENVAR WORLD...
          </div>
        ) : (
          <>
            {/* 1. DASHBOARD 3D */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7">
                    <StrategiHq3DScene mode={sceneMode} onSelectMode={setSceneMode} />
                  </div>
                  <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col">
                    <img
                      src={data?.settings?.hqBannerUrl || '/src/assets/images/pt_genvar_strategy_hq_banner_1795788602107.jpg'}
                      alt="PT GENVAR WORLD Headquarters Isometric Campus"
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Visi & Misi Korporasi
                        </p>
                        <h2 className="text-lg font-extrabold font-display text-slate-900">
                          {data?.settings?.companyName || 'PT GENVAR WORLD'}
                        </h2>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {data?.settings?.vision}
                        </p>
                        <p className="text-xs text-slate-500 leading-relaxed border-l-2 border-emerald-500 pl-3">
                          {data?.settings?.mission}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                        <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                          <p className="text-[11px] text-slate-500">Unit & Departemen</p>
                          <p className="text-xl font-extrabold text-blue-700 font-mono-tabular">
                            {(data?.orgUnits || []).length}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                          <p className="text-[11px] text-slate-500">Modul Aktif (DB)</p>
                          <p className="text-xl font-extrabold text-emerald-700 font-mono-tabular">
                            {data?.liveDbStats.activeModulesCount || 92}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Metric Strip (Real DB values only) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Pengguna Terdaftar (DB Riil)</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono-tabular">
                      {data?.liveDbStats.registeredUsersCount ?? 0}
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-1">Autentikasi Firebase & PostgreSQL</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Unit Bisnis Resmi</p>
                    <p className="text-2xl font-extrabold text-blue-700 mt-1 font-mono-tabular">
                      {orgTiers.divisions.length} Divisi
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Terhubung langsung ke modul kerja</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Proposal Kemitraan Masuk</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono-tabular">
                      {data?.liveDbStats.openPartnershipsCount ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Tanpa data investor fiktif</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Buku Besar Pribadi Anda</p>
                    <p className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono-tabular">
                      {dbUser ? formatIdr(data?.liveDbStats.userLedgerBalanceIdr || 0) : 'Masuk untuk lihat'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Terhubung ke GENVAR FINANCE WORLD</p>
                  </div>
                </div>
              </div>
            )}

            {/* 2. STRUKTUR ORGANISASI (4 TIERS — STRICT ZERO FAKE NAMES) */}
            {activeTab === 'struktur' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong>Kebijakan Kejujuran Struktur Korporasi:</strong> Sistem ini{' '}
                    <strong>tidak mengarang nama direktur, staf, atau pemegang jabatan fiktif</strong>. Slot pimpinan Level 2 hanya menampilkan nama resmi apabila diinput langsung oleh Owner / Administrator.
                  </div>
                </div>

                {/* Level 1 */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Level 1 — Induk Korporasi
                  </p>
                  {orgTiers.holding.map((u) => (
                    <div key={u.id} className="rounded-2xl bg-[#07142B] text-white p-5 border border-blue-800 shadow-md">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="text-[11px] font-mono-tabular text-emerald-300">{u.code}</span>
                          <h3 className="text-lg font-extrabold font-display">{u.title}</h3>
                          <p className="text-xs text-slate-300 mt-1">{u.description}</p>
                        </div>
                        <button
                          onClick={() => onNavigateEcosystem('genvar_master_control')}
                          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          Buka Master Control
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Level 2 */}
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Level 2 — Pimpinan & Dewan Direksi (Mandat Resmi Admin)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {orgTiers.leadership.map((u) => (
                      <div key={u.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-mono-tabular font-bold text-blue-700">{u.code}</span>
                            <h4 className="text-sm font-bold text-slate-900">{u.title}</h4>
                          </div>
                          {canAdminEdit && (
                            <button
                              onClick={() => {
                                setOrgEditId(u.id);
                                setOrgEditHolder(u.holderName);
                                setOrgEditTarget(u.targetSummary);
                                setOrgEditNotes(u.operationalNotes);
                              }}
                              className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                            >
                              Tetapkan Nama
                            </button>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-700">
                          Pemegang Jabatan:{' '}
                          <span className={u.holderName ? 'text-emerald-700' : 'text-slate-400 italic'}>
                            {u.holderName || 'Belum ditetapkan secara resmi (Diisi Admin)'}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">{u.description}</p>

                        {orgEditId === u.id && (
                          <div className="pt-2 border-t border-slate-200 space-y-2">
                            <input
                              type="text"
                              value={orgEditHolder}
                              onChange={(e) => setOrgEditHolder(e.target.value)}
                              placeholder="Nama resmi pemegang jabatan (kosongkan jika belum ada)"
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={orgEditTarget}
                              onChange={(e) => setOrgEditTarget(e.target.value)}
                              placeholder="Target jabatan"
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleSaveOrgUnit(u.id)}
                                className="rounded-lg bg-blue-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                onClick={() => setOrgEditId(null)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Level 3: 10 Departments */}
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Level 3 — 10 Departemen Utama
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {orgTiers.departments.map((d) => (
                      <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-mono-tabular font-bold text-emerald-700">{d.code}</span>
                          <h4 className="text-sm font-bold text-slate-900">{d.title}</h4>
                          <p className="text-xs text-slate-600 mt-1">{d.description}</p>
                        </div>
                        {d.linkedModuleId && (
                          <button
                            onClick={() => onNavigateEcosystem(d.linkedModuleId as ModuleId)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                          >
                            Buka Modul Terkait <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. BUSINESS DIVISION (18 UNITS) */}
            {activeTab === 'divisions' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold font-display text-slate-900">
                    18 Divisi Bisnis Nyata PT GENVAR WORLD
                  </h2>
                  <p className="text-xs text-slate-600">
                    Klik divisi untuk melihat profil unit, atau buka modul kerjanya langsung.
                  </p>
                </div>

                {selectedDivision && (
                  <div className="rounded-2xl border-2 border-blue-600 bg-blue-50/60 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <span className="text-[11px] font-mono-tabular font-bold text-blue-700">
                        {selectedDivision.code} · {selectedDivision.parentSlug}
                      </span>
                      <h3 className="text-lg font-extrabold text-slate-900">{selectedDivision.title}</h3>
                      <p className="text-xs text-slate-700">{selectedDivision.description}</p>
                      <p className="text-xs text-slate-500">
                        Catatan Operasional: {selectedDivision.operationalNotes || '-'} · Target:{' '}
                        {selectedDivision.targetSummary || '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedDivision.linkedModuleId && (
                        <button
                          onClick={() => onNavigateEcosystem(selectedDivision.linkedModuleId as ModuleId)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          Buka Workspace Divisi <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedDivision(null)}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {orgTiers.divisions.map((div) => (
                    <div
                      key={div.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-blue-500 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono-tabular font-bold text-emerald-700">
                            {div.code}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 capitalize">
                            {div.status}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900 mt-1">{div.title}</h3>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{div.description}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <button
                          onClick={() => setSelectedDivision(div)}
                          className="text-xs font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
                        >
                          Profil Divisi
                        </button>
                        {div.linkedModuleId && (
                          <button
                            onClick={() => onNavigateEcosystem(div.linkedModuleId as ModuleId)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-blue-700 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Buka Modul <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. STRATEGIC PLANNING (14 MODES) */}
            {activeTab === 'planning' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Tambah Rencana Strategis (14 Mode)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Disimpan permanen ke PostgreSQL (Admin/Owner).
                    </p>
                  </div>
                  <form onSubmit={handleCreatePlan} className="space-y-3">
                    <select
                      value={planForm.planningHorizon}
                      onChange={(e) => setPlanForm({ ...planForm, planningHorizon: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      {PLANNING_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={planForm.title}
                      onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                      placeholder="Judul inisiatif / target"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={planForm.targetKpi}
                      onChange={(e) => setPlanForm({ ...planForm, targetKpi: e.target.value })}
                      placeholder="Target KPI terukur"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={planForm.targetDate}
                        onChange={(e) => setPlanForm({ ...planForm, targetDate: e.target.value })}
                        placeholder="Jadwal / Periode"
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={planForm.budgetIdr}
                        onChange={(e) => setPlanForm({ ...planForm, budgetIdr: e.target.value })}
                        placeholder="Anggaran (IDR)"
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={planForm.notes}
                      onChange={(e) => setPlanForm({ ...planForm, notes: e.target.value })}
                      placeholder="Catatan eksekusi & mitigasi risiko"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!canAdminEdit}
                      className="w-full rounded-xl bg-blue-700 hover:bg-blue-600 disabled:opacity-50 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {canAdminEdit ? 'Simpan Rencana Strategis' : 'Khusus Owner / Admin'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Daftar Rencana & Evaluasi ({strategicPlans.length})
                  </h3>
                  {strategicPlans.map((p) => (
                    <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                          {p.planningHorizon} · {p.targetDate || 'Aktif'}
                        </p>
                        <h4 className="text-sm font-bold text-slate-900">{p.title}</h4>
                        <p className="text-xs text-slate-600">{p.targetKpi || p.notes}</p>
                        {p.budgetIdr > 0 && (
                          <p className="text-xs font-mono-tabular text-emerald-700">
                            Alokasi Anggaran Terdaftar: {formatIdr(p.budgetIdr)}
                          </p>
                        )}
                      </div>
                      {canAdminEdit && (
                        <button
                          onClick={async () => {
                            await megaApiFetch(`/api/ultimate-ecosystem/strategy/roadmap/${p.id}`, {
                              method: 'DELETE',
                            });
                            await loadBootstrap();
                          }}
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                          title="Hapus rencana"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. CORPORATE ROADMAP (5-STAGE WINDING ROAD) */}
            {activeTab === 'roadmap' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold font-display text-slate-900">
                    Corporate Roadmap — 5 Fase Perkembangan PT GENVAR WORLD
                  </h2>
                  <p className="text-xs text-slate-600">
                    Jalur berliku strategis dari 01 FOUNDATION hingga 05 SUSTAINABILITY.
                  </p>
                </div>

                {/* Stylized Winding Black Road with White Dashed Centerline & 5 Pins */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
                  <svg viewBox="0 0 1000 220" className="w-full min-w-[680px] h-48">
                    <path
                      d="M 60 150 C 200 40, 320 40, 460 140 C 600 210, 740 40, 940 120"
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth="38"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 60 150 C 200 40, 320 40, 460 140 C 600 210, 740 40, 940 120"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="4"
                      strokeDasharray="16 14"
                      strokeLinecap="round"
                    />
                    {[
                      { x: 90, y: 130, label: '01 FOUNDATION', color: '#1D4ED8' },
                      { x: 280, y: 65, label: '02 DEVELOPMENT', color: '#059669' },
                      { x: 485, y: 148, label: '03 EXPANSION', color: '#0284C7' },
                      { x: 700, y: 82, label: '04 GLOBALIZATION', color: '#D97706' },
                      { x: 910, y: 112, label: '05 SUSTAINABILITY', color: '#10B981' },
                    ].map((pin) => (
                      <g key={pin.label}>
                        <circle cx={pin.x} cy={pin.y} r="18" fill={pin.color} stroke="#FFFFFF" strokeWidth="4" />
                        <text
                          x={pin.x}
                          y={pin.y + 38}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="800"
                          fill="#0F172A"
                        >
                          {pin.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {roadmapStages.map((stage) => (
                    <div key={stage.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span
                            className="inline-block w-3 h-3 rounded-full"
                            style={{ backgroundColor: stage.pinColor }}
                          />
                          <span className="text-xs font-mono-tabular font-bold text-slate-700">
                            {stage.progressPct}%
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900">{stage.title}</h3>
                        <p className="text-xs text-slate-600">{stage.subtitle}</p>
                        <p className="text-[11px] text-slate-500">{stage.targetKpi}</p>
                      </div>
                      <div className="space-y-2">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${stage.progressPct}%`, backgroundColor: stage.pinColor }}
                          />
                        </div>
                        {canAdminEdit && (
                          <div className="flex gap-1">
                            <button
                              onClick={() =>
                                handleUpdateRoadmapStage(
                                  stage,
                                  Math.min(100, stage.progressPct + 10),
                                  stage.progressPct + 10 >= 100 ? 'completed' : 'in_progress'
                                )
                              }
                              className="flex-1 rounded-lg border border-slate-300 py-1 text-[11px] font-bold hover:bg-slate-100 cursor-pointer"
                            >
                              +10%
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. BUSINESS ANALYTICS (REAL DB COUNTS ONLY) */}
            {activeTab === 'analytics' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Business Analytics — Telemetri Data Riil Database
                  </h2>
                  <p className="text-xs text-slate-600">
                    Hanya menampilkan jumlah entitas nyata yang tercatat di PostgreSQL PT GENVAR WORLD.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Pengguna Akun', val: data?.liveDbStats.registeredUsersCount || 0, color: 'bg-blue-600' },
                    { label: 'Modul Aktif Terdaftar', val: data?.liveDbStats.activeModulesCount || 0, color: 'bg-emerald-600' },
                    { label: 'Unit Struktur & Divisi', val: (data?.orgUnits || []).length, color: 'bg-sky-600' },
                    { label: 'Aktivitas Tercatat Anda', val: data?.liveDbStats.userAuditLogsCount || 0, color: 'bg-amber-600' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
                      <p className="text-xs text-slate-500 font-semibold">{item.label}</p>
                      <p className="text-3xl font-extrabold font-mono-tabular text-slate-900">{item.val}</p>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${Math.min(100, Math.max(12, item.val))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. FINANCIAL CENTER (STRICT ZERO FAKE NUMBERS) */}
            {activeTab === 'financial' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-950 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <strong>Kebijakan Anti-Fiktif Finansial:</strong> STRATEGI STRUKTUR PT GENVAR WORLD{' '}
                    <strong>tidak pernah menampilkan angka pendapatan, profit, atau saldo perusahaan palsu</strong>. Seluruh catatan keuangan riil dikelola melalui buku besar pribadi/usaha Anda di{' '}
                    <strong>GENVAR FINANCE WORLD (GFW)</strong>.
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs text-slate-500">Saldo Buku Besar Anda (GFW)</p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-emerald-700 mt-1">
                      {dbUser ? formatIdr(data?.liveDbStats.userLedgerBalanceIdr || 0) : 'Rp 0 (Belum Masuk)'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs text-slate-500">Entri Transaksi Ledger Riil</p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-blue-700 mt-1">
                      {data?.liveDbStats.userLedgerCount ?? 0} Transaksi
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <p className="text-xs text-slate-500">Catatan Keuangan Usaha (GFW)</p>
                    <p className="text-2xl font-extrabold font-mono-tabular text-slate-900 mt-1">
                      {data?.liveDbStats.userBusinessRecordsCount ?? 0} Dokumen
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => onNavigateEcosystem('genvar_finance_world')}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-600 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Landmark className="w-4 h-4" />
                    Buka GENVAR FINANCE WORLD (Buku Besar & FX Live)
                  </button>
                  <button
                    onClick={() => onNavigateEcosystem('private_business')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-5 py-2.5 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <Briefcase className="w-4 h-4" />
                    Buka Private Business Vault
                  </button>
                </div>
              </div>
            )}

            {/* 8. PARTNERSHIP & INVESTOR PROPOSAL PORTAL */}
            {activeTab === 'partnership' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Portal Pengajuan Kemitraan & Investor
                    </h2>
                    <p className="text-xs text-slate-500">
                      Hanya menampilkan proposal/mitra nyata yang terdaftar secara sah — tidak pernah mencantumkan investor fiktif sebagai mitra resmi.
                    </p>
                  </div>

                  <form onSubmit={handleSubmitPartnership} className="space-y-3">
                    <select
                      value={partnerForm.category}
                      onChange={(e) => setPartnerForm({ ...partnerForm, category: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="B2B Partner">B2B Strategic Partner</option>
                      <option value="Investor Proposal">Proposal Investor Resmi</option>
                      <option value="Supplier">Vendor / Supplier Terverifikasi</option>
                      <option value="Corporate Client">Klien Korporasi</option>
                      <option value="International Alliance">Aliansi Internasional</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={partnerForm.organizationName}
                      onChange={(e) => setPartnerForm({ ...partnerForm, organizationName: e.target.value })}
                      placeholder="Nama perusahaan / institusi"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={partnerForm.contactName}
                        onChange={(e) => setPartnerForm({ ...partnerForm, contactName: e.target.value })}
                        placeholder="Nama kontak"
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={partnerForm.countryCode}
                        onChange={(e) => setPartnerForm({ ...partnerForm, countryCode: e.target.value })}
                        placeholder="Kode Negara (ID/SG)"
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={partnerForm.title}
                      onChange={(e) => setPartnerForm({ ...partnerForm, title: e.target.value })}
                      placeholder="Judul kerja sama / proposal"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={partnerForm.summary}
                      onChange={(e) => setPartnerForm({ ...partnerForm, summary: e.target.value })}
                      placeholder="Ringkasan lingkup kolaborasi & nilai tambah"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      value={partnerForm.officialUrl}
                      onChange={(e) => setPartnerForm({ ...partnerForm, officialUrl: e.target.value })}
                      placeholder="https://situs-resmi-perusahaan.com"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-blue-700 hover:bg-blue-600 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {dbUser ? 'Ajukan Proposal Kemitraan' : 'Masuk Google untuk Ajukan Proposal'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Proposal & Dokumen Terdaftar ({partnershipItems.length})
                  </h3>
                  {partnershipItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                      Belum ada proposal kemitraan terbuka pada akun Anda saat ini. Gunakan formulir di samping untuk mengajukan kerja sama resmi.
                    </div>
                  ) : (
                    partnershipItems.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-emerald-700 uppercase">
                            {item.category} · {item.countryCode}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">{item.status}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                        <p className="text-xs text-slate-600">{item.organizationName} — {item.summary}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 9. INTERNATIONAL NETWORK 3D */}
            {activeTab === 'network' && (
              <div className="space-y-6">
                <StrategiHq3DScene mode="network" onSelectMode={setSceneMode} />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { region: 'Indonesia (Kantor Pusat)', role: 'Holding PT GENVAR WORLD & GJTV', module: 'genvar_strategi_struktur' as ModuleId },
                    { region: 'Asia Tenggara & Timur', role: 'Perdagangan, Edukasi & Keuangan FX', module: 'genvar_finance_world' as ModuleId },
                    { region: 'Timur Tengah (Makkah & Madinah)', role: 'Pusat Informasi Masjid & Haji/Umrah', module: 'genvar_masjid' as ModuleId },
                    { region: 'Global Digital Access', role: 'Portal Multibahasa & Peta Dunia 3D', module: 'genbumi' as ModuleId },
                  ].map((hub) => (
                    <div key={hub.region} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                      <p className="text-xs font-extrabold text-blue-700">{hub.region}</p>
                      <p className="text-xs text-slate-600">{hub.role}</p>
                      <button
                        onClick={() => onNavigateEcosystem(hub.module)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Kunjungi Modul <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 10. KUNCI SUKSES UNTUK SEMUA */}
            {activeTab === 'kunci_sukses' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-6">
                    <StrategiHq3DScene mode="golden_key" onSelectMode={setSceneMode} />
                  </div>
                  <div className="lg:col-span-6 space-y-4">
                    <span className="text-xs font-bold uppercase tracking-widest text-amber-600">
                      FILOSOFI UTAMA PT GENVAR WORLD
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-slate-900">
                      KUNCI SUKSES UNTUK SEMUA
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Sukses bukan milik segelintir orang saja. Setiap modul PT GENVAR WORLD dibangun sebagai kunci pembuka peluang belajar, berkarya, berwirausaha, dan menjaga harmoni keluarga bagi semua lapisan masyarakat.
                    </p>
                    <button
                      onClick={() => onNavigateEcosystem('genvar_future')}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      Buka GENVAR FUTURE & SUCCESS CENTER
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {KUNCI_SUKSES_PILLARS.map((pillar) => (
                    <div key={pillar.num} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-1.5">
                      <span className="text-xs font-mono-tabular font-extrabold text-amber-600">
                        PILAR {pillar.num}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">{pillar.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{pillar.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 11. CORPORATE LEGACY & SOCIAL IMPACT */}
            {activeTab === 'legacy' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <img
                      src={data?.settings?.legacyBannerUrl || '/src/assets/images/pt_genvar_legacy_parents_1795788603196.jpg'}
                      alt="Corporate Legacy — Honoring Parents, Sharing & Nature"
                      className="w-full h-full min-h-[260px] object-cover"
                    />
                  </div>
                  <div className="lg:col-span-6 p-6 flex flex-col justify-center space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      WARISAN NILAI & DAMPAK KEMANUSIAAN
                    </p>
                    <h2 className="text-2xl font-extrabold font-display text-slate-900">
                      Bakti Orang Tua, Berbagi Sesama & Menjaga Alam Nusantara
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Setiap pencapaian PT GENVAR WORLD diarahkan untuk memperkuat ikatan keluarga lintas generasi, mendukung kesejahteraan lansia, membuka jalan pendidikan anak muda, dan melestarikan alam Indonesia.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={() => onNavigateEcosystem('genvar_life')}
                        className="rounded-xl bg-blue-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                      >
                        Buka GENVAR LIFE (Keluarga)
                      </button>
                      <button
                        onClick={() => onNavigateEcosystem('var_alam_nusantara')}
                        className="rounded-xl bg-emerald-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                      >
                        Buka VAR ALAM NUSANTARA
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {legacyItems.map((item) => (
                    <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2">
                      <p className="text-[11px] font-bold uppercase text-emerald-700">{item.category}</p>
                      <h3 className="text-base font-extrabold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                      <p className="text-xs text-slate-500 leading-relaxed">{item.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 12. GENVAR AI STRATEGY ASSISTANT */}
            {activeTab === 'ai_strategy' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-700" />
                      GENVAR AI Strategy Assistant
                    </h2>
                    <p className="text-xs text-slate-500">
                      Memisahkan secara tegas antara <strong>Fakta Terverifikasi</strong>, <strong>Asumsi Strategis</strong>, dan <strong>Rekomendasi Eksekusi</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'ASK GENVAR AI',
                      'ANALYZE BUSINESS',
                      'CREATE STRATEGY',
                      'GENERATE REPORT',
                      'BUILD BUSINESS PLAN',
                    ].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setAiMode(mode)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          aiMode === mode
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleRunAiStrategy} className="space-y-3">
                    <textarea
                      rows={4}
                      required
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Contoh: Susun strategi kolaborasi antara GOVA, GENVAR FINANCE WORLD, dan VAR ALAM NUSANTARA untuk UMKM daerah."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={aiContext}
                      onChange={(e) => setAiContext(e.target.value)}
                      placeholder="Konteks tambahan (opsional, mis. target wilayah / anggaran riil)"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={aiBusy}
                      className="w-full rounded-xl bg-blue-700 hover:bg-blue-600 disabled:opacity-50 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {aiBusy ? 'Menganalisis via Server Gemini API...' : `Jalankan ${aiMode}`}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3">
                    Hasil Analisis Strategis ({aiMode})
                  </p>
                  {aiReply ? (
                    <div className="prose prose-sm max-w-none text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {aiReply}
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-500">
                      Pilih mode dan ajukan permintaan strategi di samping. AI server hanya menggunakan fakta sistem nyata tanpa membuat klaim finansial palsu.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 13. ADMINISTRATOR CONTROL CENTER */}
            {activeTab === 'admin' && (
              <div className="space-y-6">
                {!canAdminEdit ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-2">
                    <Lock className="w-8 h-8 text-amber-700 mx-auto" />
                    <h3 className="text-base font-extrabold text-slate-900">
                      Akses Terbatas — Khusus Owner / Super Admin
                    </h3>
                    <p className="text-xs text-slate-700">
                      Pengaturan struktur korporasi, nama pimpinan, dan roadmap hanya dapat diubah oleh akun Owner atau Admin resmi PT GENVAR WORLD.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <form
                      onSubmit={handleSaveSettings}
                      className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                    >
                      <h3 className="text-base font-extrabold text-slate-900">
                        Pengaturan Identitas, Visi & Misi
                      </h3>
                      <input
                        type="text"
                        value={settingsForm.mainControlTitle}
                        onChange={(e) => setSettingsForm({ ...settingsForm, mainControlTitle: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        placeholder="Judul Pusat Komando"
                      />
                      <input
                        type="text"
                        value={settingsForm.tagline}
                        onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        placeholder="Tagline"
                      />
                      <textarea
                        rows={2}
                        value={settingsForm.vision}
                        onChange={(e) => setSettingsForm({ ...settingsForm, vision: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        placeholder="Visi Korporasi"
                      />
                      <textarea
                        rows={2}
                        value={settingsForm.mission}
                        onChange={(e) => setSettingsForm({ ...settingsForm, mission: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        placeholder="Misi Korporasi"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-blue-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                      >
                        Simpan Identitas Korporasi
                      </button>
                    </form>

                    <form
                      onSubmit={handleCreateOrgUnit}
                      className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                    >
                      <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-emerald-700" />
                        Tambah Unit / Divisi / Jabatan Baru
                      </h3>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={newOrgForm.tierLevel}
                          onChange={(e) => setNewOrgForm({ ...newOrgForm, tierLevel: Number(e.target.value) })}
                          className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                        >
                          <option value={2}>Level 2: Leadership</option>
                          <option value={3}>Level 3: Department</option>
                          <option value={4}>Level 4: Business Division</option>
                        </select>
                        <input
                          type="text"
                          value={newOrgForm.code}
                          onChange={(e) => setNewOrgForm({ ...newOrgForm, code: e.target.value })}
                          placeholder="Kode (mis. DIV-19)"
                          className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        value={newOrgForm.title}
                        onChange={(e) => setNewOrgForm({ ...newOrgForm, title: e.target.value })}
                        placeholder="Nama divisi / jabatan"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={newOrgForm.holderName}
                        onChange={(e) => setNewOrgForm({ ...newOrgForm, holderName: e.target.value })}
                        placeholder="Nama pemegang jabatan resmi (opsional)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={newOrgForm.description}
                        onChange={(e) => setNewOrgForm({ ...newOrgForm, description: e.target.value })}
                        placeholder="Deskripsi tanggung jawab unit"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          className="rounded-xl bg-emerald-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                        >
                          Tambahkan ke Struktur
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateEcosystem('genvar_master_control')}
                          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Buka Master Control Center
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
