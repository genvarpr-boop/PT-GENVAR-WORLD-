import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Box,
  Building2,
  Calculator,
  Cpu,
  FolderKanban,
  Orbit,
  Plus,
  Rocket,
  Satellite,
  ShieldAlert,
  Stethoscope,
  Tractor,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Engineering3DStudio } from '../../components/engineering/Engineering3DStudio.tsx';
import type { EngineeringLifecycleStage, ModuleId } from '../../types/ecosystem.ts';

export type FutureCenterViewKey =
  | 'hub'
  | 'spacecraft'
  | 'energy_lab'
  | 'smart_city'
  | 'medical_tech'
  | 'agri_machinery';

interface GenvarFutureTechCentersPageProps {
  initialCenter?: FutureCenterViewKey;
  onBackHome: () => void;
  onNavigateEcosystem?: (module: ModuleId) => void;
}

interface SpacecraftItem {
  id: number;
  craftType: string;
  name: string;
  missionProfile: string;
  propulsionType: string;
  payloadLeoKg: number;
  deltaVMs: number;
  lifecycleStage: string;
  safetyCompliance: string;
}

interface SatelliteItem {
  id: number;
  orbitRegime: string;
  name: string;
  purpose: string;
  massKg: number;
  solarPowerW: number;
  orbitalVelocityKms: number;
}

interface EnergyItem {
  id: number;
  energySource: string;
  name: string;
  capacityKw: number;
  storageKwh: number;
  efficiencyPct: number;
  estCo2SavedTonsYr: number;
  lifecycleStage: string;
  safetyNotes: string;
}

interface SmartCityItem {
  id: number;
  domainFocus: string;
  name: string;
  districtAreaKm2: number;
  targetPopulation: number;
  estPowerMw: number;
  estWaterM3Day: number;
  lifecycleStage: string;
}

interface MedicalTechItem {
  id: number;
  deviceCategory: string;
  name: string;
  intendedUse: string;
  powerSpec: string;
  regulatoryNote: string;
  lifecycleStage: string;
}

interface AgriMachineryItem {
  id: number;
  machineType: string;
  name: string;
  fieldCapacityHaHr: number;
  powertrain: string;
  workingWidthM: number;
  lifecycleStage: string;
}

interface EngineeringProjectItem {
  id: number;
  projectCode: string;
  centerSlug: string;
  category: string;
  title: string;
  summary: string;
  lifecycleStage: EngineeringLifecycleStage;
  isSimulationOnly: boolean;
  safetyReviewed: boolean;
  prototypeNotes: string;
  testingNotes: string;
  professionalReviewNotes: string;
  costEstimateIdr: number;
  ownerName: string;
}

const CENTER_TABS: Array<{
  id: FutureCenterViewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'hub', label: 'Control Center & Projects', icon: Cpu },
  { id: 'spacecraft', label: 'GENVAR SPACECRAFT', icon: Rocket },
  { id: 'energy_lab', label: 'GENVAR ENERGY LAB', icon: Zap },
  { id: 'smart_city', label: 'GENVAR SMART CITY', icon: Building2 },
  { id: 'medical_tech', label: 'GENVAR MEDICAL TECH', icon: Stethoscope },
  { id: 'agri_machinery', label: 'GENVAR AGRI MACHINERY', icon: Tractor },
];

const LIFECYCLE_STAGES: EngineeringLifecycleStage[] = [
  'IDEA',
  'DESIGN',
  'SIMULATION',
  'PROTOTYPE',
  'TESTING',
  'PROFESSIONAL_REVIEW',
  'COMPLETED',
];

