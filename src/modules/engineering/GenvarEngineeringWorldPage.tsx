import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BatteryCharging,
  Bot,
  Box,
  Calculator,
  Car,
  CheckCircle2,
  Cpu,
  Factory,
  FlaskConical,
  GraduationCap,
  Heart,
  Layers,
  Lightbulb,
  Microscope,
  Orbit,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Engineering3DStudio } from '../../components/engineering/Engineering3DStudio.tsx';
import type { Engineering3DModelPreset, ModuleId } from '../../types/ecosystem.ts';

interface GenvarEngineeringWorldPageProps {
  onBackHome: () => void;
  onNavigateEcosystem?: (module: ModuleId) => void;
}

type EngTab =
  | 'home'
  | 'vehicles'
  | 'zero_emission'
  | 'machines'
  | 'electronics'
  | 'robotics'
  | 'studio_3d'
  | 'simulator'
  | 'materials'
  | 'inventions'
  | 'ai_engineer'
  | 'academy'
  | 'cost_marketplace';

interface VehicleRecord {
  id: number;
  slug: string;
  vehicleGroup: string;
  subType: string;
  name: string;
  powertrain: string;
  batteryKwh: number;
  motorKw: number;
  rangeKm: number;
  topSpeedKmh: number;
  payloadKg: number;
  massKg: number;
  dragCoeff: number;
  zeroEmissionCapable: boolean;
  statusLabel: string;
  modelPreset: string;
  specsJson: Record<string, unknown>;
}

interface MachineRecord {
  id: number;
  slug: string;
  category: string;
  name: string;
  functionSummary: string;
  primaryMaterials: string;
  powerKw: number;
  estCostIdr: number;
  maintenanceInterval: string;
  safetyStandard: string;
  componentsJson: string[];
}

interface ElectronicsRecord {
  id: number;
  slug: string;
  category: string;
  name: string;
  architecture: string;
  voltageV: number;
  powerWatt: number;
  pcbLayers: number;
  componentsJson: string[];
  specsJson: Record<string, unknown>;
}

interface RoboticsRecord {
  id: number;
  slug: string;
  category: string;
  name: string;
  dofCount: number;
  actuatorType: string;
  sensorsJson: string[];
  controllerStack: string;
  payloadKg: number;
  batteryWh: number;
  statusLabel: string;
  programmingNotes: string;
}

interface MaterialRecord {
  id: number;
  slug: string;
  materialGroup: string;
  name: string;
  densityGCm3: number;
  tensileMpa: number;
  maxTempC: number;
  thermalConductivity: number;
  estCostIdrKg: number;
  sustainabilityNote: string;
  applications: string;
}

interface InventionRecord {
  id: number;
  slug: string;
  category: string;
  title: string;
  inventorName: string;
  conceptSummary: string;
  workingPrinciple: string;
  lifecycleStage: string;
  likesCount: number;
}

interface CourseRecord {
  id: number;
  slug: string;
  fieldName: string;
  title: string;
  level: string;
  durationMin: number;
  summary: string;
  modulesJson: Array<{ title: string; notes: string }>;
  quizJson: Array<{ q: string; options: string[]; answerIndex: number }>;
  passingScore: number;
}

interface CertificateRecord {
  id: number;
  certificateCode: string;
  courseId: number;
  courseTitle: string;
  recipientName: string;
  quizScore: number;
  issuedAt: string;
}

interface MarketplaceRecord {
  id: number;
  slug: string;
  category: string;
  name: string;
  manufacturer: string;
  specsSummary: string;
  priceIdr: number;
  stockStatus: string;
  officialUrl: string;
}

interface SimulationRecord {
  id: number;
  simCode: string;
  simType: string;
  title: string;
  outputsJson: Record<string, unknown>;
  assumptions: string;
  createdAt: string;
}

interface Asset3DRecord {
  id: number;
  assetCode: string;
  title: string;
  modelPreset: string;
  thumbnailData: string;
  createdAt: string;
}

interface CollaborationRecord {
  id: number;
  topicTitle: string;
  centerSlug: string;
  collabType: string;
  description: string;
  neededSkills: string;
  organizerName: string;
  status: string;
}

interface EngDocRecord {
  id: number;
  docCode: string;
  centerSlug: string;
  title: string;
  docType: string;
  contentMd: string;
  safetyDisclaimer: string;
}

const ENG_TABS: Array<{ id: EngTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Engineering Home', icon: Cpu },
  { id: 'vehicles', label: 'Vehicle Engineering', icon: Car },
  { id: 'zero_emission', label: 'Zero Emission Tech', icon: BatteryCharging },
  { id: 'machines', label: 'Machine Factory (14)', icon: Factory },
  { id: 'electronics', label: 'Electronics & PCB', icon: Zap },
  { id: 'robotics', label: 'Robotics World', icon: Bot },
  { id: 'studio_3d', label: '3D CAD Studio', icon: Box },
  { id: 'simulator', label: 'Simulator Fisika', icon: Activity },
  { id: 'materials', label: 'Material Lab', icon: Microscope },
  { id: 'inventions', label: 'Invention & Collab', icon: Lightbulb },
  { id: 'ai_engineer', label: 'AI Engineering Designer', icon: Sparkles },
  { id: 'academy', label: 'Engineering Academy', icon: GraduationCap },
  { id: 'cost_marketplace', label: 'Biaya & Katalog OEM', icon: ShoppingBag },
];

