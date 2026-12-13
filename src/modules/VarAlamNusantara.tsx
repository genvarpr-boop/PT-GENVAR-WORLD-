import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bot,
  Calculator,
  Camera,
  CheckCircle2,
  Coins,
  Cpu,
  Film,
  Flag,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
  Play,
  Search,
  ShoppingBag,
  Sprout,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  VanCropItem,
  VanEducationGuideItem,
  VanIconKey,
  VanLanguage,
  VanMarketplaceProductItem,
  VanMediaPhotoItem,
  VanMediaVideoItem,
  VanNotificationItem,
  VanSiteSettingsItem,
  VanUserAccountItem,
} from '../types/ecosystem.ts';
import {
  VAN_COUNTRIES,
  VAN_I18N,
  VAN_LANGUAGES,
  VanIcon,
} from '../components/van/VanBrandIcons.tsx';
import { VanAgriCenter, type AgriSubTab } from '../components/van/VanAgriCenter.tsx';
import { VanVideoCenter, type VideoSubTab } from '../components/van/VanVideoCenter.tsx';
import { VanAdminAndAccount } from '../components/van/VanAdminAndAccount.tsx';

type VarTabId = 'overview' | AgriSubTab | VideoSubTab | 'account';

interface VarAlamNusantaraProps {
  onBackHome: () => void;
}

const DEFAULT_VAN_SETTINGS: VanSiteSettingsItem = {
  id: 1,
  brandName: 'VAR ALAM NUSANTARA',
  parentCompany: 'By PT GENVAR WORLD',
  tagline: 'Global Smart Agriculture, Plantation, Agribusiness & Creator Video Hub',
  primaryGreen: '#059669',
  secondaryWhite: '#FFFFFF',
  accentGold: '#D97706',
  techBlue: '#0284C7',
  logoUrl: '/src/assets/images/van_brand_crest_1795422331148.jpg',
  heroBannerUrl: '/src/assets/images/van_agritech_hero_1795422332324.jpg',
  profileImageUrl: '/src/assets/images/van_brand_crest_1795422331148.jpg',
  videoBannerUrl: '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
  customIconsJson: {},
  updatedByEmail: '',
  updatedAt: new Date().toISOString(),
};