export const GenvarFutureTechCentersPage: React.FC<GenvarFutureTechCentersPageProps> = ({
  initialCenter = 'hub',
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { firebaseUser, getToken, signInWithGoogle } = useAuth();
  const [activeCenter, setActiveCenter] = useState<FutureCenterViewKey>(initialCenter);
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setActiveCenter(initialCenter);
  }, [initialCenter]);

  const [spacecraft, setSpacecraft] = useState<SpacecraftItem[]>([]);
  const [satellites, setSatellites] = useState<SatelliteItem[]>([]);
  const [energy, setEnergy] = useState<EnergyItem[]>([]);
  const [smartCities, setSmartCities] = useState<SmartCityItem[]>([]);
  const [medicalTech, setMedicalTech] = useState<MedicalTechItem[]>([]);
  const [agriMachinery, setAgriMachinery] = useState<AgriMachineryItem[]>([]);
  const [projects, setProjects] = useState<EngineeringProjectItem[]>([]);

  // Hub: Create Project + 7-Stage Progression
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCenter, setNewProjCenter] = useState('spacecraft');
  const [newProjCategory, setNewProjCategory] = useState('Civilian Aerospace Concept');
  const [newProjSummary, setNewProjSummary] = useState('');
  const [newProjCost, setNewProjCost] = useState('150000000');

  const [editingProjId, setEditingProjId] = useState<number | null>(null);
  const [targetStage, setTargetStage] = useState<EngineeringLifecycleStage>('DESIGN');
  const [protoNotes, setProtoNotes] = useState('');
  const [testNotes, setTestNotes] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [safetyReviewed, setSafetyReviewed] = useState(false);

  // Hub: AI Master Engineer
  const [aiDomain, setAiDomain] = useState('GENVAR ENERGY LAB');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Domain Calculators
  const [orbitAltKm, setOrbitAltKm] = useState(550);
  const [solarKwp, setSolarKwp] = useState(100);
  const [peakSunHrs, setPeakSunHrs] = useState(4.6);
  const [bessKwh, setBessKwh] = useState(200);
  const [cityPop, setCityPop] = useState(50000);
  const [tractorWidthM, setTractorWidthM] = useState(2.2);
  const [tractorSpeedKmh, setTractorSpeedKmh] = useState(8.5);
  const [fieldEffPct, setFieldEffPct] = useState(78);

  // Domain Add Item Form
  const [newItemName, setNewItemName] = useState('');
  const [newItemSub, setNewItemSub] = useState('');
  const [newItemDetail, setNewItemDetail] = useState('');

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
    try {
      setLoading(true);
      const token = await getToken();
      const res = await fetch('/api/engineering/bootstrap', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal memuat Future Technology Centers.');
      const data = await res.json();
      setSpacecraft(data.spacecraft || []);
      setSatellites(data.satellites || []);
      setEnergy(data.energy || []);
      setSmartCities(data.smartCities || []);
      setMedicalTech(data.medicalTech || []);
      setAgriMachinery(data.agriMachinery || []);
      setProjects(data.projects || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error loading future tech data.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Orbital Physics: v = sqrt(GM / r), T = 2*pi*sqrt(r^3 / GM)
  const orbitalCalc = useMemo(() => {
    const GM = 398600.4418; // km^3/s^2
    const R_earth = 6371; // km
    const r = R_earth + Math.max(160, orbitAltKm);
    const vKms = Math.sqrt(GM / r);
    const periodMin = (2 * Math.PI * Math.sqrt(Math.pow(r, 3) / GM)) / 60;
    return {
      vKms: Number(vKms.toFixed(2)),
      periodMin: Number(periodMin.toFixed(1)),
      orbitsPerDay: Number((1440 / periodMin).toFixed(1)),
    };
  }, [orbitAltKm]);

  // Solar + BESS Physics (Conservation of Energy)
  const energyCalc = useMemo(() => {
    const performanceRatio = 0.8; // inverter + thermal + cabling loss
    const dailyKwh = solarKwp * peakSunHrs * performanceRatio;
    const annualMwh = (dailyKwh * 365) / 1000;
    const usableBessKwh = bessKwh * 0.85; // 85% DoD
    const avgLoadKw = 45;
    const autonomyHrs = usableBessKwh / avgLoadKw;
    const estCo2TonsYr = annualMwh * 0.72; // Indonesia grid factor ~0.72 tCO2/MWh
    return {
      dailyKwh: Number(dailyKwh.toFixed(1)),
      annualMwh: Number(annualMwh.toFixed(1)),
      usableBessKwh: Number(usableBessKwh.toFixed(1)),
      autonomyHrs: Number(autonomyHrs.toFixed(1)),
      estCo2TonsYr: Number(estCo2TonsYr.toFixed(1)),
    };
  }, [solarKwp, peakSunHrs, bessKwh]);

  const agriCalc = useMemo(() => {
    const capHaHr = (tractorWidthM * tractorSpeedKmh * (fieldEffPct / 100)) / 10;
    return {
      capHaHr: Number(capHaHr.toFixed(2)),
      cap8HrShift: Number((capHaHr * 8).toFixed(1)),
    };
  }, [tractorWidthM, tractorSpeedKmh, fieldEffPct]);

  const cityCalc = useMemo(() => {
    const powerMw = (cityPop * 0.52) / 1000;
    const waterM3Day = cityPop * 0.17;
    return {
      powerMw: Number(powerMw.toFixed(1)),
      waterM3Day: Math.round(waterM3Day),
    };
  }, [cityPop]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch('/api/engineering/projects', {
      method: 'POST',
      body: JSON.stringify({
        centerSlug: newProjCenter,
        category: newProjCategory,
        title: newProjTitle,
        summary: newProjSummary,
        costEstimateIdr: Number(newProjCost) || 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal membuat proyek.');
      return;
    }
    setProjects((prev) => [data.project, ...prev]);
    setNewProjTitle('');
    setNewProjSummary('');
    setBannerMsg(`Proyek ${data.project.projectCode} tercatat pada tahap IDEA.`);
  };

  const handleUpdateStage = async (projectId: number) => {
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch(`/api/engineering/projects/${projectId}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({
        targetStage,
        prototypeNotes: protoNotes,
        testingNotes: testNotes,
        professionalReviewNotes: reviewNotes,
        safetyReviewed,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal memajukan tahap proyek.');
      return;
    }
    setProjects((prev) => prev.map((p) => (p.id === projectId ? data.project : p)));
    setEditingProjId(null);
    setBannerMsg(`Tahap proyek ${data.project.projectCode} diperbarui ke ${data.project.lifecycleStage}.`);
  };

  const handleAddCenterConcept = async (centerKey: Exclude<FutureCenterViewKey, 'hub'>) => {
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const payload: Record<string, unknown> = { name: newItemName };
    if (centerKey === 'spacecraft') {
      payload.craftType = newItemSub || 'Civilian Orbital Concept';
      payload.missionProfile = newItemDetail || 'Earth Observation & Climate Science';
    } else if (centerKey === 'energy_lab') {
      payload.energySource = newItemSub || 'Solar PV + LFP Storage';
      payload.capacityKw = Number(newItemDetail) || 120;
    } else if (centerKey === 'smart_city') {
      payload.domainFocus = newItemSub || 'Urban Renewable & Mobility';
      payload.targetPopulation = Number(newItemDetail) || 35000;
    } else if (centerKey === 'medical_tech') {
      payload.deviceCategory = newItemSub || 'Non-Diagnostic Biomedical Concept';
      payload.intendedUse = newItemDetail || 'Konsep riset & edukasi non-diagnostik';
    } else if (centerKey === 'agri_machinery') {
      payload.machineType = newItemSub || 'Smart Precision Farm Machine';
      payload.powertrain = newItemDetail || 'Hybrid Electric Drive';
    }

    const res = await authFetch(`/api/engineering/future-center/${centerKey}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal menyimpan konsep baru.');
      return;
    }
    setNewItemName('');
    setNewItemSub('');
    setNewItemDetail('');
    await loadBootstrap();
    setBannerMsg(`Konsep baru untuk ${centerKey.toUpperCase()} tersimpan ke database.`);
  };

  const handleAskMasterEngineer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setAiBusy(true);
    try {
      const res = await authFetch('/api/engineering/ai-engineer', {
        method: 'POST',
        body: JSON.stringify({ domain: aiDomain, prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'AI Master Engineer menolak atau gagal memproses permintaan.');
        return;
      }
      setAiReply(data.conceptText || '');
    } finally {
      setAiBusy(false);
    }
  };

  const active3DPreset =
    activeCenter === 'spacecraft'
      ? 'rocket_civil'
      : activeCenter === 'smart_city'
      ? 'smart_city_block'
      : activeCenter === 'medical_tech'
      ? 'medical_monitor'
      : activeCenter === 'agri_machinery'
      ? 'agri_tractor'
      : 'satellite';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-blue-800/70 bg-gradient-to-br from-[#071224] via-[#0C1D3A] to-[#0A293B] p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Dashboard Utama
              </button>
              <span className="rounded-md bg-emerald-600/20 border border-emerald-500/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                PT GENVAR WORLD · 5 LARGE FUTURE TECH CENTERS
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
              GENVAR FUTURE TECHNOLOGY CONTROL CENTER
            </h1>
            <p className="text-xs sm:text-sm text-cyan-300 font-semibold">
              IMAGINE IT. DESIGN IT. BUILD A BETTER FUTURE. — Spacecraft, Energy Lab, Smart City, Medical Tech & Agri Machinery
            </p>
          </div>
          {onNavigateEcosystem && (
            <button
              onClick={() => onNavigateEcosystem('genvar_engineering_world')}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              <Cpu className="w-4 h-4" />
              Buka GENVAR ENGINEERING WORLD
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {CENTER_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeCenter === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveCenter(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-lg'
                    : 'border border-slate-800 bg-[#071224] text-slate-300 hover:border-blue-500/50 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {bannerMsg && (
        <div className="rounded-xl border border-emerald-600/60 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-100 flex justify-between">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg('')} className="font-bold cursor-pointer">Tutup</button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-600/60 bg-rose-950/60 px-4 py-3 text-xs text-rose-100 flex justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="font-bold cursor-pointer">Tutup</button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-12 text-center text-xs text-slate-400">
          Memuat 5 Pusat Teknologi Masa Depan PT GENVAR WORLD...
        </div>
      ) : (
        <>
          {/* CONTROL CENTER HUB + GLOBAL PROJECT LIFECYCLE + AI MASTER ENGINEER */}
          {activeCenter === 'hub' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { key: 'spacecraft' as FutureCenterViewKey, name: 'Spacecraft', count: spacecraft.length + satellites.length, icon: Rocket, color: 'text-blue-400' },
                  { key: 'energy_lab' as FutureCenterViewKey, name: 'Energy Lab', count: energy.length, icon: Zap, color: 'text-emerald-400' },
                  { key: 'smart_city' as FutureCenterViewKey, name: 'Smart City', count: smartCities.length, icon: Building2, color: 'text-cyan-400' },
                  { key: 'medical_tech' as FutureCenterViewKey, name: 'Medical Tech', count: medicalTech.length, icon: Stethoscope, color: 'text-rose-400' },
                  { key: 'agri_machinery' as FutureCenterViewKey, name: 'Agri Machinery', count: agriMachinery.length, icon: Tractor, color: 'text-amber-400' },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.key}
                      onClick={() => setActiveCenter(card.key)}
                      className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 text-left hover:border-blue-500/60 transition-colors cursor-pointer space-y-1.5"
                    >
                      <Icon className={`w-5 h-5 ${card.color}`} />
                      <p className="text-xl font-extrabold font-mono-tabular text-white">{card.count}</p>
                      <p className="text-xs font-bold text-slate-300">{card.name}</p>
                    </button>
                  );
                })}
              </div>

              {/* Global Project Center (7 Lifecycle Stages with Evidence Gating) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onSubmit={handleCreateProject} className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <FolderKanban className="w-4 h-4 text-emerald-400" />
                    Tambah Proyek ke Global Project Center
                  </h2>
                  <select
                    value={newProjCenter}
                    onChange={(e) => setNewProjCenter(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="spacecraft">GENVAR SPACECRAFT</option>
                    <option value="energy_lab">GENVAR ENERGY LAB</option>
                    <option value="smart_city">GENVAR SMART CITY</option>
                    <option value="medical_tech">GENVAR MEDICAL TECH</option>
                    <option value="agri_machinery">GENVAR AGRI MACHINERY</option>
                    <option value="engineering_world">GENVAR ENGINEERING WORLD</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={newProjTitle}
                    onChange={(e) => setNewProjTitle(e.target.value)}
                    placeholder="Judul proyek rekayasa..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newProjCategory}
                    onChange={(e) => setNewProjCategory(e.target.value)}
                    placeholder="Kategori teknik..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={newProjCost}
                    onChange={(e) => setNewProjCost(e.target.value)}
                    placeholder="Estimasi biaya (Rp)"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={3}
                    required
                    value={newProjSummary}
                    onChange={(e) => setNewProjSummary(e.target.value)}
                    placeholder="Ringkasan rancangan & tujuan..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <button type="submit" className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white cursor-pointer">
                    Buat Proyek (Tahap IDEA)
                  </button>
                </form>

                <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h2 className="text-sm font-bold text-white">
                    Global Project Center — Pelacak 7 Tahap Siklus Hidup ({projects.length} Proyek)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Tahap: IDEA → DESIGN → SIMULATION → PROTOTYPE → TESTING → PROFESSIONAL_REVIEW → COMPLETED. Tahap fisik wajib melampirkan catatan bukti pengujian.
                  </p>
                  <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                    {projects.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-mono-tabular text-cyan-400">{p.projectCode} · {p.centerSlug}</span>
                            <h3 className="text-xs font-bold text-white">{p.title}</h3>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${p.isSimulationOnly ? 'bg-amber-950 text-amber-300' : 'bg-emerald-950 text-emerald-300'}`}>
                              {p.lifecycleStage}
                            </span>
                            <button
                              onClick={() => {
                                setEditingProjId(editingProjId === p.id ? null : p.id);
                                setTargetStage(p.lifecycleStage);
                                setProtoNotes(p.prototypeNotes || '');
                                setTestNotes(p.testingNotes || '');
                                setReviewNotes(p.professionalReviewNotes || '');
                                setSafetyReviewed(Boolean(p.safetyReviewed));
                              }}
                              className="rounded-lg border border-slate-700 px-2.5 py-1 text-[10px] font-semibold text-blue-300 hover:bg-slate-800 cursor-pointer"
                            >
                              Update Tahap
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-slate-300">{p.summary}</p>
                        <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
                          <span>Estimasi: Rp {p.costEstimateIdr.toLocaleString('id-ID')}</span>
                          <span>Status: {p.isSimulationOnly ? 'Konsep / Simulasi Digital' : 'Tahap Prototipe / Pengujian'}</span>
                          <span>Tinjauan Keselamatan: {p.safetyReviewed ? 'Ya' : 'Belum'}</span>
                        </div>

                        {editingProjId === p.id && (
                          <div className="mt-3 pt-3 border-t border-slate-800 space-y-2 text-xs">
                            <select
                              value={targetStage}
                              onChange={(e) => setTargetStage(e.target.value as EngineeringLifecycleStage)}
                              className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-white"
                            >
                              {LIFECYCLE_STAGES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={protoNotes}
                              onChange={(e) => setProtoNotes(e.target.value)}
                              placeholder="Catatan prototipe fisik/benchtop (wajib >=10 karakter untuk PROTOTYPE)"
                              className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-white"
                            />
                            <input
                              type="text"
                              value={testNotes}
                              onChange={(e) => setTestNotes(e.target.value)}
                              placeholder="Catatan hasil uji laboratorium/lapangan (wajib untuk TESTING)"
                              className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-white"
                            />
                            <input
                              type="text"
                              value={reviewNotes}
                              onChange={(e) => setReviewNotes(e.target.value)}
                              placeholder="Catatan Peninjau Insinyur Profesional (wajib untuk REVIEW/COMPLETED)"
                              className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-white"
                            />
                            <label className="flex items-center gap-2 text-[11px] text-emerald-300 cursor-pointer">
                              <input type="checkbox" checked={safetyReviewed} onChange={(e) => setSafetyReviewed(e.target.checked)} />
                              Tinjauan Keselamatan & Kepatuhan Regulasi Terkonfirmasi
                            </label>
                            <button
                              onClick={() => handleUpdateStage(p.id)}
                              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                            >
                              Simpan Perubahan Tahap
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* AI Master Engineer */}
              <div className="rounded-2xl border border-blue-800/60 bg-[#0B1A33] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form onSubmit={handleAskMasterEngineer} className="lg:col-span-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    GENVAR AI MASTER ENGINEER
                  </h3>
                  <select
                    value={aiDomain}
                    onChange={(e) => setAiDomain(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="GENVAR SPACECRAFT">GENVAR SPACECRAFT (Sipil/Damai)</option>
                    <option value="GENVAR ENERGY LAB">GENVAR ENERGY LAB (PLTS/BESS/H2)</option>
                    <option value="GENVAR SMART CITY">GENVAR SMART CITY</option>
                    <option value="GENVAR MEDICAL TECH">GENVAR MEDICAL TECH (Non-Diagnostik)</option>
                    <option value="GENVAR AGRI MACHINERY">GENVAR AGRI MACHINERY</option>
                  </select>
                  <textarea
                    rows={3}
                    required
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Tanyakan arsitektur sistem, analisis energi, atau rencana pengujian..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={aiBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    {aiBusy ? 'Memproses...' : 'Konsultasi AI Master Engineer'}
                  </button>
                </form>
                <div className="lg:col-span-7">
                  {aiReply ? (
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#071224] border border-slate-800 rounded-xl p-4 max-h-72 overflow-y-auto">
                      {aiReply}
                    </pre>
                  ) : (
                    <div className="h-full rounded-xl border border-dashed border-slate-700 p-8 flex items-center justify-center text-xs text-slate-400 text-center">
                      AI Master Engineer membantu menyusun konsep teknik terstruktur lintas 5 pusat teknologi masa depan dengan batasan fisika & keselamatan.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 1. SPACECRAFT */}
          {activeCenter === 'spacecraft' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-amber-500/50 bg-amber-950/40 px-4 py-3 text-xs text-amber-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>Civilian & Peaceful Space Only:</strong> Seluruh rancangan roket & satelit difokuskan pada komunikasi, pemetaan iklim, bencana, dan penelitian sains sipil (tanpa muatan senjata).
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Orbit className="w-4 h-4 text-blue-400" />
                    Kalkulator Kecepatan Orbit & Periode LEO/MEO
                  </h3>
                  <label className="block text-xs space-y-1">
                    <span className="text-slate-300">Ketinggian Orbit (km di atas permukaan Bumi)</span>
                    <input
                      type="number"
                      value={orbitAltKm}
                      onChange={(e) => setOrbitAltKm(Math.max(160, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                    <div className="rounded-xl bg-[#071224] p-3">
                      <p className="text-[10px] text-slate-400">Kecepatan</p>
                      <p className="text-sm font-bold text-cyan-300">{orbitalCalc.vKms} km/s</p>
                    </div>
                    <div className="rounded-xl bg-[#071224] p-3">
                      <p className="text-[10px] text-slate-400">Periode</p>
                      <p className="text-sm font-bold text-emerald-400">{orbitalCalc.periodMin} mnt</p>
                    </div>
                    <div className="rounded-xl bg-[#071224] p-3">
                      <p className="text-[10px] text-slate-400">Putaran/Hari</p>
                      <p className="text-sm font-bold text-white">{orbitalCalc.orbitsPerDay}x</p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Tambah Konsep Roket/Stasiun Sipil</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Nama wahana..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} placeholder="Jenis (Satelit / Roket Sipil)" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemDetail} onChange={(e) => setNewItemDetail(e.target.value)} placeholder="Misi ilmiah..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </div>
                  <button onClick={() => handleAddCenterConcept('spacecraft')} className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Simpan Konsep Antariksa Sipil
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {spacecraft.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold text-blue-400">{s.craftType} · {s.lifecycleStage}</span>
                    <h4 className="text-sm font-bold text-white">{s.name}</h4>
                    <p className="text-slate-300">{s.missionProfile}</p>
                    <p className="text-slate-400">Propulsi: {s.propulsionType} · Muatan LEO: {s.payloadLeoKg} kg · ΔV: {s.deltaVMs} m/s</p>
                    <p className="text-[10px] text-emerald-300">{s.safetyCompliance}</p>
                  </div>
                ))}
                {satellites.map((sat) => (
                  <div key={sat.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold text-cyan-400 flex items-center gap-1"><Satellite className="w-3 h-3" /> {sat.orbitRegime}</span>
                    <h4 className="text-sm font-bold text-white">{sat.name}</h4>
                    <p className="text-slate-300">{sat.purpose}</p>
                    <p className="text-slate-400 font-mono-tabular">Massa: {sat.massKg} kg · Solar: {sat.solarPowerW} W · v: {sat.orbitalVelocityKms} km/s</p>
                  </div>
                ))}
              </div>
              <Engineering3DStudio initialPreset={active3DPreset} title="3D Aerospace & Satellite Studio" />
            </div>
          )}

          {/* 2. ENERGY LAB */}
          {activeCenter === 'energy_lab' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-emerald-400" />
                    Kalkulator PLTS & Penyimpanan Baterai (BESS)
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label>
                      <span className="text-slate-400">Kapasitas (kWp)</span>
                      <input type="number" value={solarKwp} onChange={(e) => setSolarKwp(Math.max(1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Peak Sun Hrs</span>
                      <input type="number" step="0.1" value={peakSunHrs} onChange={(e) => setPeakSunHrs(Math.max(1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">BESS (kWh)</span>
                      <input type="number" value={bessKwh} onChange={(e) => setBessKwh(Math.max(0, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                    <div className="rounded-xl bg-[#071224] p-3">Energi Harian (PR 80%): <strong className="text-emerald-400">{energyCalc.dailyKwh} kWh</strong></div>
                    <div className="rounded-xl bg-[#071224] p-3">Produksi Tahunan: <strong className="text-cyan-300">{energyCalc.annualMwh} MWh</strong></div>
                    <div className="rounded-xl bg-[#071224] p-3">Otonomi Beban 45kW: <strong className="text-amber-300">{energyCalc.autonomyHrs} jam</strong></div>
                    <div className="rounded-xl bg-[#071224] p-3">Reduksi CO₂: <strong className="text-white">{energyCalc.estCo2TonsYr} ton/thn</strong></div>
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Tambah Proyek Energi Bersih</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Nama sistem energi..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} placeholder="Sumber (Surya/Angin/H2)" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input type="number" value={newItemDetail} onChange={(e) => setNewItemDetail(e.target.value)} placeholder="Kapasitas kW" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </div>
                  <button onClick={() => handleAddCenterConcept('energy_lab')} className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                    Simpan Proyek Energy Lab
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {energy.map((en) => (
                  <div key={en.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold text-emerald-400">{en.energySource} · {en.lifecycleStage}</span>
                    <h4 className="text-sm font-bold text-white">{en.name}</h4>
                    <p className="text-slate-300 font-mono-tabular">Kapasitas: {en.capacityKw} kW · BESS: {en.storageKwh} kWh · Efisiensi Konversi: {en.efficiencyPct}%</p>
                    <p className="text-[11px] text-amber-300">{en.safetyNotes}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. SMART CITY */}
          {activeCenter === 'smart_city' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Estimator Kebutuhan Daya & Air Kota Pintar</h3>
                  <label className="block text-xs space-y-1">
                    <span className="text-slate-300">Populasi Target Distrik</span>
                    <input type="number" value={cityPop} onChange={(e) => setCityPop(Math.max(500, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                    <div className="rounded-xl bg-[#071224] p-3">Estimasi Beban Listrik: <strong className="text-cyan-300">{cityCalc.powerMw} MW</strong></div>
                    <div className="rounded-xl bg-[#071224] p-3">Kebutuhan Air Bersih: <strong className="text-emerald-400">{cityCalc.waterM3Day} m³/hari</strong></div>
                  </div>
                </div>
                <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Tambah Model Distrik Smart City</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Nama distrik..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} placeholder="Fokus (Transit/Grid/Air)" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input type="number" value={newItemDetail} onChange={(e) => setNewItemDetail(e.target.value)} placeholder="Populasi target" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </div>
                  <button onClick={() => handleAddCenterConcept('smart_city')} className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                    Simpan Konsep Smart City
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {smartCities.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1 text-xs">
                    <span className="text-[10px] font-bold text-cyan-400">{c.domainFocus} · {c.lifecycleStage}</span>
                    <h4 className="text-sm font-bold text-white">{c.name}</h4>
                    <p className="text-slate-300 font-mono-tabular">Luas: {c.districtAreaKm2} km² · Populasi: {c.targetPopulation.toLocaleString('id-ID')} · Daya: {c.estPowerMw} MW · Air: {c.estWaterM3Day} m³/hari</p>
                  </div>
                ))}
              </div>
              <Engineering3DStudio initialPreset="smart_city_block" title="3D Smart City Urban Block" />
            </div>
          )}

          {/* 4. MEDICAL TECH */}
          {activeCenter === 'medical_tech' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-rose-500/60 bg-rose-950/50 px-4 py-3 text-xs text-rose-100 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  <strong>PERINGATAN KESELAMATAN MEDIS:</strong> Modul ini hanya menampilkan <strong>Konsep Rekayasa & Edukasi Non-Diagnostik</strong>. BUKAN alat medis bersertifikat dan TIDAK menggantikan diagnosis dokter, uji klinis, atau izin edar Kemenkes/FDA.
                </span>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Tambah Konsep Instrumen Riset Biomedis (Non-Diagnostik)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Nama konsep perangkat..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} placeholder="Kategori (Aksesibilitas/Lab)" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  <input value={newItemDetail} onChange={(e) => setNewItemDetail(e.target.value)} placeholder="Tujuan edukatif/riset..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                </div>
                <button onClick={() => handleAddCenterConcept('medical_tech')} className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                  Simpan Konsep Biomedis
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {medicalTech.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold text-rose-400">{m.deviceCategory} · {m.lifecycleStage}</span>
                    <h4 className="text-sm font-bold text-white">{m.name}</h4>
                    <p className="text-slate-300">{m.intendedUse}</p>
                    <p className="text-slate-400">Daya: {m.powerSpec}</p>
                    <p className="text-[11px] text-amber-300">{m.regulatoryNote}</p>
                  </div>
                ))}
              </div>
              <Engineering3DStudio initialPreset="medical_monitor" title="3D Biomedical Ergonomic Console Concept" />
            </div>
          )}

          {/* 5. AGRI MACHINERY */}
          {activeCenter === 'agri_machinery' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Kalkulator Kapasitas Kerja Lahan (ha/jam)</h3>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label>
                      <span className="text-slate-400">Lebar Kerja (m)</span>
                      <input type="number" step="0.1" value={tractorWidthM} onChange={(e) => setTractorWidthM(Math.max(0.4, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Laju (km/j)</span>
                      <input type="number" step="0.5" value={tractorSpeedKmh} onChange={(e) => setTractorSpeedKmh(Math.max(1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Efisiensi (%)</span>
                      <input type="number" max={95} value={fieldEffPct} onChange={(e) => setFieldEffPct(Math.min(95, Math.max(30, Number(e.target.value))))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                    <div className="rounded-xl bg-[#071224] p-3">Kapasitas: <strong className="text-emerald-400">{agriCalc.capHaHr} ha/jam</strong></div>
                    <div className="rounded-xl bg-[#071224] p-3">Shift 8 Jam: <strong className="text-amber-300">{agriCalc.cap8HrShift} ha</strong></div>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Tambah Konsep Mesin Pertanian Cerdas</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="Nama mesin..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} placeholder="Tipe (Traktor/Harvester/Drone)" className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                    <input value={newItemDetail} onChange={(e) => setNewItemDetail(e.target.value)} placeholder="Sistem penggerak..." className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </div>
                  <button onClick={() => handleAddCenterConcept('agri_machinery')} className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                    Simpan Konsep Agri Machinery
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {agriMachinery.map((ag) => (
                  <div key={ag.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1 text-xs">
                    <span className="text-[10px] font-bold text-amber-400">{ag.machineType} · {ag.lifecycleStage}</span>
                    <h4 className="text-sm font-bold text-white">{ag.name}</h4>
                    <p className="text-slate-300">Penggerak: {ag.powertrain}</p>
                    <p className="text-slate-400 font-mono-tabular">Kapasitas Lapangan: {ag.fieldCapacityHaHr} ha/jam · Lebar Kerja: {ag.workingWidthM} m</p>
                  </div>
                ))}
              </div>
              <Engineering3DStudio initialPreset="agri_tractor" title="3D Smart Agricultural Tractor Studio" />
            </div>
          )}
        </>
      )}
    </div>
  );
};