export const GenvarEngineeringWorldPage: React.FC<GenvarEngineeringWorldPageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { firebaseUser, getToken, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<EngTab>('home');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Bootstrap Data
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [machines, setMachines] = useState<MachineRecord[]>([]);
  const [electronics, setElectronics] = useState<ElectronicsRecord[]>([]);
  const [robotics, setRobotics] = useState<RoboticsRecord[]>([]);
  const [materials, setMaterials] = useState<MaterialRecord[]>([]);
  const [inventions, setInventions] = useState<InventionRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [myCertificates, setMyCertificates] = useState<CertificateRecord[]>([]);
  const [marketplace, setMarketplace] = useState<MarketplaceRecord[]>([]);
  const [simulations, setSimulations] = useState<SimulationRecord[]>([]);
  const [assets3d, setAssets3d] = useState<Asset3DRecord[]>([]);
  const [collaborations, setCollaborations] = useState<CollaborationRecord[]>([]);
  const [documents, setDocuments] = useState<EngDocRecord[]>([]);

  // Filters
  const [vehicleGroupFilter, setVehicleGroupFilter] = useState('Semua');
  const [machineCategoryFilter, setMachineCategoryFilter] = useState('Semua');
  const [materialGroupFilter, setMaterialGroupFilter] = useState('Semua');
  const [studioPreset, setStudioPreset] = useState<Engineering3DModelPreset>('car');

  // Zero-Emission EV Calculator State (Strict Conservation of Energy)
  const [evMassKg, setEvMassKg] = useState(1850);
  const [evBatteryKwh, setEvBatteryKwh] = useState(75);
  const [evCd, setEvCd] = useState(0.24);
  const [evFrontalArea, setEvFrontalArea] = useState(2.35);
  const [evSpeedKmh, setEvSpeedKmh] = useState(80);
  const [evRegenPct, setEvRegenPct] = useState(18); // Realistic 15-30% cap
  const [evChargerKw, setEvChargerKw] = useState(50);
  const [evSolarPanelW, setEvSolarPanelW] = useState(400);

  // Circuit Ohm & Battery Runtime Calculator
  const [circVoltage, setCircVoltage] = useState(48);
  const [circResistance, setCircResistance] = useState(2.4);
  const [circBatteryWh, setCircBatteryWh] = useState(2400);

  // Engineering Simulator Inputs
  const [gearTeethIn, setGearTeethIn] = useState(18);
  const [gearTeethOut, setGearTeethOut] = useState(54);
  const [motorTorqueNm, setMotorTorqueNm] = useState(25);
  const [motorRpm, setMotorRpm] = useState(1800);
  const [pipeDiaMm, setPipeDiaMm] = useState(50);
  const [flowVelocityMs, setFlowVelocityMs] = useState(2.2);
  const [wallAreaM2, setWallAreaM2] = useState(4.0);
  const [wallK, setWallK] = useState(167); // Aluminum 6061
  const [wallDeltaT, setWallDeltaT] = useState(35);
  const [wallThicknessMm, setWallThicknessMm] = useState(12);

  // Cost Estimator State
  const [costMaterialIdr, setCostMaterialIdr] = useState(18000000);
  const [costMachiningIdr, setCostMachiningIdr] = useState(9500000);
  const [costElecIdr, setCostElecIdr] = useState(14000000);
  const [costAssemblyIdr, setCostAssemblyIdr] = useState(6000000);
  const [costBatchSize, setCostBatchSize] = useState(1);

  // Forms
  const [invCategory, setInvCategory] = useState('Penemuan Energi');
  const [invTitle, setInvTitle] = useState('');
  const [invSummary, setInvSummary] = useState('');
  const [invPrinciple, setInvPrinciple] = useState('');

  const [collabTopic, setCollabTopic] = useState('');
  const [collabDesc, setCollabDesc] = useState('');
  const [collabSkills, setCollabSkills] = useState('');

  // AI Engineering Designer
  const [aiDomain, setAiDomain] = useState('Zero Emission Vehicle');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBudget, setAiBudget] = useState('75000000');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResponseText, setAiResponseText] = useState('');

  // Academy Quiz
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizFeedback, setQuizFeedback] = useState('');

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
      if (!res.ok) throw new Error('Gagal memuat katalog GENVAR ENGINEERING WORLD.');
      const data = await res.json();
      setVehicles(data.vehicles || []);
      setMachines(data.machines || []);
      setElectronics(data.electronics || []);
      setRobotics(data.robotics || []);
      setMaterials(data.materials || []);
      setInventions(data.inventions || []);
      setCourses(data.courses || []);
      setMyCertificates(data.myCertificates || []);
      setMarketplace(data.marketplace || []);
      setSimulations(data.simulations || []);
      setAssets3d(data.assets || []);
      setCollaborations(data.collaborations || []);
      setDocuments(data.documents || []);
      if (data.courses?.length && !selectedCourseId) {
        setSelectedCourseId(data.courses[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, [getToken, selectedCourseId]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  // Physics Calculations: EV & Zero Emission
  const evPhysics = useMemo(() => {
    const vMs = Math.max(1, evSpeedKmh) / 3.6;
    const g = 9.81;
    const crr = 0.011;
    const rhoAir = 1.225;
    const fRoll = evMassKg * g * crr;
    const fAero = 0.5 * rhoAir * evCd * evFrontalArea * vMs * vMs;
    const fTotal = fRoll + fAero;
    const wheelPowerKw = (fTotal * vMs) / 1000;
    const drivetrainEff = 0.87; // Realistic inverter + motor + gearbox efficiency (<100%)
    const clampedRegen = Math.min(30, Math.max(0, evRegenPct)) / 100;
    const netPowerKw = (wheelPowerKw / drivetrainEff) * (1 - clampedRegen * 0.35);
    const kwhPer100Km = (netPowerKw / Math.max(1, evSpeedKmh)) * 100;
    const usableBatteryKwh = evBatteryKwh * 0.9; // 90% usable SoC buffer
    const estRangeKm = kwhPer100Km > 0 ? (usableBatteryKwh / kwhPer100Km) * 100 : 0;
    const charge10To80Hrs = (evBatteryKwh * 0.7) / Math.max(1, evChargerKw * 0.92);
    const solarDailyKwh = (evSolarPanelW * 4.5 * 0.8) / 1000; // 4.5 peak sun hrs, 80% MPPT eff
    const solarExtraKmDay = kwhPer100Km > 0 ? (solarDailyKwh / kwhPer100Km) * 100 : 0;
    return {
      fRollN: Math.round(fRoll),
      fAeroN: Math.round(fAero),
      netPowerKw: Number(netPowerKw.toFixed(2)),
      kwhPer100Km: Number(kwhPer100Km.toFixed(2)),
      estRangeKm: Math.round(estRangeKm),
      charge10To80Hrs: Number(charge10To80Hrs.toFixed(2)),
      solarDailyKwh: Number(solarDailyKwh.toFixed(2)),
      solarExtraKmDay: Number(solarExtraKmDay.toFixed(1)),
    };
  }, [evMassKg, evBatteryKwh, evCd, evFrontalArea, evSpeedKmh, evRegenPct, evChargerKw, evSolarPanelW]);

  // Physics Calculations: Mechanical / Fluid / Thermal
  const simPhysics = useMemo(() => {
    const ratio = gearTeethOut / Math.max(1, gearTeethIn);
    const mechEff = 0.94;
    const outTorqueNm = motorTorqueNm * ratio * mechEff;
    const outRpm = motorRpm / ratio;
    const shaftPowerKw = (motorTorqueNm * ((motorRpm * 2 * Math.PI) / 60)) / 1000;

    const rM = Math.max(0.001, pipeDiaMm / 2000);
    const areaM2 = Math.PI * rM * rM;
    const flowM3s = areaM2 * flowVelocityMs;
    const flowLpm = flowM3s * 60000;

    const dxM = Math.max(0.001, wallThicknessMm / 1000);
    const heatWatts = wallK * wallAreaM2 * (wallDeltaT / dxM);

    return {
      ratio: Number(ratio.toFixed(2)),
      outTorqueNm: Number(outTorqueNm.toFixed(2)),
      outRpm: Math.round(outRpm),
      shaftPowerKw: Number(shaftPowerKw.toFixed(2)),
      flowLpm: Number(flowLpm.toFixed(1)),
      heatKw: Number((heatWatts / 1000).toFixed(2)),
    };
  }, [gearTeethIn, gearTeethOut, motorTorqueNm, motorRpm, pipeDiaMm, flowVelocityMs, wallAreaM2, wallK, wallDeltaT, wallThicknessMm]);

  const circuitCalc = useMemo(() => {
    const currentA = circVoltage / Math.max(0.1, circResistance);
    const powerW = circVoltage * currentA;
    const runtimeHrs = circBatteryWh / Math.max(1, powerW);
    return {
      currentA: Number(currentA.toFixed(2)),
      powerW: Number(powerW.toFixed(1)),
      runtimeHrs: Number(runtimeHrs.toFixed(2)),
    };
  }, [circVoltage, circResistance, circBatteryWh]);

  const handleSaveSimulation = async (
    simType: string,
    title: string,
    inputsJson: Record<string, unknown>,
    outputsJson: Record<string, unknown>,
    assumptions: string
  ) => {
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch('/api/engineering/simulations', {
      method: 'POST',
      body: JSON.stringify({ simType, title, inputsJson, outputsJson, assumptions }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal menyimpan simulasi.');
      return;
    }
    setSimulations((prev) => [data.simulation, ...prev]);
    setBannerMsg(`Simulasi "${title}" tersimpan ke PostgreSQL (${data.simulation.simCode}).`);
  };

  const handleSave3DAsset = async (payload: {
    title: string;
    modelPreset: string;
    partsJson: unknown[];
    materialConfigJson: Record<string, unknown>;
    thumbnailData: string;
  }) => {
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch('/api/engineering/assets', {
      method: 'POST',
      body: JSON.stringify({ centerSlug: '3d_design_studio', ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal menyimpan model 3D.');
      return;
    }
    setAssets3d((prev) => [data.asset, ...prev]);
    setBannerMsg(`Model 3D "${data.asset.title}" tersimpan (${data.asset.assetCode}).`);
  };

  const handleSubmitInvention = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBannerMsg('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch('/api/engineering/inventions', {
      method: 'POST',
      body: JSON.stringify({
        category: invCategory,
        title: invTitle,
        conceptSummary: invSummary,
        workingPrinciple: invPrinciple,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal mengirim penemuan.');
      return;
    }
    setInventions((prev) => [data.invention, ...prev]);
    setInvTitle('');
    setInvSummary('');
    setInvPrinciple('');
    setBannerMsg('Konsep penemuan berhasil dicatat ke Invention Lab (Status: IDEA).');
  };

  const handleLikeInvention = async (id: number) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch(`/api/engineering/inventions/${id}/like`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setInventions((prev) => prev.map((inv) => (inv.id === id ? data.invention : inv)));
    }
  };

  const handleSubmitCollab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const res = await authFetch('/api/engineering/collaborations', {
      method: 'POST',
      body: JSON.stringify({
        topicTitle: collabTopic,
        centerSlug: 'engineering_world',
        collabType: 'Open Engineering Collaboration',
        description: collabDesc,
        neededSkills: collabSkills,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal memposting kolaborasi.');
      return;
    }
    setCollaborations((prev) => [data.collaboration, ...prev]);
    setCollabTopic('');
    setCollabDesc('');
    setCollabSkills('');
    setBannerMsg('Topik kolaborasi teknik global berhasil dipublikasikan.');
  };

  const handleAskAiEngineer = async (e: React.FormEvent) => {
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
        body: JSON.stringify({
          domain: aiDomain,
          prompt: aiPrompt,
          budgetIdr: Number(aiBudget) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal menghasilkan konsep AI.');
        return;
      }
      setAiResponseText(data.conceptText || '');
      if (data.document) {
        setDocuments((prev) => [data.document, ...prev]);
      }
      setBannerMsg('Konsep awal berhasil disusun oleh GENVAR AI Engineering Designer dan diarsipkan.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmitQuiz = async (course: CourseRecord) => {
    setErrorMsg('');
    setQuizFeedback('');
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const orderedAnswers = course.quizJson.map((_, idx) => quizAnswers[idx] ?? -1);
    const res = await authFetch(`/api/engineering/courses/${course.id}/submit-quiz`, {
      method: 'POST',
      body: JSON.stringify({ answers: orderedAnswers }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal mengirim kuis.');
      return;
    }
    setQuizFeedback(data.message);
    if (data.certificate) {
      setMyCertificates((prev) => {
        const exists = prev.some((c) => c.certificateCode === data.certificate.certificateCode);
        return exists ? prev : [data.certificate, ...prev];
      });
    }
  };

  const machineCategories = useMemo(
    () => ['Semua', ...Array.from(new Set(machines.map((m) => m.category)))],
    [machines]
  );

  const vehicleGroups = useMemo(
    () => ['Semua', ...Array.from(new Set(vehicles.map((v) => v.vehicleGroup)))],
    [vehicles]
  );

  const materialGroups = useMemo(
    () => ['Semua', ...Array.from(new Set(materials.map((m) => m.materialGroup)))],
    [materials]
  );

  const filteredVehicles = vehicles.filter(
    (v) =>
      (vehicleGroupFilter === 'Semua' || v.vehicleGroup === vehicleGroupFilter) &&
      (!searchTerm ||
        `${v.name} ${v.subType} ${v.powertrain}`.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredMachines = machines.filter(
    (m) =>
      (machineCategoryFilter === 'Semua' || m.category === machineCategoryFilter) &&
      (!searchTerm ||
        `${m.name} ${m.category} ${m.functionSummary}`.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredMaterials = materials.filter(
    (m) =>
      (materialGroupFilter === 'Semua' || m.materialGroup === materialGroupFilter) &&
      (!searchTerm ||
        `${m.name} ${m.materialGroup} ${m.applications}`.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];

  const batchUnitTotal =
    costMaterialIdr + costMachiningIdr + costElecIdr + costAssemblyIdr;
  const batchDiscountFactor = costBatchSize >= 50 ? 0.78 : costBatchSize >= 10 ? 0.88 : 1;
  const batchTotalIdr = Math.round(batchUnitTotal * costBatchSize * batchDiscountFactor);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-blue-800/70 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-[#08253A] p-5 sm:p-6 shadow-2xl">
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
              <span className="rounded-md bg-blue-600/20 border border-blue-500/40 px-2.5 py-0.5 text-[11px] font-bold text-blue-300">
                PT GENVAR WORLD — POWERED BY GENVAR AI
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
              GENVAR ENGINEERING WORLD
            </h1>
            <p className="text-xs sm:text-sm text-emerald-300 font-semibold">
              IMAGINE IT. DESIGN IT. ENGINEER THE FUTURE. · Global Engineering, Machinery & Invention Center
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateEcosystem && (
              <button
                onClick={() => onNavigateEcosystem('genvar_future_tech_hub')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 px-4 py-2 text-xs font-bold text-white hover:opacity-95 cursor-pointer"
              >
                <Orbit className="w-4 h-4" />
                Buka Future Tech Control Center
              </button>
            )}
          </div>
        </div>

        {/* Compliance & Transparency Strip */}
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-[11px] text-amber-100 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong>Standar Rekayasa & Transparansi:</strong> Seluruh simulator mematuhi{' '}
            <em>Hukum Kekekalan Energi</em> (tidak ada mesin gerak abadi / free energy). Desain digital & kalkulator ini berstatus{' '}
            <strong>Educational Digital Concept / Simulation</strong>, terpisah dari produk fisik bersertifikat SNI/ISO.
          </span>
        </div>

        {/* Global Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {ENG_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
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

      {/* Banners */}
      {bannerMsg && (
        <div className="rounded-xl border border-emerald-600/60 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-100 flex items-center justify-between gap-3">
          <span>{bannerMsg}</span>
          <button onClick={() => setBannerMsg('')} className="text-emerald-300 font-bold cursor-pointer">
            Tutup
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-600/60 bg-rose-950/60 px-4 py-3 text-xs text-rose-100 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-rose-300 font-bold cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-12 text-center text-xs text-slate-400">
          Memuat katalog kendaraan, 14 mesin pabrik, robotika, lab material, dan simulator fisika...
        </div>
      ) : (
        <>
          {/* 1. HOME */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari teknologi, kendaraan EV, mesin CNC, material CFRP, robot 6-DOF..."
                    className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] pl-10 pr-4 py-2.5 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Desain Kendaraan', val: vehicles.length, tab: 'vehicles' as EngTab, color: 'text-blue-400' },
                  { label: 'Kategori Mesin Pabrik', val: machines.length, tab: 'machines' as EngTab, color: 'text-emerald-400' },
                  { label: 'Material Industri', val: materials.length, tab: 'materials' as EngTab, color: 'text-amber-400' },
                  { label: 'Aset 3D & Simulasi', val: assets3d.length + simulations.length, tab: 'studio_3d' as EngTab, color: 'text-cyan-400' },
                ].map((k) => (
                  <button
                    key={k.label}
                    onClick={() => setActiveTab(k.tab)}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 text-left hover:border-blue-500/60 transition-colors cursor-pointer"
                  >
                    <p className={`text-2xl font-extrabold font-mono-tabular ${k.color}`}>{k.val}</p>
                    <p className="text-xs text-slate-300 font-semibold mt-1">{k.label}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    tab: 'zero_emission' as EngTab,
                    title: 'Zero Emission & EV Lab',
                    desc: 'Hitung konsumsi energi EV kWh/100km, jarak tempuh, pengisian DC & solar assist secara realistis.',
                    icon: BatteryCharging,
                  },
                  {
                    tab: 'studio_3d' as EngTab,
                    title: '3D Engineering Design Studio',
                    desc: 'Studio CAD Three.js interaktif dengan exploded view, material PBR, ekspor .OBJ & PNG snapshot.',
                    icon: Box,
                  },
                  {
                    tab: 'ai_engineer' as EngTab,
                    title: 'GENVAR AI Engineering Designer',
                    desc: 'Susun konsep awal, daftar BOM, analisis energi & catatan keselamatan proyek secara terstruktur.',
                    icon: Sparkles,
                  },
                ].map((box) => {
                  const Icon = box.icon;
                  return (
                    <button
                      key={box.tab}
                      onClick={() => setActiveTab(box.tab)}
                      className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 text-left hover:border-emerald-500/60 transition-colors cursor-pointer space-y-2"
                    >
                      <Icon className="w-6 h-6 text-emerald-400" />
                      <h3 className="text-sm font-bold text-white">{box.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{box.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. VEHICLES */}
          {activeTab === 'vehicles' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {vehicleGroups.map((g) => (
                    <button
                      key={g}
                      onClick={() => setVehicleGroupFilter(g)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        vehicleGroupFilter === g
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter kendaraan..."
                  className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVehicles.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-emerald-400">
                          {v.vehicleGroup} · {v.subType}
                        </span>
                        <span className="text-[10px] rounded bg-slate-800 px-2 py-0.5 text-amber-300">
                          {v.statusLabel}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{v.name}</h3>
                      <p className="text-xs text-slate-400">{v.powertrain}</p>
                      <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-slate-300">
                        <div>Motor: <strong>{v.motorKw} kW</strong></div>
                        <div>Baterai: <strong>{v.batteryKwh} kWh</strong></div>
                        <div>Jarak: <strong>{v.rangeKm} km</strong></div>
                        <div>Top Speed: <strong>{v.topSpeedKmh} km/j</strong></div>
                        <div>Massa: <strong>{v.massKg} kg</strong></div>
                        <div>Cd: <strong>{v.dragCoeff}</strong></div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setStudioPreset(
                          (v.modelPreset as Engineering3DModelPreset) || 'car'
                        );
                        setActiveTab('studio_3d');
                      }}
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      Buka Model di 3D Studio
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. ZERO EMISSION & PHYSICS EV CALCULATORS */}
          {activeTab === 'zero_emission' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <BatteryCharging className="w-5 h-5 text-emerald-400" />
                  Kalkulator Fisika Kendaraan Listrik & Zero Emission
                </h2>
                <p className="text-xs text-slate-400">
                  Berdasarkan gaya hambat gelinding, aerodinamika (0.5·ρ·Cd·A·v²), efisiensi powertrain 87%, dan batas regenerasi nyata (maks 30%).
                </p>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300">Massa Total (kg)</span>
                    <input
                      type="number"
                      value={evMassKg}
                      onChange={(e) => setEvMassKg(Math.max(100, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Kapasitas Baterai (kWh)</span>
                    <input
                      type="number"
                      value={evBatteryKwh}
                      onChange={(e) => setEvBatteryKwh(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Koefisien Drag (Cd)</span>
                    <input
                      type="number"
                      step="0.01"
                      value={evCd}
                      onChange={(e) => setEvCd(Math.max(0.1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Luas Frontal (m²)</span>
                    <input
                      type="number"
                      step="0.05"
                      value={evFrontalArea}
                      onChange={(e) => setEvFrontalArea(Math.max(0.4, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Kecepatan Jelajah (km/j)</span>
                    <input
                      type="number"
                      value={evSpeedKmh}
                      onChange={(e) => setEvSpeedKmh(Math.max(10, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Regenerative Braking (0–30%)</span>
                    <input
                      type="number"
                      max={30}
                      min={0}
                      value={evRegenPct}
                      onChange={(e) => setEvRegenPct(Math.min(30, Math.max(0, Number(e.target.value))))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Daya Charger DC/AC (kW)</span>
                    <input
                      type="number"
                      value={evChargerKw}
                      onChange={(e) => setEvChargerKw(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Panel Surya Atap (Watt)</span>
                    <input
                      type="number"
                      value={evSolarPanelW}
                      onChange={(e) => setEvSolarPanelW(Math.max(0, Number(e.target.value)))}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-emerald-300">
                    Hasil Simulasi Energi (Educational Digital Simulation)
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Estimasi Jarak Tempuh</p>
                      <p className="text-xl font-extrabold text-white font-mono-tabular">
                        {evPhysics.estRangeKm} km
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Konsumsi Energi</p>
                      <p className="text-xl font-extrabold text-blue-400 font-mono-tabular">
                        {evPhysics.kwhPer100Km} kWh/100km
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Daya Jelajah Kontinu</p>
                      <p className="text-lg font-bold text-cyan-300 font-mono-tabular">
                        {evPhysics.netPowerKw} kW
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Waktu Isi 10% → 80%</p>
                      <p className="text-lg font-bold text-amber-300 font-mono-tabular">
                        {evPhysics.charge10To80Hrs} jam
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Gaya Gelinding / Aero</p>
                      <p className="text-sm font-bold text-white font-mono-tabular">
                        {evPhysics.fRollN} N / {evPhysics.fAeroN} N
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                      <p className="text-slate-400">Tambahan Solar Atap/Hari</p>
                      <p className="text-sm font-bold text-emerald-400 font-mono-tabular">
                        +{evPhysics.solarDailyKwh} kWh ({evPhysics.solarExtraKmDay} km)
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() =>
                    handleSaveSimulation(
                      'EV_ENERGY_BALANCE',
                      `Simulasi EV ${evBatteryKwh}kWh @ ${evSpeedKmh}km/j`,
                      { evMassKg, evBatteryKwh, evCd, evSpeedKmh, evRegenPct },
                      evPhysics,
                      'Hukum Kekekalan Energi: efisiensi penggerak 87%, usable battery 90%, regenerasi dibatasi realistis <=30%.'
                    )
                  }
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Simpan Hasil Simulasi ke Database
                </button>
              </div>
            </div>
          )}

          {/* 4. MACHINE FACTORY (14 CATEGORIES) */}
          {activeTab === 'machines' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {machineCategories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setMachineCategoryFilter(c)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      machineCategoryFilter === c
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMachines.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-emerald-400">{m.category}</p>
                        <h3 className="text-sm font-bold text-white">{m.name}</h3>
                      </div>
                      <span className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] font-mono-tabular text-cyan-300">
                        {m.powerKw} kW
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{m.functionSummary}</p>
                    <div className="text-[11px] text-slate-400 space-y-1">
                      <p><strong className="text-slate-200">Material:</strong> {m.primaryMaterials}</p>
                      <p><strong className="text-slate-200">Estimasi Biaya:</strong> Rp {m.estCostIdr.toLocaleString('id-ID')}</p>
                      <p><strong className="text-slate-200">Perawatan:</strong> {m.maintenanceInterval}</p>
                      <p><strong className="text-amber-300">Standar Keselamatan:</strong> {m.safetyStandard}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(m.componentsJson || []).map((comp) => (
                        <span
                          key={comp}
                          className="rounded-md bg-[#071224] border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300"
                        >
                          {comp}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. ELECTRONICS & PCB */}
          {activeTab === 'electronics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {electronics.map((el) => (
                  <div key={el.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
                    <span className="text-[11px] font-bold text-cyan-400">{el.category}</span>
                    <h3 className="text-sm font-bold text-white">{el.name}</h3>
                    <p className="text-xs text-slate-300">{el.architecture}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-300 font-mono-tabular pt-1">
                      <span>Tegangan: {el.voltageV}V</span>
                      <span>Daya: {el.powerWatt}W</span>
                      <span>PCB: {el.pcbLayers} Layer</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(el.componentsJson || []).map((c) => (
                        <span key={c} className="rounded bg-[#071224] border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-blue-800/60 bg-[#0B1A33] p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div className="md:col-span-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-blue-400" />
                    Kalkulator Rangkaian DC, Hukum Ohm & Durasi Baterai
                  </h3>
                </div>
                <label className="text-xs space-y-1">
                  <span className="text-slate-300">Tegangan (Volt)</span>
                  <input
                    type="number"
                    value={circVoltage}
                    onChange={(e) => setCircVoltage(Math.max(0.1, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-slate-300">Beban Resistansi (Ohm)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={circResistance}
                    onChange={(e) => setCircResistance(Math.max(0.1, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-slate-300">Energi Baterai (Wh)</span>
                  <input
                    type="number"
                    value={circBatteryWh}
                    onChange={(e) => setCircBatteryWh(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-3 text-xs space-y-0.5 font-mono-tabular">
                  <p>Arus: <strong className="text-cyan-300">{circuitCalc.currentA} A</strong></p>
                  <p>Daya: <strong className="text-emerald-400">{circuitCalc.powerW} W</strong></p>
                  <p>Durasi: <strong className="text-amber-300">{circuitCalc.runtimeHrs} jam</strong></p>
                </div>
              </div>
            </div>
          )}

          {/* 6. ROBOTICS WORLD */}
          {activeTab === 'robotics' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {robotics.map((r) => (
                <div key={r.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-blue-400">{r.category}</span>
                      <span className="text-[10px] rounded bg-slate-800 px-2 py-0.5 text-amber-300">
                        {r.statusLabel}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{r.name}</h3>
                    <p className="text-xs text-slate-300">
                      <strong>DOF:</strong> {r.dofCount} · <strong>Payload:</strong> {r.payloadKg} kg · <strong>Aktuator:</strong> {r.actuatorType}
                    </p>
                    <p className="text-xs text-slate-400"><strong>Stack Kendali:</strong> {r.controllerStack}</p>
                    <p className="text-[11px] text-emerald-300">{r.programmingNotes}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(r.sensorsJson || []).map((s) => (
                        <span key={s} className="rounded bg-[#071224] border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setStudioPreset('robot_arm');
                      setActiveTab('studio_3d');
                    }}
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Simulasikan Kinematika 3D
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 7. 3D CAD DESIGN STUDIO */}
          {activeTab === 'studio_3d' && (
            <div className="space-y-5">
              <Engineering3DStudio
                initialPreset={studioPreset}
                title="GENVAR 3D Engineering & CAD Studio (Three.js PBR)"
                onSaveAsset={handleSave3DAsset}
              />
              {assets3d.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Galeri Aset 3D Tersimpan ({assets3d.length})</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {assets3d.map((a) => (
                      <div key={a.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-2">
                        {a.thumbnailData && (
                          <img src={a.thumbnailData} alt={a.title} className="w-full h-32 object-cover rounded-lg" />
                        )}
                        <p className="text-xs font-bold text-white truncate">{a.title}</p>
                        <p className="text-[10px] text-slate-400 font-mono-tabular">
                          {a.assetCode} · {a.modelPreset}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 8. EDUCATIONAL DIGITAL SIMULATOR */}
          {activeTab === 'simulator' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Gear & Torque */}
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-blue-400" />
                    Rasio Roda Gigi & Torsi
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="text-slate-400">Gigi Input (Z1)</span>
                      <input type="number" value={gearTeethIn} onChange={(e) => setGearTeethIn(Math.max(4, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Gigi Output (Z2)</span>
                      <input type="number" value={gearTeethOut} onChange={(e) => setGearTeethOut(Math.max(4, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Torsi Motor (Nm)</span>
                      <input type="number" value={motorTorqueNm} onChange={(e) => setMotorTorqueNm(Math.max(1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">RPM Motor</span>
                      <input type="number" value={motorRpm} onChange={(e) => setMotorRpm(Math.max(10, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                  </div>
                  <div className="rounded-xl bg-[#071224] p-3 text-xs font-mono-tabular space-y-1">
                    <p>Rasio: <strong className="text-cyan-300">{simPhysics.ratio}:1</strong></p>
                    <p>Torsi Keluaran (eff 94%): <strong className="text-emerald-400">{simPhysics.outTorqueNm} Nm</strong></p>
                    <p>Kecepatan Output: <strong className="text-white">{simPhysics.outRpm} RPM</strong> ({simPhysics.shaftPowerKw} kW)</p>
                  </div>
                </div>

                {/* Pipe Flow */}
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    Aliran Fluida Pipa (Q = A·v)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="text-slate-400">Diameter Pipa (mm)</span>
                      <input type="number" value={pipeDiaMm} onChange={(e) => setPipeDiaMm(Math.max(5, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Kecepatan (m/s)</span>
                      <input type="number" step="0.1" value={flowVelocityMs} onChange={(e) => setFlowVelocityMs(Math.max(0.1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                  </div>
                  <div className="rounded-xl bg-[#071224] p-3 text-xs font-mono-tabular space-y-1">
                    <p>Debit Aliran: <strong className="text-emerald-400">{simPhysics.flowLpm} Liter/menit</strong></p>
                    <p className="text-[10px] text-slate-400">Educational Digital Simulation — fluida tak termampatkan ideal.</p>
                  </div>
                </div>

                {/* Heat Conduction */}
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-amber-400" />
                    Konduksi Panas Fourier
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="text-slate-400">Luas (m²)</span>
                      <input type="number" step="0.5" value={wallAreaM2} onChange={(e) => setWallAreaM2(Math.max(0.1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">k (W/m·K)</span>
                      <input type="number" value={wallK} onChange={(e) => setWallK(Math.max(0.1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">ΔT (°C)</span>
                      <input type="number" value={wallDeltaT} onChange={(e) => setWallDeltaT(Number(e.target.value))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                    <label>
                      <span className="text-slate-400">Tebal (mm)</span>
                      <input type="number" value={wallThicknessMm} onChange={(e) => setWallThicknessMm(Math.max(1, Number(e.target.value)))} className="w-full mt-1 rounded border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-white" />
                    </label>
                  </div>
                  <div className="rounded-xl bg-[#071224] p-3 text-xs font-mono-tabular space-y-1">
                    <p>Laju Kalor: <strong className="text-amber-300">{simPhysics.heatKw} kW</strong></p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() =>
                    handleSaveSimulation(
                      'MECH_FLUID_THERMAL',
                      `Simulasi Mekanik/Fluida/Termal (${simPhysics.ratio}:1)`,
                      { gearTeethIn, gearTeethOut, pipeDiaMm, flowVelocityMs, wallK, wallDeltaT },
                      simPhysics,
                      'Educational digital simulation under ideal Newtonian & Fourier bounds.'
                    )
                  }
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Simpan Log Simulasi ke PostgreSQL
                </button>
              </div>

              {simulations.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                  <h3 className="text-sm font-bold text-white">Riwayat Simulasi Digital ({simulations.length})</h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {simulations.map((s) => (
                      <div key={s.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-white">{s.title}</p>
                          <p className="text-[11px] text-slate-400">{s.assumptions}</p>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-emerald-400 shrink-0">{s.simCode}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 9. MATERIAL LAB */}
          {activeTab === 'materials' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {materialGroups.map((g) => (
                  <button
                    key={g}
                    onClick={() => setMaterialGroupFilter(g)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      materialGroupFilter === g
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B1A33]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#071224] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-3">Material</th>
                      <th className="p-3">Densitas (g/cm³)</th>
                      <th className="p-3">Kuat Tarik (MPa)</th>
                      <th className="p-3">Suhu Maks (°C)</th>
                      <th className="p-3">Estimasi / kg</th>
                      <th className="p-3">Aplikasi & Keberlanjutan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredMaterials.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-900/40">
                        <td className="p-3">
                          <p className="font-bold text-white">{m.name}</p>
                          <p className="text-[10px] text-emerald-400">{m.materialGroup}</p>
                        </td>
                        <td className="p-3 font-mono-tabular text-slate-200">{m.densityGCm3}</td>
                        <td className="p-3 font-mono-tabular text-blue-300">{m.tensileMpa} MPa</td>
                        <td className="p-3 font-mono-tabular text-amber-300">{m.maxTempC}°C</td>
                        <td className="p-3 font-mono-tabular text-slate-200">
                          Rp {m.estCostIdrKg.toLocaleString('id-ID')}
                        </td>
                        <td className="p-3 text-slate-300">
                          <p>{m.applications}</p>
                          <p className="text-[10px] text-emerald-400 mt-0.5">{m.sustainabilityNote}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. INVENTION LAB & GLOBAL COLLABORATION */}
          {activeTab === 'inventions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <form onSubmit={handleSubmitInvention} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    Ajukan Konsep Penemuan ke Invention Lab
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      value={invTitle}
                      onChange={(e) => setInvTitle(e.target.value)}
                      placeholder="Judul penemuan (mis. Sistem Filtrasi Air Hujan Modular)"
                      className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    />
                    <select
                      value={invCategory}
                      onChange={(e) => setInvCategory(e.target.value)}
                      className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                    >
                      <option value="Penemuan Energi">Penemuan Energi</option>
                      <option value="Penemuan Lingkungan">Penemuan Lingkungan</option>
                      <option value="Penemuan Otomasi Rumah">Penemuan Otomasi Rumah</option>
                      <option value="Penemuan Transportasi">Penemuan Transportasi</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={invSummary}
                    onChange={(e) => setInvSummary(e.target.value)}
                    placeholder="Ringkasan masalah & tujuan konsep..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={invPrinciple}
                    onChange={(e) => setInvPrinciple(e.target.value)}
                    placeholder="Prinsip kerja & batasan fisika nyata..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                    Daftarkan Konsep Penemuan
                  </button>
                </form>

                <div className="space-y-3">
                  {inventions.map((inv) => (
                    <div key={inv.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-blue-400">{inv.category}</span>
                        <span className="text-[10px] rounded bg-slate-800 px-2 py-0.5 text-emerald-300">
                          Stage: {inv.lifecycleStage}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{inv.title}</h4>
                      <p className="text-xs text-slate-300">{inv.conceptSummary}</p>
                      {inv.workingPrinciple && (
                        <p className="text-[11px] text-slate-400">Prinsip: {inv.workingPrinciple}</p>
                      )}
                      <div className="flex items-center justify-between pt-2 text-xs">
                        <span className="text-slate-400">Inventor: {inv.inventorName}</span>
                        <button
                          onClick={() => handleLikeInvention(inv.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-rose-300 hover:bg-slate-800 cursor-pointer"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          {inv.likesCount}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <form onSubmit={handleSubmitCollab} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400" />
                    Posting Kolaborasi Insinyur Global
                  </h3>
                  <input
                    type="text"
                    required
                    value={collabTopic}
                    onChange={(e) => setCollabTopic(e.target.value)}
                    placeholder="Topik kolaborasi riset..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={collabSkills}
                    onChange={(e) => setCollabSkills(e.target.value)}
                    placeholder="Keahlian dibutuhkan (mis. CAD, Embedded, CFD)"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    required
                    value={collabDesc}
                    onChange={(e) => setCollabDesc(e.target.value)}
                    placeholder="Deskripsi kolaborasi terbuka..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <button type="submit" className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                    Publikasikan Ajakan Kolaborasi
                  </button>
                </form>

                <div className="space-y-2.5">
                  {collaborations.map((c) => (
                    <div key={c.id} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-4 space-y-1">
                      <span className="text-[10px] font-bold text-cyan-400">{c.collabType}</span>
                      <h4 className="text-xs font-bold text-white">{c.topicTitle}</h4>
                      <p className="text-[11px] text-slate-300">{c.description}</p>
                      <p className="text-[10px] text-emerald-300">Keahlian: {c.neededSkills || 'Umum'}</p>
                    </div>
                  ))}
                </div>

                {documents.length > 0 && (
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      Dokumen Standar & Riset ({documents.length})
                    </h4>
                    {documents.slice(0, 4).map((d) => (
                      <div key={d.id} className="rounded-lg bg-[#071224] p-2.5 text-[11px] space-y-1">
                        <p className="font-bold text-white">{d.title}</p>
                        <p className="text-slate-400 line-clamp-2">{d.contentMd}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 11. AI ENGINEERING DESIGNER */}
          {activeTab === 'ai_engineer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAskAiEngineer} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  GENVAR AI Engineering Designer
                </h2>
                <p className="text-xs text-slate-400">
                  Menghasilkan skema konsep awal, daftar komponen (BOM), analisis efisiensi energi nyata, dan peringatan keselamatan. (Menolak klaim gerak abadi & senjata).
                </p>
                <label className="block text-xs space-y-1">
                  <span className="text-slate-300">Domain Rekayasa</span>
                  <select
                    value={aiDomain}
                    onChange={(e) => setAiDomain(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  >
                    <option value="Zero Emission Vehicle">Zero Emission Vehicle</option>
                    <option value="Industrial Machinery">Industrial Machinery</option>
                    <option value="Robotics & Automation">Robotics & Automation</option>
                    <option value="Renewable Energy Microgrid">Renewable Energy Microgrid</option>
                    <option value="Smart Agriculture Machinery">Smart Agriculture Machinery</option>
                  </select>
                </label>
                <label className="block text-xs space-y-1">
                  <span className="text-slate-300">Estimasi Target Anggaran (Rp)</span>
                  <input
                    type="number"
                    value={aiBudget}
                    onChange={(e) => setAiBudget(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <label className="block text-xs space-y-1">
                  <span className="text-slate-300">Jelaskan Konsep atau Mesin yang Ingin Dirancang</span>
                  <textarea
                    rows={4}
                    required
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Contoh: Rancang mesin pengering gabah tenaga surya + pemanas listrik hibrida kapasitas 500 kg per batch untuk koperasi desa..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {aiBusy ? 'Menyusun Cetak Biru Konsep...' : 'Generate Konsep Rekayasa AI'}
                </button>
              </form>

              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Output Blueprint Konseptual AI</h3>
                  <span className="text-[10px] rounded bg-amber-950 border border-amber-600/50 px-2 py-0.5 text-amber-200">
                    Digital Concept Only
                  </span>
                </div>
                {aiResponseText ? (
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed bg-[#071224] border border-slate-800 rounded-xl p-4 max-h-[480px] overflow-y-auto">
                    {aiResponseText}
                  </pre>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-xs text-slate-400">
                    Masukkan ide rekayasa di formulir sebelah kiri untuk menghasilkan analisis struktur, BOM, dan keselamatan.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 12. ENGINEERING ACADEMY */}
          {activeTab === 'academy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 space-y-3">
                <h2 className="text-sm font-bold text-white">Daftar Kursus Rekayasa</h2>
                {courses.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCourseId(c.id);
                      setQuizAnswers({});
                      setQuizFeedback('');
                    }}
                    className={`w-full rounded-2xl border p-4 text-left space-y-1 cursor-pointer ${
                      selectedCourse?.id === c.id
                        ? 'border-blue-500 bg-blue-950/30'
                        : 'border-slate-800 bg-[#0B1A33]'
                    }`}
                  >
                    <p className="text-[10px] font-bold text-emerald-400">{c.fieldName} · {c.level}</p>
                    <h3 className="text-xs font-bold text-white">{c.title}</h3>
                    <p className="text-[11px] text-slate-400">{c.durationMin} menit · Lulus ≥{c.passingScore}%</p>
                  </button>
                ))}

                {myCertificates.length > 0 && (
                  <div className="rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-4 space-y-2">
                    <h3 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Sertifikat Akademi Saya ({myCertificates.length})
                    </h3>
                    {myCertificates.map((cert) => (
                      <div key={cert.id} className="rounded-xl bg-[#071224] border border-slate-800 p-3 text-[11px] space-y-0.5">
                        <p className="font-bold text-white">{cert.courseTitle}</p>
                        <p className="text-emerald-400 font-mono-tabular">Skor: {cert.quizScore}% · {cert.certificateCode}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedCourse && (
                <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
                  <div>
                    <p className="text-xs font-bold text-blue-400">{selectedCourse.fieldName}</p>
                    <h2 className="text-lg font-bold text-white">{selectedCourse.title}</h2>
                    <p className="text-xs text-slate-300 mt-1">{selectedCourse.summary}</p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Modul Materi</h3>
                    {(selectedCourse.modulesJson || []).map((mod, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                        <p className="text-xs font-bold text-white">{mod.title}</p>
                        <p className="text-xs text-slate-300 mt-1">{mod.notes}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4 pt-2 border-t border-slate-800">
                    <h3 className="text-sm font-bold text-white">Kuis Evaluasi & Penerbitan Sertifikat</h3>
                    {(selectedCourse.quizJson || []).map((q, qIdx) => (
                      <div key={qIdx} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                        <p className="text-xs font-bold text-white">{qIdx + 1}. {q.q}</p>
                        <div className="space-y-1.5">
                          {q.options.map((opt, oIdx) => (
                            <label key={oIdx} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                              <input
                                type="radio"
                                name={`q-${selectedCourse.id}-${qIdx}`}
                                checked={quizAnswers[qIdx] === oIdx}
                                onChange={() => setQuizAnswers((p) => ({ ...p, [qIdx]: oIdx }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button
                      onClick={() => handleSubmitQuiz(selectedCourse)}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Kirim Jawaban & Nilai Kuis
                    </button>
                    {quizFeedback && (
                      <p className="text-xs font-semibold text-cyan-300 bg-[#071224] border border-cyan-700/60 rounded-xl p-3">
                        {quizFeedback}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 13. COST CALCULATOR & MARKETPLACE */}
          {activeTab === 'cost_marketplace' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-emerald-400" />
                  Kalkulator Estimasi Biaya Prototipe & Produksi Batch
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300">Material (Rp)</span>
                    <input type="number" value={costMaterialIdr} onChange={(e) => setCostMaterialIdr(Math.max(0, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Machining CNC (Rp)</span>
                    <input type="number" value={costMachiningIdr} onChange={(e) => setCostMachiningIdr(Math.max(0, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Elektronik/Sensor (Rp)</span>
                    <input type="number" value={costElecIdr} onChange={(e) => setCostElecIdr(Math.max(0, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Perakitan & Uji (Rp)</span>
                    <input type="number" value={costAssemblyIdr} onChange={(e) => setCostAssemblyIdr(Math.max(0, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Jumlah Unit Batch</span>
                    <input type="number" value={costBatchSize} onChange={(e) => setCostBatchSize(Math.max(1, Number(e.target.value)))} className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-white" />
                  </label>
                </div>
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="text-slate-400">Estimasi Biaya Per Unit (Sebelum Skala Batch)</p>
                    <p className="text-lg font-bold text-white font-mono-tabular">Rp {batchUnitTotal.toLocaleString('id-ID')}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Total Batch ({costBatchSize} unit, faktor skala {(batchDiscountFactor * 100).toFixed(0)}%)</p>
                    <p className="text-xl font-extrabold text-emerald-400 font-mono-tabular">Rp {batchTotalIdr.toLocaleString('id-ID')}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">Katalog Komponen OEM & Perangkat Rekayasa</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {marketplace.map((item) => (
                    <div key={item.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-400">{item.category}</span>
                        <span className="text-[10px] rounded bg-slate-800 px-2 py-0.5 text-amber-300">{item.stockStatus}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{item.name}</h4>
                      <p className="text-xs text-slate-300">{item.specsSummary}</p>
                      <div className="flex items-center justify-between pt-2 text-xs">
                        <span className="font-bold text-emerald-400 font-mono-tabular">
                          Rp {item.priceIdr.toLocaleString('id-ID')}
                        </span>
                        <span className="text-slate-400">{item.manufacturer}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
