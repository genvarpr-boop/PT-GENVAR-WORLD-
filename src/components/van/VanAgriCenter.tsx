import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Camera,
  CheckCircle2,
  Droplets,
  Leaf,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  VideoOff,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  VanCropCategory,
  VanCropItem,
  VanEducationGuideItem,
  VanFarmDeviceItem,
  VanLanguage,
  VanMarketplaceOrderItem,
  VanMarketplaceProductItem,
  VanSiteSettingsItem,
  VanUserAccountItem,
} from '../../types/ecosystem.ts';
import { VAN_MARKETPLACE_CATEGORIES } from '../../lib/van-engine-shared.ts';
import { VanIcon } from './VanBrandIcons.tsx';

export type AgriSubTab =
  | 'crops'
  | 'calculators'
  | 'education'
  | 'smart_farm'
  | 'marketplace'
  | 'ai';

interface VanAgriCenterProps {
  activeSubTab: AgriSubTab;
  language: VanLanguage;
  country: string;
  searchQuery: string;
  token: string | null;
  account: VanUserAccountItem | null;
  settings: VanSiteSettingsItem;
  crops: VanCropItem[];
  guides: VanEducationGuideItem[];
  products: VanMarketplaceProductItem[];
  onRefreshAll: () => void;
  onReportContent: (targetType: string, targetId: number) => void;
}

const CROP_CATEGORIES: Array<{ id: 'all' | VanCropCategory; label: string }> = [
  { id: 'all', label: 'Semua Tanaman' },
  { id: 'sayuran', label: 'Sayuran' },
  { id: 'buah', label: 'Buah-buahan' },
  { id: 'perkebunan', label: 'Tanaman Perkebunan' },
  { id: 'pangan', label: 'Tanaman Pangan' },
  { id: 'herbal', label: 'Tanaman Obat & Herbal' },
  { id: 'hias', label: 'Tanaman Hias & Bunga' },
];

const CALCULATOR_LIST = [
  { id: 'luas', label: '1. Luas Lahan' },
  { id: 'benih', label: '2. Kebutuhan Benih' },
  { id: 'bibit', label: '3. Kebutuhan Bibit' },
  { id: 'jarak', label: '4. Jarak Tanam' },
  { id: 'pupuk', label: '5. Kebutuhan Pupuk' },
  { id: 'air', label: '6. Kebutuhan Air' },
  { id: 'biaya', label: '7. Biaya Tanam' },
  { id: 'panen', label: '8. Estimasi Panen' },
  { id: 'untung_rugi', label: '9. Keuntungan & Rugi' },
  { id: 'tenaga_kerja', label: '10. Tenaga Kerja' },
  { id: 'perkebunan', label: '11. Perkebunan' },
  { id: 'peternakan', label: '12. Peternakan' },
] as const;

