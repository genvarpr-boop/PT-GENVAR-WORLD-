import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  BadgeCheck,
  Bell,
  Bookmark,
  Bot,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  FileText,
  Film,
  FolderKanban,
  Globe,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Lock,
  Mail,
  MapPin,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  ModuleId,
  ProfileCategoryKey,
  ProfileCenterMePayload,
  UserProfileRecord,
  VerifiedBadgeCode,
} from '../../types/ecosystem.ts';
import { GenvarRobot3D } from '../auth/GenvarRobot3D.tsx';
import {
  AVATAR_FRAME_STYLES,
  BADGE_STYLE_MAP,
  BANNER_THEME_BG,
  MEMBERSHIP_TIER_DISPLAY,
  VerifiedBadgeStrip,
} from './BadgeRenderer.tsx';
import { NotificationCenterView } from './NotificationCenterView.tsx';
import { MembershipCenterView } from './MembershipCenterView.tsx';
import { SecurityCenterView } from './SecurityCenterView.tsx';

interface GenvarProfileCenterPageProps {
  onNavigateModule: (module: ModuleId) => void;
  onBackDashboard: () => void;
  initialCategory?: ProfileCategoryKey;
}

const PROFILE_CATEGORIES: Array<{
  id: ProfileCategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  supportsAddContent?: boolean;
}> = [
  { id: 'my_profile', label: 'My Profile', icon: User },
  { id: 'my_posts', label: 'My Posts', icon: FileText, supportsAddContent: true },
  { id: 'my_gallery', label: 'My Gallery', icon: ImageIcon, supportsAddContent: true },
  { id: 'my_videos', label: 'My Videos', icon: Film, supportsAddContent: true },
  { id: 'my_projects', label: 'My Projects', icon: FolderKanban, supportsAddContent: true },
  { id: 'my_creations', label: 'My Creations', icon: Palette, supportsAddContent: true },
  { id: 'my_favorites', label: 'My Favorites', icon: Heart, supportsAddContent: true },
  { id: 'my_collections', label: 'My Collections', icon: Layers, supportsAddContent: true },
  { id: 'my_followers', label: 'My Followers', icon: Users, supportsAddContent: true },
  { id: 'following', label: 'Following', icon: UserCheck, supportsAddContent: true },
  { id: 'my_friends', label: 'My Friends', icon: Users, supportsAddContent: true },
  { id: 'my_business', label: 'My Business', icon: Briefcase, supportsAddContent: true },
  { id: 'my_achievements', label: 'My Achievements', icon: Award, supportsAddContent: true },
  { id: 'my_badges', label: 'My Badges', icon: BadgeCheck },
  { id: 'my_membership', label: 'My Membership', icon: Crown },
  { id: 'my_notifications', label: 'My Notifications', icon: Bell },
  { id: 'account_security', label: 'Account Security', icon: Shield },
  { id: 'privacy_settings', label: 'Privacy Settings', icon: Lock },
  { id: 'account_history', label: 'Account History', icon: Activity },
  { id: 'account_settings', label: 'Account Settings', icon: Settings },
];

