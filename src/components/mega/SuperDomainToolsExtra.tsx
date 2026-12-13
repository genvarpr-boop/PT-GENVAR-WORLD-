import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  CloudSun,
  Compass,
  ExternalLink,
  Factory,
  FileText,
  Gavel,
  Globe,
  HandHeart,
  Handshake,
  HardHat,
  Lightbulb,
  Lock,
  MessageSquare,
  Printer,
  Send,
  Trees,
  TrendingUp,
  Truck,
  UsersRound,
  Wallet,
  Wheat,
  Wind,
  Zap,
} from 'lucide-react';
import type { MegaModuleRecordItem, ModuleId } from '../../types/ecosystem.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { formatIdr, megaApiFetch } from './mega-types.ts';
import { GenvarDigitalTwin3D, GenvarRobotics3D } from './SuperDomain3DStages.tsx';
import { Super2DChart, Super3DBarChart, type ChartDatum } from './SuperEcosystem3DCharts.tsx';

interface SuperDomainToolsExtraProps {
  moduleSlug: string;
  records: MegaModuleRecordItem[];
  onRefresh: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
  aiConfigured?: boolean;
}

const WEATHER_CITIES = [
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Surabaya', lat: -7.2575, lon: 112.7521 },
  { name: 'Bandung', lat: -6.9175, lon: 107.6191 },
  { name: 'Medan', lat: 3.5952, lon: 98.6722 },
  { name: 'Makassar', lat: -5.1477, lon: 119.4327 },
  { name: 'Denpasar (Bali)', lat: -8.6705, lon: 115.2126 },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  { name: 'London', lat: 51.5072, lon: -0.1276 },
  { name: 'New York', lat: 40.7128, lon: -74.006 },
];

export const SUPER_EXTRA_SLUGS = new Set([
  'genvar_weather',
  'genvar_energy',
  'genvar_robotics',
  'genvar_invention',
  'genvar_inventor',
  'genvar_future_world',
  'genvar_construction',
  'genvar_factory',
  'genvar_logistics',
  'genvar_agribusiness',
  'genvar_family',
  'genvar_environment',
  'genvar_volunteer',
  'genvar_finance',
  'genvar_invest',
  'genvar_auction',
  'genvar_franchise',
  'genvar_export_import',
  'genvar_ai_world',
  'genvar_digital_twin',
  'genvar_smart_city',
  'genvar_governance',
  'genvar_communication',
  'genvar_analytics',
  'genvar_partner_center',
  'genvar_knowledge_center',
  'genvar_universal_tools',
]);