export const VanAgriCenter: React.FC<VanAgriCenterProps> = ({
  activeSubTab,
  language,
  country,
  searchQuery,
  token,
  account,
  settings,
  crops,
  guides,
  products,
  onRefreshAll,
  onReportContent,
}) => {
  // Crops catalog state
  const [cropCat, setCropCat] = useState<'all' | VanCropCategory>('all');
  const [selectedCrop, setSelectedCrop] = useState<VanCropItem | null>(null);

  // 12 Calculators state
  const [activeCalc, setActiveCalc] = useState<string>('luas');
  const [cLengthM, setCLengthM] = useState(100);
  const [cWidthM, setCWidthM] = useState(100);
  const [cRowSpaceCm, setCRowSpaceCm] = useState(60);
  const [cPlantSpaceCm, setCPlantSpaceCm] = useState(50);
  const [cGerminationPct, setCGerminationPct] = useState(85);
  const [cSeedWeightG, setCSeedWeightG] = useState(0.005); // 5mg per seed (cabai)
  const [cFertKgPerPlant, setCFertKgPerPlant] = useState(0.05);
  const [cWaterLiterPerDay, setCWaterLiterPerDay] = useState(1.2);
  const [cDaysCycle, setCDaysCycle] = useState(90);
  const [cSeedCostIdr, setCSeedCostIdr] = useState(3500000);
  const [cFertCostIdr, setCFertCostIdr] = useState(6000000);
  const [cLaborDayRateIdr, setCLaborDayRateIdr] = useState(120000);
  const [cWorkersCount, setCWorkersCount] = useState(4);
  const [cWorkDays, setCWorkDays] = useState(30);
  const [cYieldPerPlantKg, setCYieldPerPlantKg] = useState(0.8);
  const [cMarketPricePerKg, setCMarketPricePerKg] = useState(24000);
  const [cLivestockHeads, setCLivestockHeads] = useState(25);
  const [cFeedKgPerHeadDay, setCFeedKgPerHeadDay] = useState(12);
  const [cFeedPricePerKg, setCFeedPricePerKg] = useState(1800);

  // Education state
  const [selectedGuide, setSelectedGuide] = useState<VanEducationGuideItem | null>(null);

  // Smart Farming & CCTV state
  const [devices, setDevices] = useState<VanFarmDeviceItem[]>([]);
  const [devName, setDevName] = useState('');
  const [devLocation, setDevLocation] = useState('Blok A - Greenhouse');
  const [devType, setDevType] = useState<'cctv' | 'sensor' | 'actuator'>('cctv');
  const [devProto, setDevProto] = useState<
    'webrtc_whep' | 'hls' | 'mjpeg' | 'http_webhook' | 'mqtt_bridge' | 'browser_local'
  >('browser_local');
  const [devUrl, setDevUrl] = useState('');
  const [devToken, setDevToken] = useState('');
  const [devStatusMsg, setDevStatusMsg] = useState('');
  const [localCamActive, setLocalCamActive] = useState(false);
  const [localCamErr, setLocalCamErr] = useState('');
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Marketplace & Cart state
  const [mktCat, setMktCat] = useState<string>('Semua');
  const [cart, setCart] = useState<Array<{ product: VanMarketplaceProductItem; qty: number }>>([]);
  const [checkoutName, setCheckoutName] = useState(account?.fullName || '');
  const [checkoutPhone, setCheckoutPhone] = useState('');
  const [checkoutAddr, setCheckoutAddr] = useState('');
  const [checkoutPay, setCheckoutPay] = useState('QRIS / Transfer Bank');
  const [orders, setOrders] = useState<VanMarketplaceOrderItem[]>([]);
  const [mktMsg, setMktMsg] = useState('');
  // Seller upload product
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdCat, setNewProdCat] = useState<string>('Sayuran');
  const [newProdPrice, setNewProdPrice] = useState(35000);
  const [newProdUnit, setNewProdUnit] = useState('kg');
  const [newProdStock, setNewProdStock] = useState(50);
  const [newProdRegion, setNewProdRegion] = useState('Jawa Barat');
  const [newProdDesc, setNewProdDesc] = useState('');

  // VAR AI PERTANIAN state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiImageB64, setAiImageB64] = useState('');
  const [aiImageMime, setAiImageMime] = useState('image/jpeg');
  const [aiResponseText, setAiResponseText] = useState('');
  const [aiHistory, setAiHistory] = useState<
    Array<{ id: number; question: string; adviceText: string; hasImage: boolean; createdAt: string }>
  >([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiErr, setAiErr] = useState('');

  const authHeaders = (): HeadersInit => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  // Load devices / orders / AI history when authenticated
  const loadDevices = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/van/devices', { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setDevices(data.devices || []);
    } catch {
      // ignore
    }
  };

  const loadOrders = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/van/orders', { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setOrders(data.orders || []);
    } catch {
      // ignore
    }
  };

  const loadAiHistory = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/van/ai/history', { headers: authHeaders() });
      const data = await res.json();
      if (res.ok) setAiHistory(data.consultations || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (activeSubTab === 'smart_farm' && token) loadDevices();
    if (activeSubTab === 'marketplace' && token) loadOrders();
    if (activeSubTab === 'ai' && token) loadAiHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubTab, token]);

  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleLocalCamera = async () => {
    if (localCamActive) {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setLocalCamActive(false);
      return;
    }
    setLocalCamErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setLocalCamActive(true);
    } catch (err) {
      setLocalCamErr(
        err instanceof Error
          ? `Kamera perangkat tidak dapat diakses (${err.message}).`
          : 'Kamera perangkat tidak tersedia atau izin ditolak.'
      );
    }
  };

  // Calculations for 12 calculators
  const areaM2 = Math.max(1, cLengthM * cWidthM);
  const areaHa = areaM2 / 10000;
  const plantPop = Math.max(
    1,
    Math.floor((cLengthM * 100) / Math.max(5, cRowSpaceCm)) *
      Math.floor((cWidthM * 100) / Math.max(5, cPlantSpaceCm))
  );
  const seedlingsNeeded = Math.ceil(plantPop * 1.1); // +10% sulam cadangan
  const seedsNeededCount = Math.ceil(seedlingsNeeded / Math.max(0.2, cGerminationPct / 100));
  const seedWeightKg = (seedsNeededCount * cSeedWeightG) / 1000;
  const fertTotalKg = plantPop * cFertKgPerPlant;
  const waterTotalLitersDay = plantPop * cWaterLiterPerDay;
  const waterCycleM3 = (waterTotalLitersDay * cDaysCycle) / 1000;
  const totalLaborCost = cWorkersCount * cWorkDays * cLaborDayRateIdr;
  const totalCapitalCost = cSeedCostIdr + cFertCostIdr + totalLaborCost;
  const estimatedHarvestKg = plantPop * cYieldPerPlantKg;
  const grossRevenue = estimatedHarvestKg * cMarketPricePerKg;
  const netProfit = grossRevenue - totalCapitalCost;
  const livestockDailyFeedKg = cLivestockHeads * cFeedKgPerHeadDay;
  const livestockMonthlyFeedCost = livestockDailyFeedKg * 30 * cFeedPricePerKg;

  const filteredCrops = crops.filter((c) => {
    if (cropCat !== 'all' && c.category !== cropCat) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.varieties.toLowerCase().includes(q) ||
        c.latinName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredProducts = products.filter((p) => {
    if (mktCat !== 'Semua' && p.category !== mktCat) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatIdr = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;

  // ==========================================
  // 1. CROPS CATALOG VIEW
  // ==========================================
  if (activeSubTab === 'crops') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <VanIcon iconKey="pertanian" customUrl={settings.customIconsJson?.pertanian} size={32} />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Pusat Tanaman & Pertanian Dunia ({filteredCrops.length} Komoditas)
              </h2>
              <p className="text-xs text-slate-500">
                Klik setiap tanaman untuk melihat varietas, persiapan lahan, pH tanah, pupuk, jarak tanam, hama, panen, modal & potensi profit.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CROP_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCropCat(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cropCat === cat.id
                    ? 'text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                style={cropCat === cat.id ? { backgroundColor: settings.primaryGreen } : undefined}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCrops.map((crop) => (
            <button
              key={crop.id}
              onClick={() => setSelectedCrop(crop)}
              className="group text-left bg-white rounded-2xl border border-slate-200 hover:border-emerald-500 overflow-hidden transition-colors cursor-pointer flex flex-col"
            >
              <div className="h-36 bg-slate-100 relative overflow-hidden">
                <img
                  src={crop.imageUrl || '/src/assets/images/van_crops_showcase_1795422332170.jpg'}
                  alt={crop.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-transparent to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 text-white">
                  <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                    {crop.category}
                  </p>
                  <h3 className="text-sm font-bold truncate">{crop.name}</h3>
                </div>
              </div>
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1 text-xs text-slate-600">
                  <p className="italic text-slate-400 text-[11px]">{crop.latinName}</p>
                  <p className="line-clamp-2">{crop.plantingMethod}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono-tabular text-slate-500">
                  <span>Panen: {crop.harvestTime.split('(')[0].trim()}</span>
                  <span className="font-semibold text-emerald-700">Lihat Panduan →</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Crop Full Detail Modal */}
        {selectedCrop && (
          <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
              <div className="relative h-52 bg-slate-100">
                <img
                  src={selectedCrop.imageUrl}
                  alt={selectedCrop.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/20 to-transparent" />
                <button
                  onClick={() => setSelectedCrop(null)}
                  className="absolute top-3 right-3 rounded-full bg-white/90 p-2 text-slate-800 hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <p className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
                    {selectedCrop.category} · {selectedCrop.latinName}
                  </p>
                  <h3 className="text-xl font-extrabold">{selectedCrop.name}</h3>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {[
                  { label: 'Jenis & Varietas Unggul', val: selectedCrop.varieties },
                  { label: 'Wilayah & Iklim Cocok', val: selectedCrop.regionsSupported },
                  { label: 'Persiapan Lahan', val: selectedCrop.landPrep },
                  { label: 'Cara Penanaman', val: selectedCrop.plantingMethod },
                  { label: 'Jenis Tanah & pH Ideal', val: selectedCrop.soilType },
                  { label: 'Kebutuhan Air & Irigasi', val: selectedCrop.waterNeeds },
                  { label: 'Pupuk yang Sesuai', val: selectedCrop.fertilizer },
                  { label: 'Jarak Tanam & Populasi', val: selectedCrop.spacing },
                  { label: 'Perawatan Berkala', val: selectedCrop.careGuide },
                  { label: 'Pengendalian Hama & Penyakit', val: selectedCrop.pestControl },
                  { label: 'Waktu Panen', val: selectedCrop.harvestTime },
                  { label: 'Estimasi Hasil Panen', val: selectedCrop.yieldEstimate },
                  { label: 'Estimasi Modal Awal', val: selectedCrop.capitalEstimate },
                  { label: 'Potensi Keuntungan & Pasar', val: selectedCrop.profitPotential },
                ].map((f) => (
                  <div key={f.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                    <p className="font-bold text-slate-800">{f.label}</p>
                    <p className="text-slate-600 leading-relaxed">{f.val || '-'}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // 2. 12 AGRICULTURAL CALCULATORS
  // ==========================================
  if (activeSubTab === 'calculators') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-2 h-fit">
          <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
            <VanIcon iconKey="kalkulator" customUrl={settings.customIconsJson?.kalkulator} size={28} />
            <div>
              <h2 className="text-sm font-bold text-slate-900">12 Kalkulator Pertanian</h2>
              <p className="text-[11px] text-slate-500">Hitung presisi untuk semua negara</p>
            </div>
          </div>
          <div className="space-y-1">
            {CALCULATOR_LIST.map((calc) => (
              <button
                key={calc.id}
                onClick={() => setActiveCalc(calc.id)}
                className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeCalc === calc.id
                    ? 'text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
                style={activeCalc === calc.id ? { backgroundColor: settings.primaryGreen } : undefined}
              >
                {calc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {CALCULATOR_LIST.find((c) => c.id === activeCalc)?.label}
              </h3>
              <p className="text-xs text-slate-500">
                Masukkan ukuran lahan & parameter budidaya untuk kalkulasi otomatis secara real-time.
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-sky-700 font-semibold">
              Wilayah: {country}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Panjang Lahan (Meter)</label>
              <input
                type="number"
                value={cLengthM}
                onChange={(e) => setCLengthM(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Lebar Lahan (Meter)</label>
              <input
                type="number"
                value={cWidthM}
                onChange={(e) => setCWidthM(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Jarak Antar Baris (cm)</label>
              <input
                type="number"
                value={cRowSpaceCm}
                onChange={(e) => setCRowSpaceCm(Math.max(5, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Jarak Dalam Baris (cm)</label>
              <input
                type="number"
                value={cPlantSpaceCm}
                onChange={(e) => setCPlantSpaceCm(Math.max(5, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Daya Tumbuh Benih (%)</label>
              <input
                type="number"
                value={cGerminationPct}
                onChange={(e) => setCGerminationPct(Math.min(100, Math.max(20, Number(e.target.value))))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Berat per Biji (gram)</label>
              <input
                type="number"
                step="0.001"
                value={cSeedWeightG}
                onChange={(e) => setCSeedWeightG(Math.max(0.001, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dosis Pupuk/Tanaman (kg)</label>
              <input
                type="number"
                step="0.01"
                value={cFertKgPerPlant}
                onChange={(e) => setCFertKgPerPlant(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Air/Tanaman/Hari (Liter)</label>
              <input
                type="number"
                step="0.1"
                value={cWaterLiterPerDay}
                onChange={(e) => setCWaterLiterPerDay(Math.max(0.1, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Lama Siklus Tanam (Hari)</label>
              <input
                type="number"
                value={cDaysCycle}
                onChange={(e) => setCDaysCycle(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estimasi Panen/Tanaman (kg)</label>
              <input
                type="number"
                step="0.1"
                value={cYieldPerPlantKg}
                onChange={(e) => setCYieldPerPlantKg(Math.max(0.05, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Harga Jual Hasil (Rp/kg)</label>
              <input
                type="number"
                value={cMarketPricePerKg}
                onChange={(e) => setCMarketPricePerKg(Math.max(500, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Biaya Benih + Sarana (Rp)</label>
              <input
                type="number"
                value={cSeedCostIdr}
                onChange={(e) => setCSeedCostIdr(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Biaya Pupuk & Pestisida (Rp)</label>
              <input
                type="number"
                value={cFertCostIdr}
                onChange={(e) => setCFertCostIdr(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Jumlah Pekerja (HOK)</label>
              <input
                type="number"
                value={cWorkersCount}
                onChange={(e) => setCWorkersCount(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hari Kerja & Upah/Hari (Rp)</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={cWorkDays}
                  onChange={(e) => setCWorkDays(Math.max(1, Number(e.target.value)))}
                  className="w-20 rounded-xl border border-slate-300 px-2 py-2 text-sm text-slate-900 font-mono-tabular"
                />
                <input
                  type="number"
                  value={cLaborDayRateIdr}
                  onChange={(e) => setCLaborDayRateIdr(Math.max(0, Number(e.target.value)))}
                  className="flex-1 rounded-xl border border-slate-300 px-2 py-2 text-sm text-slate-900 font-mono-tabular"
                />
              </div>
            </div>
          </div>

          {activeCalc === 'peternakan' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jumlah Ternak (Ekor)</label>
                <input
                  type="number"
                  value={cLivestockHeads}
                  onChange={(e) => setCLivestockHeads(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pakan/Ekor/Hari (kg)</label>
                <input
                  type="number"
                  value={cFeedKgPerHeadDay}
                  onChange={(e) => setCFeedKgPerHeadDay(Math.max(0.1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Harga Pakan (Rp/kg)</label>
                <input
                  type="number"
                  value={cFeedPricePerKg}
                  onChange={(e) => setCFeedPricePerKg(Math.max(100, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-mono-tabular"
                />
              </div>
            </div>
          )}

          {/* Unified Live Results Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Luas Lahan</p>
              <p className="text-base font-bold text-slate-900 font-mono-tabular">
                {areaM2.toLocaleString('id-ID')} m²
              </p>
              <p className="text-[11px] text-emerald-700 font-mono-tabular">{areaHa.toFixed(2)} Hektar</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Populasi & Bibit (+10%)</p>
              <p className="text-base font-bold text-slate-900 font-mono-tabular">
                {plantPop.toLocaleString('id-ID')} btg
              </p>
              <p className="text-[11px] text-sky-700 font-mono-tabular">
                Bibit: {seedlingsNeeded.toLocaleString('id-ID')} · Benih: {seedWeightKg.toFixed(2)} kg
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Pupuk & Air Siklus</p>
              <p className="text-base font-bold text-slate-900 font-mono-tabular">
                {fertTotalKg.toFixed(1)} kg pupuk
              </p>
              <p className="text-[11px] text-sky-700 font-mono-tabular">
                Air: {Math.round(waterTotalLitersDay).toLocaleString('id-ID')} L/hr ({waterCycleM3.toFixed(0)} m³)
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Proyeksi Hasil & Untung</p>
              <p className="text-base font-bold text-emerald-700 font-mono-tabular">
                {formatIdr(netProfit)}
              </p>
              <p className="text-[11px] text-slate-600 font-mono-tabular">
                Panen: {(estimatedHarvestKg / 1000).toFixed(2)} ton · Modal: {formatIdr(totalCapitalCost)}
              </p>
            </div>
          </div>

          {activeCalc === 'peternakan' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                Kebutuhan Pakan Harian ({cLivestockHeads} ekor): <strong>{livestockDailyFeedKg.toLocaleString('id-ID')} kg/hari</strong>
              </span>
              <span className="font-mono-tabular font-bold">
                Biaya Pakan 30 Hari: {formatIdr(livestockMonthlyFeedCost)}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. EDUCATION HUB
  // ==========================================
  if (activeSubTab === 'education') {
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <VanIcon iconKey="perkebunan" customUrl={settings.customIconsJson?.perkebunan} size={32} />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Pusat Edukasi & Pelatihan Pertanian Terpadu ({guides.length} Modul)
              </h2>
              <p className="text-xs text-slate-500">
                Dari bertanam nol, hidroponik, pupuk organik, irigasi modern, hingga bisnis tani & smart farming IoT.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {guides.map((g, idx) => (
            <button
              key={g.id}
              onClick={() => setSelectedGuide(g)}
              className="text-left bg-white rounded-2xl border border-slate-200 hover:border-emerald-500 p-5 space-y-2.5 transition-colors cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono-tabular font-semibold uppercase text-emerald-700">
                  Modul {String(idx + 1).padStart(2, '0')} · {g.topic} · {g.difficulty}
                </p>
                <h3 className="text-sm font-bold text-slate-900">{g.title}</h3>
                <p className="text-xs text-slate-600 line-clamp-3">{g.summary}</p>
              </div>
              <p className="text-xs font-semibold text-sky-700 pt-2">
                Baca {g.stepsJson.length} Langkah Praktik →
              </p>
            </button>
          ))}
        </div>

        {selectedGuide && (
          <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-emerald-700">
                    {selectedGuide.topic} · {selectedGuide.difficulty}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900">{selectedGuide.title}</h3>
                </div>
                <button
                  onClick={() => setSelectedGuide(null)}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedGuide.summary}</p>
              <ol className="space-y-2.5">
                {selectedGuide.stepsJson.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // 4. CCTV & SMART FARMING AUTOMATION (HONEST BRIDGE)
  // ==========================================
  if (activeSubTab === 'smart_farm') {
    const handleAddDevice = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!token) {
        setDevStatusMsg('Silakan masuk akun terlebih dahulu untuk menambahkan perangkat kebun.');
        return;
      }
      setDevStatusMsg('');
      const res = await fetch('/api/van/devices', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: devName,
          locationLabel: devLocation,
          deviceType: devType,
          protocol: devProto,
          endpointUrl: devUrl,
          apiToken: devToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDevStatusMsg(data.error || 'Gagal menambahkan perangkat');
        return;
      }
      setDevName('');
      setDevUrl('');
      setDevToken('');
      setDevStatusMsg('Perangkat berhasil terdaftar. Gunakan tombol Cek Koneksi Nyata untuk memeriksa status daring.');
      loadDevices();
    };

    const handleProbe = async (id: number) => {
      const res = await fetch(`/api/van/devices/${id}/probe`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        setDevStatusMsg(data.error || 'Uji koneksi gagal.');
      } else if (data.probeNote) {
        setDevStatusMsg(data.probeNote);
      }
      loadDevices();
    };

    const handleToggle = async (dev: VanFarmDeviceItem) => {
      const res = await fetch(`/api/van/devices/${dev.id}/toggle`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ isOn: !dev.isOn }),
      });
      const data = await res.json();
      if (data.dispatchError) {
        setDevStatusMsg(data.dispatchError);
      }
      loadDevices();
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center gap-3">
              <VanIcon iconKey="cctv" customUrl={settings.customIconsJson?.cctv} size={34} />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  CCTV Kebun & Smart Farming IoT Bridge
                </h2>
                <p className="text-xs text-slate-500">
                  Status perangkat selalu diperiksa secara jujur melalui protokol nyata (WebRTC/HLS/MJPEG/HTTP Webhook/Kamera Lokal). Tidak ada video atau sensor palsu.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden aspect-video relative flex items-center justify-center">
              {localCamActive ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6 space-y-2 text-slate-300">
                  <VideoOff className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-xs font-semibold">
                    Kamera Lokal Browser Tidak Aktif
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-sm">
                    Aktifkan kamera perangkat Anda untuk uji pemantauan langsung, atau daftarkan URL stream HTTPS gateway CCTV (WebRTC/HLS/MJPEG) di samping.
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleLocalCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {localCamActive ? 'Matikan Kamera Lokal' : 'Uji Kamera Perangkat Nyata'}
              </button>
              {localCamErr && <p className="text-[11px] text-rose-600">{localCamErr}</p>}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <VanIcon iconKey="mesin_otomatis" customUrl={settings.customIconsJson?.mesin_otomatis} size={24} />
              Daftarkan Kamera CCTV / Sensor / Mesin Irigasi IoT
            </h3>
            {devStatusMsg && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                {devStatusMsg}
              </div>
            )}
            <form onSubmit={handleAddDevice} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                required
                placeholder="Nama perangkat (mis. Pompa Tetes Blok A)"
                value={devName}
                onChange={(e) => setDevName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <input
                type="text"
                placeholder="Lokasi kebun / greenhouse"
                value={devLocation}
                onChange={(e) => setDevLocation(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <select
                value={devType}
                onChange={(e) => setDevType(e.target.value as 'cctv' | 'sensor' | 'actuator')}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="cctv">Kamera CCTV Lahan</option>
                <option value="sensor">Sensor Tanah / Cuaca / pH</option>
                <option value="actuator">Mesin Pompa / Siram / Lampu Otomatis</option>
              </select>
              <select
                value={devProto}
                onChange={(e) =>
                  setDevProto(
                    e.target.value as
                      | 'webrtc_whep'
                      | 'hls'
                      | 'mjpeg'
                      | 'http_webhook'
                      | 'mqtt_bridge'
                      | 'browser_local'
                  )
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="browser_local">Kamera Lokal Browser</option>
                <option value="hls">HLS Stream (.m3u8 HTTPS)</option>
                <option value="mjpeg">MJPEG Stream (HTTPS)</option>
                <option value="webrtc_whep">WebRTC / WHEP Gateway</option>
                <option value="http_webhook">HTTP Webhook IoT Bridge (HTTPS)</option>
                <option value="mqtt_bridge">MQTT-to-HTTP Bridge</option>
              </select>
              {devProto !== 'browser_local' && (
                <>
                  <input
                    type="url"
                    placeholder="https://gateway-kebun.anda/stream-atau-webhook"
                    value={devUrl}
                    onChange={(e) => setDevUrl(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                  <input
                    type="password"
                    placeholder="Bearer Token Perangkat (opsional, dienkripsi AES-256-GCM)"
                    value={devToken}
                    onChange={(e) => setDevToken(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                </>
              )}
              <button
                type="submit"
                className="sm:col-span-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                Simpan & Hubungkan Perangkat
              </button>
            </form>
          </div>
        </div>

        {/* Registered Devices List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Perangkat Terdaftar ({devices.length})
            </h3>
            {token && (
              <button
                onClick={loadDevices}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Segarkan Status
              </button>
            )}
          </div>
          {!token ? (
            <p className="text-xs text-slate-500">
              Masuk ke akun Anda di tab Akun & Admin untuk menyimpan dan memantau perangkat CCTV serta sensor kebun pribadi Anda.
            </p>
          ) : devices.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada perangkat kebun yang terhubung. Daftarkan CCTV atau mesin pompa IoT menggunakan formulir di atas.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {devices.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono-tabular uppercase text-slate-500">
                        {d.deviceType} · {d.protocol}
                      </p>
                      <h4 className="text-sm font-bold text-slate-900">{d.name}</h4>
                      <p className="text-xs text-slate-500">{d.locationLabel}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold font-mono-tabular ${
                        d.isOnline ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {d.isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                      {d.isOnline ? `ONLINE (${d.lastLatencyMs}ms)` : 'OFFLINE'}
                    </span>
                  </div>

                  {d.lastError && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      {d.lastError}
                    </p>
                  )}

                  {d.telemetryJson?.updatedAt && (
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-lg p-2.5 font-mono-tabular">
                      <div>Tanah: {d.telemetryJson.soilMoisture ?? '-'}%</div>
                      <div>Suhu: {d.telemetryJson.tempC ?? '-'}°C</div>
                      <div>pH: {d.telemetryJson.soilPh ?? '-'}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleProbe(d.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-600 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      Cek Koneksi Nyata
                    </button>
                    {d.deviceType === 'actuator' && (
                      <button
                        onClick={() => handleToggle(d)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer ${
                          d.isOn ? 'bg-emerald-600' : 'bg-slate-600'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {d.isOn ? 'Status: ON (Matikan)' : 'Status: OFF (Nyalakan)'}
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        await fetch(`/api/van/devices/${d.id}`, {
                          method: 'DELETE',
                          headers: authHeaders(),
                        });
                        loadDevices();
                      }}
                      className="ml-auto p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Hapus perangkat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // 5. AGRIBUSINESS MARKETPLACE
  // ==========================================
  if (activeSubTab === 'marketplace') {
    const cartTotal = cart.reduce((s, item) => s + item.product.priceIdr * item.qty, 0);

    const handleAddProduct = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!token) {
        setMktMsg('Silakan login dan aktifkan peran Penjual / Seller untuk memposting produk.');
        return;
      }
      const res = await fetch('/api/van/products', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: newProdTitle,
          category: newProdCat,
          priceIdr: newProdPrice,
          unitLabel: newProdUnit,
          stockCount: newProdStock,
          country,
          region: newProdRegion,
          description: newProdDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMktMsg(data.error || 'Gagal menambah produk.');
        return;
      }
      setNewProdTitle('');
      setNewProdDesc('');
      setMktMsg(`Produk "${data.product.title}" berhasil ditayangkan di Marketplace.`);
      onRefreshAll();
    };

    const handleCheckout = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!token) {
        setMktMsg('Silakan masuk akun terlebih dahulu untuk menyelesaikan checkout pesanan.');
        return;
      }
      const res = await fetch('/api/van/orders', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          buyerName: checkoutName || account?.fullName || 'Pembeli Nusantara',
          buyerPhone: checkoutPhone,
          shippingAddress: checkoutAddr,
          country,
          paymentMethod: checkoutPay,
          items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMktMsg(data.error || 'Checkout gagal.');
        return;
      }
      setCart([]);
      setCheckoutAddr('');
      setMktMsg(`Pesanan ${data.order.orderCode} berhasil dibuat!`);
      loadOrders();
      onRefreshAll();
    };

    return (
      <div className="space-y-6">
        {mktMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            {mktMsg}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-1.5">
          {['Semua', ...VAN_MARKETPLACE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setMktCat(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                mktCat === cat ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              style={mktCat === cat ? { backgroundColor: settings.primaryGreen } : undefined}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 h-fit">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-32 bg-slate-100">
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                      {p.category} · {p.region}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 line-clamp-2">{p.title}</h3>
                    <p className="text-[11px] text-slate-500">Penjual: {p.sellerName}</p>
                  </div>
                </div>
                <div className="p-3.5 pt-0 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-bold text-slate-900 font-mono-tabular">
                      {formatIdr(p.priceIdr)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      / {p.unitLabel} · Stok {p.stockCount}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        setCart((prev) => {
                          const idx = prev.findIndex((i) => i.product.id === p.id);
                          if (idx >= 0) {
                            return prev.map((item, j) =>
                              j === idx ? { ...item, qty: item.qty + 1 } : item
                            );
                          }
                          return [...prev, { product: p, qty: 1 }];
                        })
                      }
                      disabled={p.stockCount <= 0}
                      className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
                    >
                      + Keranjang
                    </button>
                    <button
                      onClick={() => onReportContent('product', p.id)}
                      className="rounded-xl border border-slate-200 px-2.5 text-[11px] text-slate-500 hover:text-rose-600 cursor-pointer"
                      title="Laporkan produk"
                    >
                      Laporkan
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 space-y-5">
            {/* Cart & Checkout */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-600" />
                Keranjang Belanja ({cart.reduce((s, c) => s + c.qty, 0)})
              </h3>
              {cart.length === 0 ? (
                <p className="text-xs text-slate-500">Keranjang kosong. Pilih produk di samping.</p>
              ) : (
                <>
                  <div className="divide-y divide-slate-100 text-xs space-y-2">
                    {cart.map((item) => (
                      <div key={item.product.id} className="pt-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate">{item.product.title}</p>
                          <p className="text-slate-500 font-mono-tabular">
                            {item.qty} × {formatIdr(item.product.priceIdr)}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            setCart((prev) => prev.filter((c) => c.product.id !== item.product.id))
                          }
                          className="text-rose-600 text-[11px] font-semibold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-slate-900 font-mono-tabular">
                    <span>Total</span>
                    <span>{formatIdr(cartTotal)}</span>
                  </div>
                  <form onSubmit={handleCheckout} className="space-y-2.5 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Nama lengkap penerima"
                      value={checkoutName}
                      onChange={(e) => setCheckoutName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                    />
                    <input
                      type="tel"
                      placeholder="Nomor WhatsApp / Telepon"
                      value={checkoutPhone}
                      onChange={(e) => setCheckoutPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                    />
                    <textarea
                      required
                      rows={2}
                      placeholder="Alamat lengkap pengiriman"
                      value={checkoutAddr}
                      onChange={(e) => setCheckoutAddr(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                    />
                    <select
                      value={checkoutPay}
                      onChange={(e) => setCheckoutPay(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
                    >
                      <option>QRIS / Transfer Bank</option>
                      <option>Bayar di Tempat (COD)</option>
                      <option>Invoice Korporat Agribisnis</option>
                    </select>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Buat Pesanan Sekarang
                    </button>
                  </form>
                </>
              )}
            </div>

            {/* Seller Publish Product Form */}
            {(account?.accountRole === 'seller' || account?.accountRole === 'admin' || account?.accountRole === 'owner') && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-sky-600" />
                  Jual Produk Agribisnis (Lapak Penjual)
                </h4>
                <form onSubmit={handleAddProduct} className="space-y-2 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Judul produk (mis. Bibit Kopi Arabika)"
                    value={newProdTitle}
                    onChange={(e) => setNewProdTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                  <select
                    value={newProdCat}
                    onChange={(e) => setNewProdCat(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
                  >
                    {VAN_MARKETPLACE_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      required
                      placeholder="Harga IDR"
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(Number(e.target.value))}
                      className="rounded-xl border border-slate-300 px-2.5 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      placeholder="Satuan"
                      value={newProdUnit}
                      onChange={(e) => setNewProdUnit(e.target.value)}
                      className="rounded-xl border border-slate-300 px-2.5 py-2 text-slate-900"
                    />
                    <input
                      type="number"
                      placeholder="Stok"
                      value={newProdStock}
                      onChange={(e) => setNewProdStock(Number(e.target.value))}
                      className="rounded-xl border border-slate-300 px-2.5 py-2 text-slate-900"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Daerah asal"
                    value={newProdRegion}
                    onChange={(e) => setNewProdRegion(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                  <textarea
                    rows={2}
                    placeholder="Deskripsi kualitas & pengemasan"
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Tayangkan ke Marketplace
                  </button>
                </form>
              </div>
            )}

            {orders.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-900">Riwayat Pesanan Anda</h4>
                <div className="space-y-2 text-xs max-h-48 overflow-y-auto">
                  {orders.map((o) => (
                    <div key={o.id} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                      <div className="flex justify-between font-mono-tabular font-semibold">
                        <span>{o.orderCode}</span>
                        <span className="text-emerald-700">{formatIdr(o.totalIdr)}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Status: {o.status} · {o.paymentMethod}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 6. VAR AI PERTANIAN (MULTIMODAL GEMINI)
  // ==========================================
  const handleAiPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiImageMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAiImageB64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setAiErr('Silakan masuk akun terlebih dahulu untuk menggunakan konsultasi VAR AI PERTANIAN.');
      return;
    }
    setAiLoading(true);
    setAiErr('');
    try {
      const res = await fetch('/api/van/ai/consult', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          question: aiQuestion,
          language,
          imageBase64: aiImageB64,
          imageMimeType: aiImageMime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Konsultasi AI gagal');
      setAiResponseText(data.consultation.adviceText);
      loadAiHistory();
    } catch (err) {
      setAiErr(err instanceof Error ? err.message : 'Gagal berkonsultasi dengan VAR AI');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              VAR AI PERTANIAN — Dokter Tanaman & Konsultan Agronomi
            </h2>
            <p className="text-xs text-slate-500">
              Tanyakan dosis pupuk, penyakit tanaman, atau unggah foto daun/batang untuk analisis cepat berbasis Gemini AI.
            </p>
          </div>
        </div>

        {aiErr && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {aiErr}
          </div>
        )}

        <form onSubmit={handleAskAi} className="space-y-3">
          <textarea
            rows={4}
            value={aiQuestion}
            onChange={(e) => setAiQuestion(e.target.value)}
            placeholder="Contoh: Daun cabai saya keriting menggulung ke atas dan terdapat bintik kuning, bagaimana penanganan organiknya?"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>{aiImageB64 ? 'Foto Daun Terlampir ✓' : 'Unggah Foto Tanaman / Daun'}</span>
              <input type="file" accept="image/*" onChange={handleAiPhotoSelect} className="hidden" />
            </label>

            <button
              type="submit"
              disabled={aiLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Leaf className="w-4 h-4" />
              {aiLoading ? 'Menganalisis...' : 'Analisis Sekarang'}
            </button>
          </div>
        </form>

        {aiImageB64 && (
          <div className="relative w-44 rounded-xl overflow-hidden border border-slate-200">
            <img src={aiImageB64} alt="Foto gejala tanaman" className="w-full h-28 object-cover" />
            <button
              onClick={() => setAiImageB64('')}
              className="absolute top-1 right-1 rounded-full bg-white p-1 text-slate-700 shadow cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {aiResponseText && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
            <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Rekomendasi Agronomi VAR AI PERTANIAN
            </p>
            <div className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
              {aiResponseText}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 h-fit">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Droplets className="w-4 h-4 text-sky-600" />
          Riwayat Konsultasi Tanaman Anda ({aiHistory.length})
        </h3>
        {aiHistory.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada riwayat konsultasi. Ajukan pertanyaan agronomi atau unggah foto daun tanaman di sebelah kiri.
          </p>
        ) : (
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {aiHistory.map((item) => (
              <button
                key={item.id}
                onClick={() => setAiResponseText(item.adviceText)}
                className="w-full text-left rounded-xl border border-slate-200 hover:border-emerald-500 p-3 space-y-1 cursor-pointer"
              >
                <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                  {item.hasImage ? '[Foto] ' : ''}{item.question}
                </p>
                <p className="text-[11px] text-slate-500 line-clamp-2">{item.adviceText}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