export const GenvarProfileCenterPage: React.FC<GenvarProfileCenterPageProps> = ({
  onNavigateModule,
  onBackDashboard,
  initialCategory = 'my_profile',
}) => {
  const { isAuthenticated, authFetch, refreshProfile } = useAuth();

  const [payload, setPayload] = useState<ProfileCenterMePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<ProfileCategoryKey>(initialCategory);

  // Live Preview Customization Draft
  const [draft, setDraft] = useState<Partial<UserProfileRecord> & { photoUrl?: string }>({});
  const [isCustomizing, setIsCustomizing] = useState(false);

  // Modals
  const [showBannerModal, setShowBannerModal] = useState(false);
  const [bannerMediaType, setBannerMediaType] = useState<'image' | 'video'>('image');
  const [bannerMediaUrl, setBannerMediaUrl] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerThemePick, setBannerThemePick] = useState('neon_royal_emerald');
  const [bannerPosPick, setBannerPosPick] = useState('50% 50%');

  const [showCameraModal, setShowCameraModal] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemMediaType, setItemMediaType] = useState<'text' | 'image' | 'video' | 'link'>('text');
  const [itemMediaUrl, setItemMediaUrl] = useState('');
  const [itemVisibility, setItemVisibility] = useState<'public' | 'followers' | 'private'>('public');

  const [verifyBadge, setVerifyBadge] = useState<VerifiedBadgeCode>('blue_verified');
  const [verifyFullName, setVerifyFullName] = useState('');
  const [verifySummary, setVerifySummary] = useState('');
  const [verifyProofUrl, setVerifyProofUrl] = useState('');
  const [verifyNotes, setVerifyNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProfileCenter = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/profile-center/me');
      if (res.ok) {
        const d = (await res.json()) as ProfileCenterMePayload;
        setPayload(d);
        setDraft({
          ...d.profile,
          photoUrl: d.user.photoUrl,
        });
        setVerifyFullName(d.profile.fullName || d.user.displayName);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authFetch]);

  useEffect(() => {
    loadProfileCenter();
  }, [loadProfileCenter]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = async () => {
    setError(null);
    setShowCameraModal(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setError('Tidak dapat mengakses kamera perangkat. Izinkan izin kamera pada browser.');
      setShowCameraModal(false);
    }
  };

  const captureCameraSnapshot = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const size = Math.min(v.videoWidth || 480, v.videoHeight || 480);
      const sx = ((v.videoWidth || 480) - size) / 2;
      const sy = ((v.videoHeight || 480) - size) / 2;
      ctx.drawImage(v, sx, sy, size, size, 0, 0, 480, 480);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl, avatarStyle: 'photo' }));
      setIsCustomizing(true);
    }
    stopCamera();
    setShowCameraModal(false);
  };

  const handleSaveProfileChanges = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/profile', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal menyimpan perubahan profil.');
        return;
      }
      setPayload(d);
      setDraft({ ...d.profile, photoUrl: d.user.photoUrl });
      setIsCustomizing(false);
      await refreshProfile();
      setNotice('Perubahan Profil & Kustomisasi berhasil disimpan permanen.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelCustomization = () => {
    if (payload) {
      setDraft({ ...payload.profile, photoUrl: payload.user.photoUrl });
    }
    setIsCustomizing(false);
    setNotice(null);
    setError(null);
  };

  const handleBannerUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/profile-center/banners', {
        method: 'POST',
        body: JSON.stringify({
          mediaType: bannerMediaType,
          mediaUrl: bannerMediaUrl,
          title: bannerTitle || 'Banner Resmi Profil',
          theme: bannerThemePick,
          positionCss: bannerPosPick,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal mengunggah banner.');
        return;
      }
      if (d.payload) {
        setPayload(d.payload);
        setDraft({ ...d.payload.profile, photoUrl: d.payload.user.photoUrl });
      }
      setBannerMediaUrl('');
      setBannerTitle('');
      setShowBannerModal(false);
      setNotice('Banner profil fullscreen berhasil diperbarui.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivateBanner = async (id: number) => {
    const res = await authFetch(`/api/profile-center/banners/${id}/activate`, { method: 'PATCH' });
    if (res.ok) {
      const d = await res.json();
      setPayload(d);
      setDraft({ ...d.profile, photoUrl: d.user.photoUrl });
    }
  };

  const handleDeleteBanner = async (id: number) => {
    const res = await authFetch(`/api/profile-center/banners/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const d = await res.json();
      setPayload(d);
      setDraft({ ...d.profile, photoUrl: d.user.photoUrl });
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch('/api/profile-center/items', {
        method: 'POST',
        body: JSON.stringify({
          categoryKey: activeCategory,
          title: itemTitle,
          description: itemDesc,
          mediaType: itemMediaType,
          mediaUrl: itemMediaUrl,
          visibility: itemVisibility,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal menambahkan konten.');
        return;
      }
      setItemTitle('');
      setItemDesc('');
      setItemMediaUrl('');
      setShowAddItemModal(false);
      setNotice('Konten baru berhasil ditambahkan ke profil Anda.');
      await loadProfileCenter();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = async (id: number) => {
    const res = await authFetch(`/api/profile-center/items/${id}`, { method: 'DELETE' });
    if (res.ok) await loadProfileCenter();
  };

  const handleApplyVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/verification/apply', {
        method: 'POST',
        body: JSON.stringify({
          requestedBadge: verifyBadge,
          fullName: verifyFullName,
          documentSummary: verifySummary,
          proofLinks: verifyProofUrl ? [verifyProofUrl] : [],
          notes: verifyNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal mengirim permohonan verifikasi.');
        return;
      }
      setVerifySummary('');
      setVerifyProofUrl('');
      setVerifyNotes('');
      setNotice('Permohonan Verifikasi Resmi berhasil dikirim. Status saat ini: MENUNGGU PERSETUJUAN ADMIN.');
      await loadProfileCenter();
    } finally {
      setBusy(false);
    }
  };

  const handleFileToDataUrl = (
    file: File | undefined,
    cb: (dataUrl: string) => void,
    maxMb = 2.5
  ) => {
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`Ukuran file maksimal ${maxMb} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => cb(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const currentItems = useMemo(() => {
    if (!payload?.items) return [];
    return payload.items.filter((i) => i.categoryKey === activeCategory);
  }, [payload, activeCategory]);

  const activeCategoryMeta = useMemo(
    () => PROFILE_CATEGORIES.find((c) => c.id === activeCategory) || PROFILE_CATEGORIES[0],
    [activeCategory]
  );

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] rounded-2xl border border-blue-500/40 bg-[#060C1D] p-8 flex flex-col items-center justify-center text-center gap-4">
        <div className="w-16 h-16 rounded-2xl border border-emerald-400/50 bg-[#040712] flex items-center justify-center">
          <User className="w-8 h-8 text-emerald-400" />
        </div>
        <h2 className="text-xl font-extrabold text-white">GENVAR PROFILE CENTER</h2>
        <p className="text-xs text-slate-300 max-w-md">
          Masuk terlebih dahulu melalui Portal Autentikasi 3D PT GENVAR WORLD untuk mengakses profil fullscreen, banner, lencana resmi, dan 20 kategori konten Anda.
        </p>
        <button
          type="button"
          onClick={() => onNavigateModule('auth_portal')}
          className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-6 py-3 text-xs font-extrabold text-white cursor-pointer"
        >
          Masuk via Portal Login 3D
        </button>
      </div>
    );
  }

  if (loading && !payload) {
    return (
      <div className="min-h-[60vh] rounded-2xl border border-slate-800 bg-[#060C1D] p-10 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs font-bold text-slate-300">Memuat GENVAR Profile Center...</p>
      </div>
    );
  }

  const effectiveProfile = (isCustomizing ? draft : payload?.profile) || payload?.profile;
  const effectivePhotoUrl = isCustomizing ? draft.photoUrl : payload?.user.photoUrl;
  const activeFrame =
    AVATAR_FRAME_STYLES[effectiveProfile?.avatarFrame || 'neon_royal_blue'] ||
    AVATAR_FRAME_STYLES.neon_royal_blue;
  const bannerThemeGradient =
    BANNER_THEME_BG[effectiveProfile?.bannerTheme || 'neon_royal_emerald']?.gradient ||
    BANNER_THEME_BG.neon_royal_emerald.gradient;
  const membership = payload?.membership;
  const activeBadges = (payload?.badges || []).filter((b) => b.isActive);

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060C1D] hover:border-emerald-400 px-3.5 py-2 min-h-[40px] text-xs font-bold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>User Dashboard 3D</span>
          </button>
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 hidden sm:inline">
            PT GENVAR WORLD · GENVAR PROFILE CENTER
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCustomizing && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveProfileChanges}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 min-h-[40px] text-xs font-extrabold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busy ? 'Menyimpan...' : 'SAVE CHANGES'}</span>
              </button>
              <button
                type="button"
                onClick={handleCancelCustomization}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060C1D] px-3.5 py-2 min-h-[40px] text-xs font-bold text-slate-300 cursor-pointer"
              >
                <span>CANCEL</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowBannerModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-950/60 hover:bg-blue-900/60 px-3.5 py-2 min-h-[40px] text-xs font-bold text-blue-100 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
            <span>Edit Banner</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* A + B + C + D: FULLSCREEN PROFILE HERO BANNER + LARGE CIRCULAR AVATAR + IDENTITY + VERIFIED BADGES */}
      <section className="rounded-3xl border border-blue-500/40 bg-[#060C1D] overflow-hidden shadow-2xl">
        {/* A. Fullscreen Banner */}
        <div
          className="relative h-56 sm:h-72 md:h-80 w-full overflow-hidden border-b border-slate-800"
          style={{ background: bannerThemeGradient }}
        >
          {effectiveProfile?.activeBannerUrl &&
            (effectiveProfile.activeBannerType === 'video' ? (
              <video
                src={effectiveProfile.activeBannerUrl}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
                style={{ objectPosition: effectiveProfile.bannerPosition || '50% 50%' }}
              />
            ) : (
              <img
                src={effectiveProfile.activeBannerUrl}
                alt="Profile Banner"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                style={{ objectPosition: effectiveProfile.bannerPosition || '50% 50%' }}
              />
            ))}

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(4,7,18,0.12) 0%, rgba(6,12,29,0.72) 78%, rgba(6,12,29,0.98) 100%)',
            }}
          />

          <div className="absolute top-4 right-4 flex items-center gap-2">
            {isCustomizing && (
              <span className="rounded-lg border border-emerald-400/60 bg-[#040712]/90 px-3 py-1 text-[11px] font-bold text-emerald-300">
                LIVE PREVIEW MODE
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowBannerModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#040712]/85 hover:border-emerald-400 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ganti Banner / Video</span>
            </button>
          </div>
        </div>

        {/* B. Large Circular Profile Photo Centered + Identity & Badges */}
        <div className="px-5 sm:px-8 pb-7 -mt-20 sm:-mt-24 relative z-10 flex flex-col items-center text-center">
          <div className="relative group">
            <div
              className={`w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden bg-[#040712] flex items-center justify-center ${activeFrame.borderClass}`}
            >
              {effectiveProfile?.avatarStyle === 'genvar_robot' ? (
                <GenvarRobot3D className="w-full h-full" label="GENVAR Avatar" />
              ) : effectivePhotoUrl ? (
                <img
                  src={effectivePhotoUrl}
                  alt={effectiveProfile?.fullName || 'Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-4xl font-extrabold text-white">
                  {(effectiveProfile?.fullName || payload?.user.displayName || 'G')
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
              )}
            </div>

            {/* Avatar Quick Tools */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <label className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#040712] hover:border-emerald-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer">
                <Upload className="w-3 h-3 text-emerald-400" />
                <span>Galeri</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleFileToDataUrl(e.target.files?.[0], (url) => {
                      setDraft((prev) => ({ ...prev, photoUrl: url, avatarStyle: 'photo' }));
                      setIsCustomizing(true);
                    })
                  }
                />
              </label>

              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#040712] hover:border-blue-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                <Camera className="w-3 h-3 text-blue-400" />
                <span>Kamera</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    avatarStyle: prev.avatarStyle === 'genvar_robot' ? 'photo' : 'genvar_robot',
                  }));
                  setIsCustomizing(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 cursor-pointer"
              >
                <Bot className="w-3 h-3" />
                <span>
                  {effectiveProfile?.avatarStyle === 'genvar_robot'
                    ? 'Pakai Foto'
                    : 'Robot GENVAR 3D'}
                </span>
              </button>

              {effectivePhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, photoUrl: '', avatarStyle: 'photo' }));
                    setIsCustomizing(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-700/60 bg-rose-950/40 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>

          {/* C. User Identity */}
          <div className="mt-4 max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
                {effectiveProfile?.fullName || payload?.user.displayName}
              </h1>
              {membership && (
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                    MEMBERSHIP_TIER_DISPLAY[membership.tier]?.colorClass || ''
                  }`}
                >
                  {MEMBERSHIP_TIER_DISPLAY[membership.tier]?.name}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
              <span className="text-emerald-300 font-bold">
                @{effectiveProfile?.username || 'member'}
              </span>
              <span className="text-slate-600">·</span>
              <span>User ID: #PGW-{payload?.user.id}</span>
              <span className="text-slate-600">·</span>
              <span className="text-blue-300 uppercase">{payload?.user.role}</span>
            </div>

            {/* D. Verified Badges (Admin Approved Only) */}
            <div className="flex justify-center pt-1">
              {activeBadges.length > 0 ? (
                <VerifiedBadgeStrip badges={activeBadges} />
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveCategory('my_badges')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-950/40 px-3 py-1 text-[11px] font-semibold text-blue-200 hover:border-emerald-400 cursor-pointer"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-blue-400" />
                  <span>Belum Terverifikasi · Ajukan Lencana Resmi Admin →</span>
                </button>
              )}
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">
              {effectiveProfile?.bio || 'Anggota resmi ekosistem digital PT GENVAR WORLD.'}
            </p>

            {/* Identity Metadata Row */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-blue-400" />
                {effectiveProfile?.country || 'Indonesia'}
              </span>
              {effectiveProfile?.allowCityPublic && effectiveProfile.city && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <MapPin className="w-3.5 h-3.5" />
                  {effectiveProfile.city}
                </span>
              )}
              {effectiveProfile?.publicVisibilityJson?.showEmail && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-blue-400" />
                  {payload?.user.email}
                </span>
              )}
              {effectiveProfile?.publicVisibilityJson?.showWhatsapp &&
                effectiveProfile.whatsappNumber && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    {effectiveProfile.whatsappNumber}
                  </span>
                )}
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Bergabung:{' '}
                {payload?.user.createdAt
                  ? new Date(payload.user.createdAt).toLocaleDateString('id-ID')
                  : '—'}
              </span>
              <span className="text-emerald-400 font-semibold">
                Status: {effectiveProfile?.accountStatus || 'Active'} ·{' '}
                {effectiveProfile?.activityStatus || 'Online'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main 20-Category Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Navigation: 20 Profile Categories */}
        <aside className="lg:col-span-3 rounded-2xl border border-slate-800 bg-[#060C1D] p-3 space-y-1">
          <p className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
            20 Kategori Profile Center
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
            {PROFILE_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 min-h-[42px] text-left text-xs font-bold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                      : 'text-slate-300 hover:bg-[#0B1A33] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Workspace Content */}
        <div className="lg:col-span-9 rounded-2xl border border-slate-800 bg-[#060C1D] p-5 sm:p-6 space-y-5">
          {/* Header with '+' Add Content for Content Categories */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <activeCategoryMeta.icon className="w-5 h-5 text-emerald-400" />
              <div>
                <h2 className="text-lg font-extrabold text-white">{activeCategoryMeta.label}</h2>
                <p className="text-[11px] text-slate-400">
                  PT GENVAR WORLD · {payload?.user.email}
                </p>
              </div>
            </div>

            {activeCategoryMeta.supportsAddContent && (
              <button
                type="button"
                onClick={() => setShowAddItemModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 px-4 py-2.5 min-h-[42px] text-xs font-extrabold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Konten (+)</span>
              </button>
            )}
          </div>

          {/* 1. MY PROFILE (Overview + Customization Live Preview) */}
          {activeCategory === 'my_profile' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#040712] p-3.5">
                  <p className="text-[11px] text-slate-400">Konten Profil</p>
                  <p className="text-xl font-extrabold text-white mt-1 tabular-nums">
                    {payload?.items.length || 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#040712] p-3.5">
                  <p className="text-[11px] text-slate-400">Lencana Resmi</p>
                  <p className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                    {activeBadges.length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#040712] p-3.5">
                  <p className="text-[11px] text-slate-400">Notifikasi Baru</p>
                  <p className="text-xl font-extrabold text-blue-400 mt-1 tabular-nums">
                    {(payload?.notifications || []).filter((n) => !n.isRead).length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#040712] p-3.5">
                  <p className="text-[11px] text-slate-400">Perangkat Aktif</p>
                  <p className="text-xl font-extrabold text-white mt-1 tabular-nums">
                    {(payload?.sessions || []).filter((s) => !s.isRevoked).length}
                  </p>
                </div>
              </div>

              {/* Profile Customization Center Quick Panel */}
              <div className="rounded-2xl border border-blue-500/35 bg-[#040712] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Palette className="w-4 h-4 text-emerald-400" />
                    Profile Customization Center (Live Preview)
                  </h3>
                  {isCustomizing && (
                    <span className="text-[11px] font-bold text-amber-300">
                      Perubahan belum disimpan — Klik SAVE CHANGES di atas
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      value={draft.fullName || ''}
                      onChange={(e) => {
                        setDraft((p) => ({ ...p, fullName: e.target.value }));
                        setIsCustomizing(true);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Username (@)</label>
                    <input
                      type="text"
                      value={draft.username || ''}
                      onChange={(e) => {
                        setDraft((p) => ({ ...p, username: e.target.value }));
                        setIsCustomizing(true);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Bingkai Foto Profil Eksklusif</label>
                    <select
                      value={draft.avatarFrame || 'neon_royal_blue'}
                      onChange={(e) => {
                        setDraft((p) => ({ ...p, avatarFrame: e.target.value }));
                        setIsCustomizing(true);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-white"
                    >
                      {Object.entries(AVATAR_FRAME_STYLES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Tema & Posisi Banner</label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={draft.bannerTheme || 'neon_royal_emerald'}
                        onChange={(e) => {
                          setDraft((p) => ({ ...p, bannerTheme: e.target.value }));
                          setIsCustomizing(true);
                        }}
                        className="rounded-xl border border-slate-700 bg-[#060C1D] px-2.5 py-2 text-white"
                      >
                        {Object.entries(BANNER_THEME_BG).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draft.bannerPosition || '50% 50%'}
                        onChange={(e) => {
                          setDraft((p) => ({ ...p, bannerPosition: e.target.value }));
                          setIsCustomizing(true);
                        }}
                        className="rounded-xl border border-slate-700 bg-[#060C1D] px-2.5 py-2 text-white"
                      >
                        <option value="50% 20%">Atas (20%)</option>
                        <option value="50% 50%">Tengah (50%)</option>
                        <option value="50% 80%">Bawah (80%)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Bio Singkat</label>
                  <textarea
                    rows={2}
                    value={draft.bio || ''}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, bio: e.target.value }));
                      setIsCustomizing(true);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveProfileChanges}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>SAVE CHANGES</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelCustomization}
                    className="rounded-xl border border-slate-700 bg-[#060C1D] px-4 py-2.5 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    CANCEL
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2..13: USER CONTENT CATEGORIES */}
          {activeCategoryMeta.supportsAddContent && (
            <div className="space-y-4">
              {currentItems.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-[#040712] p-8 text-center space-y-3">
                  <Bookmark className="w-9 h-9 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-300">
                    Belum ada konten di {activeCategoryMeta.label}
                  </p>
                  <p className="text-xs text-slate-400">
                    Klik tombol <strong className="text-emerald-300">Tambah Konten (+)</strong> untuk mempublikasikan karya, foto, video, proyek, bisnis, atau pencapaian Anda.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-800 bg-[#040712] overflow-hidden flex flex-col justify-between"
                    >
                      {item.mediaUrl && item.mediaType === 'image' && (
                        <img
                          src={item.mediaUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-44 object-cover border-b border-slate-800"
                        />
                      )}
                      {item.mediaUrl && item.mediaType === 'video' && (
                        <video
                          src={item.mediaUrl}
                          controls
                          className="w-full h-44 object-cover border-b border-slate-800 bg-black"
                        />
                      )}
                      <div className="p-4 space-y-2 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase text-emerald-400">
                          <span>{item.visibility}</span>
                          <span className="text-slate-500 font-mono-tabular">
                            {new Date(item.createdAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white">{item.title}</h4>
                        {item.description && (
                          <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
                        )}
                        {item.mediaType === 'link' && item.mediaUrl && (
                          <a
                            href={item.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block text-xs text-blue-400 underline break-all"
                          >
                            {item.mediaUrl}
                          </a>
                        )}
                      </div>
                      <div className="px-4 py-2.5 border-t border-slate-800 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 14. MY BADGES & VERIFICATION APPLY / STATUS / HISTORY */}
          {activeCategory === 'my_badges' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-blue-500/40 bg-[#040712] p-4 space-y-2">
                <p className="text-xs font-extrabold text-white">
                  Lencana Resmi Aktif Anda (Disetujui Administrator)
                </p>
                {activeBadges.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Anda belum memiliki lencana resmi. Ajukan verifikasi di bawah — setiap permohonan wajib ditinjau Administrator PT GENVAR WORLD.
                  </p>
                ) : (
                  <VerifiedBadgeStrip badges={activeBadges} />
                )}
              </div>

              <form
                onSubmit={handleApplyVerification}
                className="rounded-2xl border border-slate-800 bg-[#040712] p-5 space-y-4"
              >
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-blue-400" />
                  Apply Verification (Pengajuan Lencana Resmi)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Jenis Lencana Diajukan</label>
                    <select
                      value={verifyBadge}
                      onChange={(e) => setVerifyBadge(e.target.value as VerifiedBadgeCode)}
                      className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-white"
                    >
                      <option value="blue_verified">Blue Verified</option>
                      <option value="gold_premium">Gold Premium</option>
                      <option value="green_official">Green Official</option>
                      <option value="creator">Creator</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Nama Lengkap / Entitas</label>
                    <input
                      type="text"
                      required
                      value={verifyFullName}
                      onChange={(e) => setVerifyFullName(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Ringkasan Dokumen / Identitas Resmi
                  </label>
                  <input
                    type="text"
                    required
                    value={verifySummary}
                    onChange={(e) => setVerifySummary(e.target.value)}
                    placeholder="Contoh: Kreator GJTV terverifikasi / Nomor NIB Perusahaan / Portofolio Publik"
                    className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Tautan Bukti Pendukung (Opsional URL HTTPS)
                  </label>
                  <input
                    type="url"
                    value={verifyProofUrl}
                    onChange={(e) => setVerifyProofUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Catatan Tambahan</label>
                  <textarea
                    rows={2}
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#060C1D] px-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  Kirim Pengajuan Verifikasi ke Admin
                </button>
              </form>

              {/* Verification Status & History */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-white">
                  Verification Status & History ({payload?.verificationRequests.length || 0})
                </h3>
                {(payload?.verificationRequests || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada riwayat pengajuan verifikasi.</p>
                ) : (
                  (payload?.verificationRequests || []).map((vr) => (
                    <div
                      key={vr.id}
                      className="rounded-xl border border-slate-800 bg-[#040712] p-4 flex flex-wrap items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-white">
                          {BADGE_STYLE_MAP[vr.requestedBadge]?.label || vr.requestedBadge} ·{' '}
                          <span className="text-slate-300">{vr.fullName}</span>
                        </p>
                        <p className="text-slate-400">{vr.documentSummary}</p>
                        {vr.status === 'rejected' && vr.rejectionReason && (
                          <p className="text-rose-300 font-semibold">
                            Alasan Penolakan: {vr.rejectionReason}
                          </p>
                        )}
                      </div>
                      <div className="text-right font-mono-tabular text-[11px]">
                        <span
                          className={`font-extrabold uppercase ${
                            vr.status === 'approved'
                              ? 'text-emerald-400'
                              : vr.status === 'rejected'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {vr.status}
                        </span>
                        <p className="text-slate-500">
                          {new Date(vr.createdAt).toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 15. MY MEMBERSHIP */}
          {activeCategory === 'my_membership' && (
            <MembershipCenterView payload={payload} onRefresh={loadProfileCenter} embedded />
          )}

          {/* 16. MY NOTIFICATIONS */}
          {activeCategory === 'my_notifications' && (
            <NotificationCenterView payload={payload} onRefresh={loadProfileCenter} embedded />
          )}

          {/* 17. ACCOUNT SECURITY */}
          {activeCategory === 'account_security' && (
            <SecurityCenterView
              payload={payload}
              onRefresh={loadProfileCenter}
              onOpenLoginPortal={() => onNavigateModule('auth_portal')}
              embedded
            />
          )}

          {/* 18. PRIVACY SETTINGS */}
          {activeCategory === 'privacy_settings' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    label: 'Tampilkan Kota Asal di Profil Publik',
                    checked: Boolean(draft.allowCityPublic),
                    onChange: (val: boolean) =>
                      setDraft((p) => ({ ...p, allowCityPublic: val })),
                  },
                  {
                    label: 'Tampilkan Email di Profil Publik',
                    checked: Boolean(draft.publicVisibilityJson?.showEmail),
                    onChange: (val: boolean) =>
                      setDraft((p) => ({
                        ...p,
                        publicVisibilityJson: {
                          showWhatsapp: Boolean(p.publicVisibilityJson?.showWhatsapp),
                          showBio: p.publicVisibilityJson?.showBio !== false,
                          showCountry: p.publicVisibilityJson?.showCountry !== false,
                          showBadges: p.publicVisibilityJson?.showBadges !== false,
                          showEmail: val,
                        },
                      })),
                  },
                  {
                    label: 'Tampilkan Nomor WhatsApp di Profil Publik',
                    checked: Boolean(draft.publicVisibilityJson?.showWhatsapp),
                    onChange: (val: boolean) =>
                      setDraft((p) => ({
                        ...p,
                        publicVisibilityJson: {
                          showEmail: Boolean(p.publicVisibilityJson?.showEmail),
                          showBio: p.publicVisibilityJson?.showBio !== false,
                          showCountry: p.publicVisibilityJson?.showCountry !== false,
                          showBadges: p.publicVisibilityJson?.showBadges !== false,
                          showWhatsapp: val,
                        },
                      })),
                  },
                  {
                    label: 'Izinkan Pencarian Profil di Ekosistem',
                    checked: draft.privacySettingsJson?.allowSearch !== false,
                    onChange: (val: boolean) =>
                      setDraft((p) => ({
                        ...p,
                        privacySettingsJson: {
                          allowFollowers: p.privacySettingsJson?.allowFollowers !== false,
                          showActivityStatus: p.privacySettingsJson?.showActivityStatus !== false,
                          allowSearch: val,
                        },
                      })),
                  },
                  {
                    label: 'Tampilkan Status Online / Terakhir Aktif',
                    checked: draft.privacySettingsJson?.showActivityStatus !== false,
                    onChange: (val: boolean) =>
                      setDraft((p) => ({
                        ...p,
                        privacySettingsJson: {
                          allowFollowers: p.privacySettingsJson?.allowFollowers !== false,
                          allowSearch: p.privacySettingsJson?.allowSearch !== false,
                          showActivityStatus: val,
                        },
                      })),
                  },
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#040712] px-4 py-3 cursor-pointer"
                  >
                    <span className="font-semibold text-white">{opt.label}</span>
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => {
                        opt.onChange(e.target.checked);
                        setIsCustomizing(true);
                      }}
                      className="w-4 h-4 accent-emerald-400 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveProfileChanges}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Pengaturan Privasi</span>
              </button>
            </div>
          )}

          {/* 19. ACCOUNT HISTORY */}
          {activeCategory === 'account_history' && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-white">
                Riwayat Aktivitas Ekosistem ({payload?.activityLogs.length || 0})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {(payload?.activityLogs || []).map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-800 bg-[#040712] px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {a.action} <span className="text-emerald-400">· {a.targetModule}</span>
                      </p>
                      <p className="text-[11px] text-slate-400">{a.details}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono-tabular shrink-0">
                      {new Date(a.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 20. ACCOUNT SETTINGS */}
          {activeCategory === 'account_settings' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Negara</label>
                  <input
                    type="text"
                    value={draft.country || ''}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, country: e.target.value }));
                      setIsCustomizing(true);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Kota Asal</label>
                  <input
                    type="text"
                    value={draft.city || ''}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, city: e.target.value }));
                      setIsCustomizing(true);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Nomor WhatsApp</label>
                  <input
                    type="text"
                    value={draft.whatsappNumber || ''}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, whatsappNumber: e.target.value }));
                      setIsCustomizing(true);
                    }}
                    placeholder="+62812..."
                    className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Remember Session Default</label>
                  <label className="flex items-center justify-between rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 cursor-pointer">
                    <span className="text-white">Simpan sesi panjang saat login</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.rememberSessionPref)}
                      onChange={(e) => {
                        setDraft((p) => ({ ...p, rememberSessionPref: e.target.checked }));
                        setIsCustomizing(true);
                      }}
                      className="w-4 h-4 accent-emerald-400"
                    />
                  </label>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveProfileChanges}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>SAVE CHANGES</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Banner Upload / Saved Banners Switcher Modal */}
      {showBannerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-blue-500/40 bg-[#070E20] p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Fullscreen Banner Upload & Switcher
              </h3>
              <button
                type="button"
                onClick={() => setShowBannerModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBannerUpload} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBannerMediaType('image')}
                  className={`rounded-xl py-2 font-bold cursor-pointer ${
                    bannerMediaType === 'image'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-700 bg-[#040712] text-slate-300'
                  }`}
                >
                  Foto Banner
                </button>
                <button
                  type="button"
                  onClick={() => setBannerMediaType('video')}
                  className={`rounded-xl py-2 font-bold cursor-pointer ${
                    bannerMediaType === 'video'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-700 bg-[#040712] text-slate-300'
                  }`}
                >
                  Video Pendek Banner
                </button>
              </div>

              <input
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Judul Banner (mis. Workspace Neon)"
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              />

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  required
                  value={bannerMediaUrl}
                  onChange={(e) => setBannerMediaUrl(e.target.value)}
                  placeholder="Tempel URL https://... atau unggah file di samping"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                />
                <label className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3 py-2 font-bold text-emerald-200 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept={bannerMediaType === 'video' ? 'video/mp4,video/webm' : 'image/*'}
                    className="hidden"
                    onChange={(e) =>
                      handleFileToDataUrl(
                        e.target.files?.[0],
                        (data) => setBannerMediaUrl(data),
                        4.5
                      )
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bannerThemePick}
                  onChange={(e) => setBannerThemePick(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                >
                  {Object.entries(BANNER_THEME_BG).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <select
                  value={bannerPosPick}
                  onChange={(e) => setBannerPosPick(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                >
                  <option value="50% 20%">Posisi Atas</option>
                  <option value="50% 50%">Posisi Tengah</option>
                  <option value="50% 80%">Posisi Bawah</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-2.5 font-extrabold text-white cursor-pointer"
              >
                Simpan & Terapkan Banner Baru
              </button>
            </form>

            {(payload?.banners || []).length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <p className="text-xs font-bold text-slate-300">Koleksi Banner Anda</p>
                {(payload?.banners || []).map((bn) => (
                  <div
                    key={bn.id}
                    className="rounded-xl border border-slate-800 bg-[#040712] p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-white truncate">
                      {bn.title} ({bn.mediaType}) {bn.isActive ? '· AKTIF' : ''}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!bn.isActive && (
                        <button
                          type="button"
                          onClick={() => handleActivateBanner(bn.id)}
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Pakai
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(bn.id)}
                        className="rounded-lg border border-rose-700/50 px-2 py-1 text-[11px] text-rose-300 cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-[#070E20] p-5 space-y-4 text-center">
            <h3 className="text-sm font-extrabold text-white">Ambil Foto Profil dari Kamera</h3>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-square rounded-2xl object-cover bg-black border border-slate-700"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={captureCameraSnapshot}
                className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Ambil & Pasang Foto
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setShowCameraModal(false);
                }}
                className="rounded-xl border border-slate-700 bg-[#040712] px-4 py-2.5 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* '+' Add Content Modal */}
      {showAddItemModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddItem}
            className="w-full max-w-lg rounded-2xl border border-emerald-500/40 bg-[#070E20] p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Tambah Konten ke {activeCategoryMeta.label}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="Judul konten / karya / bisnis / pencapaian"
              className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-white"
            />

            <textarea
              rows={3}
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              placeholder="Deskripsi lengkap..."
              className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={itemMediaType}
                onChange={(e) => setItemMediaType(e.target.value as typeof itemMediaType)}
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              >
                <option value="text">Teks / Catatan</option>
                <option value="image">Foto / Gambar</option>
                <option value="video">Video</option>
                <option value="link">Tautan URL</option>
              </select>
              <select
                value={itemVisibility}
                onChange={(e) => setItemVisibility(e.target.value as typeof itemVisibility)}
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              >
                <option value="public">Publik</option>
                <option value="followers">Pengikut</option>
                <option value="private">Privat</option>
              </select>
            </div>

            {itemMediaType !== 'text' && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={itemMediaUrl}
                  onChange={(e) => setItemMediaUrl(e.target.value)}
                  placeholder="URL https://... atau upload file"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
                />
                {(itemMediaType === 'image' || itemMediaType === 'video') && (
                  <label className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3 py-2 font-bold text-emerald-200 cursor-pointer">
                    Upload
                    <input
                      type="file"
                      accept={itemMediaType === 'video' ? 'video/*' : 'image/*'}
                      className="hidden"
                      onChange={(e) =>
                        handleFileToDataUrl(
                          e.target.files?.[0],
                          (data) => setItemMediaUrl(data),
                          3.5
                        )
                      }
                    />
                  </label>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-3 font-extrabold text-white cursor-pointer"
            >
              Publikasikan ke Profil
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
