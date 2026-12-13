import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  Bookmark,
  Bot,
  Briefcase,
  CheckCircle2,
  Code2,
  ExternalLink,
  FolderCog,
  Gamepad2,
  Globe,
  GraduationCap,
  Home,
  Laptop,
  MessageCircle,
  Palette,
  PlaySquare,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Star,
  User,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Mascot3DStage } from '../../components/Mascot3DStage.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenvarAppCategory,
  GenvarAppDeveloper,
  GenvarAppFavorite,
  GenvarAppItem,
  GenvarAppReport,
  GenvarAppSubmission,
  GenvarAppUpdateItem,
  GenvarAppUserPreference,
  ModuleId,
} from '../../types/ecosystem.ts';
import { AppDetailModal } from './AppDetailModal.tsx';
import { AppWorldAiPanel } from './AppWorldAiPanel.tsx';
import {
  AppIconTile,
  CURRENCY_RATES,
  formatAppPrice,
  isAppAvailableInCountry,
} from './AppWorldShared.tsx';

type NavTabId =
  | 'home'
  | 'android'
  | 'iphone'
  | 'desktop'
  | 'chat_social'
  | 'video_music'
  | 'design_editing'
  | 'google_apps'
  | 'ai_apps'
  | 'games'
  | 'education'
  | 'business'
  | 'utilities'
  | 'search'
  | 'favorites'
  | 'developer'
  | 'personal'
  | 'settings';

const NAV_BUTTONS_18: Array<{
  id: NavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'HOME APP WORLD', icon: Home },
  { id: 'android', label: 'ANDROID APPS', icon: Smartphone },
  { id: 'iphone', label: 'IPHONE APPS', icon: Smartphone },
  { id: 'desktop', label: 'PC & DESKTOP APPS', icon: Laptop },
  { id: 'chat_social', label: 'CHAT & SOCIAL', icon: MessageCircle },
  { id: 'video_music', label: 'VIDEO & MUSIC', icon: PlaySquare },
  { id: 'design_editing', label: 'DESIGN & EDITING', icon: Wand2 },
  { id: 'google_apps', label: 'GOOGLE APPS', icon: Globe },
  { id: 'ai_apps', label: 'AI APPLICATIONS', icon: Bot },
  { id: 'games', label: 'GAMES', icon: Gamepad2 },
  { id: 'education', label: 'EDUCATION', icon: GraduationCap },
  { id: 'business', label: 'BUSINESS', icon: Briefcase },
  { id: 'utilities', label: 'FILES & UTILITIES', icon: FolderCog },
  { id: 'search', label: 'GLOBAL SEARCH', icon: Search },
  { id: 'favorites', label: 'FAVORITES', icon: Bookmark },
  { id: 'developer', label: 'DEVELOPER CENTER', icon: Code2 },
  { id: 'personal', label: 'PERSONAL CENTER', icon: User },
  { id: 'settings', label: 'SETTINGS', icon: Settings },
];

