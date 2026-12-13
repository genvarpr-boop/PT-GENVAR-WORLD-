import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Globe,
  Heart,
  Home,
  Layers,
  Music,
  Palette,
  Pause,
  Play,
  Radio,
  Search,
  Shield,
  Sparkles,
  Star,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import {
  BUILTIN_WEDDING_LANGUAGES,
  weddingMusicEngine,
  type WeddingTranslationBundle,
} from '../lib/wedding-i18n.ts';
import {
  FloatingWeddingAtmosphere,
  InteractiveWeddingSlideViewer,
} from '../components/wedding/WeddingVisuals.tsx';
import { WeddingDecor3DStudio } from '../components/wedding/WeddingDecor3DStudio.tsx';
import { WeddingStudioAndEvents } from '../components/wedding/WeddingStudioAndEvents.tsx';
import { WeddingOrganizerAndMedia } from '../components/wedding/WeddingOrganizerAndMedia.tsx';
import { WeddingAdminCenter } from '../components/wedding/WeddingAdminCenter.tsx';
import type {
  BeautyPaymentGatewayStatus,
  WeddingBookingItem,
  WeddingDecor3DConfig,
  WeddingEventItem,
  WeddingGalleryItem,
  WeddingInvitationItem,
  WeddingLiveStreamItem,
  WeddingMessageItem,
  WeddingProfileItem,
  WeddingReviewItem,
  WeddingServiceItem,
  WeddingSettingsItem,
  WeddingTemplateItem,
  WeddingVendorItem,
} from '../types/ecosystem.ts';

interface GenvarWeddingProps {
  initialSlug?: string;
  initialGuest?: string;
  initialToken?: string;
  onBackHome: () => void;
}

type WeddingTabId =
  | 'home'
  | 'templates'
  | 'studio'
  | 'decor3d'
  | 'vendors'
  | 'media'
  | 'streaming'
  | 'business'
  | 'admin';

const HERO_BANNERS = [
  {
    id: 'slide-1',
    badge: '7-PAGE HORIZONTAL SLIDE · MUSIC INCLUDED',
    title: 'Undangan Pernikahan Digital Hidup & Berkelas Internasional',
    subtitle:
      'Geser kanan-kiri penuh animasi kelopak bunga, amplop segel lilin, countdown akad & resepsi, RSVP QR Code, dan Google Maps langsung.',
    image: '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png',
    accent: '#D4AF37',
  },
  {
    id: 'slide-2',
    badge: 'ADAT NUSANTARA & TRADISI DUNIA',
    title: 'Wayang Jawa, Pasundan Garden, Minang, Bugis hingga Royal European',
    subtitle:
      '16+ tema unggulan siap pakai dan dapat ditambah tanpa batas oleh administrator sesuai budaya Indonesia & mancanegara.',
    image: '/assets/aistudio/Screenshot_20261125-092949_1c60be6a.png',
    accent: '#1D4ED8',
  },
  {
    id: 'slide-3',
    badge: 'THREE.JS 3D PELAMINAN & WO MARKETPLACE',
    title: 'Studio Dekorasi Pelaminan 3D Interaktif & 20 Kategori Vendor WO',
    subtitle:
      'Desain panggung pelaminan 360°, pesan Wedding Organizer, Catering, MUA, Dokumentasi Drone, hingga Live Streaming GJTV HD.',
    image: '/assets/aistudio/Screenshot_20261125-092847_855f0c70.png',
    accent: '#059669',
  },
  {
    id: 'slide-4',
    badge: 'LUXURY FLORAL SEAL & PASUNDAN HERITAGE',
    title: 'YOUR LOVE, YOUR STORY, YOUR FOREVER.',
    subtitle:
      'Terintegrasi permanen di ekosistem PT GENVAR WORLD — GJTV TELEVISIÓN HD untuk pasangan, keluarga, dan bisnis wedding profesional.',
    image: '/assets/aistudio/Screenshot_20261125-093026_53304d31.png',
    accent: '#F472B6',
  },
];

