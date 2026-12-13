import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Bot,
  Crown,
  Home,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Palette,
  Phone,
  RefreshCw,
  Settings,
  ShieldCheck,
  Tv,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ModuleId, ProfileCenterMePayload } from '../../types/ecosystem.ts';
import { GenvarRobot3D } from '../auth/GenvarRobot3D.tsx';
import {
  AVATAR_FRAME_STYLES,
  MEMBERSHIP_TIER_DISPLAY,
  VerifiedBadgeStrip,
} from './BadgeRenderer.tsx';

interface UserDashboardPageProps {
  onNavigateModule: (module: ModuleId) => void;
}

const Tilt3DCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        setTilt({ rx: -ny * 8, ry: nx * 8 });
      }}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: 'transform 160ms ease-out',
      }}
      className={className}
    >
      {children}
    </div>
  );
};

export const UserDashboardPage: React.FC<UserDashboardPageProps> = ({
  onNavigateModule,
}) => {
  const { isAuthenticated, isOwner, isAdmin, dbUser, authFetch } = useAuth();
  const [payload, setPayload] = useState<ProfileCenterMePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/profile-center/me');
      if (res.ok) {
        setPayload((await res.json()) as ProfileCenterMePayload);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authFetch]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] rounded-3xl border border-blue-500/40 bg-[#060C1D] p-8 flex flex-col items-center justify-center text-center gap-4">
        <div className="w-28 h-28 rounded-2xl overflow-hidden border border-emerald-400/50 bg-[#040712]">
          <GenvarRobot3D className="w-full h-full" label="GENVAR Guard" />
        </div>
        <h2 className="text-2xl font-extrabold text-white">
          PT GENVAR WORLD — 3D USER DASHBOARD
        </h2>
        <p className="text-xs text-slate-300 max-w-md leading-relaxed">
          Masuk melalui Portal Autentikasi 3D untuk mengakses User Dashboard pribadi, Profile Center, Keanggotaan Premium, Notifikasi, dan Keamanan Akun Anda.
        </p>
        <button
          type="button"
          onClick={() => onNavigateModule('auth_portal')}
          className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-6 py-3 min-h-[44px] text-xs font-extrabold text-white cursor-pointer"
        >
          Buka Portal Login 3D
        </button>
      </div>
    );
  }

  const profile = payload?.profile;
  const user = payload?.user || dbUser;
  const badges = (payload?.badges || []).filter((b) => b.isActive);
  const membership = payload?.membership;
  const notifications = payload?.notifications || [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activityLogs = payload?.activityLogs || [];
  const frameClass =
    AVATAR_FRAME_STYLES[profile?.avatarFrame || 'neon_royal_blue']?.borderClass ||
    AVATAR_FRAME_STYLES.neon_royal_blue.borderClass;

  const ECOSYSTEM_SHORTCUTS: Array<{
    id: ModuleId;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    { id: 'home', label: 'HOME', subtitle: 'Beranda Utama Ekosistem', icon: Home, accent: 'text-blue-400' },
    { id: 'profile_center', label: 'PROFILE', subtitle: '20 Kategori & Banner 3D', icon: User, accent: 'text-emerald-400' },
    { id: 'genvar_ai', label: 'GENVAR AI', subtitle: 'Asisten Kecerdasan Global', icon: Bot, accent: 'text-cyan-400' },
    { id: 'television', label: 'GJTV', subtitle: 'Siaran Televisi & Berita HD', icon: Tv, accent: 'text-blue-300' },
    { id: 'genvar_communication', label: 'GENVAR CHAT', subtitle: 'Pusat Komunikasi Internal', icon: MessageCircle, accent: 'text-emerald-300' },
    { id: 'genvar_connect', label: 'GENVAR CONNECT', subtitle: 'WhatsApp & Koneksi Resmi', icon: Phone, accent: 'text-green-400' },
    { id: 'design_center', label: 'GJ STUDIO', subtitle: 'Creative & Print Pro', icon: Palette, accent: 'text-indigo-400' },
    { id: 'notification_center', label: 'NOTIFICATIONS', subtitle: `${unreadCount} Pesan Belum Dibaca`, icon: Bell, accent: 'text-amber-300' },
    { id: 'security_center', label: 'SECURITY', subtitle: '2FA, Sesi & Kata Sandi', icon: Lock, accent: 'text-rose-400' },
    { id: 'membership_center', label: 'MEMBERSHIP', subtitle: MEMBERSHIP_TIER_DISPLAY[membership?.tier || 'FREE_MEMBER']?.name || 'FREE MEMBER', icon: Crown, accent: 'text-amber-400' },
    { id: 'settings', label: 'SETTINGS', subtitle: 'Preferensi Bahasa & PWA', icon: Settings, accent: 'text-slate-300' },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* 3D Welcome Back Hero Banner */}
      <Tilt3DCard className="rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-[#06122B] via-[#060C1D] to-[#041E1C] p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-5">
            <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden bg-[#040712] shrink-0 ${frameClass}`}>
              {profile?.avatarStyle === 'genvar_robot' ? (
                <GenvarRobot3D className="w-full h-full" label="Avatar" />
              ) : user?.photoUrl ? (
                <img
                  src={user.photoUrl}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-2xl font-extrabold text-white">
                  {(user?.displayName || 'G').slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-400">
                WELCOME BACK · PT GENVAR WORLD USER DASHBOARD 3D
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white truncate">
                {profile?.fullName || user?.displayName || 'Anggota PT GENVAR WORLD'}
              </h1>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                <span className="font-mono text-emerald-300">@{profile?.username || 'user'}</span>
                <span className="text-slate-600">·</span>
                <span className="uppercase font-bold text-blue-300">{user?.role}</span>
                {membership && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300 font-bold">
                      {MEMBERSHIP_TIER_DISPLAY[membership.tier]?.name}
                    </span>
                  </>
                )}
              </div>
              {badges.length > 0 && (
                <div className="pt-1">
                  <VerifiedBadgeStrip badges={badges} />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateModule('profile_center')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2.5 min-h-[44px] text-xs font-extrabold text-white cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>Buka Profile Center</span>
            </button>
            {(isOwner || isAdmin) && (
              <button
                type="button"
                onClick={() => onNavigateModule('admin_auth')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-4 py-2.5 min-h-[44px] text-xs font-bold text-emerald-200 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Control</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="p-2.5 rounded-xl border border-slate-700 bg-[#040712] text-slate-300 hover:text-white cursor-pointer"
              title="Segarkan Dashboard"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </Tilt3DCard>

      {/* Account Summary 3D KPI Row + GENVAR 3D Robot Guard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Tilt3DCard className="rounded-2xl border border-blue-500/35 bg-[#060C1D] p-4 flex flex-col justify-between">
          <p className="text-[11px] font-bold uppercase text-slate-400">Account Summary</p>
          <p className="text-xl font-extrabold text-emerald-400 mt-1">
            {profile?.accountStatus || 'Active'}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            2FA: {payload?.securitySummary.twoFactorEnabled ? 'Aktif Terproteksi' : 'Disarankan Aktifkan'}
          </p>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl border border-emerald-500/35 bg-[#060C1D] p-4 flex flex-col justify-between">
          <p className="text-[11px] font-bold uppercase text-slate-400">Lencana & Keanggotaan</p>
          <p className="text-xl font-extrabold text-white mt-1 tabular-nums">
            {badges.length} Badge
          </p>
          <p className="text-[11px] text-blue-300 mt-1">
            {MEMBERSHIP_TIER_DISPLAY[membership?.tier || 'FREE_MEMBER']?.name}
          </p>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl border border-blue-500/35 bg-[#060C1D] p-4 flex flex-col justify-between">
          <p className="text-[11px] font-bold uppercase text-slate-400">Notifikasi Masuk</p>
          <p className="text-xl font-extrabold text-amber-300 mt-1 tabular-nums">
            {unreadCount} Baru
          </p>
          <button
            type="button"
            onClick={() => onNavigateModule('notification_center')}
            className="text-left text-[11px] font-bold text-emerald-300 hover:underline mt-1 cursor-pointer"
          >
            Buka Pusat Notifikasi →
          </button>
        </Tilt3DCard>

        <Tilt3DCard className="rounded-2xl border border-emerald-500/40 bg-[#060C1D] p-3 flex items-center gap-3">
          <div className="w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-[#040712] border border-blue-500/40">
            <GenvarRobot3D className="w-full h-full" label="GENVAR AI" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase text-emerald-400">SENTINEL 3D</p>
            <p className="text-xs font-extrabold text-white">Sesi Aman Terjaga</p>
            <button
              type="button"
              onClick={() => onNavigateModule('security_center')}
              className="text-[11px] text-blue-300 hover:underline cursor-pointer"
            >
              Kelola Keamanan →
            </button>
          </div>
        </Tilt3DCard>
      </div>

      {/* Ecosystem Direct Navigation Grid (3D Interactive Cards) */}
      <div className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
          <LayoutDashboard className="w-4 h-4 text-emerald-400" />
          Navigasi Langsung Ekosistem PT GENVAR WORLD
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {ECOSYSTEM_SHORTCUTS.map((sc) => {
            const Icon = sc.icon;
            return (
              <Tilt3DCard key={sc.id}>
                <button
                  type="button"
                  onClick={() => onNavigateModule(sc.id)}
                  className="w-full h-full rounded-2xl border border-slate-800 hover:border-emerald-400/60 bg-[#060C1D] p-4 text-left flex flex-col justify-between gap-2 min-h-[104px] cursor-pointer transition-colors"
                >
                  <Icon className={`w-5 h-5 ${sc.accent}`} />
                  <div>
                    <p className="text-xs font-extrabold text-white">{sc.label}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{sc.subtitle}</p>
                  </div>
                </button>
              </Tilt3DCard>
            );
          })}
        </div>
      </div>

      {/* Latest Notifications + Latest Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              Notifikasi Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigateModule('notification_center')}
              className="text-xs font-bold text-blue-300 hover:underline cursor-pointer"
            >
              Lihat Semua →
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada notifikasi.</p>
          ) : (
            <div className="space-y-2">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-slate-800 bg-[#040712] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{n.title}</span>
                    <span className="text-[10px] text-emerald-400 uppercase shrink-0">
                      {n.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" />
              Aktivitas Akun Terakhir
            </h3>
            <button
              type="button"
              onClick={() => onNavigateModule('profile_center')}
              className="text-xs font-bold text-emerald-300 hover:underline cursor-pointer"
            >
              Riwayat Lengkap →
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada catatan aktivitas.</p>
          ) : (
            <div className="space-y-2">
              {activityLogs.slice(0, 5).map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-800 bg-[#040712] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{a.action}</p>
                    <p className="text-[11px] text-slate-400 truncate">{a.details || a.targetModule}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono-tabular shrink-0">
                    {new Date(a.createdAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