const COUNTRY_OPTIONS = [
  { code: 'ID', label: 'Indonesia (ID)' },
  { code: 'GLOBAL', label: 'Global (Semua Negara)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'SG', label: 'Singapore (SG)' },
  { code: 'MY', label: 'Malaysia (MY)' },
  { code: 'JP', label: 'Japan (JP)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
];

interface BootstrapResponse {
  categories: GenvarAppCategory[];
  apps: GenvarAppItem[];
  developers: GenvarAppDeveloper[];
  updates: GenvarAppUpdateItem[];
  userFavorites: GenvarAppFavorite[];
  userPreferences: GenvarAppUserPreference | null;
  mySubmissions: GenvarAppSubmission[];
  adminSubmissions: GenvarAppSubmission[];
  adminReports: GenvarAppReport[];
  integrationStatus: {
    catalogDatabase: string;
    googlePlayLiveApi: string;
    appleAppStoreLiveApi: string;
    aiAssistantStatus: string;
  };
}

export const GenvarAppWorldPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const canModerate = isOwner || isAdmin;

  const [activeTab, setActiveTab] = useState<NavTabId>('home');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showMascots, setShowMascots] = useState(false);

  const [categories, setCategories] = useState<GenvarAppCategory[]>([]);
  const [apps, setApps] = useState<GenvarAppItem[]>([]);
  const [developers, setDevelopers] = useState<GenvarAppDeveloper[]>([]);
  const [updates, setUpdates] = useState<GenvarAppUpdateItem[]>([]);
  const [favorites, setFavorites] = useState<GenvarAppFavorite[]>([]);
  const [mySubmissions, setMySubmissions] = useState<GenvarAppSubmission[]>([]);
  const [adminSubmissions, setAdminSubmissions] = useState<GenvarAppSubmission[]>([]);
  const [adminReports, setAdminReports] = useState<GenvarAppReport[]>([]);
  const [recentIds, setRecentIds] = useState<number[]>([]);
  const [integrationStatus, setIntegrationStatus] = useState<BootstrapResponse['integrationStatus']>({
    catalogDatabase: 'Memuat...',
    googlePlayLiveApi: 'BELUM TERHUBUNG',
    appleAppStoreLiveApi: 'BELUM TERHUBUNG',
    aiAssistantStatus: 'Memeriksa...',
  });

  // Regional & User Preferences
  const [countryCode, setCountryCode] = useState('ID');
  const [uiLang, setUiLang] = useState('id');
  const [currency, setCurrency] = useState('IDR');
  const [defaultOs, setDefaultOs] = useState('all');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterOs, setFilterOs] = useState('all');
  const [filterPricing, setFilterPricing] = useState('all');
  const [filterMinRating, setFilterMinRating] = useState(0);
  const [filterLang, setFilterLang] = useState('all');
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'updated' | 'name'>('popular');

  // Favorites Folder Filter
  const [selectedFolder, setSelectedFolder] = useState('Semua');

  // Selected App Detail Modal
  const [selectedApp, setSelectedApp] = useState<GenvarAppItem | null>(null);

  // Developer Submission Form
  const [devAppName, setDevAppName] = useState('');
  const [devOrgName, setDevOrgName] = useState('');
  const [devCategorySlug, setDevCategorySlug] = useState('utilities-system');
  const [devTagline, setDevTagline] = useState('');
  const [devDesc, setDevDesc] = useState('');
  const [devIconUrl, setDevIconUrl] = useState('');
  const [devPlatforms, setDevPlatforms] = useState<string[]>(['Android', 'Web']);
  const [devVersion, setDevVersion] = useState('1.0.0');
  const [devSize, setDevSize] = useState('28 MB');
  const [devPricing, setDevPricing] = useState<'free' | 'freemium' | 'paid'>('free');
  const [devPriceUsd, setDevPriceUsd] = useState('0');
  const [devWebsite, setDevWebsite] = useState('');
  const [devPlayUrl, setDevPlayUrl] = useState('');
  const [devAppStoreUrl, setDevAppStoreUrl] = useState('');
  const [devDesktopUrl, setDevDesktopUrl] = useState('');
  const [devPermissions, setDevPermissions] = useState('Notifikasi, Penyimpanan Media');
  const [devFeatures, setDevFeatures] = useState('Antarmuka Ringan, Dukungan Offline');
  const [devBusy, setDevBusy] = useState(false);
  const [devNotice, setDevNotice] = useState('');

  // Settings / Admin Tabs
  const [settingsSubTab, setSettingsSubTab] = useState<'prefs' | 'safety_guide' | 'admin'>('prefs');
  const [prefBusy, setPrefBusy] = useState(false);
  const [prefNotice, setPrefNotice] = useState('');

  // Admin Create Category & App
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [adminAddName, setAdminAddName] = useState('');
  const [adminAddDev, setAdminAddDev] = useState('PT GENVAR WORLD');
  const [adminAddCat, setAdminAddCat] = useState('utilities-system');
  const [adminAddTagline, setAdminAddTagline] = useState('');
  const [adminAddDesc, setAdminAddDesc] = useState('');
  const [adminAddWeb, setAdminAddWeb] = useState('https://genvar.world');
  const [adminNotice, setAdminNotice] = useState('');

  const loadBootstrap = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await megaApiFetch<BootstrapResponse>('/api/app-world/bootstrap');
      setCategories(data.categories || []);
      setApps(data.apps || []);
      setDevelopers(data.developers || []);
      setUpdates(data.updates || []);
      setFavorites(data.userFavorites || []);
      setMySubmissions(data.mySubmissions || []);
      setAdminSubmissions(data.adminSubmissions || []);
      setAdminReports(data.adminReports || []);
      setIntegrationStatus(data.integrationStatus);
      if (data.userPreferences) {
        setCountryCode(data.userPreferences.preferredCountry || 'ID');
        setUiLang(data.userPreferences.preferredLanguage || 'id');
        setCurrency(data.userPreferences.preferredCurrency || 'IDR');
        setDefaultOs(data.userPreferences.preferredOs || 'all');
        setRecentIds(data.userPreferences.recentAppIdsJson || []);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat GENVAR APP WORLD.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, [firebaseUser?.uid]);

  const favMap = useMemo(() => new Map(favorites.map((f) => [f.appId, f])), [favorites]);

  const activeApps = useMemo(() => apps.filter((a) => a.isActive), [apps]);

  const openAppModal = (app: GenvarAppItem) => {
    setSelectedApp(app);
    setRecentIds((prev) => [app.id, ...prev.filter((id) => id !== app.id)].slice(0, 15));
  };

  const handleToggleFavorite = async (
    appId: number,
    folderName: string,
    listStatus: string,
    personalNote: string
  ) => {
    const res = await megaApiFetch<{ favorite: GenvarAppFavorite }>('/api/app-world/favorites', {
      method: 'POST',
      body: JSON.stringify({ appId, folderName, listStatus, personalNote }),
    });
    setFavorites((prev) => [res.favorite, ...prev.filter((f) => f.appId !== appId)]);
  };

  const handleRemoveFavorite = async (appId: number) => {
    await megaApiFetch(`/api/app-world/favorites/${appId}`, { method: 'DELETE' });
    setFavorites((prev) => prev.filter((f) => f.appId !== appId));
  };

  const handleOpenViaUrlWorld = (targetMod: ModuleId, url?: string) => {
    if (url && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('genvar_url_world_handoff', url);
      } catch {
        // ignore storage restrictions
      }
    }
    setSelectedApp(null);
    onNavigateEcosystem(targetMod);
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setPrefNotice('Masuk terlebih dahulu untuk menyimpan preferensi akun.');
      return;
    }
    setPrefBusy(true);
    setPrefNotice('');
    try {
      await megaApiFetch('/api/app-world/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          preferredCountry: countryCode,
          preferredLanguage: uiLang,
          preferredCurrency: currency,
          preferredOs: defaultOs,
        }),
      });
      setPrefNotice('Preferensi wilayah, bahasa, mata uang, dan OS berhasil disimpan.');
    } catch (err) {
      setPrefNotice(err instanceof Error ? err.message : 'Gagal menyimpan preferensi.');
    } finally {
      setPrefBusy(false);
    }
  };

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      setDevNotice('Ukuran file ikon maksimal 1.2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDevIconUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitDeveloperApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setDevNotice('Masuk ke akun PT GENVAR WORLD untuk mendaftarkan aplikasi.');
      return;
    }
    setDevBusy(true);
    setDevNotice('');
    try {
      const res = await megaApiFetch<{ submission: GenvarAppSubmission }>(
        '/api/app-world/submissions',
        {
          method: 'POST',
          body: JSON.stringify({
            appName: devAppName,
            developerName: devOrgName,
            categorySlug: devCategorySlug,
            tagline: devTagline,
            description: devDesc,
            iconUrl: devIconUrl,
            platformsJson: devPlatforms,
            versionLabel: devVersion,
            sizeLabel: devSize,
            pricingType: devPricing,
            priceUsd: Number(devPriceUsd) || 0,
            officialWebsiteUrl: devWebsite,
            googlePlayUrl: devPlayUrl,
            appStoreUrl: devAppStoreUrl,
            desktopDownloadUrl: devDesktopUrl,
            permissionsJson: devPermissions
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            featuresJson: devFeatures
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          }),
        }
      );
      setMySubmissions((prev) => [res.submission, ...prev]);
      setDevAppName('');
      setDevTagline('');
      setDevDesc('');
      setDevWebsite('');
      setDevPlayUrl('');
      setDevAppStoreUrl('');
      setDevDesktopUrl('');
      setDevNotice(
        'Pengajuan diterima dengan status Menunggu Tinjauan Admin sebelum tampil di katalog publik.'
      );
    } catch (err) {
      setDevNotice(err instanceof Error ? err.message : 'Gagal mengirim pengajuan aplikasi.');
    } finally {
      setDevBusy(false);
    }
  };

  const handleAdminReviewSubmission = async (
    subId: number,
    decision: 'approve' | 'reject',
    adminNotes: string
  ) => {
    setAdminNotice('');
    try {
      await megaApiFetch(`/api/app-world/admin/submissions/${subId}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, adminNotes }),
      });
      setAdminNotice(
        decision === 'approve'
          ? 'Aplikasi disetujui dan langsung ditambahkan ke katalog publik.'
          : 'Pengajuan aplikasi ditolak.'
      );
      await loadBootstrap();
    } catch (err) {
      setAdminNotice(err instanceof Error ? err.message : 'Gagal memproses moderasi.');
    }
  };

  const handleAdminCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminNotice('');
    try {
      await megaApiFetch('/api/app-world/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ code: newCatCode, nameId: newCatName, nameEn: newCatName, description: newCatDesc }),
      });
      setNewCatCode('');
      setNewCatName('');
      setNewCatDesc('');
      setAdminNotice('Kategori baru berhasil ditambahkan.');
      await loadBootstrap();
    } catch (err) {
      setAdminNotice(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    }
  };

  const handleAdminCreateApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminNotice('');
    try {
      await megaApiFetch('/api/app-world/admin/apps', {
        method: 'POST',
        body: JSON.stringify({
          name: adminAddName,
          developerName: adminAddDev,
          categorySlug: adminAddCat,
          tagline: adminAddTagline,
          description: adminAddDesc,
          officialWebsiteUrl: adminAddWeb,
          isPopular: true,
          isGenvarPick: true,
        }),
      });
      setAdminAddName('');
      setAdminAddTagline('');
      setAdminAddDesc('');
      setAdminNotice('Aplikasi baru berhasil dipublikasikan ke katalog.');
      await loadBootstrap();
    } catch (err) {
      setAdminNotice(err instanceof Error ? err.message : 'Gagal menambahkan aplikasi.');
    }
  };

  const handleAdminToggleAppFlag = async (
    app: GenvarAppItem,
    field: 'isFeatured' | 'isGenvarPick' | 'isActive'
  ) => {
    try {
      const res = await megaApiFetch<{ app: GenvarAppItem }>(
        `/api/app-world/admin/apps/${app.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ [field]: !app[field] }),
        }
      );
      setApps((prev) => prev.map((a) => (a.id === app.id ? res.app : a)));
    } catch (err) {
      setAdminNotice(err instanceof Error ? err.message : 'Gagal mengubah status aplikasi.');
    }
  };

  const handleAdminResolveReport = async (reportId: number, deactivateApp: boolean) => {
    try {
      await megaApiFetch(`/api/app-world/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          resolutionNote: deactivateApp
            ? 'Aplikasi dinonaktifkan sementara untuk investigasi keamanan.'
            : 'Laporan ditinjau dan diselesaikan oleh Admin.',
          deactivateApp,
        }),
      });
      await loadBootstrap();
    } catch (err) {
      setAdminNotice(err instanceof Error ? err.message : 'Gagal memperbarui laporan.');
    }
  };

  // Filtered Catalog based on activeTab OR search controls
  const filteredApps = useMemo(() => {
    let list = [...activeApps];

    // Tab-driven scoping
    if (activeTab === 'android') {
      list = list.filter((a) => a.platformsJson.includes('Android'));
    } else if (activeTab === 'iphone') {
      list = list.filter((a) => a.platformsJson.some((p) => p === 'iPhone' || p === 'iPad'));
    } else if (activeTab === 'desktop') {
      list = list.filter((a) =>
        a.platformsJson.some((p) => p === 'Windows' || p === 'macOS' || p === 'Linux')
      );
    } else if (activeTab === 'chat_social') {
      list = list.filter((a) => ['chat-communication', 'social-media'].includes(a.categorySlug));
    } else if (activeTab === 'video_music') {
      list = list.filter((a) => a.categorySlug === 'video-music');
    } else if (activeTab === 'design_editing') {
      list = list.filter((a) => ['photo-video-editing', 'creative-professional'].includes(a.categorySlug));
    } else if (activeTab === 'google_apps') {
      list = list.filter((a) => a.categorySlug === 'google-apps');
    } else if (activeTab === 'ai_apps') {
      list = list.filter((a) => a.categorySlug === 'ai-applications');
    } else if (activeTab === 'games') {
      list = list.filter((a) => a.categorySlug === 'games-entertainment');
    } else if (activeTab === 'education') {
      list = list.filter((a) => a.categorySlug === 'education-learning');
    } else if (activeTab === 'business') {
      list = list.filter((a) => ['business-finance', 'developer-cloud'].includes(a.categorySlug));
    } else if (activeTab === 'utilities') {
      list = list.filter((a) => ['utilities-system', 'health-travel'].includes(a.categorySlug));
    }

    // Explicit Global Search / Category / OS / Pricing / Rating filters
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.developerName.toLowerCase().includes(q) ||
          a.tagline.toLowerCase().includes(q) ||
          a.categoryLabel.toLowerCase().includes(q)
      );
    }
    if (filterCategory !== 'all') {
      list = list.filter((a) => a.categorySlug === filterCategory);
    }
    if (filterOs !== 'all') {
      list = list.filter((a) => a.platformsJson.includes(filterOs));
    }
    if (filterPricing !== 'all') {
      list = list.filter((a) => a.pricingType === filterPricing);
    }
    if (filterMinRating > 0) {
      list = list.filter((a) => a.ratingAvg >= filterMinRating);
    }
    if (filterLang !== 'all') {
      list = list.filter((a) => a.languagesJson.some((l) => l.toLowerCase().includes(filterLang.toLowerCase())));
    }

    if (sortBy === 'popular') {
      list.sort((a, b) => b.viewCount - a.viewCount || b.ratingCount - a.ratingCount);
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
    } else if (sortBy === 'updated') {
      list.sort((a, b) => b.lastUpdatedDate.localeCompare(a.lastUpdatedDate));
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [
    activeApps,
    activeTab,
    searchQuery,
    filterCategory,
    filterOs,
    filterPricing,
    filterMinRating,
    filterLang,
    sortBy,
  ]);

  const renderAppCard = (app: GenvarAppItem) => {
    const isFav = favMap.has(app.id);
    const availableHere = isAppAvailableInCountry(app, countryCode);
    return (
      <div
        key={app.id}
        className="group rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-blue-500/70 transition-colors p-4 flex flex-col justify-between gap-3"
      >
        <div className="flex items-start gap-3.5">
          <AppIconTile app={app} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white truncate group-hover:text-blue-300 transition-colors">
                {app.name}
              </h3>
              <span className="text-xs font-semibold text-amber-400 tabular-nums shrink-0 inline-flex items-center gap-0.5">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                {app.ratingAvg.toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {app.developerName} · {app.categoryLabel.replace(/^[A-M]\.\s*/, '')}
            </p>
            <p className="text-xs text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
              {app.tagline}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-3">
          <span className="truncate">
            {app.platformsJson.slice(0, 3).join(' · ')}
            {app.platformsJson.length > 3 ? ` +${app.platformsJson.length - 3}` : ''}
          </span>
          <span
            className={`font-semibold tabular-nums shrink-0 ${
              app.pricingType === 'free' ? 'text-emerald-400' : 'text-blue-300'
            }`}
          >
            {formatAppPrice(app, currency)}
          </span>
        </div>

        {!availableHere && (
          <p className="text-[11px] text-amber-300">
            Catatan wilayah {countryCode}: cek ketersediaan toko lokal.
          </p>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => openAppModal(app)}
            className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Buka Detail & Tautan Resmi
          </button>
          <button
            onClick={() =>
              firebaseUser
                ? isFav
                  ? handleRemoveFavorite(app.id)
                  : handleToggleFavorite(app.id, 'Favorit Utama', 'favorite', '')
                : signInWithGoogle()
            }
            aria-label={isFav ? `Hapus ${app.name} dari favorit` : `Simpan ${app.name} ke favorit`}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isFav
                ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                : 'border-slate-700 bg-[#071224] text-slate-400 hover:text-white'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isFav ? 'fill-emerald-400' : ''}`} />
          </button>
        </div>
      </div>
    );
  };

  const tabTitles: Record<NavTabId, { title: string; desc: string }> = {
    home: {
      title: 'Beranda Direktori Aplikasi Global',
      desc: 'Temukan aplikasi Android, iPhone, Tablet, PC & Web dari pengembang resmi dunia.',
    },
    android: {
      title: 'Android Apps Center',
      desc: 'Katalog aplikasi Android lengkap dengan kompatibilitas OS, Google Play Store & panduan keamanan Google Play Protect.',
    },
    iphone: {
      title: 'iPhone, iPad & Apple App Center',
      desc: 'Aplikasi resmi iOS & iPadOS terhubung ke Apple App Store. File APK Android tidak dapat dipasang di iPhone/iPad.',
    },
    desktop: {
      title: 'PC & Desktop Apps (Windows, macOS & Linux)',
      desc: 'Perangkat lunak produktivitas, desain profesional, browser, AI, developer tools & game PC resmi.',
    },
    chat_social: {
      title: 'Chat, Komunikasi & Media Sosial (Kategori A & B)',
      desc: 'WhatsApp, Telegram, Messenger, LINE, Discord, Signal, TikTok, Instagram, X, Reddit, LinkedIn & lainnya.',
    },
    video_music: {
      title: 'Video, Streaming & Musik (Kategori C)',
      desc: 'YouTube, YouTube Music, Netflix, Disney+, Spotify, Vidio, Twitch serta integrasi GJTV HD.',
    },
    design_editing: {
      title: 'Edit Foto, Video & Desain Kreatif (Kategori D & M)',
      desc: 'CapCut, Canva, Adobe Express, Picsart, Lightroom, Photoshop, GJ STUDIO Print Pro & GENVAR Engineering.',
    },
    google_apps: {
      title: 'Ekosistem Google & Workspace (Kategori E)',
      desc: 'Google Play Store, Gmail, Chrome, Drive, Docs, Sheets, Slides, Maps, Photos, Meet, Translate & Calendar.',
    },
    ai_apps: {
      title: 'Aplikasi AI & Asisten Cerdas (Kategori F)',
      desc: 'ChatGPT, Google Gemini, Microsoft Copilot, Claude, Perplexity, serta GENVAR AI APP ASSISTANT.',
    },
    games: {
      title: 'Game & Hiburan Interaktif (Kategori I)',
      desc: 'Direktori platform game PC & seluler resmi serta akses langsung ke GENVAR GAME WORLD.',
    },
    education: {
      title: 'Pendidikan & Pembelajaran Global (Kategori G)',
      desc: 'Aplikasi kursus bahasa, literasi digital, dan perangkat belajar lintas usia.',
    },
    business: {
      title: 'Bisnis, Produktivitas & Developer (Kategori H & L)',
      desc: 'Notion, Zoom, Tokopedia, Visual Studio Code, Figma, dan perangkat kerja tim profesional.',
    },
    utilities: {
      title: 'File, Utilitas, Kesehatan & Travel (Kategori J & K)',
      desc: 'VLC Media Player, Gojek, navigasi perjalanan, dan utilitas sistem yang aman.',
    },
    search: {
      title: 'Pencarian Global & Filter Multi-Kriteria',
      desc: 'Saring aplikasi berdasarkan OS, kategori, pengembang, negara, bahasa, status gratis/berbayar & rating.',
    },
    favorites: {
      title: 'Favorit, Folder Pribadi & Wishlist',
      desc: 'Kelola aplikasi favorit, folder khusus, daftar "Ingin Dipasang" & riwayat aplikasi yang baru dibuka.',
    },
    developer: {
      title: 'Developer Center & Registrasi Aplikasi',
      desc: 'Daftarkan aplikasi resmi Anda ke direktori GENVAR APP WORLD (melewati tinjauan admin sebelum publikasi).',
    },
    personal: {
      title: 'Pusat Pribadi & Aktivitas Pengguna',
      desc: 'Ringkasan akun PT GENVAR WORLD, aplikasi terakhir dilihat, dan pintasan ekosistem terhubung.',
    },
    settings: {
      title: 'Pengaturan Wilayah, Panduan Instalasi & Panel Admin',
      desc: 'Atur negara, bahasa, konversi mata uang, pelajari panduan keamanan instalasi, serta moderasi katalog.',
    },
  };

  const favoriteFolders = useMemo(() => {
    const names = new Set(['Semua', ...favorites.map((f) => f.folderName)]);
    return Array.from(names);
  }, [favorites]);

  const recentApps = useMemo(
    () =>
      recentIds
        .map((id) => activeApps.find((a) => a.id === id))
        .filter((a): a is GenvarAppItem => Boolean(a)),
    [recentIds, activeApps]
  );

  return (
    <div className="space-y-6">
      {/* Official Module Header */}
      <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
        <div className="p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-br from-[#071224] via-[#0B1A33] to-[#0F274A]">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-blue-300 hover:text-white font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Dashboard PT GENVAR WORLD
              </button>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-semibold">PT GENVAR WORLD</span>
              <span aria-hidden="true">·</span>
              <span>POWERED BY GENVAR AI</span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 text-white flex items-center justify-center shrink-0 shadow-lg">
                <AppWindow className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
                  GENVAR APP WORLD
                </h1>
                <p className="text-xs sm:text-sm font-semibold text-emerald-300 tracking-wide">
                  ALL YOUR APPS. ONE WORLD. ONE DESTINATION.
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Pusat direktori, katalog, pencarian, informasi teknis, dan akses tautan resmi aplikasi Android, iPhone, Tablet, PC & Web dari berbagai negara.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="rounded-xl border border-slate-700 bg-[#071224]/90 px-4 py-3 text-xs space-y-1">
              <p className="text-slate-400">Statistik Katalog</p>
              <p className="text-base font-extrabold text-white tabular-nums">
                {activeApps.length} Aplikasi · {categories.length} Kategori
              </p>
              <p className="text-[11px] text-emerald-400">
                Wilayah: {countryCode} · Kurs: {currency}
              </p>
            </div>
            <button
              onClick={() => setShowMascots((v) => !v)}
              className="rounded-xl border border-blue-500/60 bg-blue-600/20 hover:bg-blue-600/30 px-4 py-3 text-xs font-bold text-blue-100 whitespace-nowrap cursor-pointer"
            >
              {showMascots ? 'Tutup Maskot 3D' : 'Tampilkan Maskot GENVA & NARA'}
            </button>
          </div>
        </div>

        {showMascots && (
          <div className="border-t border-slate-800 p-4 bg-[#071224]">
            <Mascot3DStage compact />
          </div>
        )}

        {/* Quick Global Search Bar */}
        <div className="border-t border-slate-800 px-5 py-3.5 bg-[#071224] flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab === 'developer' || activeTab === 'settings' || activeTab === 'personal') {
                  setActiveTab('search');
                }
              }}
              placeholder="Cari aplikasi dunia (contoh: WhatsApp, CapCut, Canva, ChatGPT, Google Maps, Steam)..."
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              aria-label="Pilih Negara"
              className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2.5 text-xs text-white"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label="Pilih Mata Uang"
              className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2.5 text-xs text-white"
            >
              {Object.keys(CURRENCY_RATES).map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
            <button
              onClick={() => setActiveTab('search')}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
            >
              Filter Lengkap
            </button>
          </div>
        </div>
      </section>

      {/* 18 Primary Navigation Buttons */}
      <nav aria-label="Navigasi Utama GENVAR APP WORLD" className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {NAV_BUTTONS_18.map((btn) => {
            const Icon = btn.icon;
            const active = activeTab === btn.id;
            return (
              <button
                key={btn.id}
                onClick={() => setActiveTab(btn.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-800 bg-[#071224] text-slate-300 hover:border-blue-500/50 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white">
            {tabTitles[activeTab].title}
          </h2>
          <p className="text-xs text-slate-400">{tabTitles[activeTab].desc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => onNavigateEcosystem('genvar_google_world')}
            className="rounded-lg border border-slate-700 bg-[#0B1A33] hover:border-blue-500 px-3 py-1.5 text-blue-300 cursor-pointer"
          >
            Buka GENVAR URL WORLD
          </button>
          <button
            onClick={() => onNavigateEcosystem('genvar_gaming')}
            className="rounded-lg border border-slate-700 bg-[#0B1A33] hover:border-emerald-500 px-3 py-1.5 text-emerald-300 cursor-pointer"
          >
            Buka GENVAR GAME WORLD
          </button>
        </div>
      </div>

      {/* Loading / Error State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-2xl border border-slate-800 bg-[#0B1A33] animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-5 text-sm text-rose-200 flex items-center justify-between gap-4">
          <span>{loadError}</span>
          <button
            onClick={loadBootstrap}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Muat Ulang
          </button>
        </div>
      ) : (
        <>
          {/* VIEW: HOME APP WORLD */}
          {activeTab === 'home' && (
            <div className="space-y-8">
              {/* All 13 Categories A-M Ribbon */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    13 Kategori Aplikasi Dunia (A – M)
                  </h3>
                  <button
                    onClick={() => setActiveTab('search')}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Lihat Semua Filter
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setFilterCategory(cat.slug);
                        setActiveTab('search');
                      }}
                      className="rounded-xl border border-slate-800 bg-[#0B1A33] hover:border-blue-500/60 p-3 text-left transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-bold text-white truncate">{cat.nameId}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{cat.description}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* GENVAR Picks & Official Ecosystem Apps */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Rekomendasi GENVAR & Aplikasi Resmi PT GENVAR WORLD
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeApps
                    .filter((a) => a.isGenvarPick || a.isGenvarOfficial)
                    .slice(0, 6)
                    .map(renderAppCard)}
                </div>
              </section>

              {/* Popular Worldwide */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-white">Aplikasi Paling Populer & Tren Dunia</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeApps
                    .filter((a) => a.isPopular)
                    .slice(0, 6)
                    .map(renderAppCard)}
                </div>
              </section>

              {/* Free vs Paid Split */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-emerald-300">Aplikasi Gratis Terbaik</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {activeApps
                      .filter((a) => a.pricingType === 'free')
                      .slice(0, 4)
                      .map(renderAppCard)}
                  </div>
                </div>
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-blue-300">Aplikasi Pro, Berlangganan & Premium</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {activeApps
                      .filter((a) => a.pricingType !== 'free')
                      .slice(0, 4)
                      .map(renderAppCard)}
                  </div>
                </div>
              </section>

              {/* Recently Updated */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-white">Baru Diperbarui</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {updates.slice(0, 6).map((u) => {
                    const matched = activeApps.find((a) => a.id === u.appId);
                    if (!matched) return null;
                    return (
                      <button
                        key={u.id}
                        onClick={() => openAppModal(matched)}
                        className="rounded-xl border border-slate-800 bg-[#0B1A33] hover:border-emerald-500/60 p-3.5 text-left flex items-start gap-3 cursor-pointer"
                      >
                        <AppIconTile app={matched} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {matched.name} · <span className="text-emerald-400">v{u.versionLabel}</span>
                          </p>
                          <p className="text-[11px] text-slate-400 tabular-nums">{u.releaseDate}</p>
                          <p className="text-xs text-slate-300 mt-1 line-clamp-2">{u.changelog}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Embedded GENVAR AI APP ASSISTANT */}
              <AppWorldAiPanel
                apps={activeApps}
                isAuthenticated={Boolean(firebaseUser)}
                defaultDeviceOs={defaultOs}
              />
            </div>
          )}

          {/* VIEW: GLOBAL SEARCH + CATEGORY + OS VIEWS */}
          {(activeTab === 'search' ||
            activeTab === 'android' ||
            activeTab === 'iphone' ||
            activeTab === 'desktop' ||
            activeTab === 'chat_social' ||
            activeTab === 'video_music' ||
            activeTab === 'design_editing' ||
            activeTab === 'google_apps' ||
            activeTab === 'ai_apps' ||
            activeTab === 'games' ||
            activeTab === 'education' ||
            activeTab === 'business' ||
            activeTab === 'utilities') && (
            <div className="space-y-5">
              {/* OS Specific Honest Safety Callouts */}
              {activeTab === 'android' && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-xs text-emerald-100 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Pusat Aplikasi Android — Verifikasi Google Play Protect</p>
                    <p className="text-slate-300 mt-0.5">
                      Seluruh tautan mengarah ke Google Play Store atau halaman paket Android resmi pengembang. PT GENVAR WORLD tidak memodifikasi file APK. Aktifkan Google Play Protect sebelum memasang aplikasi di luar Play Store.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'iphone' && (
                <div className="rounded-xl border border-blue-500/40 bg-blue-950/30 p-4 text-xs text-blue-100 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Apple App Store & Kompatibilitas iOS / iPadOS</p>
                    <p className="text-slate-300 mt-0.5">
                      Aplikasi iPhone dan iPad dipasang melalui Apple App Store resmi. File APK Android tidak kompatibel dan tidak dapat dijalankan pada iOS.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'ai_apps' && (
                <AppWorldAiPanel
                  apps={activeApps}
                  isAuthenticated={Boolean(firebaseUser)}
                  defaultDeviceOs={defaultOs}
                />
              )}

              {/* Filter Control Strip */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  aria-label="Filter Kategori"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="all">Semua Kategori (A–M)</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nameId}
                    </option>
                  ))}
                </select>

                <select
                  value={filterOs}
                  onChange={(e) => setFilterOs(e.target.value)}
                  aria-label="Filter Sistem Operasi"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="all">Semua OS / Perangkat</option>
                  <option value="Android">Android</option>
                  <option value="iPhone">iPhone (iOS)</option>
                  <option value="iPad">iPad (iPadOS)</option>
                  <option value="Windows">Windows PC</option>
                  <option value="macOS">macOS</option>
                  <option value="Linux">Linux</option>
                  <option value="Web">Web App / PWA</option>
                </select>

                <select
                  value={filterPricing}
                  onChange={(e) => setFilterPricing(e.target.value)}
                  aria-label="Filter Harga"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="all">Gratis & Berbayar</option>
                  <option value="free">Gratis 100%</option>
                  <option value="freemium">Gratis / Opsi Pro</option>
                  <option value="paid">Berbayar / Langganan</option>
                </select>

                <select
                  value={filterMinRating}
                  onChange={(e) => setFilterMinRating(Number(e.target.value))}
                  aria-label="Filter Rating Minimum"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value={0}>Semua Rating</option>
                  <option value={4.5}>Rating 4.5+ ★</option>
                  <option value={4.8}>Rating 4.8+ ★</option>
                </select>

                <select
                  value={filterLang}
                  onChange={(e) => setFilterLang(e.target.value)}
                  aria-label="Filter Bahasa Aplikasi"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="all">Semua Bahasa</option>
                  <option value="Indonesia">Bahasa Indonesia</option>
                  <option value="English">English</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Arabic">Arabic</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Urutkan Aplikasi"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="popular">Urut: Paling Populer</option>
                  <option value="rating">Urut: Rating Tertinggi</option>
                  <option value="updated">Urut: Terbaru Diperbarui</option>
                  <option value="name">Urut: Nama A–Z</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="tabular-nums">Menampilkan {filteredApps.length} aplikasi sesuai filter</span>
                {(searchQuery || filterCategory !== 'all' || filterOs !== 'all' || filterPricing !== 'all' || filterMinRating > 0) && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setFilterCategory('all');
                      setFilterOs('all');
                      setFilterPricing('all');
                      setFilterMinRating(0);
                      setFilterLang('all');
                    }}
                    className="text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>

              {filteredApps.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center space-y-3">
                  <p className="text-sm font-bold text-white">Tidak ditemukan aplikasi yang cocok</p>
                  <p className="text-xs text-slate-400">
                    Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh katalog.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setFilterCategory('all');
                      setFilterOs('all');
                      setFilterPricing('all');
                      setFilterMinRating(0);
                      setFilterLang('all');
                    }}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Tampilkan Semua Aplikasi
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredApps.map(renderAppCard)}
                </div>
              )}
            </div>
          )}

          {/* VIEW: FAVORITES, FOLDERS, WISHLIST & RECENTLY VIEWED */}
          {activeTab === 'favorites' && (
            <div className="space-y-6">
              {!firebaseUser ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-center space-y-3">
                  <p className="text-sm font-bold text-white">Masuk untuk Mengelola Folder & Favorit</p>
                  <p className="text-xs text-slate-400">
                    Simpan aplikasi favorit ke folder pribadi, tandai daftar "Ingin Dipasang", dan sinkronkan lintas perangkat.
                  </p>
                  <button
                    onClick={signInWithGoogle}
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Masuk dengan Akun PT GENVAR WORLD
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {favoriteFolders.map((folder) => (
                      <button
                        key={folder}
                        onClick={() => setSelectedFolder(folder)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          selectedFolder === folder
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-700 bg-[#0B1A33] text-slate-300'
                        }`}
                      >
                        {folder}
                      </button>
                    ))}
                  </div>

                  {favorites.length === 0 ? (
                    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-center space-y-2">
                      <p className="text-sm font-bold text-white">Daftar Favorit Masih Kosong</p>
                      <p className="text-xs text-slate-400">
                        Klik ikon bookmark pada kartu aplikasi mana saja untuk menyimpannya ke folder atau wishlist "Ingin Dipasang".
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {favorites
                        .filter((f) => selectedFolder === 'Semua' || f.folderName === selectedFolder)
                        .map((fav) => {
                          const app = activeApps.find((a) => a.id === fav.appId);
                          if (!app) return null;
                          return (
                            <div key={fav.id} className="space-y-1.5">
                              {renderAppCard(app)}
                              <p className="text-[11px] text-slate-400 px-1">
                                Folder: <span className="text-emerald-300">{fav.folderName}</span> · Status:{' '}
                                {fav.listStatus === 'wishlist'
                                  ? 'Ingin Dipasang'
                                  : fav.listStatus === 'installed_check'
                                  ? 'Sudah Terpasang'
                                  : 'Favorit'}
                                {fav.personalNote ? ` — "${fav.personalNote}"` : ''}
                              </p>
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {recentApps.length > 0 && (
                    <div className="space-y-3 border-t border-slate-800 pt-5">
                      <h3 className="text-sm font-bold text-white">Baru Dibuka</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {recentApps.slice(0, 6).map(renderAppCard)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* VIEW: DEVELOPER CENTER */}
          {activeTab === 'developer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmitDeveloperApp}
                className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-white">Daftarkan Aplikasi ke GENVAR APP WORLD</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Semua pengajuan pengembang melewati peninjauan Admin PT GENVAR WORLD sebelum tampil di katalog publik.
                  </p>
                </div>

                {devNotice && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                    {devNotice}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Nama Aplikasi *</label>
                    <input
                      type="text"
                      required
                      value={devAppName}
                      onChange={(e) => setDevAppName(e.target.value)}
                      placeholder="Contoh: Genvar Notes Pro"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Nama Pengembang / Perusahaan *</label>
                    <input
                      type="text"
                      required
                      value={devOrgName}
                      onChange={(e) => setDevOrgName(e.target.value)}
                      placeholder="Contoh: PT Nusantara Digital"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Kategori *</label>
                    <select
                      value={devCategorySlug}
                      onChange={(e) => setDevCategorySlug(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    >
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.nameId}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Versi & Ukuran</label>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={devVersion}
                        onChange={(e) => setDevVersion(e.target.value)}
                        placeholder="1.0.0"
                        className="rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={devSize}
                        onChange={(e) => setDevSize(e.target.value)}
                        placeholder="28 MB"
                        className="rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Model Harga</label>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <select
                        value={devPricing}
                        onChange={(e) => setDevPricing(e.target.value as typeof devPricing)}
                        className="rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white"
                      >
                        <option value="free">Gratis</option>
                        <option value="freemium">Freemium</option>
                        <option value="paid">Berbayar</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={devPricing === 'free'}
                        value={devPriceUsd}
                        onChange={(e) => setDevPriceUsd(e.target.value)}
                        placeholder="USD"
                        className="rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white disabled:opacity-50"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300">Tagline Singkat</label>
                  <input
                    type="text"
                    value={devTagline}
                    onChange={(e) => setDevTagline(e.target.value)}
                    placeholder="Ringkasan 1 kalimat keunggulan aplikasi..."
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300">Deskripsi Lengkap *</label>
                  <textarea
                    required
                    rows={3}
                    value={devDesc}
                    onChange={(e) => setDevDesc(e.target.value)}
                    placeholder="Jelaskan fungsi utama, sistem operasi yang didukung, dan keamanan aplikasi..."
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300">Platform yang Didukung</label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {['Android', 'iPhone', 'iPad', 'Windows', 'macOS', 'Linux', 'Web'].map((plat) => {
                      const active = devPlatforms.includes(plat);
                      return (
                        <button
                          key={plat}
                          type="button"
                          onClick={() =>
                            setDevPlatforms((prev) =>
                              active ? prev.filter((p) => p !== plat) : [...prev, plat]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-700 bg-[#071224] text-slate-300'
                          }`}
                        >
                          {plat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Website Resmi Pengembang *</label>
                    <input
                      type="url"
                      required
                      value={devWebsite}
                      onChange={(e) => setDevWebsite(e.target.value)}
                      placeholder="https://example.com"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Tautan Google Play Store</label>
                    <input
                      type="url"
                      value={devPlayUrl}
                      onChange={(e) => setDevPlayUrl(e.target.value)}
                      placeholder="https://play.google.com/store/apps/..."
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Tautan Apple App Store</label>
                    <input
                      type="url"
                      value={devAppStoreUrl}
                      onChange={(e) => setDevAppStoreUrl(e.target.value)}
                      placeholder="https://apps.apple.com/app/..."
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Tautan Unduh Desktop Resmi</label>
                    <input
                      type="url"
                      value={devDesktopUrl}
                      onChange={(e) => setDevDesktopUrl(e.target.value)}
                      placeholder="https://example.com/download"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Upload Ikon Aplikasi (PNG/JPG/SVG)</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleIconUpload}
                      className="mt-1 w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300">Izin & Fitur (pisahkan koma)</label>
                    <input
                      type="text"
                      value={devPermissions}
                      onChange={(e) => setDevPermissions(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={devFeatures}
                      onChange={(e) => setDevFeatures(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={devBusy}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  {devBusy ? 'Mengirim Pengajuan...' : 'Kirim Aplikasi untuk Tinjauan Resmi'}
                </button>
              </form>

              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Status Pengajuan Aplikasi Saya</h3>
                  {!firebaseUser ? (
                    <p className="text-xs text-slate-400">Masuk untuk melihat riwayat pengajuan Anda.</p>
                  ) : mySubmissions.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada pengajuan aplikasi yang dikirim.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {mySubmissions.map((s) => (
                        <div key={s.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white">{s.appName}</span>
                            <span
                              className={`font-bold ${
                                s.reviewStatus === 'approved'
                                  ? 'text-emerald-400'
                                  : s.reviewStatus === 'rejected'
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                              }`}
                            >
                              {s.reviewStatus === 'approved'
                                ? 'Disetujui'
                                : s.reviewStatus === 'rejected'
                                ? 'Ditolak'
                                : 'Menunggu Tinjauan'}
                            </span>
                          </div>
                          <p className="text-slate-400">
                            {s.developerName} · v{s.versionLabel}
                          </p>
                          {s.adminNotes && <p className="text-slate-300">Catatan Admin: {s.adminNotes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                  <h3 className="text-sm font-bold text-white">Pengembang Terverifikasi ({developers.length})</h3>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {developers.slice(0, 14).map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-xs border-b border-slate-800/70 pb-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{d.name}</p>
                          <p className="text-[11px] text-slate-400">{d.country}</p>
                        </div>
                        {d.websiteUrl && (
                          <a
                            href={d.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 shrink-0"
                            aria-label={`Website ${d.name}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: PERSONAL CENTER */}
          {activeTab === 'personal' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-emerald-400 font-semibold">Akun Terpadu PT GENVAR WORLD</p>
                  <h3 className="text-lg font-extrabold text-white">
                    {dbUser?.displayName || firebaseUser?.email || 'Tamu GENVAR APP WORLD'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Favorit Tersimpan: {favorites.length} · Pengajuan Aplikasi: {mySubmissions.length} · Negara Aktif: {countryCode} ({currency})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onNavigateEcosystem('settings')}
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka Account Center
                  </button>
                  <button
                    onClick={() => onNavigateEcosystem('website_builder')}
                    className="rounded-xl border border-slate-700 bg-[#071224] hover:border-emerald-500 px-4 py-2 text-xs font-bold text-emerald-300 cursor-pointer"
                  >
                    GENVAR Build Studio
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">Baru Dilihat & Dibuka</h3>
                {recentApps.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Belum ada riwayat aplikasi yang dibuka. Buka salah satu detail aplikasi untuk mencatat riwayat Anda.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {recentApps.map(renderAppCard)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW: SETTINGS, SAFETY GUIDE & ADMIN CENTER */}
          {activeTab === 'settings' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSettingsSubTab('prefs')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    settingsSubTab === 'prefs'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-700 bg-[#0B1A33] text-slate-300'
                  }`}
                >
                  Preferensi Wilayah & Kurs
                </button>
                <button
                  onClick={() => setSettingsSubTab('safety_guide')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    settingsSubTab === 'safety_guide'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-700 bg-[#0B1A33] text-slate-300'
                  }`}
                >
                  Panduan Instalasi & Keamanan Aplikasi
                </button>
                {canModerate && (
                  <button
                    onClick={() => setSettingsSubTab('admin')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      settingsSubTab === 'admin'
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-700 bg-[#0B1A33] text-slate-300'
                    }`}
                  >
                    Panel Admin Katalog & Moderasi ({adminSubmissions.filter((s) => s.reviewStatus === 'pending_review').length})
                  </button>
                )}
              </div>

              {settingsSubTab === 'prefs' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form
                    onSubmit={handleSavePreferences}
                    className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
                  >
                    <h3 className="text-base font-bold text-white">Pengaturan Wilayah, Bahasa, Mata Uang & Perangkat</h3>
                    {prefNotice && (
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                        {prefNotice}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-300">Negara / Wilayah Ketersediaan</label>
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
                        >
                          {COUNTRY_OPTIONS.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-300">Bahasa Tampilan</label>
                        <select
                          value={uiLang}
                          onChange={(e) => setUiLang(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
                        >
                          <option value="id">Bahasa Indonesia</option>
                          <option value="en">English (International)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-300">Mata Uang Estimasi Harga</label>
                        <select
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
                        >
                          {Object.entries(CURRENCY_RATES).map(([code, meta]) => (
                            <option key={code} value={code}>
                              {meta.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-300">Perangkat Utama Anda</label>
                        <select
                          value={defaultOs}
                          onChange={(e) => setDefaultOs(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
                        >
                          <option value="all">Semua Platform</option>
                          <option value="Android">Android</option>
                          <option value="iPhone">iPhone / iPad</option>
                          <option value="Windows">Windows PC</option>
                          <option value="macOS">macOS</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={prefBusy}
                      className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {prefBusy ? 'Menyimpan...' : 'Simpan Pengaturan'}
                    </button>
                  </form>

                  <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">Status Koneksi Sumber & API</h3>
                    <div className="space-y-2 text-xs">
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                        <p className="text-slate-400">Basis Data Katalog Utama</p>
                        <p className="font-bold text-emerald-400 mt-0.5">{integrationStatus.catalogDatabase}</p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                        <p className="text-slate-400">Sinkronisasi Live API Google Play</p>
                        <p className="font-bold text-amber-300 mt-0.5">{integrationStatus.googlePlayLiveApi}</p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                        <p className="text-slate-400">Sinkronisasi Live API Apple App Store</p>
                        <p className="font-bold text-amber-300 mt-0.5">{integrationStatus.appleAppStoreLiveApi}</p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                        <p className="text-slate-400">GENVAR AI App Assistant</p>
                        <p className="font-bold text-blue-300 mt-0.5">{integrationStatus.aiAssistantStatus}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {settingsSubTab === 'safety_guide' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                    <h3 className="text-sm font-bold text-emerald-300">1. Cara Memasang Aplikasi di Android</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Klik tombol "Buka di Google Play Store" pada detail aplikasi, periksa nama pengembang resmi, lalu tekan Install. Pastikan Google Play Protect aktif di Setelan Keamanan Android. Jika memasang paket resmi langsung dari situs pengembang (misalnya Signal atau Telegram), selalu verifikasi alamat domain HTTPS resmi.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                    <h3 className="text-sm font-bold text-blue-300">2. Cara Memasang Aplikasi di iPhone & iPad</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Aplikasi iOS resmi hanya tersedia melalui Apple App Store. Klik "Buka di Apple App Store" pada halaman aplikasi lalu konfirmasi dengan Face ID / Touch ID. Catatan penting: file APK Android tidak dapat dipasang di iPhone/iPad.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                    <h3 className="text-sm font-bold text-white">3. Cara Memasang Aplikasi di PC & Laptop</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Untuk Windows, macOS, atau Linux, gunakan tautan "Unduh Resmi Versi PC / Desktop" yang mengarah langsung ke domain pengembang asli atau toko resmi Microsoft Store / Mac App Store. Pastikan file installer memiliki tanda tangan digital penerbit (Publisher Signature).
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
                    <h3 className="text-sm font-bold text-rose-300">4. Memeriksa Keamanan & Mengenal Aplikasi Palsu</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Waspadai aplikasi tiruan yang menggunakan nama mirip, meminta izin SMS/Aksesibilitas tidak wajar, atau menjanjikan versi "MOD/Gratis Tanpa Batas" dari file APK tidak dikenal. GENVAR APP WORLD tidak pernah meminta password akun pihak ketiga Anda dan menyediakan tombol "Laporkan Masalah" pada setiap aplikasi.
                    </p>
                  </div>
                </div>
              )}

              {settingsSubTab === 'admin' && canModerate && (
                <div className="space-y-6">
                  {adminNotice && (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                      {adminNotice}
                    </div>
                  )}

                  {/* Admin Queue: Developer Submissions */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Antrean Tinjauan Pengembang ({adminSubmissions.filter((s) => s.reviewStatus === 'pending_review').length} Menunggu)
                    </h3>
                    {adminSubmissions.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada pengajuan masuk.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {adminSubmissions.map((sub) => (
                          <div key={sub.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="space-y-0.5">
                              <p className="font-bold text-white">
                                {sub.appName} — <span className="text-blue-300">{sub.developerName}</span>
                              </p>
                              <p className="text-slate-400">
                                {sub.categorySlug} · Status: <span className="font-bold text-amber-300">{sub.reviewStatus}</span> · {sub.officialWebsiteUrl}
                              </p>
                            </div>
                            {sub.reviewStatus === 'pending_review' && (
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  onClick={() => handleAdminReviewSubmission(sub.id, 'approve', 'Disetujui ke direktori GENVAR APP WORLD.')}
                                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-bold text-white cursor-pointer"
                                >
                                  Setujui & Terbitkan
                                </button>
                                <button
                                  onClick={() => handleAdminReviewSubmission(sub.id, 'reject', 'Belum memenuhi kriteria verifikasi sumber resmi.')}
                                  className="rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 font-bold text-white cursor-pointer"
                                >
                                  Tolak
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Admin Reports */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Laporan Keamanan / Aplikasi Mencurigakan ({adminReports.length})
                    </h3>
                    {adminReports.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada laporan masalah dari pengguna.</p>
                    ) : (
                      <div className="space-y-2">
                        {adminReports.map((rep) => (
                          <div key={rep.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div>
                              <p className="font-bold text-white inline-flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                                {rep.appName} ({rep.reasonCategory}) — <span className="text-emerald-300">{rep.status}</span>
                              </p>
                              <p className="text-slate-300 mt-0.5">{rep.details}</p>
                            </div>
                            {rep.status === 'open' && (
                              <div className="flex gap-2 shrink-0">
                                <button
                                  onClick={() => handleAdminResolveReport(rep.id, false)}
                                  className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                                >
                                  Tandai Selesai
                                </button>
                                {rep.appId && (
                                  <button
                                    onClick={() => handleAdminResolveReport(rep.id, true)}
                                    className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                                  >
                                    Nonaktifkan Aplikasi
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Admin Quick Add Category & App */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <form onSubmit={handleAdminCreateCategory} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                      <h3 className="text-sm font-bold text-white">Tambah Kategori Baru</h3>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          value={newCatCode}
                          onChange={(e) => setNewCatCode(e.target.value)}
                          placeholder="Kode (N)"
                          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                          placeholder="Nama Kategori"
                          className="col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={newCatDesc}
                        onChange={(e) => setNewCatDesc(e.target.value)}
                        placeholder="Deskripsi kategori..."
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                      />
                      <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                        Simpan Kategori
                      </button>
                    </form>

                    <form onSubmit={handleAdminCreateApp} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                      <h3 className="text-sm font-bold text-white">Tambah Aplikasi Langsung (Admin)</h3>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={adminAddName}
                          onChange={(e) => setAdminAddName(e.target.value)}
                          placeholder="Nama Aplikasi"
                          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={adminAddDev}
                          onChange={(e) => setAdminAddDev(e.target.value)}
                          placeholder="Pengembang"
                          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={adminAddCat}
                          onChange={(e) => setAdminAddCat(e.target.value)}
                          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        >
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.nameId}
                            </option>
                          ))}
                        </select>
                        <input
                          type="url"
                          value={adminAddWeb}
                          onChange={(e) => setAdminAddWeb(e.target.value)}
                          placeholder="Website Resmi"
                          className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={adminAddTagline}
                        onChange={(e) => setAdminAddTagline(e.target.value)}
                        placeholder="Tagline..."
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                      />
                      <textarea
                        required
                        rows={2}
                        value={adminAddDesc}
                        onChange={(e) => setAdminAddDesc(e.target.value)}
                        placeholder="Deskripsi lengkap..."
                        className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                      />
                      <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                        Terbitkan Aplikasi
                      </button>
                    </form>
                  </div>

                  {/* Admin Quick Toggle Featured / GENVAR Pick / Active */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">Kelola Rekomendasi & Status Publikasi Katalog</h3>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-800">
                      {apps.map((a) => (
                        <div key={a.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">
                              {a.name} <span className="text-slate-400 font-normal">({a.developerName})</span>
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              onClick={() => handleAdminToggleAppFlag(a, 'isGenvarPick')}
                              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                                a.isGenvarPick ? 'bg-blue-600 text-white' : 'border border-slate-700 text-slate-400'
                              }`}
                            >
                              Pilihan GENVAR
                            </button>
                            <button
                              onClick={() => handleAdminToggleAppFlag(a, 'isFeatured')}
                              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                                a.isFeatured ? 'bg-emerald-600 text-white' : 'border border-slate-700 text-slate-400'
                              }`}
                            >
                              Unggulan
                            </button>
                            <button
                              onClick={() => handleAdminToggleAppFlag(a, 'isActive')}
                              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                                a.isActive ? 'bg-slate-800 text-emerald-300' : 'bg-rose-900/60 text-rose-200'
                              }`}
                            >
                              {a.isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Full App Detail Modal */}
      {selectedApp && (
        <AppDetailModal
          app={selectedApp}
          currency={currency}
          countryCode={countryCode}
          favorite={favMap.get(selectedApp.id)}
          isAuthenticated={Boolean(firebaseUser)}
          onClose={() => setSelectedApp(null)}
          onToggleFavorite={handleToggleFavorite}
          onRemoveFavorite={handleRemoveFavorite}
          onOpenViaUrlWorld={handleOpenViaUrlWorld}
          onAppUpdated={(appId, ratingAvg, ratingCount) =>
            setApps((prev) =>
              prev.map((a) => (a.id === appId ? { ...a, ratingAvg, ratingCount } : a))
            )
          }
        />
      )}
    </div>
  );
};