interface ActiveInvitationPayload {
  invitation: WeddingInvitationItem;
  profile: WeddingProfileItem | null;
  template: WeddingTemplateItem | null;
  messages: WeddingMessageItem[];
  rsvpSummary: { totalResponses: number; attendingGuests: number };
  galleries: WeddingGalleryItem[];
  shareUrl: string;
  qrDataUrl: string;
}

export const GenvarWedding: React.FC<GenvarWeddingProps> = ({
  initialSlug,
  initialGuest = '',
  initialToken = '',
  onBackHome,
}) => {
  const { firebaseUser, authFetch, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const canAdmin = isOwner || isAdmin;

  const [activeTab, setActiveTab] = useState<WeddingTabId>('home');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Bootstrap data
  const [settings, setSettings] = useState<WeddingSettingsItem | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplateItem[]>([]);
  const [vendorCategories, setVendorCategories] = useState<Array<{ slug: string; name: string }>>([]);
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [vendors, setVendors] = useState<WeddingVendorItem[]>([]);
  const [services, setServices] = useState<WeddingServiceItem[]>([]);
  const [publicGalleries, setPublicGalleries] = useState<WeddingGalleryItem[]>([]);
  const [reviews, setReviews] = useState<WeddingReviewItem[]>([]);
  const [paymentGateways, setPaymentGateways] = useState<BeautyPaymentGatewayStatus>({
    onlineGatewayConfigured: false,
    configuredProviders: [],
    availableMethods: [],
  });

  // Personal logged-in user data
  const [myProfiles, setMyProfiles] = useState<WeddingProfileItem[]>([]);
  const [myInvitations, setMyInvitations] = useState<WeddingInvitationItem[]>([]);
  const [myEvents, setMyEvents] = useState<WeddingEventItem[]>([]);
  const [myBookings, setMyBookings] = useState<WeddingBookingItem[]>([]);
  const [myLiveStreams, setMyLiveStreams] = useState<WeddingLiveStreamItem[]>([]);

  // Active Invitation Viewer & Maps key
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug || 'raka-dinda-showcase');
  const [activeInvitationData, setActiveInvitationData] = useState<ActiveInvitationPayload | null>(null);
  const [mapsApiKey, setMapsApiKey] = useState<string>('');

  // Header controls: Search, 9+ Languages, Music, Notifications, Hero Slider
  const [globalSearch, setGlobalSearch] = useState('');
  const [templateFilter, setTemplateFilter] = useState('all');
  const [langCode, setLangCode] = useState('id');
  const [musicOn, setMusicOn] = useState(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [publicGuestOnlyMode, setPublicGuestOnlyMode] = useState<boolean>(Boolean(initialSlug));

  const allLanguages = useMemo<WeddingTranslationBundle[]>(() => {
    const custom = (settings?.customLanguagesJson || []).map((cl) => ({
      code: cl.code,
      label: cl.name,
      rtl: cl.rtl,
      strings: {
        ...BUILTIN_WEDDING_LANGUAGES[1].strings,
        ...(cl.strings || {}),
      },
    }));
    return [...BUILTIN_WEDDING_LANGUAGES, ...custom];
  }, [settings?.customLanguagesJson]);

  const currentLangBundle = useMemo(() => {
    return allLanguages.find((l) => l.code === langCode) || BUILTIN_WEDDING_LANGUAGES[0];
  }, [allLanguages, langCode]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
  };

  const loadInvitationBySlug = useCallback(async (slugToLoad: string) => {
    try {
      const res = await fetch(`/api/wedding/invitations/${encodeURIComponent(slugToLoad)}`);
      if (!res.ok) return;
      const d = await res.json();
      setActiveInvitationData({
        invitation: d.invitation,
        profile: d.profile,
        template: d.template,
        messages: d.messages || [],
        rsvpSummary: d.rsvpSummary || { totalResponses: 0, attendingGuests: 0 },
        galleries: d.galleries || [],
        shareUrl: d.shareUrl || `${window.location.origin}/?wedding=${d.invitation?.slug || slugToLoad}`,
        qrDataUrl: d.qrDataUrl || '',
      });
    } catch {
      // ignore fallback
    }
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bootRes, cfgRes] = await Promise.all([
        firebaseUser ? authFetch('/api/wedding/bootstrap') : fetch('/api/wedding/bootstrap'),
        fetch('/api/public-config'),
      ]);

      if (!bootRes.ok) {
        const err = await bootRes.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal memuat ekosistem GENVAR WEDDING');
      }

      const d = await bootRes.json();
      setSettings(d.settings || null);
      setTemplates(d.templates || []);
      setVendorCategories(d.vendorCategories || []);
      setEventTypes(d.eventTypes || []);
      setVendors(d.vendors || []);
      setServices(d.services || []);
      setPublicGalleries(d.publicGalleries || []);
      setReviews(d.reviews || []);
      if (d.paymentGateways) setPaymentGateways(d.paymentGateways);

      if (d.myData) {
        setMyProfiles(d.myData.profiles || []);
        setMyInvitations(d.myData.invitations || []);
        setMyEvents(d.myData.events || []);
        setMyBookings(d.myData.bookings || []);
        setMyLiveStreams(d.myData.liveStreams || []);
      }

      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        setMapsApiKey(cfg.mapsApiKey || '');
      }

      const targetSlug = initialSlug || d.showcaseInvitations?.[0]?.slug || 'raka-dinda-showcase';
      setActiveSlug(targetSlug);
      await loadInvitationBySlug(targetSlug);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat GENVAR WEDDING');
    } finally {
      setLoading(false);
    }
  }, [authFetch, firebaseUser, initialSlug, loadInvitationBySlug]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroIndex((i) => (i + 1) % HERO_BANNERS.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, []);

  // Stop romantic music on unmount
  useEffect(() => {
    return () => {
      weddingMusicEngine.stop();
    };
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return templates.filter((t) => {
      const catMatch =
        templateFilter === 'all' ||
        t.category.toLowerCase().includes(templateFilter.toLowerCase()) ||
        t.cultureOrigin.toLowerCase().includes(templateFilter.toLowerCase());
      const qMatch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.cultureOrigin.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [templates, templateFilter, globalSearch]);

  const filteredVendorsPreview = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return vendors.slice(0, 6);
    return vendors
      .filter(
        (v) =>
          v.businessName.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q) ||
          v.categorySlug.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [vendors, globalSearch]);

  const handleApply3DDecor = async (cfg: WeddingDecor3DConfig) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    const targetInv = myInvitations[0];
    if (!targetInv) {
      showToast('Simpan undangan di Studio terlebih dahulu agar desain 3D menempel pada undangan Anda.');
      setActiveTab('studio');
      return;
    }
    const res = await authFetch('/api/wedding/invitations', {
      method: 'POST',
      body: JSON.stringify({
        invitationId: targetInv.id,
        profileId: targetInv.profileId,
        groomName: myProfiles[0]?.groomName || targetInv.title,
        brideName: myProfiles[0]?.brideName || 'Partner',
        decor3dConfigJson: cfg,
        customColorsJson: { primary: cfg.themeColor, gold: cfg.goldAccent },
      }),
    });
    if (res.ok) {
      showToast(`Desain Pelaminan 3D (${cfg.presetName}) diterapkan ke undangan!`);
      await loadBootstrap();
    }
  };

  const handleUseTemplate = async (tpl: WeddingTemplateItem) => {
    await loadInvitationBySlug(activeSlug);
    if (activeInvitationData) {
      setActiveInvitationData((prev) =>
        prev
          ? {
              ...prev,
              template: tpl,
              invitation: { ...prev.invitation, templateSlug: tpl.slug, customColorsJson: tpl.paletteJson },
            }
          : null
      );
    }
    showToast(`Template "${tpl.name}" diterapkan ke pratinjau slide! Buka tab Buat Undangan untuk menyimpannya.`);
    setActiveTab('home');
  };

  const notifications = useMemo(() => {
    const list: Array<{ title: string; detail: string }> = [
      {
        title: `${templates.length} Template Undangan Aktif`,
        detail: 'Tema Adat Indonesia & Internasional siap pakai dengan slide horizontal dan musik romantis.',
      },
      {
        title: `${vendors.length} Vendor WO Resmi`,
        detail: 'Mencakup 20 kategori layanan dari Wedding Planner, Catering, MUA hingga Live Streaming.',
      },
    ];
    if (myBookings.length > 0) {
      list.unshift({
        title: `${myBookings.length} Booking Layanan Tercatat`,
        detail: `Status terakhir: ${myBookings[0].bookingCode} (${myBookings[0].bookingStatus})`,
      });
    }
    return list;
  }, [templates.length, vendors.length, myBookings]);

  const navTabs: Array<{ id: WeddingTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'Beranda & Live Slide', icon: Home },
    { id: 'templates', label: `Template (${templates.length})`, icon: Layers },
    { id: 'studio', label: 'Undangan, Acara & Tamu', icon: Sparkles },
    { id: 'decor3d', label: 'Decor 3D Studio', icon: Palette },
    { id: 'vendors', label: `WO & Vendor (${vendors.length})`, icon: Store },
    { id: 'media', label: 'Photo & Video Studio', icon: Camera },
    { id: 'streaming', label: 'Live Streaming GJTV', icon: Radio },
    { id: 'business', label: 'Business & Paket', icon: Briefcase },
  ];
  if (canAdmin) {
    navTabs.push({ id: 'admin', label: 'Admin Control', icon: Shield });
  }

  // Dedicated Public Guest Invitation View when ?wedding=<slug> is opened directly
  if (publicGuestOnlyMode && activeInvitationData) {
    return (
      <div dir={currentLangBundle.rtl ? 'rtl' : 'ltr'} className="space-y-5">
        <div className="rounded-2xl border border-amber-500/40 bg-[#0B1A33] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <DivisionEmblem
              divisionId="genvar_wedding"
              size={38}
              customUrl={settings?.logoUrl}
            />
            <div>
              <p className="text-xs font-extrabold text-white tracking-wide">
                {settings?.brandName || 'GENVAR WEDDING'}
              </p>
              <p className="text-[11px] text-amber-300">
                PT GENVAR WORLD · Undangan Digital Resmi
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={langCode}
              onChange={(e) => setLangCode(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            >
              {allLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => setPublicGuestOnlyMode(false)}
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Jelajahi Platform GENVAR WEDDING
            </button>
          </div>
        </div>

        <InteractiveWeddingSlideViewer
          invitation={activeInvitationData.invitation}
          profile={activeInvitationData.profile}
          template={activeInvitationData.template}
          messages={activeInvitationData.messages}
          galleries={activeInvitationData.galleries}
          rsvpSummary={activeInvitationData.rsvpSummary}
          shareUrl={activeInvitationData.shareUrl}
          qrDataUrl={activeInvitationData.qrDataUrl}
          mapsApiKey={mapsApiKey}
          langBundle={currentLangBundle}
          guestNamePrefill={initialGuest}
          inviteTokenPrefill={initialToken}
          onMessageAdded={(m) =>
            setActiveInvitationData((prev) =>
              prev ? { ...prev, messages: [m, ...prev.messages] } : prev
            )
          }
          onRsvpSubmitted={() => loadInvitationBySlug(activeSlug)}
        />
      </div>
    );
  }

  return (
    <div dir={currentLangBundle.rtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Top Module Identity Bar */}
      <header className="rounded-3xl border border-amber-500/35 bg-gradient-to-r from-[#071224] via-[#0B1A33] to-[#0A1F44] p-4 sm:p-5 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackHome}
              className="p-2 rounded-xl border border-slate-700 bg-slate-900/80 text-slate-300 hover:text-white cursor-pointer shrink-0"
              title="Kembali ke Dashboard PT GENVAR WORLD"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <DivisionEmblem
              divisionId="genvar_wedding"
              size={44}
              customUrl={settings?.logoUrl}
              className="shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold font-display tracking-wide text-white truncate">
                  {settings?.brandName || 'GENVAR WEDDING'}
                </h1>
                <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  PT GENVAR WORLD
                </span>
              </div>
              <p className="text-[11px] font-semibold text-amber-300 tracking-wider uppercase truncate">
                {currentLangBundle.strings.slogan}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Global Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari tema adat, vendor, kota..."
                className="w-44 sm:w-56 rounded-xl border border-slate-700 bg-[#071224] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-400"
              />
            </div>

            {/* 9+ International Language Switcher */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white">
              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <select
                value={langCode}
                onChange={(e) => setLangCode(e.target.value)}
                aria-label="Pilih Bahasa GENVAR WEDDING"
                className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
              >
                {allLanguages.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#0B1A33] text-white">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Romantic Music Toggle */}
            <button
              onClick={() => {
                const playing = weddingMusicEngine.toggle();
                setMusicOn(playing);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                musicOn
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#071224] text-slate-200 border-slate-700 hover:border-amber-400'
              }`}
            >
              {musicOn ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <Music className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {musicOn ? currentLangBundle.strings.musicPlaying : 'Musik'}
              </span>
            </button>

            {/* Notification Drawer Trigger */}
            <div className="relative">
              <button
                onClick={() => setShowNotifDrawer((v) => !v)}
                className="p-2 rounded-xl border border-slate-700 bg-[#071224] text-slate-200 hover:border-amber-400 cursor-pointer relative"
                aria-label="Notifikasi Wedding"
              >
                <Bell className="w-4 h-4 text-amber-300" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-[9px] font-extrabold text-white flex items-center justify-center">
                  {notifications.length}
                </span>
              </button>
              {showNotifDrawer && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 shadow-2xl z-40 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Pusat Notifikasi Wedding</span>
                    <button onClick={() => setShowNotifDrawer(false)} className="text-slate-400 hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {notifications.map((n, idx) => (
                    <div key={idx} className="rounded-xl bg-[#071224] border border-slate-800 p-2.5">
                      <p className="font-bold text-amber-300">{n.title}</p>
                      <p className="text-[11px] text-slate-300 mt-0.5">{n.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-Navigation Pills */}
        <nav className="flex gap-1.5 overflow-x-auto pb-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-amber-500 text-white border-amber-400 shadow-lg'
                    : 'bg-[#071224]/80 text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {toastMsg && (
        <div className="rounded-2xl border border-emerald-500/50 bg-emerald-950/80 px-4 py-2.5 text-xs font-semibold text-emerald-200 flex items-center justify-between">
          <span>{toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="text-emerald-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-800 bg-[#0B1A33] p-12 text-center space-y-3">
          <Heart className="w-8 h-8 text-amber-400 mx-auto animate-pulse" />
          <p className="text-sm font-bold text-white">Memuat Ekosistem GENVAR WEDDING...</p>
          <p className="text-xs text-slate-400">Menyiapkan tema adat, studio 3D, dan vendor resmi PT GENVAR WORLD</p>
        </div>
      ) : (
        <>
          {/* TAB 1: BERANDA & LIVE SLIDE SHOWCASE */}
          {activeTab === 'home' && (
            <div className="space-y-8">
              {/* Hero Carousel Banner with Living Motion */}
              <section className="relative rounded-3xl border border-amber-500/40 bg-[#071224] overflow-hidden shadow-2xl">
                <FloatingWeddingAtmosphere enabled={settings?.floatingPetalsEnabled !== false} />
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={HERO_BANNERS[heroIndex].id}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -18 }}
                        transition={{ duration: 0.35 }}
                        className="space-y-3"
                      >
                        <span className="inline-block rounded-full border border-amber-400/60 bg-amber-500/15 px-3 py-1 text-[10px] font-extrabold tracking-widest text-amber-300">
                          {HERO_BANNERS[heroIndex].badge}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-extrabold font-display text-white leading-tight">
                          {HERO_BANNERS[heroIndex].title}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                          {HERO_BANNERS[heroIndex].subtitle}
                        </p>
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setActiveTab('studio')}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        {currentLangBundle.strings.createInvitation}
                      </button>
                      <button
                        onClick={() => setActiveTab('vendors')}
                        className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 shadow-lg cursor-pointer"
                      >
                        <Store className="w-4 h-4" />
                        {currentLangBundle.strings.bookService}
                      </button>
                      <button
                        onClick={() => setActiveTab('decor3d')}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-950/60 hover:bg-emerald-900/60 px-4 py-2.5 text-xs font-bold text-emerald-200 cursor-pointer"
                      >
                        <Palette className="w-4 h-4" />
                        Studio Pelaminan 3D
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => setHeroIndex((i) => (i - 1 + HERO_BANNERS.length) % HERO_BANNERS.length)}
                        className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Slide sebelumnya"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      {HERO_BANNERS.map((b, idx) => (
                        <button
                          key={b.id}
                          onClick={() => setHeroIndex(idx)}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            heroIndex === idx ? 'w-7 bg-amber-400' : 'w-2 bg-slate-600'
                          }`}
                          aria-label={`Banner ${idx + 1}`}
                        />
                      ))}
                      <button
                        onClick={() => setHeroIndex((i) => (i + 1) % HERO_BANNERS.length)}
                        className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Slide berikutnya"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative min-h-[260px] bg-slate-950">
                    <img
                      src={HERO_BANNERS[heroIndex].image}
                      alt={HERO_BANNERS[heroIndex].title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071224] via-transparent to-transparent" />
                  </div>
                </div>
              </section>

              {/* Quick Ecosystem Shortcut Cards */}
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    tab: 'templates' as WeddingTabId,
                    title: `${templates.length} Tema Adat & Dunia`,
                    sub: 'Jawa, Sunda, Minang, Bali, Arab, Eropa & Kustom',
                    color: 'from-blue-700 to-blue-900',
                    icon: Layers,
                  },
                  {
                    tab: 'studio' as WeddingTabId,
                    title: '9 Acara & QR Tamu',
                    sub: 'Lamaran, Siraman, Akad, Resepsi & Anggaran',
                    color: 'from-emerald-700 to-teal-900',
                    icon: Users,
                  },
                  {
                    tab: 'decor3d' as WeddingTabId,
                    title: 'Decor 3D Three.js',
                    sub: 'Kustom panggung, lampu, bunga & simpan PNG',
                    color: 'from-amber-600 to-yellow-800',
                    icon: Palette,
                  },
                  {
                    tab: 'streaming' as WeddingTabId,
                    title: 'Live GJTV & Chat',
                    sub: 'Siaran langsung keluarga & obrolan real-time',
                    color: 'from-pink-600 to-rose-800',
                    icon: Radio,
                  },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.tab}
                      onClick={() => setActiveTab(c.tab)}
                      className={`rounded-2xl bg-gradient-to-br ${c.color} p-4 text-left border border-white/15 hover:scale-[1.01] transition-transform cursor-pointer`}
                    >
                      <Icon className="w-5 h-5 text-white mb-2" />
                      <p className="text-xs sm:text-sm font-extrabold text-white">{c.title}</p>
                      <p className="text-[11px] text-white/80 mt-0.5 line-clamp-2">{c.sub}</p>
                    </button>
                  );
                })}
              </section>

              {/* Interactive Live 7-Page Left-Right Slide Showcase Invitation */}
              {activeInvitationData && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold font-display text-white flex items-center gap-2">
                        <Heart className="w-5 h-5 text-pink-400" />
                        Pratinjau Langsung Undangan Digital Slide Kanan-Kiri
                      </h3>
                      <p className="text-xs text-slate-300">
                        Coba langsung pembukaan segel amplop, hitung mundur, Google Maps, RSVP + QR, Buku Tamu & Amplop Digital.
                      </p>
                    </div>
                    {myInvitations.length > 0 && (
                      <select
                        value={activeSlug}
                        onChange={(e) => {
                          setActiveSlug(e.target.value);
                          loadInvitationBySlug(e.target.value);
                        }}
                        className="rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                      >
                        <option value="raka-dinda-showcase">Showcase Template: Raka & Dinda</option>
                        {myInvitations.map((inv) => (
                          <option key={inv.id} value={inv.slug}>
                            Undangan Saya: {inv.title}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <InteractiveWeddingSlideViewer
                    invitation={activeInvitationData.invitation}
                    profile={activeInvitationData.profile}
                    template={activeInvitationData.template}
                    messages={activeInvitationData.messages}
                    galleries={activeInvitationData.galleries}
                    rsvpSummary={activeInvitationData.rsvpSummary}
                    shareUrl={activeInvitationData.shareUrl}
                    qrDataUrl={activeInvitationData.qrDataUrl}
                    mapsApiKey={mapsApiKey}
                    langBundle={currentLangBundle}
                    guestNamePrefill={initialGuest}
                    inviteTokenPrefill={initialToken}
                    onMessageAdded={(m) =>
                      setActiveInvitationData((prev) =>
                        prev ? { ...prev, messages: [m, ...prev.messages] } : prev
                      )
                    }
                    onRsvpSubmitted={() => loadInvitationBySlug(activeSlug)}
                  />
                </section>
              )}

              {/* Popular Templates Horizontal Gallery */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      Tema Undangan Populer ({templates.length} Koleksi Adat & Dunia)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Geser horizontal atau buka galeri penuh untuk memilih tema pernikahan impian Anda.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('templates')}
                    className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 cursor-pointer"
                  >
                    Lihat Semua ({templates.length})
                  </button>
                </div>

                <div className="flex gap-4 overflow-x-auto pb-2">
                  {filteredTemplates.slice(0, 8).map((tpl) => (
                    <div
                      key={tpl.id}
                      className="w-64 shrink-0 rounded-2xl border border-slate-700 bg-[#0B1A33] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <img
                          src={tpl.previewImageUrl}
                          alt={tpl.name}
                          className="w-full h-36 object-cover"
                        />
                        <div className="p-3.5 space-y-1">
                          <span className="text-[10px] font-bold uppercase text-amber-300">
                            {tpl.cultureOrigin}
                          </span>
                          <h4 className="text-xs font-extrabold text-white truncate">{tpl.name}</h4>
                          <p className="text-[11px] text-slate-400 line-clamp-2">{tpl.tagline}</p>
                        </div>
                      </div>
                      <div className="p-3.5 pt-0 flex gap-2">
                        <button
                          onClick={() => handleUseTemplate(tpl)}
                          className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-500 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Pratinjau Slide
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Featured Wedding Organizers */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-white">
                    Vendor & Wedding Organizer Pilihan ({vendors.length} Partner)
                  </h3>
                  <button
                    onClick={() => setActiveTab('vendors')}
                    className="rounded-xl border border-blue-400/50 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-300 cursor-pointer"
                  >
                    Buka 20 Kategori WO
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredVendorsPreview.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 flex items-center gap-3.5"
                    >
                      <img
                        src={v.coverImageUrl}
                        alt={v.businessName}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-amber-500/40"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-amber-300 font-bold uppercase truncate">
                            {v.categorySlug.replace(/_/g, ' ')}
                          </span>
                          <span className="text-amber-400 font-bold inline-flex items-center gap-0.5 shrink-0">
                            <Star className="w-3 h-3 fill-amber-400" /> {v.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="text-xs font-extrabold text-white truncate mt-0.5">
                          {v.businessName}
                        </p>
                        <p className="text-[11px] text-emerald-400 font-bold tabular-nums">
                          Rp {v.priceStartIdr.toLocaleString('id-ID')} · {v.city}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: FULL TEMPLATE DESIGN CENTER (16+ TEMPLATES) */}
          {activeTab === 'templates' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    Template Design Center ({filteredTemplates.length} Tema Adat Indonesia & Internasional)
                  </h2>
                  <p className="text-xs text-slate-300">
                    Pilih desain undangan hidup kanan-kiri lengkap dengan animasi kelopak, musik romantis & palet warna kustom.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'Adat Nusantara', 'Internasional', 'Modern', 'Floral', 'Luxury'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setTemplateFilter(cat)}
                      className={`rounded-xl px-3 py-1.5 text-[11px] font-bold border cursor-pointer ${
                        templateFilter === cat
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#0B1A33] text-slate-300 border-slate-700'
                      }`}
                    >
                      {cat === 'all' ? 'Semua Tema' : cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-2xl border border-slate-700 bg-[#0B1A33] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44">
                        <img
                          src={tpl.previewImageUrl}
                          alt={tpl.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-full bg-[#071224]/90 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {tpl.cultureOrigin}
                        </span>
                      </div>
                      <div className="p-4 space-y-2">
                        <h3 className="text-sm font-extrabold text-white">{tpl.name}</h3>
                        <p className="text-[11px] text-slate-300 line-clamp-2">{tpl.description || tpl.tagline}</p>
                        <div className="flex items-center gap-1.5 pt-1">
                          {[tpl.paletteJson.primary, tpl.paletteJson.gold, tpl.paletteJson.accent].map((hex, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 rounded-full border border-white/30"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                          <span className="text-[10px] text-slate-400 ml-auto font-mono">
                            {tpl.priceIdr === 0 ? 'GRATIS' : `Rp ${tpl.priceIdr.toLocaleString('id-ID')}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 pt-0 flex gap-2">
                      <button
                        onClick={() => handleUseTemplate(tpl)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Pratinjau & Pakai
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: STUDIO INVITATION, 9 EVENT TYPES & PRIVATE GUEST QR */}
          {activeTab === 'studio' && (
            <WeddingStudioAndEvents
              templates={templates}
              eventTypes={eventTypes}
              myProfiles={myProfiles}
              myInvitations={myInvitations}
              myEvents={myEvents}
              mapsApiKey={mapsApiKey}
              onRefresh={loadBootstrap}
              onPreviewInvitation={async (slug) => {
                setActiveSlug(slug);
                await loadInvitationBySlug(slug);
                setActiveTab('home');
              }}
            />
          )}

          {/* TAB 4: THREE.JS WEDDING DECOR 3D STUDIO */}
          {activeTab === 'decor3d' && (
            <WeddingDecor3DStudio
              initialConfig={activeInvitationData?.invitation.decor3dConfigJson}
              onApplyToInvitation={handleApply3DDecor}
            />
          )}

          {/* TAB 5-8: WO & VENDOR MARKETPLACE, PHOTO STUDIO, LIVE STREAMING, BUSINESS */}
          {(activeTab === 'vendors' ||
            activeTab === 'media' ||
            activeTab === 'streaming' ||
            activeTab === 'business') && (
            <WeddingOrganizerAndMedia
              activeSection={activeTab}
              vendorCategories={vendorCategories}
              vendors={vendors}
              services={services}
              galleries={publicGalleries}
              reviews={reviews}
              myBookings={myBookings}
              myLiveStreams={myLiveStreams}
              paymentGateways={paymentGateways}
              onRefresh={loadBootstrap}
            />
          )}

          {/* TAB 9: SUPER ADMIN CONTROL CENTER */}
          {activeTab === 'admin' && canAdmin && (
            <WeddingAdminCenter
              settings={settings}
              templates={templates}
              onRefresh={loadBootstrap}
            />
          )}
        </>
      )}
    </div>
  );
};