export const SuperDomainToolsExtra: React.FC<SuperDomainToolsExtraProps> = ({
  moduleSlug,
  records,
  onRefresh,
  onNavigateEcosystem,
  aiConfigured = false,
}) => {
  const { firebaseUser } = useAuth();
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Weather state
  const [selectedCityIdx, setSelectedCityIdx] = useState(0);
  const [weatherData, setWeatherData] = useState<{
    city: string;
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      wind_speed_10m?: number;
      precipitation?: number;
    };
    airQuality?: { pm2_5?: number; us_aqi?: number };
    daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; precipitation_sum?: number[] };
  } | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Energy calculator
  const [solarKw, setSolarKw] = useState(5);
  const [sunHours, setSunHours] = useState(4.5);
  const [tariffKwh, setTariffKwh] = useState(1445);

  // Construction RAB calculator
  const [areaM2, setAreaM2] = useState(120);
  const [costPerM2, setCostPerM2] = useState(4500000);
  const [rabNote, setRabNote] = useState('');

  // Logistics calculator & tracking
  const [pkgWeightKg, setPkgWeightKg] = useState(5);
  const [pkgL, setPkgL] = useState(40);
  const [pkgW, setPkgW] = useState(30);
  const [pkgH, setPkgH] = useState(20);
  const [ratePerKg, setRatePerKg] = useState(14000);
  const [trackQuery, setTrackQuery] = useState('');

  // Agribusiness calculator
  const [agriHa, setAgriHa] = useState(2);
  const [agriYieldTonHa, setAgriYieldTonHa] = useState(5.5);
  const [agriPriceKg, setAgriPriceKg] = useState(12000);
  const [agriCostTotal, setAgriCostTotal] = useState(38000000);

  // Finance Ledger (Rp 0 baseline)
  const [finType, setFinType] = useState<'Pemasukan' | 'Pengeluaran' | 'Anggaran'>('Pemasukan');
  const [finTitle, setFinTitle] = useState('');
  const [finAmount, setFinAmount] = useState('');

  // Invest Simulator (Edukasi)
  const [invPrincipal, setInvPrincipal] = useState(10000000);
  const [invMonthly, setInvMonthly] = useState(1000000);
  const [invRatePct, setInvRatePct] = useState(8);
  const [invYears, setInvYears] = useState(5);

  // Auction bid
  const [bidAmounts, setBidAmounts] = useState<Record<number, string>>({});

  // Export Import CIF calculator
  const [exImGoods, setExImGoods] = useState('Kopi Arabika & Kerajinan Ekspor');
  const [fobUsd, setFobUsd] = useState(12000);
  const [freightUsd, setFreightUsd] = useState(1400);
  const [insUsd, setInsUsd] = useState(250);
  const [kursIdr, setKursIdr] = useState(15800);
  const [beaPct, setBeaPct] = useState(7.5);
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);

  // AI World 8 modes
  const [aiMode, setAiMode] = useState<
    'asisten' | 'writer' | 'design' | 'translator' | 'data_analyst' | 'ideas' | 'business' | 'productivity'
  >('asisten');
  const [aiLang, setAiLang] = useState('Indonesia');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Analytics overview
  const [analytics, setAnalytics] = useState<{
    totals?: { modules: number; records: number; users: number; unreadNotifications: number; events: number };
    modulesByCategory?: ChartDatum[];
    recordsByModule?: ChartDatum[];
    usersByRole?: ChartDatum[];
  } | null>(null);

  // Universal Tools: Calendar + 7 Calculators
  const [calView, setCalView] = useState<'harian' | 'mingguan' | 'bulanan' | 'tahunan'>('bulanan');
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));
  const [calTitle, setCalTitle] = useState('');
  const [activeCalcTab, setActiveCalcTab] = useState<
    'umum' | 'bisnis' | 'keuangan' | 'bangunan' | 'pertanian' | 'energi' | 'perdagangan'
  >('umum');
  const [calcExprA, setCalcExprA] = useState(100);
  const [calcExprB, setCalcExprB] = useState(25);
  const [calcOp, setCalcOp] = useState<'+' | '-' | '*' | '/'>('*');

  // Family Builder
  const [famName, setFamName] = useState('');
  const [famRelation, setFamRelation] = useState('Orang Tua / Anak / Pasangan');
  const [famGen, setFamGen] = useState('Generasi 2');

  // Generic Domain Quick Entry
  const [quickTitle, setQuickTitle] = useState('');
  const [quickSub, setQuickSub] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickAmount, setQuickAmount] = useState('');

  const createRecord = async (payload: Record<string, unknown>, okText: string) => {
    setErrorMsg('');
    setNotice('');
    if (!firebaseUser) {
      setErrorMsg('Silakan masuk terlebih dahulu untuk menyimpan data ke database.');
      return;
    }
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({ moduleSlug, ...payload }),
      });
      setNotice(okText);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    }
  };

  useEffect(() => {
    if (moduleSlug === 'genvar_weather') {
      const city = WEATHER_CITIES[selectedCityIdx] || WEATHER_CITIES[0];
      setWeatherLoading(true);
      megaApiFetch<typeof weatherData>(
        `/api/mega/weather-live?lat=${city.lat}&lon=${city.lon}&city=${encodeURIComponent(city.name)}`
      )
        .then((d) => setWeatherData(d))
        .catch(() => setErrorMsg('Gagal mengambil data cuaca Open-Meteo saat ini.'))
        .finally(() => setWeatherLoading(false));
    }
  }, [moduleSlug, selectedCityIdx]);

  useEffect(() => {
    if (moduleSlug === 'genvar_analytics') {
      megaApiFetch<typeof analytics>('/api/mega/analytics-overview')
        .then((d) => setAnalytics(d))
        .catch(() => {});
    }
  }, [moduleSlug]);

  const banner = (
    <>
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
    </>
  );

  // 1. GENVAR WEATHER CENTER
  if (moduleSlug === 'genvar_weather') {
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CloudSun className="w-5 h-5 text-sky-400" />
              Pantauan Cuaca & Kualitas Udara Real-Time (Open-Meteo Live)
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCityIdx}
                onChange={(e) => setSelectedCityIdx(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              >
                {WEATHER_CITIES.map((c, idx) => (
                  <option key={c.name} value={idx}>
                    {c.name}
                  </option>
                ))}
              </select>
              <a
                href="https://www.bmkg.go.id/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-blue-600/60 bg-blue-950/60 px-3 py-1.5 text-xs font-semibold text-blue-200"
              >
                Portal BMKG <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {weatherLoading ? (
            <p className="text-xs text-slate-400">Mengambil telemetri cuaca Open-Meteo...</p>
          ) : weatherData?.current ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                <p className="text-[11px] text-slate-400">Suhu Udara</p>
                <p className="text-xl font-extrabold font-mono-tabular text-white">
                  {weatherData.current.temperature_2m ?? '-'}°C
                </p>
              </div>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                <p className="text-[11px] text-slate-400">Kelembapan</p>
                <p className="text-xl font-extrabold font-mono-tabular text-sky-300">
                  {weatherData.current.relative_humidity_2m ?? '-'}%
                </p>
              </div>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                <p className="text-[11px] text-slate-400">Kecepatan Angin</p>
                <p className="text-xl font-extrabold font-mono-tabular text-emerald-300">
                  {weatherData.current.wind_speed_10m ?? '-'} km/j
                </p>
              </div>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                <p className="text-[11px] text-slate-400">Curah Hujan</p>
                <p className="text-xl font-extrabold font-mono-tabular text-blue-300">
                  {weatherData.current.precipitation ?? 0} mm
                </p>
              </div>
              <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                <p className="text-[11px] text-slate-400">Indeks AQI / PM2.5</p>
                <p className="text-xl font-extrabold font-mono-tabular text-amber-300">
                  {weatherData.airQuality?.us_aqi ?? '-'} / {weatherData.airQuality?.pm2_5 ?? '-'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Data cuaca belum tersedia.</p>
          )}

          {weatherData?.daily?.time?.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
              {weatherData.daily.time.slice(0, 5).map((day, idx) => (
                <div key={day} className="rounded-xl border border-slate-800 bg-[#071224] p-2.5 text-xs">
                  <p className="font-mono-tabular text-slate-400">{day}</p>
                  <p className="font-bold text-white mt-0.5">
                    {weatherData.daily?.temperature_2m_min?.[idx]}° – {weatherData.daily?.temperature_2m_max?.[idx]}°C
                  </p>
                  <p className="text-[11px] text-sky-300">Hujan: {weatherData.daily?.precipitation_sum?.[idx] ?? 0} mm</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // 2. GENVAR ENERGY
  if (moduleSlug === 'genvar_energy') {
    const dailyKwh = Number((solarKw * sunHours * 0.82).toFixed(2));
    const monthlySavings = Math.round(dailyKwh * 30 * tariffKwh);
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3.5 text-xs text-amber-100">
          <strong>Status Hardware Inverter & Smart Grid Meter:</strong> BELUM TERHUBUNG (gunakan kalkulator kapasitas surya di bawah untuk perencanaan energi bersih).
        </div>
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            Kalkulator Output PLTS Surya & Penghematan Listrik
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="text-slate-300 space-y-1">
              <span>Kapasitas Panel Surya (kWp)</span>
              <input type="number" step="0.5" value={solarKw} onChange={(e) => setSolarKw(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
            </label>
            <label className="text-slate-300 space-y-1">
              <span>Rata-rata Penyinaran (Jam/Hari)</span>
              <input type="number" step="0.5" value={sunHours} onChange={(e) => setSunHours(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
            </label>
            <label className="text-slate-300 space-y-1">
              <span>Tarif Listrik (IDR/kWh)</span>
              <input type="number" value={tariffKwh} onChange={(e) => setTariffKwh(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-[11px] text-slate-400">Estimasi Produksi Bersih</p>
              <p className="text-lg font-extrabold font-mono-tabular text-emerald-400">{dailyKwh} kWh / hari</p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-emerald-300">Potensi Hemat / Bulan</p>
                <p className="text-lg font-extrabold font-mono-tabular text-white">{formatIdr(monthlySavings)}</p>
              </div>
              <button
                onClick={() =>
                  createRecord(
                    {
                      recordKind: 'calc_history',
                      category: 'Energi Terbarukan',
                      title: `Rencana PLTS ${solarKw} kWp (${dailyKwh} kWh/hari)`,
                      amountValue: monthlySavings,
                      isPrivate: true,
                    },
                    'Kalkulasi energi tersimpan ke database.'
                  )
                }
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Simpan Hitungan
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. GENVAR ROBOTICS (3D Robot Simulator)
  if (moduleSlug === 'genvar_robotics') {
    return (
      <div className="space-y-4">
        {banner}
        <GenvarRobotics3D />
      </div>
    );
  }

  // 4. GENVAR DIGITAL TWIN (3D Digital Twin)
  if (moduleSlug === 'genvar_digital_twin') {
    return (
      <div className="space-y-4">
        {banner}
        <GenvarDigitalTwin3D />
      </div>
    );
  }

  // 5. GENVAR CONSTRUCTION
  if (moduleSlug === 'genvar_construction') {
    const totalRab = Math.round(areaM2 * costPerM2);
    const estCementSak = Math.round(areaM2 * 4.5);
    const estBricks = Math.round(areaM2 * 85);
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <HardHat className="w-5 h-5 text-amber-400" />
              Kalkulator RAB & Material Konstruksi
            </h3>
            {onNavigateEcosystem && (
              <button
                onClick={() => onNavigateEcosystem('genvar_building')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Building2 className="w-4 h-4" /> Buka Viewer 3D Bangunan
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="text-slate-300 space-y-1">
              <span>Luas Bangunan (m²)</span>
              <input type="number" value={areaM2} onChange={(e) => setAreaM2(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
            </label>
            <label className="text-slate-300 space-y-1">
              <span>Standar Biaya per m² (IDR)</span>
              <input type="number" step={250000} value={costPerM2} onChange={(e) => setCostPerM2(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" />
            </label>
            <label className="text-slate-300 space-y-1">
              <span>Nama Proyek / Kontraktor</span>
              <input type="text" value={rabNote} onChange={(e) => setRabNote(e.target.value)} placeholder="Proyek Gedung / Rumah" className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-[11px] text-slate-400">Estimasi Semen & Bata</p>
              <p className="text-sm font-bold font-mono-tabular text-blue-300">
                {estCementSak.toLocaleString('id-ID')} Sak · {estBricks.toLocaleString('id-ID')} Bata
              </p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3 sm:col-span-2 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-emerald-300">Total Anggaran RAB</p>
                <p className="text-lg font-extrabold font-mono-tabular text-white">{formatIdr(totalRab)}</p>
              </div>
              <button
                onClick={() =>
                  createRecord(
                    {
                      recordKind: 'calc_history',
                      category: 'RAB Proyek',
                      title: `RAB ${rabNote || 'Konstruksi'} (${areaM2} m²)`,
                      description: `Kebutuhan estimasi ${estCementSak} sak semen, ${estBricks} bata merah.`,
                      amountValue: totalRab,
                      isPrivate: true,
                    },
                    'Rencana RAB konstruksi tersimpan.'
                  )
                }
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Simpan RAB
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. GENVAR LOGISTICS
  if (moduleSlug === 'genvar_logistics') {
    const volWeight = Number(((pkgL * pkgW * pkgH) / 6000).toFixed(2));
    const chargeable = Math.max(pkgWeightKg, volWeight);
    const estShipping = Math.round(chargeable * ratePerKg);
    const matchingResi = trackQuery.trim()
      ? records.filter(
          (r) =>
            r.title.toLowerCase().includes(trackQuery.toLowerCase()) ||
            r.subtitle.toLowerCase().includes(trackQuery.toLowerCase())
        )
      : [];

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-500/60 bg-blue-950/60 p-3.5 text-xs text-blue-100">
          <strong>Status Integrasi API Ekspedisi Eksternal:</strong> BELUM TERHUBUNG (gunakan pencatatan resi & kalkulator ongkir volumetrik resmi internal PT GENVAR WORLD di bawah).
        </div>
        {banner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-400" />
              Kalkulator Ongkir & Berat Volumetrik (P×L×T/6000)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <label className="text-slate-300">Berat(kg)<input type="number" value={pkgWeightKg} onChange={(e) => setPkgWeightKg(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2 py-1.5 text-white font-mono-tabular" /></label>
              <label className="text-slate-300">P(cm)<input type="number" value={pkgL} onChange={(e) => setPkgL(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2 py-1.5 text-white font-mono-tabular" /></label>
              <label className="text-slate-300">L(cm)<input type="number" value={pkgW} onChange={(e) => setPkgW(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2 py-1.5 text-white font-mono-tabular" /></label>
              <label className="text-slate-300">T(cm)<input type="number" value={pkgH} onChange={(e) => setPkgH(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2 py-1.5 text-white font-mono-tabular" /></label>
              <label className="text-slate-300">Tarif/kg<input type="number" value={ratePerKg} onChange={(e) => setRatePerKg(Number(e.target.value) || 0)} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2 py-1.5 text-white font-mono-tabular" /></label>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3 flex items-center justify-between text-xs">
              <span>Berat Terhitung: <strong>{chargeable} kg</strong> (Vol: {volWeight} kg)</span>
              <span className="text-base font-extrabold font-mono-tabular text-white">{formatIdr(estShipping)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Cek Resi & Riwayat Pengiriman Internal</h3>
            <input
              type="text"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="Masukkan kode resi atau rute pengiriman..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            {trackQuery.trim() && (
              <div className="space-y-1.5">
                {matchingResi.length === 0 ? (
                  <p className="text-xs text-slate-400">Tidak ditemukan resi yang cocok di database internal.</p>
                ) : (
                  matchingResi.map((r) => (
                    <div key={r.id} className="rounded-lg bg-[#071224] border border-slate-800 p-2.5 text-xs">
                      <p className="font-bold text-emerald-300">{r.title}</p>
                      <p className="text-slate-300">{r.subtitle}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 7. GENVAR AGRIBUSINESS
  if (moduleSlug === 'genvar_agribusiness') {
    const totalKg = Math.round(agriHa * agriYieldTonHa * 1000);
    const grossRev = totalKg * agriPriceKg;
    const netProfit = grossRev - agriCostTotal;
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Wheat className="w-4 h-4 text-emerald-400" />
            Kalkulator Panen & Margin Usaha Agribisnis
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="text-slate-300">Luas (Ha)<input type="number" step="0.5" value={agriHa} onChange={(e) => setAgriHa(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Hasil (Ton/Ha)<input type="number" step="0.5" value={agriYieldTonHa} onChange={(e) => setAgriYieldTonHa(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Harga Jual/Kg<input type="number" value={agriPriceKg} onChange={(e) => setAgriPriceKg(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Biaya Modal<input type="number" value={agriCostTotal} onChange={(e) => setAgriCostTotal(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-slate-400">Total Tonase Panen</p>
              <p className="text-base font-bold font-mono-tabular text-white">{totalKg.toLocaleString('id-ID')} Kg</p>
            </div>
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-slate-400">Pendapatan Kotor</p>
              <p className="text-base font-bold font-mono-tabular text-blue-300">{formatIdr(grossRev)}</p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3">
              <p className="text-emerald-300">Estimasi Margin Bersih</p>
              <p className="text-base font-extrabold font-mono-tabular text-white">{formatIdr(netProfit)}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 8. GENVAR FAMILY (Strictly Private per Owner)
  if (moduleSlug === 'genvar_family') {
    const members = records.filter((r) => r.recordKind === 'family_tree' || r.recordKind === 'family_profile');
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 p-3.5 text-xs text-emerald-100 flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>
            <strong>Ruang Keluarga Privat:</strong> Seluruh silsilah, foto album, dan agenda di modul ini hanya dapat dilihat oleh akun pemiliknya dan tidak pernah dibagikan secara publik.
          </span>
        </div>
        {banner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <UsersRound className="w-4 h-4 text-blue-400" />
              Tambah Anggota Silsilah Keluarga
            </h3>
            <input type="text" value={famName} onChange={(e) => setFamName(e.target.value)} placeholder="Nama Lengkap Anggota Keluarga" className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={famRelation} onChange={(e) => setFamRelation(e.target.value)} placeholder="Hubungan Keluarga" className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
              <select value={famGen} onChange={(e) => setFamGen(e.target.value)} className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white">
                <option value="Generasi 1 (Kakek/Nenek)">Generasi 1 (Kakek/Nenek)</option>
                <option value="Generasi 2 (Orang Tua)">Generasi 2 (Orang Tua)</option>
                <option value="Generasi 3 (Anak)">Generasi 3 (Anak)</option>
                <option value="Generasi 4 (Cucu)">Generasi 4 (Cucu)</option>
              </select>
            </div>
            <button
              onClick={() => {
                if (!famName.trim()) return;
                createRecord(
                  {
                    recordKind: 'family_tree',
                    category: famGen,
                    title: famName.trim(),
                    subtitle: famRelation,
                    isPrivate: true,
                  },
                  'Anggota keluarga tersimpan secara privat.'
                );
                setFamName('');
              }}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Simpan ke Silsilah Privat
            </button>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Pohon Silsilah Anda ({members.length})</h3>
            {members.length === 0 ? (
              <p className="text-xs text-slate-400">
                {firebaseUser ? 'Belum ada data silsilah keluarga.' : 'Masuk dengan akun Anda untuk membuat dan melihat ruang keluarga privat.'}
              </p>
            ) : (
              members.map((m) => (
                <div key={m.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs flex justify-between">
                  <div>
                    <p className="font-bold text-white">{m.title}</p>
                    <p className="text-slate-400">{m.subtitle}</p>
                  </div>
                  <span className="text-emerald-400 font-semibold">{m.category}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 9. GENVAR FINANCE (Rp 0 baseline)
  if (moduleSlug === 'genvar_finance') {
    const ledger = records.filter((r) => r.recordKind === 'finance_ledger');
    const totalIn = ledger.filter((l) => l.category === 'Pemasukan').reduce((s, l) => s + (l.amountValue || 0), 0);
    const totalOut = ledger.filter((l) => l.category === 'Pengeluaran').reduce((s, l) => s + (l.amountValue || 0), 0);
    const net = totalIn - totalOut;
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-500/60 bg-blue-950/60 p-3.5 text-xs text-blue-100">
          <strong>Pencatatan Keuangan Transparan:</strong> Saldo awal selalu dimulai dari <strong>Rp 0</strong>. Seluruh total kas berasal murni dari catatan pemasukan & pengeluaran pribadi Anda.
        </div>
        {banner}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Pemasukan Tercatat</p>
            <p className="text-xl font-extrabold font-mono-tabular text-emerald-400 mt-1">{formatIdr(totalIn)}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Pengeluaran Tercatat</p>
            <p className="text-xl font-extrabold font-mono-tabular text-rose-400 mt-1">{formatIdr(totalOut)}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Selisih Bersih</p>
            <p className="text-xl font-extrabold font-mono-tabular text-white mt-1">{formatIdr(net)}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            Tambah Entri Keuangan Pribadi / Anggaran
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select value={finType} onChange={(e) => setFinType(e.target.value as typeof finType)} className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white">
              <option value="Pemasukan">Pemasukan (+)</option>
              <option value="Pengeluaran">Pengeluaran (-)</option>
              <option value="Anggaran">Target Anggaran</option>
            </select>
            <input type="text" value={finTitle} onChange={(e) => setFinTitle(e.target.value)} placeholder="Keterangan pos keuangan" className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
            <input type="number" value={finAmount} onChange={(e) => setFinAmount(e.target.value)} placeholder="Nominal IDR" className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular" />
            <button
              onClick={() => {
                if (!finTitle.trim() || Number(finAmount) <= 0) return;
                createRecord(
                  {
                    recordKind: 'finance_ledger',
                    category: finType,
                    title: finTitle.trim(),
                    subtitle: new Date().toISOString().slice(0, 10),
                    amountValue: Math.round(Number(finAmount)),
                    isPrivate: true,
                  },
                  'Entri keuangan pribadi tersimpan.'
                );
                setFinTitle('');
                setFinAmount('');
              }}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Simpan Transaksi
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 10. GENVAR INVEST (SIMULASI EDUKASI + Risk Warning)
  if (moduleSlug === 'genvar_invest') {
    const months = invYears * 12;
    const r = invRatePct / 100 / 12;
    let futureValue = invPrincipal;
    for (let m = 0; m < months; m++) {
      futureValue = futureValue * (1 + r) + invMonthly;
    }
    const totalDeposited = invPrincipal + invMonthly * months;

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-600/70 bg-amber-950/50 p-4 text-xs text-amber-100 leading-relaxed space-y-1">
          <p><strong>PERINGATAN RISIKO & LABEL RESMI [SIMULASI EDUKASI]:</strong> Kalkulator di bawah adalah <strong>SIMULASI EDUKASI</strong> bunga majemuk, bukan janji imbal hasil dan bukan layanan pialang berizin. PT GENVAR WORLD tidak mengelola dana investasi publik.</p>
          <p className="text-amber-200">Status Feed Bursa / Broker Eksternal: <strong>BELUM TERHUBUNG</strong>.</p>
        </div>
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-400" />
            Kalkulator Simulasi Edukasi Bunga Majemuk
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="text-slate-300">Modal Awal (IDR)<input type="number" value={invPrincipal} onChange={(e) => setInvPrincipal(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Setoran Bulanan<input type="number" value={invMonthly} onChange={(e) => setInvMonthly(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Asumsi Return/Thn (%)<input type="number" step="0.5" value={invRatePct} onChange={(e) => setInvRatePct(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Durasi (Tahun)<input type="number" min={1} max={40} value={invYears} onChange={(e) => setInvYears(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular" /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-slate-400">Total Modal Disetor ({invYears} Tahun)</p>
              <p className="text-base font-bold font-mono-tabular text-blue-300">{formatIdr(totalDeposited)}</p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3">
              <p className="text-emerald-300">Proyeksi Simulasi Edukasi</p>
              <p className="text-lg font-extrabold font-mono-tabular text-white">{formatIdr(Math.round(futureValue))}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 11. GENVAR AUCTION (Real PostgreSQL Bidding)
  if (moduleSlug === 'genvar_auction') {
    const lots = records.filter((r) => r.recordKind === 'catalog');
    const bidHistory = records.filter((r) => r.recordKind === 'bid_history');

    const submitBid = async (lot: MegaModuleRecordItem) => {
      setErrorMsg('');
      setNotice('');
      if (!firebaseUser) {
        setErrorMsg('Masuk terlebih dahulu untuk mengajukan penawaran lelang.');
        return;
      }
      const amt = Number(bidAmounts[lot.id] || 0);
      if (amt <= (lot.amountValue || 0)) {
        setErrorMsg(`Nominal tawaran harus lebih tinggi dari harga saat ini (${formatIdr(lot.amountValue || 0)}).`);
        return;
      }
      try {
        await megaApiFetch('/api/mega/auction/bid', {
          method: 'POST',
          body: JSON.stringify({ recordId: lot.id, bidAmount: amt }),
        });
        setNotice(`Penawaran ${formatIdr(amt)} untuk "${lot.title}" berhasil tercatat di server!`);
        setBidAmounts((p) => ({ ...p, [lot.id]: '' }));
        onRefresh();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Penawaran lelang ditolak.');
      }
    };

    return (
      <div className="space-y-4">
        {banner}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Gavel className="w-4 h-4 text-amber-400" />
              Meja Lelang Digital Terverifikasi ({lots.length} Lot Aktif)
            </h3>
            {lots.map((lot) => (
              <div key={lot.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">{lot.title}</p>
                    <p className="text-[11px] text-slate-400">{lot.subtitle}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400">Penawaran Tertinggi</p>
                    <p className="text-sm font-extrabold font-mono-tabular text-emerald-400">
                      {formatIdr(lot.amountValue)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={bidAmounts[lot.id] || ''}
                    onChange={(e) => setBidAmounts((p) => ({ ...p, [lot.id]: e.target.value }))}
                    placeholder={`> ${lot.amountValue}`}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white font-mono-tabular"
                  />
                  <button
                    onClick={() => submitBid(lot)}
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Tawar Sekarang
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
              Riwayat Penawaran Masuk ({bidHistory.length})
            </h4>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {bidHistory.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada riwayat penawaran lelang.</p>
              ) : (
                bidHistory.map((b) => (
                  <div key={b.id} className="rounded-lg bg-[#071224] border border-slate-800 p-2.5 text-xs flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{b.title}</p>
                      <p className="text-[11px] text-slate-400 truncate">{b.subtitle}</p>
                    </div>
                    <span className="font-mono-tabular font-bold text-emerald-400 shrink-0">
                      {formatIdr(b.amountValue)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 12. GENVAR EXPORT & IMPORT (CIF + Duty + Printable Invoice Preview)
  if (moduleSlug === 'genvar_export_import') {
    const cifUsd = fobUsd + freightUsd + insUsd;
    const cifIdr = Math.round(cifUsd * kursIdr);
    const dutyIdr = Math.round(cifIdr * (beaPct / 100));
    const ppnIdr = Math.round((cifIdr + dutyIdr) * 0.11);
    const totalLandedIdr = cifIdr + dutyIdr + ppnIdr;

    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-400" />
              Kalkulator CIF, Bea Masuk & Pratinjau Commercial Invoice
            </h3>
            <button
              onClick={() => setShowInvoicePreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {showInvoicePreview ? 'Tutup Invoice' : 'Pratinjau Invoice & Packing List'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <label className="text-slate-300">FOB (USD)<input type="number" value={fobUsd} onChange={(e) => setFobUsd(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Freight (USD)<input type="number" value={freightUsd} onChange={(e) => setFreightUsd(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Asuransi (USD)<input type="number" value={insUsd} onChange={(e) => setInsUsd(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Kurs USD→IDR<input type="number" value={kursIdr} onChange={(e) => setKursIdr(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular" /></label>
            <label className="text-slate-300">Bea Masuk (%)<input type="number" step="0.5" value={beaPct} onChange={(e) => setBeaPct(Number(e.target.value) || 0)} className="w-full rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white font-mono-tabular" /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-slate-400">Nilai Pabean CIF</p>
              <p className="text-base font-bold font-mono-tabular text-blue-300">USD {cifUsd.toLocaleString('en-US')} ({formatIdr(cifIdr)})</p>
            </div>
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-slate-400">Bea Masuk + PPN 11%</p>
              <p className="text-base font-bold font-mono-tabular text-amber-300">{formatIdr(dutyIdr + ppnIdr)}</p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3">
              <p className="text-emerald-300">Total Landed Cost</p>
              <p className="text-base font-extrabold font-mono-tabular text-white">{formatIdr(totalLandedIdr)}</p>
            </div>
          </div>

          {showInvoicePreview && (
            <div className="rounded-xl border border-slate-600 bg-white text-slate-900 p-5 space-y-3 text-xs">
              <div className="flex justify-between items-start border-b border-slate-300 pb-3">
                <div>
                  <h4 className="text-sm font-extrabold">COMMERCIAL INVOICE & PACKING LIST</h4>
                  <p className="text-slate-600">PT GENVAR WORLD — Export Import Division</p>
                </div>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak / PDF
                </button>
              </div>
              <input
                type="text"
                value={exImGoods}
                onChange={(e) => setExImGoods(e.target.value)}
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-semibold"
              />
              <div className="grid grid-cols-2 gap-2 font-mono-tabular">
                <p>FOB Value: USD {fobUsd.toLocaleString('en-US')}</p>
                <p>Freight + Insurance: USD {(freightUsd + insUsd).toLocaleString('en-US')}</p>
                <p>Total CIF: USD {cifUsd.toLocaleString('en-US')}</p>
                <p>Estimated Landed IDR: {formatIdr(totalLandedIdr)}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 13. GENVAR AI WORLD (8 Modes)
  if (moduleSlug === 'genvar_ai_world') {
    const runAi = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!firebaseUser || !aiPrompt.trim()) return;
      setAiBusy(true);
      setErrorMsg('');
      try {
        const res = await megaApiFetch<{ text: string }>('/api/mega/ai', {
          method: 'POST',
          body: JSON.stringify({
            task: aiMode,
            targetLanguage: aiLang,
            prompt: aiPrompt.trim(),
          }),
        });
        setAiReply(res.text);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Permintaan AI gagal.');
      } finally {
        setAiBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {!aiConfigured && (
          <div className="rounded-xl border border-amber-700 bg-amber-950/50 p-3.5 text-xs text-amber-100">
            <strong>Mode Manual Aktif:</strong> Pengunjung publik tidak perlu memasukkan API key pribadi; layanan AI dikelola terpusat di server oleh Owner PT GENVAR WORLD.
          </div>
        )}
        {banner}
        <form onSubmit={runAi} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-blue-400" />
              GENVAR AI WORLD (8 Mode Kecerdasan Buatan Terintegrasi)
            </h3>
            <div className="flex flex-wrap gap-2">
              <select
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value as typeof aiMode)}
                className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              >
                <option value="asisten">1. AI Asisten Utama</option>
                <option value="writer">2. AI Penulis & Redaksi</option>
                <option value="design">3. AI Konsultan Desain & 3D</option>
                <option value="translator">4. AI Penerjemah Dunia</option>
                <option value="data_analyst">5. AI Analis Data & Statistik</option>
                <option value="ideas">6. AI Generator Ide & Riset</option>
                <option value="business">7. AI Strategi Bisnis</option>
                <option value="productivity">8. AI Produktivitas Kerja</option>
              </select>
              {aiMode === 'translator' && (
                <input
                  type="text"
                  value={aiLang}
                  onChange={(e) => setAiLang(e.target.value)}
                  className="w-32 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                  placeholder="Bahasa Tujuan"
                />
              )}
            </div>
          </div>
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={3}
            placeholder="Tulis pertanyaan, instruksi riset, analisis bisnis, atau naskah Anda..."
            className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
          />
          <button
            type="submit"
            disabled={aiBusy || !firebaseUser}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {aiBusy ? 'Memproses...' : 'Kirim ke GENVAR AI WORLD'}
          </button>
          {aiReply && (
            <div className="rounded-xl border border-emerald-700/60 bg-[#071224] p-4 text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
              {aiReply}
            </div>
          )}
        </form>
      </div>
    );
  }

  // 14. GENVAR ANALYTICS CENTER (Real DB Aggregations + 2D/3D Charts)
  if (moduleSlug === 'genvar_analytics') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Modul Aktif', val: analytics?.totals?.modules ?? 0, cls: 'text-white' },
            { label: 'Total Data DB', val: analytics?.totals?.records ?? 0, cls: 'text-emerald-400' },
            { label: 'Pengguna Terdaftar', val: analytics?.totals?.users ?? 0, cls: 'text-blue-400' },
            { label: 'Agenda Kalender', val: analytics?.totals?.events ?? 0, cls: 'text-amber-300' },
            { label: 'Notifikasi Belum Baca', val: analytics?.totals?.unreadNotifications ?? 0, cls: 'text-sky-300' },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
              <p className="text-[11px] text-slate-400">{k.label}</p>
              <p className={`text-xl font-extrabold font-mono-tabular mt-1 ${k.cls}`}>{k.val}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Super3DBarChart
            items={analytics?.modulesByCategory || []}
            title="Grafik 3D Sebaran Modul per Sektor"
          />
          <Super2DChart
            items={analytics?.recordsByModule || []}
            title="Statistik 2D Rekaman Data per Modul"
            unitLabel="entri"
          />
        </div>
      </div>
    );
  }

  // 15. GENVAR UNIVERSAL TOOLS (Unified Calendar + 7 Calculators)
  if (moduleSlug === 'genvar_universal_tools') {
    const calEvents = records.filter((r) => r.recordKind === 'calendar_event');
    const calcResultUmum =
      calcOp === '+'
        ? calcExprA + calcExprB
        : calcOp === '-'
        ? calcExprA - calcExprB
        : calcOp === '*'
        ? calcExprA * calcExprB
        : calcExprB !== 0
        ? Number((calcExprA / calcExprB).toFixed(4))
        : 0;

    return (
      <div className="space-y-4">
        {banner}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Unified Calendar */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Kalender Ekosistem Terpadu
              </h3>
              <div className="flex gap-1">
                {(['harian', 'mingguan', 'bulanan', 'tahunan'] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setCalView(v)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold uppercase cursor-pointer ${
                      calView === v ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-400'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white" />
              <input type="text" value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="Agenda / Jadwal Rapat / Target..." className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white" />
              <button
                onClick={() => {
                  if (!calTitle.trim()) return;
                  createRecord(
                    {
                      recordKind: 'calendar_event',
                      category: calView,
                      title: calTitle.trim(),
                      subtitle: calDate,
                      isPrivate: true,
                    },
                    'Agenda kalender berhasil disimpan.'
                  );
                  setCalTitle('');
                }}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Tambah Agenda
              </button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {calEvents.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada agenda tersimpan pada tampilan {calView}.</p>
              ) : (
                calEvents.map((ev) => (
                  <div key={ev.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-xs flex justify-between">
                    <span className="font-semibold text-white">{ev.title}</span>
                    <span className="font-mono-tabular text-blue-300">{ev.subtitle}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 7 Domain Calculators */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-400" />
              7 Kalkulator Terintegrasi (Simpan ke Database)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'umum', label: 'Umum' },
                  { id: 'bisnis', label: 'Bisnis' },
                  { id: 'keuangan', label: 'Keuangan' },
                  { id: 'bangunan', label: 'Bangunan' },
                  { id: 'pertanian', label: 'Pertanian' },
                  { id: 'energi', label: 'Energi' },
                  { id: 'perdagangan', label: 'Perdagangan' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveCalcTab(c.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    activeCalcTab === c.id ? 'bg-emerald-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-800'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3 text-xs">
              <p className="text-blue-300 font-semibold uppercase">
                Mode: Kalkulator {activeCalcTab}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={calcExprA} onChange={(e) => setCalcExprA(Number(e.target.value) || 0)} className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white font-mono-tabular" />
                <select value={calcOp} onChange={(e) => setCalcOp(e.target.value as typeof calcOp)} className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white font-mono-tabular">
                  <option value="+">+ (Tambah)</option>
                  <option value="-">- (Kurang)</option>
                  <option value="*">× (Kali)</option>
                  <option value="/">÷ (Bagi)</option>
                </select>
                <input type="number" value={calcExprB} onChange={(e) => setCalcExprB(Number(e.target.value) || 0)} className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white font-mono-tabular" />
              </div>
              <div className="flex items-center justify-between pt-1">
                <div>
                  <span className="text-slate-400">Hasil: </span>
                  <span className="text-lg font-extrabold font-mono-tabular text-emerald-400">
                    {calcResultUmum.toLocaleString('id-ID')}
                  </span>
                </div>
                <button
                  onClick={() =>
                    createRecord(
                      {
                        recordKind: 'calc_history',
                        category: `Kalkulator ${activeCalcTab}`,
                        title: `Hitungan ${activeCalcTab}: ${calcExprA} ${calcOp} ${calcExprB} = ${calcResultUmum}`,
                        amountValue: Math.round(calcResultUmum),
                        isPrivate: true,
                      },
                      'Hasil kalkulator tersimpan ke riwayat database.'
                    )
                  }
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Simpan Hasil
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 16. REMAINING SUPER MODULES (Invention, Factory, Environment, Volunteer, Franchise, Smart City, Governance, Communication, Partner Center, Knowledge Center)
  const moduleMeta: Record<string, { title: string; icon: React.ComponentType<{ className?: string }>; notice?: string; kind: string; cat: string }> = {
    genvar_invention: { title: 'Catat Cetak Biru & Inovasi Riset Baru', icon: Lightbulb, kind: 'catalog', cat: 'Riset & Paten' },
    genvar_inventor: { title: 'Profil Inventor & Pendaftaran Karya Inovasi', icon: Lightbulb, kind: 'catalog', cat: 'Komunitas Inventor' },
    genvar_future_world: { title: 'Proyeksi & Arsitektur Dunia Masa Depan', icon: Compass, kind: 'catalog', cat: 'Visi Masa Depan' },
    genvar_factory: { title: 'Log Batch Produksi Pabrik & Quality Control (QC)', icon: Factory, kind: 'catalog', cat: 'Produksi & QC' },
    genvar_environment: { title: 'Catat Aksi Lingkungan, Konservasi & Bank Sampah', icon: Trees, kind: 'catalog', cat: 'Konservasi Hijau' },
    genvar_volunteer: {
      title: 'Pendaftaran Relawan & Pencatatan Program Donasi',
      icon: HandHeart,
      kind: 'catalog',
      cat: 'Relawan & Sosial',
      notice: 'Payment Gateway Donasi Otomatis: BELUM TERHUBUNG. Formulir ini mencatat pendaftaran relawan & komitmen program sosial resmi secara transparan.',
    },
    genvar_franchise: { title: 'Pengajuan Mitra Waralaba & Manajemen Cabang', icon: Handshake, kind: 'catalog', cat: 'Pengajuan Franchise' },
    genvar_smart_city: { title: 'Laporan Warga Kota Pintar & Direktori Fasilitas', icon: Wind, kind: 'catalog', cat: 'Laporan Warga' },
    genvar_governance: { title: 'Daftarkan Perusahaan / Divisi / Direktur / Staf', icon: Building2, kind: 'catalog', cat: 'Divisi Resmi' },
    genvar_communication: { title: 'Kirim Pengumuman Resmi atau Pesan Tim Internal', icon: MessageSquare, kind: 'catalog', cat: 'Komunikasi Internal' },
    genvar_partner_center: { title: 'Ajukan Proposal Kemitraan B2B Resmi', icon: Handshake, kind: 'catalog', cat: 'Proposal Mitra' },
    genvar_knowledge_center: { title: 'Tambahkan Panduan SOP / Tutorial Pengetahuan', icon: FileText, kind: 'catalog', cat: 'Dokumentasi SOP' },
  };

  const cfg = moduleMeta[moduleSlug] || {
    title: 'Tambah Catatan Kerja Modul',
    icon: CheckCircle2,
    kind: 'catalog',
    cat: 'Umum',
  };
  const Icon = cfg.icon;

  return (
    <div className="space-y-4">
      {cfg.notice && (
        <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3.5 text-xs text-amber-100">
          {cfg.notice}
        </div>
      )}
      {banner}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Icon className="w-4 h-4 text-emerald-400" />
          {cfg.title}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input type="text" value={quickTitle} onChange={(e) => setQuickTitle(e.target.value)} placeholder="Judul Utama..." className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
          <input type="text" value={quickSub} onChange={(e) => setQuickSub(e.target.value)} placeholder="Subjudul / Lokasi / Status..." className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white" />
          <input type="number" value={quickAmount} onChange={(e) => setQuickAmount(e.target.value)} placeholder="Nilai / Anggaran / Target (Opsional)" className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular" />
        </div>
        <textarea value={quickDesc} onChange={(e) => setQuickDesc(e.target.value)} rows={2} placeholder="Deskripsi atau rincian lengkap..." className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white" />
        <button
          onClick={() => {
            if (!quickTitle.trim()) return;
            createRecord(
              {
                recordKind: cfg.kind,
                category: cfg.cat,
                title: quickTitle.trim(),
                subtitle: quickSub.trim(),
                description: quickDesc.trim(),
                amountValue: Number(quickAmount) || 0,
              },
              'Entri modul berhasil disimpan ke Cloud SQL PostgreSQL.'
            );
            setQuickTitle('');
            setQuickSub('');
            setQuickDesc('');
            setQuickAmount('');
          }}
          className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Simpan ke Database
        </button>
      </div>
    </div>
  );
};