export const VarAlamNusantara: React.FC<VarAlamNusantaraProps> = ({ onBackHome }) => {
  const { firebaseUser, isOwner, isAdmin, getToken } = useAuth();

  const [activeTab, setActiveTab] = useState<VarTabId>('overview');
  const [language, setLanguage] = useState<VanLanguage>('id');
  const [country, setCountry] = useState<string>('ID');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Dual auth: native memory-only van_sess_ token OR Firebase ID token
  const [vanToken, setVanToken] = useState<string | null>(null);
  const [firebaseToken, setFirebaseToken] = useState<string | null>(null);
  const activeToken = vanToken || firebaseToken;

  const [settings, setSettings] = useState<VanSiteSettingsItem>(DEFAULT_VAN_SETTINGS);
  const [crops, setCrops] = useState<VanCropItem[]>([]);
  const [guides, setGuides] = useState<VanEducationGuideItem[]>([]);
  const [products, setProducts] = useState<VanMarketplaceProductItem[]>([]);
  const [videos, setVideos] = useState<VanMediaVideoItem[]>([]);
  const [photos, setPhotos] = useState<VanMediaPhotoItem[]>([]);
  const [account, setAccount] = useState<VanUserAccountItem | null>(null);
  const [notifications, setNotifications] = useState<VanNotificationItem[]>([]);
  const [bootstrapIsAdmin, setBootstrapIsAdmin] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  // Content report modal
  const [reportTarget, setReportTarget] = useState<{ targetType: string; targetId: number } | null>(
    null
  );
  const [reportReason, setReportReason] = useState('Konten tidak akurat / spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    if (firebaseUser) {
      getToken()
        .then((tok) => {
          if (mounted) setFirebaseToken(tok);
        })
        .catch(() => {
          if (mounted) setFirebaseToken(null);
        });
    } else {
      setFirebaseToken(null);
    }
    return () => {
      mounted = false;
    };
  }, [firebaseUser, getToken]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const headers: Record<string, string> = {};
      if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
      const res = await fetch('/api/van/bootstrap', { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat VAR ALAM NUSANTARA');

      if (data.settings) setSettings(data.settings);
      setCrops(data.crops || []);
      setGuides(data.educationGuides || []);
      setProducts(data.products || []);
      setVideos(data.videos || []);
      setPhotos(data.photos || []);
      setAccount(data.account || null);
      setNotifications(data.notifications || []);
      setBootstrapIsAdmin(Boolean(data.isAdmin || data.isOwner));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat platform');
    } finally {
      setLoading(false);
    }
  }, [activeToken]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const effectiveIsAdmin =
    isOwner ||
    isAdmin ||
    bootstrapIsAdmin ||
    account?.accountRole === 'admin' ||
    account?.accountRole === 'owner';

  const t = VAN_I18N[language] || VAN_I18N.id;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markNotificationsRead = async () => {
    if (!activeToken || unreadCount === 0) return;
    try {
      await fetch('/api/van/notifications/read-all', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (!activeToken) {
      setReportNotice('Silakan masuk akun terlebih dahulu untuk mengirim laporan.');
      return;
    }
    try {
      const res = await fetch('/api/van/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          targetType: reportTarget.targetType,
          targetId: reportTarget.targetId,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim laporan');
      setReportNotice('Laporan telah dikirim ke tim moderasi PT GENVAR WORLD.');
      setReportDetails('');
      setTimeout(() => {
        setReportTarget(null);
        setReportNotice('');
      }, 1200);
    } catch (err) {
      setReportNotice(err instanceof Error ? err.message : 'Gagal mengirim laporan');
    }
  };

  const NAV_TABS: Array<{
    id: VarTabId;
    label: string;
    group: 'home' | 'agri' | 'media' | 'admin';
    iconKey?: VanIconKey;
    LucideIcon?: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: t.tabOverview, group: 'home', LucideIcon: LayoutGrid },
    { id: 'crops', label: t.tabCrops, group: 'agri', iconKey: 'pertanian' },
    { id: 'calculators', label: t.tabCalculators, group: 'agri', iconKey: 'kalkulator' },
    { id: 'education', label: t.tabEducation, group: 'agri', LucideIcon: GraduationCap },
    { id: 'smart_farm', label: t.tabSmartFarm, group: 'agri', iconKey: 'cctv' },
    { id: 'marketplace', label: t.tabMarketplace, group: 'agri', LucideIcon: ShoppingBag },
    { id: 'ai', label: t.tabAi, group: 'agri', LucideIcon: Bot },
    { id: 'video', label: t.tabVideo, group: 'media', iconKey: 'var_video' },
    { id: 'shorts', label: t.tabShorts, group: 'media', LucideIcon: Play },
    { id: 'photos', label: t.tabPhotos, group: 'media', iconKey: 'galeri' },
    { id: 'studio', label: t.tabStudio, group: 'media', LucideIcon: Film },
    { id: 'monetization', label: t.tabMonetization, group: 'media', LucideIcon: Coins },
    { id: 'account', label: t.tabAccount, group: 'admin', iconKey: 'profil' },
  ];

  const TWELVE_QUICK_ICONS: Array<{
    key: VanIconKey;
    title: string;
    desc: string;
    target: VarTabId;
  }> = [
    {
      key: 'var_alam_nusantara',
      title: settings.brandName,
      desc: settings.parentCompany,
      target: 'overview',
    },
    {
      key: 'pertanian',
      title: 'Pusat Pertanian',
      desc: `${crops.length} tanaman dunia`,
      target: 'crops',
    },
    {
      key: 'perkebunan',
      title: 'Perkebunan & Edukasi',
      desc: `${guides.length} modul budidaya`,
      target: 'education',
    },
    {
      key: 'buah',
      title: 'Katalog Buah Dunia',
      desc: 'Tropis & subtropis',
      target: 'crops',
    },
    {
      key: 'sayuran',
      title: 'Sayuran & Hidroponik',
      desc: '12 kategori marketplace',
      target: 'marketplace',
    },
    {
      key: 'kalkulator',
      title: '12 Kalkulator Tani',
      desc: 'Benih, pupuk, air & profit',
      target: 'calculators',
    },
    {
      key: 'cctv',
      title: 'CCTV Lahan Kebun',
      desc: 'Stream & kamera nyata',
      target: 'smart_farm',
    },
    {
      key: 'mesin_otomatis',
      title: 'Mesin Otomatis & IoT',
      desc: 'Pompa, sensor & irigasi',
      target: 'smart_farm',
    },
    {
      key: 'var_video',
      title: 'VAR VIDEO & Shorts',
      desc: `${videos.length} tayangan publik`,
      target: 'video',
    },
    {
      key: 'upload',
      title: 'VAR STUDIO & Upload',
      desc: 'Editor WebM & siaran live',
      target: 'studio',
    },
    {
      key: 'galeri',
      title: 'VAR PHOTO & Album',
      desc: `${photos.length} foto & 6 album`,
      target: 'photos',
    },
    {
      key: 'profil',
      title: 'Akun, Role & Admin',
      desc: effectiveIsAdmin ? 'Editor desain aktif' : 'Masuk / Daftar / Kreator',
      target: 'account',
    },
  ];

  const activeCountryObj = VAN_COUNTRIES.find((c) => c.code === country) || VAN_COUNTRIES[0];

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="rounded-2xl border border-slate-200 bg-[#F8FAFC] text-slate-900 overflow-hidden shadow-2xl"
    >
      {/* Top International Header */}
      <header
        className="border-b border-slate-200 px-4 sm:px-6 py-4"
        style={{ backgroundColor: settings.secondaryWhite || '#FFFFFF' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              PT GENVAR WORLD
            </button>

            <div className="flex items-center gap-3 min-w-0">
              <VanIcon
                iconKey="var_alam_nusantara"
                customUrl={
                  settings.customIconsJson?.var_alam_nusantara || settings.logoUrl
                }
                size={42}
                primaryGreen={settings.primaryGreen}
                accentGold={settings.accentGold}
                techBlue={settings.techBlue}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
                    {settings.brandName}
                  </h1>
                </div>
                <p
                  className="text-[11px] font-bold tracking-wide uppercase truncate"
                  style={{ color: settings.primaryGreen }}
                >
                  {settings.parentCompany}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-48 sm:w-64 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            {/* Country Selector */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
              <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                aria-label="Pilih Negara"
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {VAN_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.currency})
                  </option>
                ))}
              </select>
            </label>

            {/* Language Selector */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
              <Languages className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as VanLanguage)}
                aria-label="Pilih Bahasa Dunia"
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
              >
                {VAN_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu((v) => !v);
                  markNotificationsRead();
                }}
                aria-label="Notifikasi VAR ALAM NUSANTARA"
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white shadow-xl p-4 z-40 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900">
                      Notifikasi Platform ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNotifMenu(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      Belum ada notifikasi baru untuk akun Anda.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="rounded-xl bg-slate-50 p-2.5 text-xs">
                          <p className="font-bold text-slate-900">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Button */}
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: settings.primaryGreen }}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="max-w-[140px] truncate">
                {account ? account.fullName : 'Masuk / Akun'}
              </span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Bar */}
        <nav
          aria-label="Navigasi VAR ALAM NUSANTARA"
          className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const LIcon = tab.LucideIcon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/80'
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor:
                          tab.group === 'media' ? settings.techBlue : settings.primaryGreen,
                      }
                    : undefined
                }
              >
                {tab.iconKey ? (
                  <VanIcon
                    iconKey={tab.iconKey}
                    customUrl={settings.customIconsJson?.[tab.iconKey]}
                    size={16}
                    primaryGreen={isActive ? '#FFFFFF' : settings.primaryGreen}
                    accentGold={isActive ? '#FDE68A' : settings.accentGold}
                    techBlue={isActive ? '#FFFFFF' : settings.techBlue}
                  />
                ) : (
                  LIcon && <LIcon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 space-y-6">
        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
            {loadError}
          </div>
        )}

        {/* OVERVIEW HUB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Hero Banner Section */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={settings.profileImageUrl}
                      alt={settings.brandName}
                      className="w-11 h-11 rounded-full object-cover border-2 shrink-0"
                      style={{ borderColor: settings.accentGold }}
                    />
                    <div className="text-xs">
                      <p
                        className="font-bold uppercase tracking-wider"
                        style={{ color: settings.primaryGreen }}
                      >
                        {settings.parentCompany} · {activeCountryObj.name}
                      </p>
                      <p className="text-slate-500">{settings.tagline}</p>
                    </div>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
                    {settings.brandName}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                    {t.heroSubtitle}
                  </p>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setActiveTab('crops')}
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: settings.primaryGreen }}
                  >
                    <Sprout className="w-4 h-4" />
                    Pusat Pertanian & Katalog ({crops.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('video')}
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: settings.techBlue }}
                  >
                    <Video className="w-4 h-4" />
                    Buka VAR VIDEO & Studio
                  </button>
                  <button
                    onClick={() => setActiveTab('marketplace')}
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                    style={{ backgroundColor: settings.accentGold }}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Marketplace Agribisnis ({products.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('ai')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Bot className="w-4 h-4 text-emerald-700" />
                    VAR AI Pertanian
                  </button>
                </div>

                {/* Live Platform Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">Tanaman Dunia</p>
                    <p className="text-lg font-extrabold text-slate-900 font-mono-tabular">
                      {crops.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Kalkulator Tani</p>
                    <p className="text-lg font-extrabold text-emerald-700 font-mono-tabular">
                      12 Alat
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Produk Agribisnis</p>
                    <p className="text-lg font-extrabold text-amber-700 font-mono-tabular">
                      {products.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Video & Album</p>
                    <p className="text-lg font-extrabold text-sky-700 font-mono-tabular">
                      {videos.length + photos.length} Media
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 relative min-h-[260px] bg-slate-100">
                <img
                  src={settings.heroBannerUrl}
                  alt="VAR ALAM NUSANTARA Agriculture & Smart Farming Showcase"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent flex flex-col justify-end p-5 text-white">
                  <p className="text-xs uppercase tracking-wider font-bold text-amber-300">
                    Pusat Pertanian & Media Internasional
                  </p>
                  <p className="text-sm font-semibold">
                    Integrasi Lengkap: Katalog Dunia, IoT Kebun, Marketplace & Kreator Video
                  </p>
                </div>
              </div>
            </section>

            {/* 12 Interactive Custom Platform Icons Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    12 Layanan Terpadu VAR ALAM NUSANTARA
                  </h3>
                  <p className="text-xs text-slate-500">
                    Seluruh ikon, warna, dan gambar dapat disesuaikan langsung oleh Admin / Pemilik PT GENVAR WORLD.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {TWELVE_QUICK_ICONS.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setActiveTab(item.target)}
                    className="text-left bg-white rounded-2xl border border-slate-200 hover:border-emerald-500 p-4 flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <VanIcon
                      iconKey={item.key}
                      customUrl={settings.customIconsJson?.[item.key]}
                      size={36}
                      primaryGreen={settings.primaryGreen}
                      accentGold={settings.accentGold}
                      techBlue={settings.techBlue}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Dual Center Showcase: Smart Farming + VAR VIDEO Studio */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col sm:flex-row">
                <img
                  src="/src/assets/images/van_smart_farm_iot_1795422332894.jpg"
                  alt="Smart Farming IoT & CCTV Kebun"
                  className="sm:w-48 h-44 sm:h-auto object-cover shrink-0"
                />
                <div className="p-5 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-emerald-700">
                      PERTANIAN DIGITAL & OTOMASI
                    </p>
                    <h4 className="text-base font-bold text-slate-900 mt-0.5">
                      CCTV Kebun, Sensor Tanah & AI Tanaman
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Hubungkan kamera kebun (WebRTC/HLS/MJPEG/Kamera Browser), uji koneksi perangkat IoT secara jujur, hitung 12 kalkulator tani, dan konsultasi penyakit daun lewat Gemini AI.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setActiveTab('smart_farm')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Cpu className="w-3.5 h-3.5" /> Buka Smart Farm
                    </button>
                    <button
                      onClick={() => setActiveTab('calculators')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" /> 12 Kalkulator
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col sm:flex-row">
                <img
                  src={settings.videoBannerUrl}
                  alt="VAR VIDEO & VAR STUDIO Kreator"
                  className="sm:w-48 h-44 sm:h-auto object-cover shrink-0"
                />
                <div className="p-5 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-sky-700">
                      PUSAT MEDIA & KREATOR VIDEO
                    </p>
                    <h4 className="text-base font-bold text-slate-900 mt-0.5">
                      VAR VIDEO, Short Video, Album Foto & VAR STUDIO
                    </h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Tonton & unggah video edukasi, buat video pendek vertikal, kelola 6 album foto, sunting video WebM di VAR STUDIO, dan ajukan monetisasi kreator.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setActiveTab('video')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Tonton VAR VIDEO
                    </button>
                    <button
                      onClick={() => setActiveTab('studio')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Buka VAR STUDIO
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* AGRITECH SUB-MODULES */}
        {['crops', 'calculators', 'education', 'smart_farm', 'marketplace', 'ai'].includes(
          activeTab
        ) && (
          <VanAgriCenter
            activeSubTab={activeTab as AgriSubTab}
            language={language}
            country={country}
            searchQuery={searchQuery}
            token={activeToken}
            account={account}
            settings={settings}
            crops={crops}
            guides={guides}
            products={products}
            onRefreshAll={loadBootstrap}
            onReportContent={(targetType, targetId) =>
              setReportTarget({ targetType, targetId })
            }
          />
        )}

        {/* MEDIA & CREATOR SUB-MODULES */}
        {['video', 'shorts', 'photos', 'studio', 'monetization'].includes(activeTab) && (
          <VanVideoCenter
            activeSubTab={activeTab as VideoSubTab}
            token={activeToken}
            account={account}
            settings={settings}
            videos={videos}
            photos={photos}
            searchQuery={searchQuery}
            onRefreshAll={loadBootstrap}
            onReportContent={(targetType, targetId) =>
              setReportTarget({ targetType, targetId })
            }
          />
        )}

        {/* ACCOUNT & ADMIN GOVERNANCE */}
        {activeTab === 'account' && (
          <VanAdminAndAccount
            token={activeToken}
            account={account}
            settings={settings}
            isAdmin={effectiveIsAdmin}
            onAuthTokenChange={(newTok, newAcc) => {
              setVanToken(newTok);
              setAccount(newAcc);
            }}
            onSettingsUpdated={(updated) => setSettings(updated)}
            onRefreshAll={loadBootstrap}
          />
        )}

        {loading && (
          <div className="text-center py-6 text-xs text-slate-500">
            Memuat data resmi {settings.brandName}...
          </div>
        )}
      </div>

      {/* Content Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-600" />
                Laporkan Konten ({reportTarget.targetType} #{reportTarget.targetId})
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {reportNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{reportNotice}</span>
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alasan Laporan</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
                >
                  <option value="Konten tidak akurat / spam">Konten tidak akurat / spam</option>
                  <option value="Pelanggaran hak cipta media">Pelanggaran hak cipta media</option>
                  <option value="Produk palsu / penipuan">Produk palsu / penipuan</option>
                  <option value="Bahasa tidak pantas">Bahasa tidak pantas</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Detail Tambahan (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Jelaskan masalah yang Anda temukan..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Kirim Laporan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
