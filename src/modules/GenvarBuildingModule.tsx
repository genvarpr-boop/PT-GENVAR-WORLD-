import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Building2,
  Calculator,
  Download,
  ExternalLink,
  HardHat,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BuildingArchitecture3D,
  type BuildingModelType,
} from '../components/expansion/BuildingArchitecture3D.tsx';
import { formatIdr, megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { ExpansionBuildingProjectItem } from '../types/ecosystem.ts';

type CalcKey =
  | 'semen'
  | 'pasir'
  | 'batu'
  | 'besi'
  | 'keramik'
  | 'cat'
  | 'atap'
  | 'pondasi'
  | 'luas_tanah'
  | 'volume_bangunan'
  | 'rab';

export const GenvarBuildingModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [tab, setTab] = useState<'studio3d' | 'calculators' | 'equipment' | 'ai_upload' | 'directory'>('studio3d');
  const [projects, setProjects] = useState<ExpansionBuildingProjectItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [selectedModel, setSelectedModel] = useState<BuildingModelType>('skyscraper');
  const [selectedTitle, setSelectedTitle] = useState('GENVAR Royal Glass Eco-Tower (48 Lantai)');

  // 11 Construction Calculators State
  const [activeCalc, setActiveCalc] = useState<CalcKey>('rab');
  const [dimA, setDimA] = useState(12); // Panjang / Luas / Volume
  const [dimB, setDimB] = useState(8);  // Lebar / Tebal / Tinggi
  const [dimC, setDimC] = useState(3.5); // Tinggi / Lantai / Harga satuan
  const [unitPriceIdr, setUnitPriceIdr] = useState(4800000);
  const [calcSaveNotice, setCalcSaveNotice] = useState('');

  // Cross-country Construction Wage Converter
  const [workerCount, setWorkerCount] = useState(6);
  const [workDays, setWorkDays] = useState(30);
  const [wageCountry, setWageCountry] = useState('ID');

  // AI & Upload
  const [aiType, setAiType] = useState('Rumah Modern Tropis 2 Lantai');
  const [aiArea, setAiArea] = useState(180);
  const [aiStyle, setAiStyle] = useState('Futuristik Kaca & Kayu');
  const [aiBudget, setAiBudget] = useState('Efisien energi & tahan gempa');
  const [aiOutput, setAiOutput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [upTitle, setUpTitle] = useState('');
  const [upCategory, setUpCategory] = useState('Rumah Mewah & Villa');
  const [upArea, setUpArea] = useState('220');
  const [upCost, setUpCost] = useState('1500000000');
  const [upDesc, setUpDesc] = useState('');

  const loadProjects = async () => {
    try {
      const res = await megaApiFetch<{ projects: ExpansionBuildingProjectItem[] }>('/api/expansion/building/projects');
      setProjects(res.projects || []);
      setLoaded(true);
    } catch {
      setLoaded(true);
    }
  };

  React.useEffect(() => {
    loadProjects();
  }, [firebaseUser]);

  const calcResult = useMemo(() => {
    switch (activeCalc) {
      case 'semen': {
        const volM3 = dimA * dimB * (dimC > 0 ? dimC : 0.12);
        const sak = Math.ceil(volM3 * 6.5);
        return { label: 'Kebutuhan Semen (Campuran Beton 1:2:3)', primary: `${sak} Sak (50 kg)`, detail: `Volume cor: ${volM3.toFixed(2)} m³ · Estimasi biaya @Rp72.000/sak = ${formatIdr(sak * 72000)}` };
      }
      case 'pasir': {
        const volM3 = dimA * dimB * (dimC > 0 ? dimC : 0.12);
        const pasirM3 = volM3 * 0.54;
        return { label: 'Kebutuhan Pasir Cor / Pasangan', primary: `${pasirM3.toFixed(2)} m³`, detail: `Setara ± ${Math.ceil(pasirM3 / 6)} rit truk engkel · Estimasi = ${formatIdr(pasirM3 * 340000)}` };
      }
      case 'batu': {
        const volM3 = dimA * dimB * (dimC > 0 ? dimC : 0.12);
        const splitM3 = volM3 * 0.82;
        return { label: 'Kebutuhan Batu Split / Kerikil Beton', primary: `${splitM3.toFixed(2)} m³`, detail: `Standar agregat kasar SNI · Estimasi = ${formatIdr(splitM3 * 380000)}` };
      }
      case 'besi': {
        const volM3 = dimA * dimB * (dimC > 0 ? dimC : 0.15);
        const kg = volM3 * 125;
        const batang = Math.ceil(kg / 10.6); // Ø12mm 12m ~ 10.6kg
        return { label: 'Kebutuhan Besi Tulangan SNI', primary: `${Math.ceil(kg)} kg (± ${batang} batang 12m)`, detail: `Rasio tulangan 125 kg/m³ · Estimasi = ${formatIdr(batang * 135000)}` };
      }
      case 'keramik': {
        const luas = dimA * dimB;
        const dus = Math.ceil((luas * 1.08) / 1.44); // 60x60 4pcs = 1.44m² + 8% waste
        return { label: 'Kebutuhan Keramik / Granit Lantai (60×60 cm)', primary: `${dus} Dus (${luas.toFixed(1)} m²)`, detail: `Sudah termasuk cadangan potongan 8% · Estimasi @Rp185.000/dus = ${formatIdr(dus * 185000)}` };
      }
      case 'cat': {
        const luasDinding = 2 * (dimA + dimB) * dimC;
        const liter = Math.ceil((luasDinding * 2) / 10); // 2 lapis, sebar 10m²/liter
        const pail = Math.ceil(liter / 20);
        return { label: 'Kebutuhan Cat Dinding (2 Lapis)', primary: `${liter} Liter (${pail} Pail 20L)`, detail: `Luas bidang dinding ± ${luasDinding.toFixed(1)} m² · Estimasi = ${formatIdr(liter * 85000)}` };
      }
      case 'atap': {
        const luasAtap = (dimA + 1.2) * (dimB + 1.2) * 1.15; // kemiringan ~30 deg
        const genteng = Math.ceil(luasAtap * 14);
        return { label: 'Kebutuhan Atap & Genteng (Kemiringan 30°)', primary: `${luasAtap.toFixed(1)} m² (± ${genteng} keping)`, detail: `Termasuk overstek 60 cm keliling · Estimasi rangka baja ringan + atap = ${formatIdr(luasAtap * 320000)}` };
      }
      case 'pondasi': {
        const keliling = 2 * (dimA + dimB) + Math.min(dimA, dimB);
        const volBatuKali = keliling * 0.55 * 0.7;
        return { label: 'Kebutuhan Pondasi Batu Kali', primary: `${volBatuKali.toFixed(2)} m³`, detail: `Panjang jalur pondasi ± ${keliling.toFixed(1)} m · Estimasi material & galian = ${formatIdr(volBatuKali * 950000)}` };
      }
      case 'luas_tanah': {
        const luas = dimA * dimB;
        return { label: 'Kalkulator Luas Tanah & KDB (60%)', primary: `${luas.toLocaleString('id-ID')} m²`, detail: `Maks. tapak lantai dasar (KDB 60%): ${(luas * 0.6).toFixed(1)} m² · Area terbuka hijau: ${(luas * 0.4).toFixed(1)} m²` };
      }
      case 'volume_bangunan': {
        const vol = dimA * dimB * dimC;
        return { label: 'Kalkulator Volume Ruang Bangunan', primary: `${vol.toLocaleString('id-ID', { maximumFractionDigits: 1 })} m³`, detail: `Luas lantai: ${(dimA * dimB).toFixed(1)} m² × Tinggi ${dimC} m` };
      }
      default: {
        const luas = dimA * dimB;
        const total = luas * unitPriceIdr;
        return { label: 'Estimasi RAB Biaya Bangunan', primary: formatIdr(total), detail: `Luas bangunan ${luas.toFixed(1)} m² × ${formatIdr(unitPriceIdr)}/m² (Referensi standar konstruksi)` };
      }
    }
  }, [activeCalc, dimA, dimB, dimC, unitPriceIdr]);

  const WAGE_RATES: Record<string, { country: string; currency: string; daily: number; idrRate: number }> = {
    ID: { country: 'Indonesia', currency: 'IDR', daily: 185000, idrRate: 1 },
    MY: { country: 'Malaysia', currency: 'MYR', daily: 130, idrRate: 3560 },
    SG: { country: 'Singapura', currency: 'SGD', daily: 145, idrRate: 11800 },
    JP: { country: 'Jepang', currency: 'JPY', daily: 13500, idrRate: 103 },
    SA: { country: 'Arab Saudi', currency: 'SAR', daily: 220, idrRate: 4220 },
    AU: { country: 'Australia', currency: 'AUD', daily: 320, idrRate: 10350 },
    US: { country: 'Amerika Serikat', currency: 'USD', daily: 260, idrRate: 15850 },
  };
  const wageInfo = WAGE_RATES[wageCountry] || WAGE_RATES.ID;
  const totalWageLocal = workerCount * workDays * wageInfo.daily;
  const totalWageIdr = totalWageLocal * wageInfo.idrRate;

  const handleSaveRab = async () => {
    setCalcSaveNotice('');
    try {
      const res = await megaApiFetch<{ project: ExpansionBuildingProjectItem }>('/api/expansion/building/projects', {
        method: 'POST',
        body: JSON.stringify({
          projectKind: 'rab_estimate',
          category: 'Estimasi RAB & Material',
          title: `${calcResult.label} — ${calcResult.primary}`,
          subtitle: calcResult.detail,
          description: `Input P=${dimA}, L=${dimB}, T/Faktor=${dimC}`,
          areaSqm: dimA * dimB,
          estimatedCostIdr: activeCalc === 'rab' ? dimA * dimB * unitPriceIdr : 0,
          modelKey: selectedModel,
          isPrivate: true,
        }),
      });
      setProjects((prev) => [res.project, ...prev]);
      setCalcSaveNotice('Hasil kalkulator tersimpan ke daftar proyek Anda.');
    } catch (err) {
      setCalcSaveNotice(err instanceof Error ? err.message : 'Masuk dengan Google untuk menyimpan RAB.');
    }
  };

  const handleAiConcept = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setAiOutput('');
    try {
      const res = await megaApiFetch<{ text: string }>('/api/expansion/building/ai-concept', {
        method: 'POST',
        body: JSON.stringify({
          buildingType: aiType,
          areaSqm: aiArea,
          style: aiStyle,
          budgetNotes: aiBudget,
        }),
      });
      setAiOutput(res.text || '');
    } catch (err) {
      setAiOutput(err instanceof Error ? err.message : 'Gagal menjalankan AI Arsitektur.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleUploadProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await megaApiFetch<{ project: ExpansionBuildingProjectItem }>('/api/expansion/building/projects', {
        method: 'POST',
        body: JSON.stringify({
          projectKind: 'user_upload',
          category: upCategory,
          title: upTitle,
          subtitle: `Luas ${upArea} m²`,
          description: upDesc,
          areaSqm: Number(upArea) || 0,
          estimatedCostIdr: Number(upCost) || 0,
          modelKey: selectedModel,
        }),
      });
      setProjects((prev) => [res.project, ...prev]);
      setUpTitle('');
      setUpDesc('');
      setCalcSaveNotice('Proyek bangunan Anda berhasil diunggah.');
    } catch (err) {
      setCalcSaveNotice(err instanceof Error ? err.message : 'Gagal mengunggah proyek.');
    }
  };

  const handleDownloadBlueprint = () => {
    const payload = {
      ecosystem: 'PT GENVAR WORLD — GENVAR BUILDING',
      modelKey: selectedModel,
      projectTitle: selectedTitle,
      calculatorSnapshot: calcResult,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-building-${selectedModel}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const archProjects = projects.filter((p) => p.projectKind === 'architecture' || p.projectKind === 'user_upload' || p.projectKind === 'rab_estimate');
  const equipmentItems = projects.filter((p) => p.projectKind === 'equipment');
  const directoryItems = projects.filter((p) => p.projectKind === 'directory');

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
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Ekosistem PT GENVAR WORLD
          </button>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-700 flex items-center justify-center text-white">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                GENVAR BUILDING — World Architecture & Construction Center
              </h1>
              <p className="text-xs text-slate-300">
                Desain Arsitektur 3D · 11 Kalkulator Material & RAB · Katalog Alat Berat · Upah Lintas Negara · AI Konsep Bangunan
              </p>
            </div>
          </div>
        </div>
        <div className="lg:col-span-4 relative min-h-[150px]">
          <img
            src="/src/assets/images/expansion_building_hero_1795590394956.jpg"
            alt="GENVAR BUILDING World Architecture"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1A33] via-transparent to-transparent" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'studio3d', label: '1. Arsitektur 3D & Galeri', icon: Building2 },
          { id: 'calculators', label: '2. 11 Kalkulator Konstruksi & RAB', icon: Calculator },
          { id: 'equipment', label: '3. Alat Berat, K3 & Upah Dunia', icon: HardHat },
          { id: 'ai_upload', label: '4. AI Konsep & Unggah Proyek', icon: Bot },
          { id: 'directory', label: '5. Direktori Kontraktor & Arsitek', icon: ExternalLink },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                tab === item.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: 3D STUDIO & GALLERY */}
      {tab === 'studio3d' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <BuildingArchitecture3D modelType={selectedModel} title={selectedTitle} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'skyscraper', label: 'Pencakar Langit' },
                    { key: 'villa', label: 'Rumah Mewah & Villa' },
                    { key: 'bridge', label: 'Jembatan Cable-Stayed' },
                    { key: 'stadium', label: 'Stadion' },
                    { key: 'hotel', label: 'Hotel & Resort' },
                  ] as Array<{ key: BuildingModelType; label: string }>
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setSelectedModel(m.key);
                      setSelectedTitle(m.label);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      selectedModel === m.key
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDownloadBlueprint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Unduh Blueprint JSON
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
            <h2 className="text-sm font-bold text-white">Katalog Proyek Arsitektur ({archProjects.length})</h2>
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {!loaded ? (
                <p className="text-xs text-slate-400">Memuat proyek...</p>
              ) : (
                archProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const mk = (['skyscraper', 'villa', 'bridge', 'stadium', 'hotel'].includes(proj.modelKey)
                            ? proj.modelKey
                            : 'villa') as BuildingModelType;
                          setSelectedModel(mk);
                          setSelectedTitle(proj.title);
                        }}
                        className="text-left font-bold text-white hover:text-blue-300 cursor-pointer"
                      >
                        {proj.title}
                      </button>
                      {proj.userId && (
                        <button
                          type="button"
                          onClick={async () => {
                            await megaApiFetch(`/api/expansion/building/projects/${proj.id}`, { method: 'DELETE' });
                            setProjects((prev) => prev.filter((x) => x.id !== proj.id));
                          }}
                          className="text-slate-400 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-blue-300">{proj.category}</p>
                    <p className="text-slate-400 line-clamp-2">{proj.description || proj.subtitle}</p>
                    {proj.estimatedCostIdr > 0 && (
                      <p className="font-mono-tabular font-bold text-emerald-400">
                        Estimasi: {formatIdr(proj.estimatedCostIdr)}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 11 CONSTRUCTION CALCULATORS */}
      {tab === 'calculators' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'semen', label: '1. Semen' },
                { id: 'pasir', label: '2. Pasir' },
                { id: 'batu', label: '3. Batu Split' },
                { id: 'besi', label: '4. Besi Tulangan' },
                { id: 'keramik', label: '5. Keramik' },
                { id: 'cat', label: '6. Cat Dinding' },
                { id: 'atap', label: '7. Atap' },
                { id: 'pondasi', label: '8. Pondasi' },
                { id: 'luas_tanah', label: '9. Luas Tanah' },
                { id: 'volume_bangunan', label: '10. Volume Bangunan' },
                { id: 'rab', label: '11. Estimasi RAB Biaya' },
              ] as Array<{ id: CalcKey; label: string }>
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCalc(c.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  activeCalc === c.id
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-700 bg-[#071224] text-slate-300 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Panjang (m)</span>
              <input
                type="number"
                step="any"
                value={dimA}
                onChange={(e) => setDimA(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Lebar (m)</span>
              <input
                type="number"
                step="any"
                value={dimB}
                onChange={(e) => setDimB(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Tinggi / Tebal Cor (m)</span>
              <input
                type="number"
                step="any"
                value={dimC}
                onChange={(e) => setDimC(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Harga Satuan RAB (IDR/m²)</span>
              <input
                type="number"
                value={unitPriceIdr}
                onChange={(e) => setUnitPriceIdr(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </label>
          </div>

          <div className="rounded-xl border border-emerald-700/50 bg-[#071224] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-blue-300">{calcResult.label}</p>
              <p className="text-2xl font-extrabold font-mono-tabular text-emerald-400">{calcResult.primary}</p>
              <p className="text-xs text-slate-300">{calcResult.detail}</p>
            </div>
            <button
              type="button"
              onClick={handleSaveRab}
              disabled={!firebaseUser}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" /> Simpan Estimasi RAB
            </button>
          </div>
          {calcSaveNotice && <p className="text-xs text-emerald-300">{calcSaveNotice}</p>}
        </div>
      )}

      {/* TAB 3: EQUIPMENT & CONSTRUCTION WAGES */}
      {tab === 'equipment' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white">Kalkulator Upah Pekerja Konstruksi Lintas Negara</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Negara Lokasi Proyek</span>
                <select
                  value={wageCountry}
                  onChange={(e) => setWageCountry(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                >
                  {Object.entries(WAGE_RATES).map(([code, w]) => (
                    <option key={code} value={code}>
                      {w.country} ({w.daily.toLocaleString('id-ID')} {w.currency}/hari)
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Jumlah Tukang / Teknisi</span>
                <input
                  type="number"
                  min={1}
                  value={workerCount}
                  onChange={(e) => setWorkerCount(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Durasi Hari Kerja</span>
                <input
                  type="number"
                  min={1}
                  value={workDays}
                  onChange={(e) => setWorkDays(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
                />
              </label>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="text-slate-400">Total Anggaran Upah ({wageInfo.country})</p>
                <p className="text-xl font-extrabold font-mono-tabular text-white">
                  {totalWageLocal.toLocaleString('id-ID')} {wageInfo.currency}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-400">Konversi Estimasi IDR</p>
                <p className="text-xl font-extrabold font-mono-tabular text-emerald-400">{formatIdr(totalWageIdr)}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {equipmentItems.map((eq) => (
              <div key={eq.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-blue-300">{eq.category}</span>
                <h3 className="text-base font-bold text-white">{eq.title}</h3>
                <p className="text-slate-300">{eq.subtitle}</p>
                <p className="text-slate-400 leading-relaxed">{eq.description}</p>
                <p className="font-mono-tabular font-bold text-emerald-400 pt-1">
                  Referensi Unit: {formatIdr(eq.estimatedCostIdr)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AI CONCEPT & USER UPLOAD */}
      {tab === 'ai_upload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-400" /> AI Konsep & Struktur Bangunan
            </h2>
            <form onSubmit={handleAiConcept} className="space-y-3">
              <input
                type="text"
                value={aiType}
                onChange={(e) => setAiType(e.target.value)}
                placeholder="Jenis bangunan (Rumah / Hotel / Stadion / Masjid)"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={aiArea}
                  onChange={(e) => setAiArea(Number(e.target.value) || 100)}
                  placeholder="Luas (m²)"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
                />
                <input
                  type="text"
                  value={aiStyle}
                  onChange={(e) => setAiStyle(e.target.value)}
                  placeholder="Gaya arsitektur"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
                />
              </div>
              <input
                type="text"
                value={aiBudget}
                onChange={(e) => setAiBudget(e.target.value)}
                placeholder="Catatan anggaran / struktur"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
              <button
                type="submit"
                disabled={aiBusy || !firebaseUser}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
              >
                {aiBusy ? 'Merancang Konsep...' : firebaseUser ? 'Buat Konsep Arsitektur AI' : 'Masuk untuk Gunakan AI'}
              </button>
            </form>
            {aiOutput && (
              <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 whitespace-pre-wrap text-slate-200 max-h-72 overflow-y-auto leading-relaxed">
                {aiOutput}
              </div>
            )}
          </div>

          <form onSubmit={handleUploadProject} className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Unggah Portofolio / Proyek Bangunan Anda</h2>
            <input
              type="text"
              required
              value={upTitle}
              onChange={(e) => setUpTitle(e.target.value)}
              placeholder="Judul proyek arsitektur / renovasi"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <select
              value={upCategory}
              onChange={(e) => setUpCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            >
              <option>Rumah Mewah & Villa</option>
              <option>Gedung Pencakar Langit</option>
              <option>Jembatan</option>
              <option>Stadion</option>
              <option>Hotel & Resort</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={upArea}
                onChange={(e) => setUpArea(e.target.value)}
                placeholder="Luas (m²)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
              <input
                type="number"
                value={upCost}
                onChange={(e) => setUpCost(e.target.value)}
                placeholder="Estimasi Biaya (IDR)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </div>
            <textarea
              rows={4}
              value={upDesc}
              onChange={(e) => setUpDesc(e.target.value)}
              placeholder="Spesifikasi struktur, pondasi, material, dan lokasi proyek..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <button
              type="submit"
              disabled={!firebaseUser}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
            >
              {firebaseUser ? 'Simpan Proyek ke Galeri' : 'Masuk untuk Unggah Proyek'}
            </button>
            {calcSaveNotice && <p className="text-emerald-300">{calcSaveNotice}</p>}
          </form>
        </div>
      )}

      {/* TAB 5: DIRECTORY */}
      {tab === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {directoryItems.map((dir) => {
            const url = (dir.metadataJson?.officialUrl as string) || '';
            return (
              <div key={dir.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-emerald-400">{dir.category}</span>
                  <h3 className="text-base font-bold text-white">{dir.title}</h3>
                  <p className="text-blue-300 font-semibold">{dir.subtitle}</p>
                  <p className="text-slate-300 leading-relaxed">{dir.description}</p>
                </div>
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-blue-400 hover:text-blue-300"
                  >
                    Buka Portal Asosiasi Resmi <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
