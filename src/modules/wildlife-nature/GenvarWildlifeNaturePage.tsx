import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Compass,
  Database,
  Download,
  ExternalLink,
  Film,
  Fish,
  Globe,
  Heart,
  Home,
  Image as ImageIcon,
  Landmark,
  Layers,
  Lock,
  MapPin,
  Mountain,
  PawPrint,
  QrCode,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trees,
  User,
  Waves,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GwnAnimalIndividualItem,
  GwnAnimalSpeciesItem,
  GwnBootstrapPayload,
  GwnConservationFacilityItem,
  GwnNatureDestinationItem,
  GwnRoleType,
  ModuleId,
} from '../../types/ecosystem.ts';
import { GwnMascots3D } from './GwnMascots3D.tsx';
import { GwnNatureMap } from './GwnNatureMap.tsx';

interface GenvarWildlifeNaturePageProps {
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
}

type GwnMenuTab =
  | 'home'
  | 'satwa'
  | 'purba'
  | 'zoo'
  | 'jelajah'
  | 'gunung'
  | 'air_terjun'
  | 'sungai_danau'
  | 'laut_pantai'
  | 'hutan_sawah'
  | 'wisata'
  | 'dokumenter'
  | 'peta'
  | 'ai_nature'
  | 'profil';

interface GbifSearchItem {
  gbifKey: number;
  scientificName: string;
  fullScientificName: string;
  vernacularName: string;
  kingdom: string;
  phylum: string;
  taxClass: string;
  taxOrder: string;
  family: string;
  rank: string;
  taxonomicStatus: string;
  extinct: boolean;
}

const GWN_MENUS: Array<{ id: GwnMenuTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'HOME', icon: Home },
  { id: 'satwa', label: 'SATWA DUNIA', icon: PawPrint },
  { id: 'purba', label: 'ZAMAN PURBA', icon: Layers },
  { id: 'zoo', label: 'KEBUN BINATANG', icon: Landmark },
  { id: 'jelajah', label: 'JELAJAH ALAM', icon: Compass },
  { id: 'gunung', label: 'GUNUNG & PENDAKIAN', icon: Mountain },
  { id: 'air_terjun', label: 'AIR TERJUN & CURUG', icon: Waves },
  { id: 'sungai_danau', label: 'SUNGAI & DANAU', icon: Waves },
  { id: 'laut_pantai', label: 'LAUT & PANTAI', icon: Fish },
  { id: 'hutan_sawah', label: 'HUTAN & SAWAH', icon: Trees },
  { id: 'wisata', label: 'WISATA DUNIA', icon: MapPin },
  { id: 'dokumenter', label: 'DOKUMENTER', icon: Film },
  { id: 'peta', label: 'PETA DUNIA', icon: Globe },
  { id: 'ai_nature', label: 'GENVAR AI NATURE', icon: Bot },
  { id: 'profil', label: 'PROFIL & FAVORIT', icon: User },
];

const ANIMAL_CATEGORIES = [
  { id: 'all', label: 'Semua Satwa' },
  { id: 'mammals', label: 'Mamalia' },
  { id: 'reptiles', label: 'Reptil' },
  { id: 'amphibians', label: 'Amfibi' },
  { id: 'birds', label: 'Burung & Aves' },
  { id: 'insects', label: 'Serangga & Arthropoda' },
  { id: 'marine_freshwater', label: 'Biota Laut & Air Tawar' },
  { id: 'prehistoric_fossils', label: 'Satwa Purba & Fosil' },
];

const ZOO_CATEGORIES = [
  { id: 'all', label: 'Semua Fasilitas' },
  { id: 'zoo', label: 'Kebun Binatang' },
  { id: 'safari_park', label: 'Taman Safari' },
  { id: 'aquarium', label: 'Akuarium Laut' },
  { id: 'bird_park', label: 'Taman Burung' },
  { id: 'reptile_park', label: 'Taman Reptil' },
  { id: 'conservation_center', label: 'Pusat Konservasi' },
  { id: 'wildlife_sanctuary', label: 'Suaka Margasatwa' },
  { id: 'rehab_center', label: 'Pusat Rehabilitasi' },
  { id: 'natural_history_museum', label: 'Museum Sejarah Alam' },
  { id: 'national_park', label: 'Taman Nasional' },
];

const IUCN_COLORS: Record<string, string> = {
  LC: 'bg-emerald-600/25 text-emerald-200 border-emerald-500/50',
  NT: 'bg-lime-600/25 text-lime-200 border-lime-500/50',
  VU: 'bg-amber-500/25 text-amber-200 border-amber-400/60',
  EN: 'bg-orange-600/25 text-orange-200 border-orange-500/60',
  CR: 'bg-red-600/30 text-red-200 border-red-500/60',
  EW: 'bg-purple-600/30 text-purple-200 border-purple-500/60',
  EX: 'bg-slate-700/60 text-slate-200 border-slate-500/60',
  DD: 'bg-sky-700/30 text-sky-200 border-sky-500/50',
  NE: 'bg-slate-800/70 text-slate-300 border-slate-600/60',
};

const ROLE_LABELS: Record<GwnRoleType, string> = {
  super_admin: 'Super Admin PT GENVAR WORLD',
  encyclopedia_editor: 'Editor Ensiklopedia Satwa',
  researcher: 'Peneliti & Biolog / Paleontolog',
  zoo_manager: 'Pengelola Kebun Binatang Mitra',
  veterinarian: 'Dokter Hewan Konservasi',
  tourism_manager: 'Pengelola Wisata Alam',
  visitor: 'Pengunjung Umum',
};

export const GwnLogoEmblem: React.FC<{ size?: number }> = ({ size = 46 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Logo GWN">
    <rect width="64" height="64" rx="16" fill="#0B3D2E" stroke="#D4AF37" strokeWidth="2.2" />
    <circle cx="32" cy="30" r="18" stroke="#1E8449" strokeWidth="2.5" fill="#0E7490" fillOpacity="0.28" />
    <path d="M16 32C22 25 27 24 32 28C37 32 42 26 48 31" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M18 39L26 28L32 35L39 24L46 39H18Z" fill="#145A32" stroke="#D4AF37" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M32 14C37 16 40 21 37 26C33 25 30 20 32 14Z" fill="#4ADE80" />
    <path d="M15 44C24 49 40 49 49 44" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const GenvarWildlifeNaturePage: React.FC<GenvarWildlifeNaturePageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { dbUser, signInWithGoogle } = useAuth();

  const [data, setData] = useState<GwnBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [mapsApiKey, setMapsApiKey] = useState('');
  const [activeTab, setActiveTab] = useState<GwnMenuTab>('home');
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [bannerMsg, setBannerMsg] = useState('');

  // Encyclopedia / Species Search State
  const [speciesList, setSpeciesList] = useState<GwnAnimalSpeciesItem[]>([]);
  const [speciesTotal, setSpeciesTotal] = useState(0);
  const [spQuery, setSpQuery] = useState('');
  const [spCategory, setSpCategory] = useState('all');
  const [spExistence, setSpExistence] = useState('all');
  const [spConservation, setSpConservation] = useState('all');
  const [spPeriodFilter, setSpPeriodFilter] = useState('all');
  const [spPage, setSpPage] = useState(1);
  const [spLoading, setSpLoading] = useState(false);
  const [selectedSpecies, setSelectedSpecies] = useState<GwnAnimalSpeciesItem | null>(null);

  // GBIF Live Search State
  const [showGbifModal, setShowGbifModal] = useState(false);
  const [gbifQuery, setGbifQuery] = useState('');
  const [gbifResults, setGbifResults] = useState<GbifSearchItem[]>([]);
  const [gbifBusy, setGbifBusy] = useState(false);
  const [gbifMsg, setGbifMsg] = useState('');

  // Zoo & Digital Animal ID QR State
  const [zooCat, setZooCat] = useState('all');
  const [zooSearch, setZooSearch] = useState('');
  const [selectedFacility, setSelectedFacility] = useState<GwnConservationFacilityItem | null>(null);
  const [qrScanInput, setQrScanInput] = useState('');
  const [passportResult, setPassportResult] = useState<{
    individual: GwnAnimalIndividualItem;
    species: GwnAnimalSpeciesItem | null;
    facility: GwnConservationFacilityItem | null;
    qrDataUrl: string;
    canViewMedical: boolean;
  } | null>(null);
  const [passportError, setPassportError] = useState('');

  // Issue New Digital Animal ID Form (Authorized Zoo/Vet/Admin)
  const [newIndForm, setNewIndForm] = useState({
    speciesId: '',
    facilityId: '',
    givenName: '',
    sex: 'unknown',
    birthOrAgeEstimate: '',
    birthPlace: '',
    managingInstitution: '',
    lifeHistoryPublic: '',
    isSensitiveLocation: true,
  });

  // Add Health/Care Record Form
  const [healthForm, setHealthForm] = useState({
    recordType: 'vet_exam',
    recordedDate: new Date().toISOString().slice(0, 10),
    summary: '',
    medicalNotes: '',
    dietPlan: '',
    weightKg: '',
    vaccinationName: '',
  });

  // Destination Detail Modal
  const [selectedDestination, setSelectedDestination] = useState<GwnNatureDestinationItem | null>(null);

  // AI Assistant State
  const [aiMode, setAiMode] = useState('ask');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiImageDataUrl, setAiImageDataUrl] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiDisclaimer, setAiDisclaimer] = useState('');

  // Curator / Admin Creation Forms
  const [adminSubTab, setAdminSubTab] = useState<'species' | 'facility' | 'destination' | 'roles'>('species');
  const [newSpForm, setNewSpForm] = useState({
    localName: '',
    internationalName: '',
    scientificName: '',
    category: 'mammals',
    existenceStatus: 'extant',
    habitat: '',
    originRegion: '',
    conservationStatus: 'LC',
    scientificSource: 'IUCN Red List / GBIF',
  });
  const [newDestForm, setNewDestForm] = useState({
    name: '',
    category: 'mountain',
    country: 'Indonesia',
    regionLocation: '',
    elevationMeters: '',
    difficultyLevel: '',
    safetyInfo: '',
  });
  const [roleForm, setRoleForm] = useState({
    email: '',
    gwnRole: 'researcher' as GwnRoleType,
    institutionName: '',
  });

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [boot, pubCfg] = await Promise.all([
        megaApiFetch<GwnBootstrapPayload>('/api/gwn/bootstrap'),
        fetch('/api/public-config').then((r) => r.json()).catch(() => ({ mapsApiKey: '' })),
      ]);
      setData(boot);
      setSpeciesList(boot.species);
      setSpeciesTotal(boot.totalSpeciesCount);
      setMapsApiKey(pubCfg?.mapsApiKey || '');
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal memuat data GWN.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap, dbUser?.uid]);

  // Detect ?animal_id=... from scanned QR URL
  const lookupAnimalId = useCallback(async (uid: string) => {
    const clean = uid.trim();
    if (!clean) return;
    setPassportError('');
    try {
      const res = await megaApiFetch<{
        individual: GwnAnimalIndividualItem;
        species: GwnAnimalSpeciesItem | null;
        facility: GwnConservationFacilityItem | null;
        qrDataUrl: string;
        canViewMedical: boolean;
      }>(`/api/gwn/individuals/${encodeURIComponent(clean)}`);
      setPassportResult(res);
    } catch (err) {
      setPassportResult(null);
      setPassportError(err instanceof Error ? err.message : 'Digital Animal ID tidak ditemukan.');
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const animalId = params.get('animal_id')?.trim();
    if (animalId) {
      setActiveTab('zoo');
      setQrScanInput(animalId);
      lookupAnimalId(animalId);
    }
  }, [lookupAnimalId]);

  const fetchFilteredSpecies = useCallback(
    async (pageOverride?: number) => {
      setSpLoading(true);
      try {
        const targetPage = pageOverride ?? spPage;
        const params = new URLSearchParams({
          q: spQuery,
          category: spCategory,
          existenceStatus: spExistence,
          conservation: spConservation,
          periodCode: spPeriodFilter,
          page: String(targetPage),
          limit: '24',
        });
        const res = await megaApiFetch<{
          items: GwnAnimalSpeciesItem[];
          total: number;
          page: number;
        }>(`/api/gwn/species?${params.toString()}`);
        setSpeciesList(res.items);
        setSpeciesTotal(res.total);
        setSpPage(res.page);
      } catch (err) {
        setBannerMsg(err instanceof Error ? err.message : 'Pencarian spesies gagal.');
      } finally {
        setSpLoading(false);
      }
    },
    [spQuery, spCategory, spExistence, spConservation, spPeriodFilter, spPage]
  );

  useEffect(() => {
    if (activeTab === 'satwa' || activeTab === 'purba') {
      fetchFilteredSpecies(1);
    }
  }, [spCategory, spExistence, spConservation, spPeriodFilter, activeTab]);

  const handleGbifSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gbifQuery.trim().length < 2) {
      setGbifMsg('Masukkan minimal 2 karakter untuk mencari di GBIF.');
      return;
    }
    setGbifBusy(true);
    setGbifMsg('');
    try {
      const res = await megaApiFetch<{
        source: string;
        totalMatchedInGbif: number;
        items: GbifSearchItem[];
      }>(`/api/gwn/gbif/search?q=${encodeURIComponent(gbifQuery.trim())}`);
      setGbifResults(res.items);
      setGbifMsg(
        `Terhubung ke ${res.source} — ditemukan ${res.totalMatchedInGbif.toLocaleString('id-ID')} entri ilmiah.`
      );
    } catch (err) {
      setGbifResults([]);
      setGbifMsg(err instanceof Error ? err.message : 'Gagal menghubungi GBIF API.');
    } finally {
      setGbifBusy(false);
    }
  };

  const handleGbifImport = async (item: GbifSearchItem) => {
    try {
      const res = await megaApiFetch<{ item: GwnAnimalSpeciesItem; alreadyExisted: boolean }>(
        '/api/gwn/gbif/import',
        {
          method: 'POST',
          body: JSON.stringify({
            gbifKey: item.gbifKey,
            scientificName: item.scientificName,
            localName: item.vernacularName || item.scientificName,
            internationalName: item.vernacularName || item.scientificName,
            kingdom: item.kingdom,
            phylum: item.phylum,
            taxClass: item.taxClass,
            taxOrder: item.taxOrder,
            family: item.family,
            extinct: item.extinct,
            category: item.extinct
              ? 'prehistoric_fossils'
              : item.taxClass === 'Aves'
              ? 'birds'
              : item.taxClass === 'Reptilia'
              ? 'reptiles'
              : item.taxClass === 'Amphibia'
              ? 'amphibians'
              : item.taxClass === 'Insecta' || item.phylum === 'Arthropoda'
              ? 'insects'
              : 'mammals',
          }),
        }
      );
      setBannerMsg(
        res.alreadyExisted
          ? `Spesies ${item.scientificName} sudah ada di basis data GWN.`
          : `Berhasil mengimpor ${item.scientificName} dari GBIF ke database GWN!`
      );
      await loadBootstrap();
      await fetchFilteredSpecies(1);
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal mengimpor spesies GBIF.');
    }
  };

  const handleSaveFavorite = async (
    itemKind: string,
    itemUid: string,
    itemTitle: string,
    notes = '',
    plannedDate = ''
  ) => {
    if (!dbUser) {
      setBannerMsg('Silakan login dengan akun PT GENVAR WORLD untuk menyimpan favorit atau rencana wisata.');
      return;
    }
    try {
      await megaApiFetch('/api/gwn/favorites', {
        method: 'POST',
        body: JSON.stringify({ itemKind, itemUid, itemTitle, notes, plannedDate }),
      });
      setBannerMsg(`"${itemTitle}" tersimpan ke Profil & Favorit GWN.`);
      await loadBootstrap();
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal menyimpan favorit.');
    }
  };

  const handleDeleteFavorite = async (id: number) => {
    try {
      await megaApiFetch(`/api/gwn/favorites/${id}`, { method: 'DELETE' });
      await loadBootstrap();
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal menghapus favorit.');
    }
  };

  const handleIssueIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await megaApiFetch<{ item: GwnAnimalIndividualItem; qrDataUrl: string }>(
        '/api/gwn/individuals',
        {
          method: 'POST',
          body: JSON.stringify({
            ...newIndForm,
            speciesId: Number(newIndForm.speciesId),
            facilityId: Number(newIndForm.facilityId),
          }),
        }
      );
      setBannerMsg(`Digital Animal ID ${res.item.animalUid} berhasil diterbitkan!`);
      setQrScanInput(res.item.animalUid);
      await lookupAnimalId(res.item.animalUid);
      await loadBootstrap();
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal menerbitkan Digital Animal ID.');
    }
  };

  const handleAddHealthRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passportResult) return;
    try {
      await megaApiFetch(`/api/gwn/individuals/${passportResult.individual.id}/records`, {
        method: 'POST',
        body: JSON.stringify({
          ...healthForm,
          weightKg: Number(healthForm.weightKg) || 0,
        }),
      });
      setBannerMsg('Rekam medis/perawatan satwa berhasil ditambahkan.');
      setHealthForm({ ...healthForm, summary: '', medicalNotes: '', dietPlan: '', vaccinationName: '' });
      await lookupAnimalId(passportResult.individual.animalUid);
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal menyimpan rekam medis.');
    }
  };

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setAiAnswer('');
    try {
      const res = await megaApiFetch<{
        answer: string;
        disclaimer: string;
      }>('/api/gwn/ai/ask', {
        method: 'POST',
        body: JSON.stringify({
          mode: aiMode,
          prompt: aiPrompt,
          language: lang,
          imageDataUrl: aiImageDataUrl || undefined,
        }),
      });
      setAiAnswer(res.answer);
      setAiDisclaimer(res.disclaimer);
    } catch (err) {
      setAiAnswer(err instanceof Error ? err.message : 'Gagal memproses GENVAR AI Nature.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBannerMsg('Format foto harus PNG, JPEG, atau WEBP.');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      setBannerMsg('Ukuran foto maksimal 3.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAiImageDataUrl(reader.result);
        setAiMode('identify_photo');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await megaApiFetch<Record<string, unknown>>('/api/gwn/backup');
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gwn-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBannerMsg('Cadangan JSON GWN berhasil diekspor.');
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal mengekspor cadangan.');
    }
  };

  const myRole: GwnRoleType = data?.myGwnRole || 'visitor';
  const canEditSpecies = ['super_admin', 'encyclopedia_editor', 'researcher'].includes(myRole);
  const canManageZooOrVet = ['super_admin', 'zoo_manager', 'veterinarian'].includes(myRole);
  const canManageTourism = ['super_admin', 'tourism_manager', 'encyclopedia_editor'].includes(myRole);

  const filteredFacilities = useMemo(() => {
    const list = data?.facilities || [];
    const q = zooSearch.trim().toLowerCase();
    return list.filter((f) => {
      if (zooCat !== 'all' && f.category !== zooCat) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        f.country.toLowerCase().includes(q)
      );
    });
  }, [data?.facilities, zooCat, zooSearch]);

  const destinationsByCategories = useCallback(
    (cats: string[]) => (data?.destinations || []).filter((d) => cats.includes(d.category)),
    [data?.destinations]
  );

  const renderDestinationCards = (items: GwnNatureDestinationItem[], emptyHint: string) => {
    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-emerald-800/60 bg-[#082B20] p-6 text-center text-xs text-emerald-200/80">
          {emptyHint}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((dest) => (
          <div
            key={dest.id}
            className="rounded-2xl border border-emerald-700/60 bg-[#082B20] overflow-hidden flex flex-col justify-between hover:border-amber-400/70 transition-colors"
          >
            <div>
              <div className="relative h-44 bg-[#062219]">
                <img
                  src={dest.photoUrl || '/src/assets/images/gwn_mountain_waterfall_1795791574733.jpg'}
                  alt={dest.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#082B20] via-transparent to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300 uppercase tracking-wide">
                    {dest.subcategory || dest.category}
                  </span>
                  {dest.elevationMeters > 0 && (
                    <span className="font-mono font-bold text-white tabular-nums">
                      {dest.elevationMeters.toLocaleString('id-ID')} mdpl
                    </span>
                  )}
                  {dest.heightMeters > 0 && dest.elevationMeters === 0 && (
                    <span className="font-mono font-bold text-sky-200 tabular-nums">
                      Tinggi {dest.heightMeters} m
                    </span>
                  )}
                  {dest.lengthKm > 0 && (
                    <span className="font-mono font-bold text-sky-200 tabular-nums">
                      {dest.lengthKm.toLocaleString('id-ID')} km
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 space-y-2">
                <h4 className="text-sm font-bold text-white leading-snug">{dest.name}</h4>
                <p className="text-xs text-emerald-200/80">
                  {dest.regionLocation}, {dest.country}
                </p>
                {dest.difficultyLevel && (
                  <p className="text-[11px] text-amber-200 font-medium">
                    Tingkat: {dest.difficultyLevel} · {dest.durationInfo}
                  </p>
                )}
                <p className="text-xs text-slate-200/90 line-clamp-2">{dest.safetyInfo || dest.accessInfo}</p>
              </div>
            </div>

            <div className="px-4 pb-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedDestination(dest)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Detail Ekspedisi
              </button>
              <button
                type="button"
                onClick={() => handleSaveFavorite('destination', dest.destUid, dest.name)}
                className="rounded-lg border border-emerald-700 bg-[#0B3D2E] p-1.5 text-amber-300 hover:bg-[#145A32] cursor-pointer"
                title="Simpan ke Favorit"
              >
                <Heart className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen rounded-3xl border border-emerald-800/70 bg-gradient-to-b from-[#07261C] via-[#093225] to-[#061F17] text-white p-4 sm:p-6 space-y-6 shadow-2xl">
      {/* Top Permanent Brand Header */}
      <header className="rounded-2xl border border-emerald-700/70 bg-[#0B3D2E]/95 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <GwnLogoEmblem size={52} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  PT GENVAR WORLD · MODUL PERMANEN
                </span>
                <span className="text-[11px] font-semibold text-emerald-200">
                  · {ROLE_LABELS[myRole]}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight text-white">
                GENVAR WILDLIFE &amp; NATURE WORLD (GWN)
              </h1>
              <p className="text-xs text-emerald-100/85">
                GLOBAL WILDLIFE, ANIMAL &amp; NATURE UNIVERSE ·{' '}
                <span className="text-amber-300 font-semibold">
                  ONE EARTH. MILLIONS OF SPECIES. ENDLESS NATURE.
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
              className="rounded-xl border border-emerald-600/80 bg-[#145A32] px-3 py-2 text-xs font-bold text-white hover:bg-[#1E8449] cursor-pointer"
            >
              {lang === 'id' ? 'ID / EN' : 'EN / ID'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGbifModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/70 bg-sky-600/20 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-600/35 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-sky-300" />
              Cari Taksonomi GBIF Live
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/70 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Ekosistem PT GENVAR WORLD
            </button>
          </div>
        </div>

        {/* 15 Navigation Menus */}
        <nav aria-label="Menu GWN" className="flex gap-1.5 overflow-x-auto pb-1">
          {GWN_MENUS.map((m) => {
            const Icon = m.icon;
            const active = activeTab === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveTab(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-[#0B3D2E] shadow-md'
                    : 'bg-[#082B20] border border-emerald-700/60 text-emerald-100 hover:bg-[#145A32]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {m.label}
              </button>
            );
          })}
        </nav>
      </header>

      {bannerMsg && (
        <div className="rounded-xl border border-amber-400/60 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-100 flex items-center justify-between gap-2">
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg('')} className="text-amber-200 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl border border-emerald-800 bg-[#082B20] p-12 text-center text-sm text-emerald-200">
          Memuat GENVAR WILDLIFE &amp; NATURE WORLD...
        </div>
      ) : null}

      {/* 1. HOME */}
      {data && activeTab === 'home' && (
        <div className="space-y-6">
          {/* Editorial Museum-Nature Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl border border-emerald-700/70 bg-[#082B20] overflow-hidden">
            <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Ensiklopedia Satwa, Zaman Purba &amp; Alam Bumi
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display leading-tight text-white">
                  Satu Bumi, Jutaan Spesies &amp; Keajaiban Alam yang Terverifikasi Ilmiah
                </h2>
                <p className="text-sm text-emerald-100/85 leading-relaxed max-w-2xl">
                  Jelajahi mamalia, reptil, burung, biota samudra, serangga, fosil dinosaurus lintas 12 periode geologi, kebun binatang dunia, gunung, air terjun, sungai, dan terumbu karang dalam satu modul permanen PT GENVAR WORLD.
                </p>
              </div>

              {/* Honest Live Database Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-emerald-700/60 bg-[#0B3D2E] p-3">
                  <p className="text-[11px] text-emerald-200/80">Spesies di Database</p>
                  <p className="text-xl font-extrabold text-amber-300 tabular-nums mt-0.5">
                    {data.totalSpeciesCount.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-700/60 bg-[#0B3D2E] p-3">
                  <p className="text-[11px] text-emerald-200/80">Periode Geologi Bumi</p>
                  <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                    {data.periods.length}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-700/60 bg-[#0B3D2E] p-3">
                  <p className="text-[11px] text-emerald-200/80">Kebun Binatang &amp; Suaka</p>
                  <p className="text-xl font-extrabold text-emerald-300 tabular-nums mt-0.5">
                    {data.facilities.length}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-700/60 bg-[#0B3D2E] p-3">
                  <p className="text-[11px] text-emerald-200/80">Destinasi Alam Dunia</p>
                  <p className="text-xl font-extrabold text-sky-300 tabular-nums mt-0.5">
                    {data.destinations.length}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('satwa')}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2.5 text-xs font-extrabold text-[#0B3D2E] cursor-pointer"
                >
                  Jelajahi Satwa Dunia
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('purba')}
                  className="rounded-xl border border-emerald-500/70 bg-[#145A32] hover:bg-[#1E8449] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Garis Waktu Zaman Purba
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ai_nature')}
                  className="rounded-xl border border-sky-400/70 bg-sky-700/40 hover:bg-sky-700/60 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Tanya GENVAR AI Nature
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[260px]">
              <img
                src="/src/assets/images/gwn_hero_earth_wildlife_1795791573809.jpg"
                alt="GENVAR WILDLIFE & NATURE WORLD Biodiversity"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#082B20] via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-[11px] text-emerald-100/90">
                Rujukan Ilmiah Terhubung: IUCN Red List · GBIF Live API · Catalogue of Life · PBDB · MZB-BRIN
              </div>
            </div>
          </section>

          {/* 3D Mascots: Robot Biru & Robot Hijau */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  Maskot 3D Resmi GWN: Robot Biru &amp; Robot Hijau
                </h3>
                <p className="text-xs text-emerald-200/80">
                  Putar panggung 3D dengan mouse/sentuhan atau klik mode animasi untuk interaksi pemandu.
                </p>
              </div>
            </div>
            <GwnMascots3D />
          </section>

          {/* Featured Animals Preview */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Sorotan Spesies Terkurasi</h3>
              <button
                type="button"
                onClick={() => setActiveTab('satwa')}
                className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                Lihat Semua {data.totalSpeciesCount} Spesies →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.species.slice(0, 8).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedSpecies(sp)}
                  className="rounded-2xl border border-emerald-700/60 bg-[#082B20] hover:border-amber-400 p-4 text-left space-y-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-emerald-300 uppercase">
                      {sp.category.replace('_', ' ')}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                        IUCN_COLORS[sp.conservationStatus] || IUCN_COLORS.NE
                      }`}
                    >
                      IUCN {sp.conservationStatus}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white leading-snug">{sp.localName}</h4>
                  <p className="text-xs italic text-amber-200/90">{sp.scientificName}</p>
                  <p className="text-[11px] text-emerald-100/75 line-clamp-2">{sp.habitat}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 2. SATWA DUNIA (7 GROUPS + SEARCH + GBIF) */}
      {data && activeTab === 'satwa' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Ensiklopedia Satwa Dunia ({speciesTotal.toLocaleString('id-ID')} Hasil)
                </h2>
                <p className="text-xs text-emerald-200/80">
                  Mencakup 7 kelompok taksonomi utama dengan Identitas Digital Spesies dan status IUCN Red List.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGbifModal(true)}
                className="rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                + Cari Jutaan Taksonomi via GBIF API
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchFilteredSpecies(1);
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5"
            >
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={spQuery}
                  onChange={(e) => setSpQuery(e.target.value)}
                  placeholder="Cari nama lokal, internasional, nama ilmiah, famili, atau habitat..."
                  className="w-full rounded-xl border border-emerald-700 bg-[#0B3D2E] pl-9 pr-3 py-2 text-xs text-white"
                />
              </div>
              <select
                value={spCategory}
                onChange={(e) => setSpCategory(e.target.value)}
                className="md:col-span-3 rounded-xl border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-xs text-white"
              >
                {ANIMAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.id === 'all' ? data.totalSpeciesCount : data.categoryCounts[c.id] || 0})
                  </option>
                ))}
              </select>
              <select
                value={spExistence}
                onChange={(e) => setSpExistence(e.target.value)}
                className="md:col-span-2 rounded-xl border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-xs text-white"
              >
                <option value="all">Semua Eksistensi</option>
                <option value="extant">Masih Hidup (Extant)</option>
                <option value="extinct">Punah (Extinct)</option>
                <option value="fossil_only">Fosil Purba</option>
              </select>
              <select
                value={spConservation}
                onChange={(e) => setSpConservation(e.target.value)}
                className="md:col-span-2 rounded-xl border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-xs text-white"
              >
                <option value="all">Semua Status IUCN</option>
                {['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX', 'DD', 'NE'].map((s) => (
                  <option key={s} value={s}>
                    IUCN {s}
                  </option>
                ))}
              </select>
            </form>
          </div>

          {spLoading ? (
            <div className="rounded-2xl border border-emerald-800 bg-[#082B20] p-8 text-center text-xs text-emerald-200">
              Menelusuri arsip spesies...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {speciesList.map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-2xl border border-emerald-700/60 bg-[#082B20] p-4 flex flex-col justify-between gap-3 hover:border-amber-400/80 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-emerald-300">
                        {sp.speciesUid} · {sp.taxOrder || sp.taxClass}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                          IUCN_COLORS[sp.conservationStatus] || IUCN_COLORS.NE
                        }`}
                      >
                        {sp.conservationStatus}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{sp.localName}</h3>
                    <p className="text-xs italic text-amber-300">
                      {sp.scientificName} · {sp.internationalName}
                    </p>
                    <p className="text-xs text-emerald-100/85 line-clamp-2">{sp.habitat}</p>
                    <p className="text-[11px] text-emerald-200/75">
                      Wilayah: {sp.originRegion} · Era: {sp.geologicalPeriodCode}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-800/60">
                    <button
                      type="button"
                      onClick={() => setSelectedSpecies(sp)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Buka Identitas Ilmiah
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveFavorite('species', sp.speciesUid, `${sp.localName} (${sp.scientificName})`)
                      }
                      className="rounded-lg border border-emerald-700 bg-[#0B3D2E] p-1.5 text-amber-300 hover:bg-[#145A32] cursor-pointer"
                    >
                      <Heart className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {speciesTotal > 24 && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-800 bg-[#082B20] px-4 py-2.5 text-xs">
              <span className="tabular-nums text-emerald-200">
                Halaman {spPage} dari {Math.ceil(speciesTotal / 24)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={spPage <= 1}
                  onClick={() => fetchFilteredSpecies(spPage - 1)}
                  className="rounded-lg border border-emerald-700 px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={spPage * 24 >= speciesTotal}
                  onClick={() => fetchFilteredSpecies(spPage + 1)}
                  className="rounded-lg border border-emerald-700 px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. ZAMAN PURBA & SEJARAH KEHIDUPAN BUMI */}
      {data && activeTab === 'purba' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl border border-amber-500/40 bg-[#082B20] overflow-hidden">
            <div className="lg:col-span-7 p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                Paleontologi &amp; Stratigrafi Bumi (3,8 Miliar Tahun)
              </p>
              <h2 className="text-2xl font-extrabold font-display text-white">
                Garis Waktu Kehidupan Bumi &amp; Era Prasejarah
              </h2>
              <p className="text-xs text-emerald-100/85 leading-relaxed">
                Setiap periode memisahkan dengan tegas antara <strong className="text-white">bukti fosil ilmiah</strong> yang ditemukan pada lapisan batuan dan <strong className="text-amber-200">rekonstruksi ilmiah</strong> paleontologi. Tidak ada makhluk fiksi.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSpPeriodFilter('all')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    spPeriodFilter === 'all'
                      ? 'bg-amber-400 text-[#0B3D2E]'
                      : 'border border-emerald-700 bg-[#0B3D2E] text-emerald-100'
                  }`}
                >
                  Semua Era ({data.periods.length})
                </button>
                {data.periods.map((p) => (
                  <button
                    key={p.periodCode}
                    type="button"
                    onClick={() => setSpPeriodFilter(p.periodCode)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      spPeriodFilter === p.periodCode
                        ? 'bg-amber-400 text-[#0B3D2E]'
                        : 'border border-emerald-700 bg-[#0B3D2E] text-emerald-100'
                    }`}
                  >
                    {p.periodName.split('(')[0].trim()}
                  </button>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 min-h-[220px]">
              <img
                src="/src/assets/images/gwn_prehistoric_paleontology_1795791573158.jpg"
                alt="Paleontology & Fossils"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="space-y-4">
            {data.periods
              .filter((p) => spPeriodFilter === 'all' || p.periodCode === spPeriodFilter)
              .map((period) => (
                <div
                  key={period.id}
                  className="rounded-2xl border border-emerald-700/60 bg-[#082B20] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-amber-300">
                        {period.eraName}
                      </span>
                      <h3 className="text-lg font-bold text-white">{period.periodName}</h3>
                    </div>
                    <span className="rounded-lg bg-[#0B3D2E] border border-amber-400/50 px-3 py-1 text-xs font-mono font-bold text-amber-200 tabular-nums">
                      {period.yearRangeLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{period.summary}</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl bg-[#0B3D2E] p-3">
                      <p className="font-bold text-emerald-300 mb-1">Kondisi Bumi</p>
                      <p className="text-emerald-100/85">{period.earthCondition}</p>
                    </div>
                    <div className="rounded-xl bg-[#0B3D2E] p-3">
                      <p className="font-bold text-amber-300 mb-1">Fauna &amp; Temuan Fosil</p>
                      <p className="text-emerald-100/85">
                        {period.livingFaunaJson.join(', ')} · Fosil: {period.fossilFindingsJson.join(', ')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#0B3D2E] p-3">
                      <p className="font-bold text-sky-300 mb-1">Catatan Rekonstruksi</p>
                      <p className="text-emerald-100/85">{period.reconstructionNotes}</p>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 4. KEBUN BINATANG & DIGITAL ANIMAL ID QR */}
      {data && activeTab === 'zoo' && (
        <div className="space-y-6">
          {/* Digital Animal ID & QR Scanner */}
          <section className="rounded-2xl border border-amber-400/50 bg-[#082B20] p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-amber-300" />
                  Sistem Digital Animal ID &amp; QR Passport Lembaga Mitra
                </h2>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Transparansi Penuh: Saat ini terdapat{' '}
                  <strong className="text-amber-300 tabular-nums">{data.individuals.length}</strong> individu satwa terdaftar resmi. Kami TIDAK membuat individu satwa palsu — kartu ID hanya diterbitkan oleh kebun binatang, suaka, atau dokter hewan terverifikasi.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupAnimalId(qrScanInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={qrScanInput}
                  onChange={(e) => setQrScanInput(e.target.value)}
                  placeholder="Masukkan ID Satwa (mis. GWN-ID-...)"
                  className="rounded-xl border border-emerald-600 bg-[#0B3D2E] px-3 py-2 text-xs text-white w-56"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-[#0B3D2E] cursor-pointer"
                >
                  Verifikasi QR ID
                </button>
              </form>
            </div>

            {passportError && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2">
                {passportError}
              </p>
            )}

            {passportResult && (
              <div className="rounded-2xl border border-emerald-600/70 bg-[#0B3D2E] p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-3 flex flex-col items-center justify-center bg-white rounded-xl p-3 text-slate-900">
                  <img src={passportResult.qrDataUrl} alt="QR Digital Animal ID" className="w-36 h-36" />
                  <p className="text-[11px] font-mono font-bold mt-1">{passportResult.individual.animalUid}</p>
                </div>
                <div className="md:col-span-9 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">
                      {passportResult.individual.givenName} ({passportResult.individual.scientificName})
                    </h3>
                    <span className="rounded bg-emerald-600/30 border border-emerald-400 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      {passportResult.individual.verificationStatus}
                    </span>
                  </div>
                  <p className="text-emerald-100/90">
                    Pengelola: <strong>{passportResult.individual.managingInstitution}</strong> · Lokasi Publik:{' '}
                    {passportResult.individual.careLocationPublic}
                  </p>
                  <p className="text-emerald-200/80">
                    Jenis Kelamin: {passportResult.individual.sex} · Usia/Lahir:{' '}
                    {passportResult.individual.birthOrAgeEstimate || '-'}
                  </p>
                  <p className="text-slate-200">{passportResult.individual.lifeHistoryPublic}</p>
                  <p className="text-[11px] text-amber-200">
                    <Lock className="w-3 h-3 inline mr-1" />
                    {passportResult.individual.keeperAccessNote}
                  </p>

                  {passportResult.canViewMedical && passportResult.individual.healthRecords && (
                    <div className="pt-2 border-t border-emerald-700 space-y-1.5">
                      <p className="font-bold text-amber-300">
                        Catatan Medis &amp; Perawatan (Khusus Dokter Hewan &amp; Pengelola):
                      </p>
                      {passportResult.individual.healthRecords.length === 0 ? (
                        <p className="text-emerald-200/70">Belum ada rekam medis tercatat.</p>
                      ) : (
                        passportResult.individual.healthRecords.map((rec) => (
                          <div key={rec.id} className="rounded-lg bg-[#082B20] p-2">
                            <p className="font-semibold text-white">
                              [{rec.recordedDate}] {rec.recordType} — {rec.summary}
                            </p>
                            {rec.dietPlan && <p className="text-emerald-200">Pakan: {rec.dietPlan}</p>}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Authorized Zoo / Veterinarian Registration Form */}
            {canManageZooOrVet && (
              <div className="rounded-xl border border-emerald-700/70 bg-[#0B3D2E] p-4 space-y-3">
                <p className="text-xs font-bold text-amber-300">
                  Panel Otoritas Mitra ({ROLE_LABELS[myRole]}): Daftarkan Digital Animal ID Baru
                </p>
                <form onSubmit={handleIssueIndividual} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <select
                    required
                    value={newIndForm.speciesId}
                    onChange={(e) => setNewIndForm({ ...newIndForm, speciesId: e.target.value })}
                    className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-2 text-white"
                  >
                    <option value="">Pilih Spesies...</option>
                    {data.species.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.localName} ({s.scientificName})
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={newIndForm.facilityId}
                    onChange={(e) => setNewIndForm({ ...newIndForm, facilityId: e.target.value })}
                    className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-2 text-white"
                  >
                    <option value="">Pilih Lembaga Pengelola...</option>
                    {data.facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.city})
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={newIndForm.givenName}
                    onChange={(e) => setNewIndForm({ ...newIndForm, givenName: e.target.value })}
                    placeholder="Nama Individu Satwa (Resmi)"
                    className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-2 text-white"
                  />
                  <input
                    required
                    value={newIndForm.managingInstitution}
                    onChange={(e) => setNewIndForm({ ...newIndForm, managingInstitution: e.target.value })}
                    placeholder="Nama Lembaga Konservasi Resmi"
                    className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-2 text-white"
                  />
                  <input
                    value={newIndForm.birthOrAgeEstimate}
                    onChange={(e) => setNewIndForm({ ...newIndForm, birthOrAgeEstimate: e.target.value })}
                    placeholder="Perkiraan Umur / Tanggal Lahir"
                    className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer"
                  >
                    Terbitkan QR Animal ID
                  </button>
                </form>

                {passportResult && (
                  <form onSubmit={handleAddHealthRecord} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-800 text-xs">
                    <input
                      required
                      value={healthForm.summary}
                      onChange={(e) => setHealthForm({ ...healthForm, summary: e.target.value })}
                      placeholder="Ringkasan pemeriksaan medis/perawatan..."
                      className="sm:col-span-2 rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-1.5 text-white"
                    />
                    <input
                      value={healthForm.dietPlan}
                      onChange={(e) => setHealthForm({ ...healthForm, dietPlan: e.target.value })}
                      placeholder="Rencana pakan / nutrisi..."
                      className="rounded-lg border border-emerald-700 bg-[#082B20] px-2.5 py-1.5 text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-400 text-[#0B3D2E] font-bold px-3 py-1.5 cursor-pointer"
                    >
                      + Tambah Rekam Medis
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>

          {/* Global Zoo Directory (10 Categories) */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Global Zoo, Safari &amp; Conservation Directory ({filteredFacilities.length})
                </h2>
                <p className="text-xs text-emerald-200/80">
                  Mencakup 10 kategori fasilitas konservasi dunia &amp; Indonesia. Jam operasional &amp; tiket merujuk ke situs pengelola resmi.
                </p>
              </div>
              <input
                type="text"
                value={zooSearch}
                onChange={(e) => setZooSearch(e.target.value)}
                placeholder="Cari kota, negara, atau kebun binatang..."
                className="rounded-xl border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-xs text-white sm:w-64"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ZOO_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setZooCat(c.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    zooCat === c.id
                      ? 'bg-emerald-500 text-white'
                      : 'border border-emerald-700/70 bg-[#082B20] text-emerald-100'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFacilities.map((fac) => (
                <div
                  key={fac.id}
                  className="rounded-2xl border border-emerald-700/60 bg-[#082B20] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-40 bg-[#062219]">
                      <img
                        src={fac.galleryJson[0] || '/src/assets/images/gwn_zoo_sanctuary_1795791572849.jpg'}
                        alt={fac.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#082B20] via-transparent to-transparent" />
                      <span className="absolute bottom-2 left-3 text-[10px] font-bold uppercase text-amber-300">
                        {fac.category.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="p-4 space-y-2">
                      <h3 className="text-sm font-bold text-white">{fac.name}</h3>
                      <p className="text-xs text-emerald-200/80">
                        {fac.city}, {fac.country}
                      </p>
                      <p className="text-xs text-slate-200 line-clamp-2">{fac.conservationProgram}</p>
                      <p className="text-[11px] text-amber-200/90">Tiket: {fac.ticketInfo}</p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedFacility(fac)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Profil Fasilitas
                    </button>
                    {fac.officialWebsite && (
                      <a
                        href={fac.officialWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                      >
                        Situs Resmi <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 5. JELAJAH ALAM */}
      {data && activeTab === 'jelajah' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-white">
              Global Nature World — Jelajah Ekosistem &amp; Bentang Alam Bumi
            </h2>
            <p className="text-xs text-emerald-100/85 max-w-3xl">
              Pilih kategori bentang alam di bawah untuk melihat profil ketinggian, panjang sungai, zona samudra, rute pendakian, cuaca umum, dan panduan keselamatan resmi.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
              {(
                [
                  { tab: 'gunung', title: 'Gunung & Pendakian', count: destinationsByCategories(['mountain']).length, icon: Mountain },
                  { tab: 'air_terjun', title: 'Air Terjun & Curug', count: destinationsByCategories(['waterfall']).length, icon: Waves },
                  { tab: 'sungai_danau', title: 'Sungai & Danau', count: destinationsByCategories(['river', 'lake']).length, icon: Waves },
                  { tab: 'laut_pantai', title: 'Laut & Pantai', count: destinationsByCategories(['ocean', 'beach']).length, icon: Fish },
                  { tab: 'hutan_sawah', title: 'Hutan, Sawah & Bioma', count: destinationsByCategories(['forest_biome', 'rice_field']).length, icon: Trees },
                  { tab: 'peta', title: 'Peta Geospasial', count: data.destinations.length + data.facilities.length, icon: Globe },
                ] as const
              ).map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.tab}
                    type="button"
                    onClick={() => setActiveTab(card.tab)}
                    className="rounded-xl border border-emerald-700/70 bg-[#0B3D2E] hover:border-amber-400 p-4 text-left space-y-1.5 cursor-pointer"
                  >
                    <Icon className="w-5 h-5 text-amber-300" />
                    <p className="text-xs font-bold text-white">{card.title}</p>
                    <p className="text-sm font-extrabold text-emerald-300 tabular-nums">{card.count} Entri</p>
                  </button>
                );
              })}
            </div>
          </div>

          {renderDestinationCards(data.destinations.slice(0, 9), 'Memuat keajaiban alam dunia...')}
        </div>
      )}

      {/* 6. GUNUNG & PENDAKIAN */}
      {data && activeTab === 'gunung' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5">
            <h2 className="text-lg font-extrabold text-white">
              Gunung Dunia &amp; Nusantara — Panduan Jalur Pendakian Aman
            </h2>
            <p className="text-xs text-emerald-100/80 mt-1">
              Data ketinggian resmi (mdpl), rute pendakian, tingkat kesulitan, estimasi durasi, serta syarat izin dan keselamatan taman nasional.
            </p>
          </div>
          {renderDestinationCards(destinationsByCategories(['mountain']), 'Belum ada data gunung.')}
        </div>
      )}

      {/* 7. AIR TERJUN & CURUG */}
      {data && activeTab === 'air_terjun' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5">
            <h2 className="text-lg font-extrabold text-white">
              Air Terjun &amp; Curug Dunia
            </h2>
            <p className="text-xs text-emerald-100/80 mt-1">
              Menampilkan ketinggian aliran, akses jalan kaki, kondisi musim hujan, serta keselamatan arus air.
            </p>
          </div>
          {renderDestinationCards(destinationsByCategories(['waterfall']), 'Belum ada data air terjun.')}
        </div>
      )}

      {/* 8. SUNGAI & DANAU */}
      {data && activeTab === 'sungai_danau' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5">
            <h2 className="text-lg font-extrabold text-white">
              Sungai Besar &amp; Danau Vulkanik/Tektonik Dunia
            </h2>
            <p className="text-xs text-emerald-100/80 mt-1">
              Dari Amazon, Nil, dan Kapuas hingga Danau Toba, Baikal, dan Victoria beserta kekayaan ekologi air tawarnya.
            </p>
          </div>
          {renderDestinationCards(destinationsByCategories(['river', 'lake']), 'Belum ada data sungai & danau.')}
        </div>
      )}

      {/* 9. LAUT & PANTAI */}
      {data && activeTab === 'laut_pantai' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl border border-sky-500/40 bg-[#082B20] overflow-hidden">
            <div className="lg:col-span-7 p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-sky-300">
                Eksplorasi Kelautan &amp; Pesisir Dunia
              </p>
              <h2 className="text-xl font-extrabold text-white">
                Laut, Bawah Laut, Terumbu Karang &amp; Pantai Global
              </h2>
              <p className="text-xs text-emerald-100/85 leading-relaxed">
                Menampilkan lapisan zona laut (Epipelagik 0–200m, Mesopelagik 200–1.000m, hingga Zona Abisal &amp; Palung Mariana), kawasan Segitiga Terumbu Karang Raja Ampat–Bunaken–Great Barrier Reef, serta pantai ikonik Indonesia dan dunia.
              </p>
            </div>
            <div className="lg:col-span-5 min-h-[200px]">
              <img
                src="/src/assets/images/gwn_coral_ocean_depth_1795791574649.jpg"
                alt="Coral Reef & Marine Depth"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          {renderDestinationCards(destinationsByCategories(['ocean', 'beach']), 'Belum ada data laut & pantai.')}
        </div>
      )}

      {/* 10. HUTAN, SAWAH & BIOMA BUMI */}
      {data && activeTab === 'hutan_sawah' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5">
            <h2 className="text-lg font-extrabold text-white">
              Hutan Dunia, Terasering Sawah &amp; 7 Bioma Utama Bumi
            </h2>
            <p className="text-xs text-emerald-100/80 mt-1">
              Mencakup Hutan Hujan Tropis, Hutan Sedang/Boreal, Sabana, Gurun, Tundra, Kutub, serta Lanskap Sawah Subak Warisan Budaya Dunia.
            </p>
          </div>
          {renderDestinationCards(destinationsByCategories(['forest_biome', 'rice_field']), 'Belum ada data hutan & sawah.')}
        </div>
      )}

      {/* 11. WISATA DUNIA */}
      {data && activeTab === 'wisata' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5 space-y-2">
            <h2 className="text-lg font-extrabold text-white">
              Global Nature Tourism &amp; Perencanaan Perjalanan Alam
            </h2>
            <p className="text-xs text-emerald-100/80">
              Simpan destinasi alam atau taman nasional ke rencana perjalanan pribadi Anda. Informasi tiket dan reservasi merujuk langsung ke tautan resmi mitra/pengelola tanpa harga fiktif.
            </p>
          </div>
          {renderDestinationCards(data.destinations, 'Belum ada destinasi wisata alam.')}
        </div>
      )}

      {/* 12. DOKUMENTER */}
      {data && activeTab === 'dokumenter' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5">
            <h2 className="text-lg font-extrabold text-white">
              Global Wildlife Documentary &amp; Visual Archive Center
            </h2>
            <p className="text-xs text-emerald-100/80 mt-1">
              Transparansi Media: Apabila aliran video penuh berlisensi dari mitra penyiaran belum ditautkan, GWN menampilkan arsip visual kuratorial resmi tanpa video palsu atau rusak.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.documentaries.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-emerald-700/60 bg-[#082B20] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {doc.mediaUrl ? (
                    <video
                      src={doc.mediaUrl}
                      poster={doc.thumbnailUrl}
                      controls
                      className="w-full h-48 object-cover bg-black"
                    />
                  ) : (
                    <div className="relative h-48 bg-[#062219]">
                      <img
                        src={doc.thumbnailUrl || '/src/assets/images/gwn_hero_earth_wildlife_1795791573809.jpg'}
                        alt={doc.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#082B20] via-transparent to-transparent" />
                      <span className="absolute top-2.5 right-2.5 rounded bg-[#0B3D2E]/90 border border-amber-400/60 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        {doc.qualityLabel}
                      </span>
                    </div>
                  )}
                  <div className="p-4 space-y-2">
                    <p className="text-[10px] font-mono uppercase text-emerald-300">
                      {doc.category} · Durasi {doc.durationLabel}
                    </p>
                    <h3 className="text-sm font-bold text-white">{doc.title}</h3>
                    <p className="text-xs text-slate-200 leading-relaxed">{doc.summary}</p>
                    <p className="text-[11px] text-amber-200/85">{doc.licenseInfo}</p>
                    <p className="text-[11px] text-emerald-200/75">Sumber: {doc.sourceAttribution}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 13. PETA DUNIA */}
      {data && activeTab === 'peta' && (
        <GwnNatureMap
          mapsApiKey={mapsApiKey}
          facilities={data.facilities}
          destinations={data.destinations}
          onSelectFacility={(fac) => setSelectedFacility(fac)}
          onSelectDestination={(dest) => setSelectedDestination(dest)}
        />
      )}

      {/* 14. GENVAR AI NATURE */}
      {data && activeTab === 'ai_nature' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Bot className="w-5 h-5 text-amber-300" />
                  GENVAR AI Wildlife &amp; Nature Assistant
                </h2>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Tanya fakta satwa, identifikasi foto alam, bandingkan 2 spesies, mode edukasi anak hingga peneliti, keselamatan pendakian, dan sejarah evolusi Bumi.
                </p>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                  data.aiConfigured
                    ? 'border-emerald-500/60 bg-emerald-600/20 text-emerald-200'
                    : 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                }`}
              >
                {data.aiConfigured ? 'Gemini Server-Side Siap' : 'GEMINI_API_KEY Menunggu Konfigurasi'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ask', label: 'Tanya Satwa & Alam' },
                { id: 'identify_photo', label: 'Identifikasi Foto' },
                { id: 'compare', label: 'Bandingkan 2 Spesies' },
                { id: 'quiz', label: 'Kuis Edukasi Satwa' },
                { id: 'kids', label: 'Mode Anak-Anak' },
                { id: 'student', label: 'Mode Pelajar/Mahasiswa' },
                { id: 'researcher', label: 'Mode Peneliti' },
                { id: 'hiking_safety', label: 'Keselamatan Pendakian' },
                { id: 'earth_history', label: 'Sejarah Evolusi Bumi' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAiMode(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    aiMode === m.id
                      ? 'bg-amber-400 text-[#0B3D2E]'
                      : 'border border-emerald-700 bg-[#0B3D2E] text-emerald-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAskAi} className="space-y-3">
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Contoh: Bandingkan Harimau Sumatra (Panthera tigris sumatrae) dan Macan Tutul Jawa, atau unggah foto satwa untuk diidentifikasi..."
                className="w-full rounded-xl border border-emerald-700 bg-[#0B3D2E] p-3 text-xs text-white"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-[#0B3D2E] px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-[#145A32] cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-amber-300" />
                  <span>{aiImageDataUrl ? 'Foto Siap Dianalisis (Ganti)' : 'Unggah Foto Satwa / Alam (Maks 3.5MB)'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAiPhotoUpload} className="hidden" />
                </label>

                <button
                  type="submit"
                  disabled={aiBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-2.5 text-xs font-extrabold text-[#0B3D2E] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {aiBusy ? 'Menganalisis...' : 'Kirim ke GENVAR AI Nature'}
                </button>
              </div>
            </form>

            {aiImageDataUrl && (
              <div className="flex items-center gap-3">
                <img src={aiImageDataUrl} alt="Preview Identifikasi" className="w-24 h-24 rounded-xl object-cover border border-emerald-600" />
                <button
                  type="button"
                  onClick={() => setAiImageDataUrl('')}
                  className="text-xs text-amber-300 underline cursor-pointer"
                >
                  Hapus Foto
                </button>
              </div>
            )}

            {aiAnswer && (
              <div className="rounded-xl border border-emerald-600/80 bg-[#0B3D2E] p-4 space-y-2">
                <p className="text-xs font-bold text-amber-300">Hasil Analisis GENVAR AI Nature:</p>
                <div className="text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">{aiAnswer}</div>
                {aiDisclaimer && <p className="text-[11px] text-emerald-200/75 pt-2 border-t border-emerald-800">{aiDisclaimer}</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 15. PROFIL, FAVORIT, REFERENSI ILMIAH & ADMIN CENTER */}
      {data && activeTab === 'profil' && (
        <div className="space-y-6">
          {/* User Profile & Favorites */}
          <section className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Profil Penjelajah &amp; Rencana Alam Pribadi
                </h2>
                <p className="text-xs text-emerald-200/80">
                  {dbUser
                    ? `Masuk sebagai ${dbUser.displayName} (${dbUser.email}) · Role GWN: ${ROLE_LABELS[myRole]}`
                    : 'Masuk dengan akun PT GENVAR WORLD untuk menyimpan spesies favorit dan itinerary wisata alam.'}
                </p>
              </div>
              {!dbUser && (
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-extrabold text-[#0B3D2E] cursor-pointer"
                >
                  Masuk Akun PT GENVAR WORLD
                </button>
              )}
            </div>

            {data.favoritesAndPlans.length === 0 ? (
              <p className="text-xs text-emerald-200/75 rounded-xl bg-[#0B3D2E] p-4">
                Belum ada spesies atau destinasi favorit tersimpan. Klik tombol hati pada kartu spesies atau destinasi alam mana pun untuk menyimpannya di sini.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.favoritesAndPlans.map((fav) => (
                  <div
                    key={fav.id}
                    className="rounded-xl border border-emerald-700 bg-[#0B3D2E] p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase text-amber-300">{fav.itemKind}</span>
                      <p className="font-bold text-white">{fav.itemTitle}</p>
                      {fav.plannedDate && <p className="text-emerald-200">Rencana: {fav.plannedDate}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFavorite(fav.id)}
                      className="p-1.5 text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 10 Global Scientific Validation References */}
          <section className="rounded-2xl border border-emerald-700/70 bg-[#082B20] p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Registri Lembaga Ilmiah &amp; Sumber Validasi Dunia ({data.scientificReferences.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.scientificReferences.map((ref) => (
                <div key={ref.id} className="rounded-xl border border-emerald-800 bg-[#0B3D2E] p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-300">{ref.organizationName}</span>
                    <span className="text-[10px] font-mono text-emerald-300">{ref.apiStatus}</span>
                  </div>
                  <p className="text-emerald-100/80">{ref.description}</p>
                  <a
                    href={ref.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:underline"
                  >
                    {ref.officialUrl} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </section>

          {/* GWN Admin & Curator Center (RBAC Protected) */}
          {(canEditSpecies || canManageTourism || myRole === 'super_admin') && (
            <section className="rounded-2xl border border-amber-400/50 bg-[#082B20] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    GWN Admin &amp; Curator Control Center (RBAC 7 Role)
                  </h3>
                  <p className="text-xs text-emerald-100/80">
                    Kelola spesies terkurasi, destinasi alam, penugasan 7 role institusi, dan cadangan database JSON.
                  </p>
                </div>
                {myRole === 'super_admin' && (
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor Backup JSON GWN
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {canEditSpecies && (
                  <button
                    type="button"
                    onClick={() => setAdminSubTab('species')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      adminSubTab === 'species' ? 'bg-amber-400 text-[#0B3D2E]' : 'bg-[#0B3D2E] text-white'
                    }`}
                  >
                    + Tambah Spesies
                  </button>
                )}
                {canManageTourism && (
                  <button
                    type="button"
                    onClick={() => setAdminSubTab('destination')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      adminSubTab === 'destination' ? 'bg-amber-400 text-[#0B3D2E]' : 'bg-[#0B3D2E] text-white'
                    }`}
                  >
                    + Tambah Destinasi Alam
                  </button>
                )}
                {myRole === 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => setAdminSubTab('roles')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      adminSubTab === 'roles' ? 'bg-amber-400 text-[#0B3D2E]' : 'bg-[#0B3D2E] text-white'
                    }`}
                  >
                    Kelola 7 Role RBAC
                  </button>
                )}
              </div>

              {adminSubTab === 'species' && canEditSpecies && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await megaApiFetch('/api/gwn/species', {
                        method: 'POST',
                        body: JSON.stringify(newSpForm),
                      });
                      setBannerMsg(`Spesies ${newSpForm.localName} berhasil disimpan.`);
                      setNewSpForm({ ...newSpForm, localName: '', internationalName: '', scientificName: '', habitat: '' });
                      await loadBootstrap();
                    } catch (err) {
                      setBannerMsg(err instanceof Error ? err.message : 'Gagal menambah spesies.');
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs"
                >
                  <input
                    required
                    value={newSpForm.localName}
                    onChange={(e) => setNewSpForm({ ...newSpForm, localName: e.target.value })}
                    placeholder="Nama Lokal (Indonesia)"
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <input
                    required
                    value={newSpForm.scientificName}
                    onChange={(e) => setNewSpForm({ ...newSpForm, scientificName: e.target.value })}
                    placeholder="Nama Ilmiah (Binomial)"
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <select
                    value={newSpForm.category}
                    onChange={(e) => setNewSpForm({ ...newSpForm, category: e.target.value })}
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  >
                    {ANIMAL_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newSpForm.habitat}
                    onChange={(e) => setNewSpForm({ ...newSpForm, habitat: e.target.value })}
                    placeholder="Habitat Alami"
                    className="sm:col-span-2 rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer"
                  >
                    Simpan Spesies Terkurasi
                  </button>
                </form>
              )}

              {adminSubTab === 'destination' && canManageTourism && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await megaApiFetch('/api/gwn/destinations', {
                        method: 'POST',
                        body: JSON.stringify({
                          ...newDestForm,
                          elevationMeters: Number(newDestForm.elevationMeters) || 0,
                        }),
                      });
                      setBannerMsg(`Destinasi ${newDestForm.name} berhasil ditambahkan.`);
                      setNewDestForm({ ...newDestForm, name: '', regionLocation: '', elevationMeters: '', safetyInfo: '' });
                      await loadBootstrap();
                    } catch (err) {
                      setBannerMsg(err instanceof Error ? err.message : 'Gagal menambah destinasi.');
                    }
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs"
                >
                  <input
                    required
                    value={newDestForm.name}
                    onChange={(e) => setNewDestForm({ ...newDestForm, name: e.target.value })}
                    placeholder="Nama Destinasi Alam"
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <select
                    value={newDestForm.category}
                    onChange={(e) => setNewDestForm({ ...newDestForm, category: e.target.value })}
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  >
                    <option value="mountain">Gunung &amp; Pendakian</option>
                    <option value="waterfall">Air Terjun</option>
                    <option value="river">Sungai</option>
                    <option value="lake">Danau</option>
                    <option value="ocean">Laut / Terumbu Karang</option>
                    <option value="beach">Pantai / Pulau</option>
                    <option value="forest_biome">Hutan &amp; Bioma</option>
                    <option value="rice_field">Sawah &amp; Perkebunan</option>
                  </select>
                  <input
                    required
                    value={newDestForm.regionLocation}
                    onChange={(e) => setNewDestForm({ ...newDestForm, regionLocation: e.target.value })}
                    placeholder="Wilayah / Provinsi"
                    className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <input
                    value={newDestForm.safetyInfo}
                    onChange={(e) => setNewDestForm({ ...newDestForm, safetyInfo: e.target.value })}
                    placeholder="Panduan keselamatan & izin masuk..."
                    className="sm:col-span-2 rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 font-bold text-white cursor-pointer"
                  >
                    Simpan Destinasi Alam
                  </button>
                </form>
              )}

              {adminSubTab === 'roles' && myRole === 'super_admin' && (
                <div className="space-y-3">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await megaApiFetch('/api/gwn/roles', {
                          method: 'POST',
                          body: JSON.stringify(roleForm),
                        });
                        setBannerMsg(`Role ${roleForm.gwnRole} ditetapkan untuk ${roleForm.email}.`);
                        setRoleForm({ email: '', gwnRole: 'researcher', institutionName: '' });
                        await loadBootstrap();
                      } catch (err) {
                        setBannerMsg(err instanceof Error ? err.message : 'Gagal menetapkan role.');
                      }
                    }}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
                  >
                    <input
                      required
                      type="email"
                      value={roleForm.email}
                      onChange={(e) => setRoleForm({ ...roleForm, email: e.target.value })}
                      placeholder="Email pengguna / peneliti / vet"
                      className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                    />
                    <select
                      value={roleForm.gwnRole}
                      onChange={(e) => setRoleForm({ ...roleForm, gwnRole: e.target.value as GwnRoleType })}
                      className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                    >
                      {(Object.keys(ROLE_LABELS) as GwnRoleType[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    <input
                      value={roleForm.institutionName}
                      onChange={(e) => setRoleForm({ ...roleForm, institutionName: e.target.value })}
                      placeholder="Lembaga / Kebun Binatang (opsional)"
                      className="rounded-lg border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-400 text-[#0B3D2E] font-bold px-3 py-2 cursor-pointer"
                    >
                      Tetapkan Role
                    </button>
                  </form>
                  {data.roleAssignments.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {data.roleAssignments.map((ra) => (
                        <div key={ra.id} className="rounded-lg bg-[#0B3D2E] px-3 py-2 flex justify-between">
                          <span className="font-semibold text-white">{ra.email}</span>
                          <span className="text-amber-300">{ra.gwnRole}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* MODAL: DIGITAL SPECIES IDENTITY */}
      {selectedSpecies && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-400/60 bg-[#082B20] p-6 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono text-amber-300">{selectedSpecies.speciesUid}</span>
                <h3 className="text-xl font-extrabold text-white">{selectedSpecies.localName}</h3>
                <p className="text-sm italic text-emerald-200">
                  {selectedSpecies.scientificName} · {selectedSpecies.internationalName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSpecies(null)}
                className="p-1.5 text-emerald-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-[#0B3D2E] p-2.5">
                <p className="text-[10px] text-emerald-300">Taksonomi</p>
                <p className="font-semibold text-white">
                  {selectedSpecies.kingdom} › {selectedSpecies.phylum} › {selectedSpecies.taxClass}
                </p>
                <p className="text-emerald-200">
                  Ordo {selectedSpecies.taxOrder} · Famili {selectedSpecies.family}
                </p>
              </div>
              <div className="rounded-lg bg-[#0B3D2E] p-2.5">
                <p className="text-[10px] text-emerald-300">Status IUCN &amp; Eksistensi</p>
                <p className="font-bold text-amber-300">
                  IUCN {selectedSpecies.conservationStatus} · {selectedSpecies.existenceStatus}
                </p>
                <p className="text-emerald-200">Era: {selectedSpecies.geologicalPeriodCode}</p>
              </div>
              <div className="rounded-lg bg-[#0B3D2E] p-2.5">
                <p className="text-[10px] text-emerald-300">Ukuran &amp; Berat</p>
                <p className="font-semibold text-white">{selectedSpecies.sizeInfo || '-'}</p>
                <p className="text-emerald-200">{selectedSpecies.weightInfo || '-'}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-100">
              <p><strong className="text-amber-300">Habitat &amp; Persebaran:</strong> {selectedSpecies.habitat} ({selectedSpecies.originRegion} — {selectedSpecies.distribution})</p>
              <p><strong className="text-amber-300">Pola Makan:</strong> {selectedSpecies.diet || '-'}</p>
              <p><strong className="text-amber-300">Perilaku &amp; Reproduksi:</strong> {selectedSpecies.behavior} {selectedSpecies.reproduction}</p>
              <p><strong className="text-amber-300">Sejarah Evolusi:</strong> {selectedSpecies.evolutionHistory}</p>
              <p><strong className="text-amber-300">Ancaman Kelestarian:</strong> {selectedSpecies.extinctionThreats}</p>
              <p className="text-[11px] text-emerald-300 pt-2 border-t border-emerald-800">
                Sumber Ilmiah: {selectedSpecies.scientificSource} · Asal Data: {selectedSpecies.dataOrigin}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GBIF LIVE SEARCH */}
      {showGbifModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-sky-400/60 bg-[#082B20] p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-400" />
                Pencarian Taksonomi Dunia Real-Time (GBIF Live API)
              </h3>
              <button type="button" onClick={() => setShowGbifModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGbifSearch} className="flex gap-2">
              <input
                type="text"
                value={gbifQuery}
                onChange={(e) => setGbifQuery(e.target.value)}
                placeholder="Ketik nama ilmiah atau umum (mis. Panthera, Tyrannosaurus, Chelonia)..."
                className="flex-1 rounded-xl border border-emerald-700 bg-[#0B3D2E] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={gbifBusy}
                className="rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {gbifBusy ? 'Mencari...' : 'Cari GBIF'}
              </button>
            </form>

            {gbifMsg && <p className="text-xs text-sky-200">{gbifMsg}</p>}

            <div className="space-y-2">
              {gbifResults.map((item) => (
                <div
                  key={`${item.gbifKey}-${item.scientificName}`}
                  className="rounded-xl border border-emerald-700 bg-[#0B3D2E] p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white italic">{item.scientificName}</p>
                    <p className="text-emerald-200 truncate">
                      {item.vernacularName} · {item.kingdom} › {item.taxClass} › {item.family} ({item.taxonomicStatus})
                    </p>
                  </div>
                  {canEditSpecies && (
                    <button
                      type="button"
                      onClick={() => handleGbifImport(item)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white shrink-0 cursor-pointer"
                    >
                      + Impor ke GWN
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: FACILITY PROFILE */}
      {selectedFacility && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-amber-400/60 bg-[#082B20] p-6 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase text-amber-300">{selectedFacility.category}</p>
                <h3 className="text-lg font-extrabold text-white">{selectedFacility.name}</h3>
                <p className="text-xs text-emerald-200">{selectedFacility.address || `${selectedFacility.city}, ${selectedFacility.country}`}</p>
              </div>
              <button type="button" onClick={() => setSelectedFacility(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-100">
              <p><strong className="text-amber-300">Program Konservasi:</strong> {selectedFacility.conservationProgram}</p>
              <p><strong className="text-amber-300">Jam Operasional:</strong> {selectedFacility.operatingHours}</p>
              <p><strong className="text-amber-300">Informasi Tiket:</strong> {selectedFacility.ticketInfo}</p>
              <p><strong className="text-amber-300">Satwa Unggulan:</strong> {selectedFacility.featuredSpeciesJson.join(', ')}</p>
              <p><strong className="text-amber-300">Aturan Kunjungan:</strong> {selectedFacility.visitRules}</p>
              {selectedFacility.officialWebsite && (
                <a
                  href={selectedFacility.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sky-300 font-bold hover:underline"
                >
                  Kunjungi Situs Resmi Pengelola <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DESTINATION EXPEDITION DETAIL */}
      {selectedDestination && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-emerald-400/60 bg-[#082B20] p-6 space-y-3 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase text-amber-300">
                  {selectedDestination.subcategory || selectedDestination.category}
                </p>
                <h3 className="text-lg font-extrabold text-white">{selectedDestination.name}</h3>
                <p className="text-xs text-emerald-200">
                  {selectedDestination.regionLocation}, {selectedDestination.country}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedDestination(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-100">
              {selectedDestination.hikingRoutesJson.length > 0 && (
                <p><strong className="text-amber-300">Jalur Resmi:</strong> {selectedDestination.hikingRoutesJson.join(' · ')}</p>
              )}
              <p><strong className="text-amber-300">Cuaca &amp; Kondisi:</strong> {selectedDestination.weatherNotes} {selectedDestination.trailCondition}</p>
              <p><strong className="text-amber-300">Keselamatan &amp; Perizinan:</strong> {selectedDestination.safetyInfo}</p>
              <p><strong className="text-amber-300">Akses &amp; Tiket:</strong> {selectedDestination.accessInfo} · {selectedDestination.ticketInfo}</p>
              <p className="text-[11px] text-emerald-300 pt-2 border-t border-emerald-800">
                Sumber Rujukan: {selectedDestination.scientificSource}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Ecosystem Footer Link */}
      <footer className="pt-4 border-t border-emerald-800/70 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-200/80">
        <span>
          <strong className="text-white">GENVAR WILDLIFE &amp; NATURE WORLD (GWN)</strong> · Powered by PT GENVAR WORLD
        </span>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigateEcosystem('genbumi')}
            className="text-sky-300 hover:underline cursor-pointer"
          >
            Buka GENBUMI 3D →
          </button>
          <button
            type="button"
            onClick={() => onNavigateEcosystem('var_alam_nusantara')}
            className="text-emerald-300 hover:underline cursor-pointer"
          >
            Buka VAR ALAM NUSANTARA →
          </button>
        </div>
      </footer>
    </div>
  );
};
