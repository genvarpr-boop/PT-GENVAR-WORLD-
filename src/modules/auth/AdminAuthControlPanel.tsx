import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  Bell,
  CheckCircle2,
  Crown,
  ImagePlus,
  KeyRound,
  Lock,
  Palette,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { DivisionEmblem } from '../../components/BrandLogos.tsx';
import { MEGA_ROLE_LABELS } from '../../components/mega/mega-types.ts';
import type {
  AuthAdminOverviewPayload,
  AuthPortalSettingsItem,
  AuthPortalThemePreset,
  MembershipTierCode,
  NotificationCategoryKey,
  ProfileCenterAdminOverviewPayload,
  VerifiedBadgeCode,
} from '../../types/ecosystem.ts';
import { AdminLogoModal } from './AdminLogoModal.tsx';

interface AdminAuthControlPanelProps {
  onBackHome: () => void;
  onOpenLoginPortal: () => void;
}

const ASSIGNABLE_ROLES = [
  'super_admin',
  'direktur',
  'admin_genvar_world',
  'admin_gjtv',
  'admin_modul',
  'manager',
  'staff',
  'moderator',
  'editor',
  'member',
  'user',
];

const BADGE_OPTIONS: Array<{ code: VerifiedBadgeCode; label: string }> = [
  { code: 'blue_verified', label: 'Blue Verified' },
  { code: 'gold_premium', label: 'Gold Premium' },
  { code: 'green_official', label: 'Green Official' },
  { code: 'creator', label: 'Creator' },
  { code: 'business', label: 'Business' },
  { code: 'admin', label: 'Admin' },
];

const TIER_OPTIONS: MembershipTierCode[] = [
  'FREE_MEMBER',
  'GENVAR_MEMBER',
  'GENVAR_PREMIUM',
  'GENVAR_VIP',
  'GENVAR_BUSINESS',
  'GENVAR_CREATOR',
];

export const AdminAuthControlPanel: React.FC<AdminAuthControlPanelProps> = ({
  onBackHome,
  onOpenLoginPortal,
}) => {
  const { isOwner, isAdmin, authFetch } = useAuth();
  const { setAuthPortalLogoUrl } = useSiteConfig();

  const [overview, setOverview] = useState<AuthAdminOverviewPayload | null>(null);
  const [profileAdmin, setProfileAdmin] = useState<ProfileCenterAdminOverviewPayload | null>(null);
  const [draftSettings, setDraftSettings] = useState<AuthPortalSettingsItem | null>(null);
  const [activeTab, setActiveTab] = useState<
    'verifications' | 'badges' | 'memberships' | 'broadcast' | 'moderation' | 'methods' | 'appearance' | 'users' | 'logs'
  >('verifications');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [logFilter, setLogFilter] = useState<'all' | 'success' | 'failed' | 'locked'>('all');
  const [showLogoModal, setShowLogoModal] = useState(false);

  // Admin Verification Rejection Reason map
  const [rejectionReasons, setRejectionReasons] = useState<Record<number, string>>({});

  // Grant/Revoke Official Badge form
  const [badgeTargetUserId, setBadgeTargetUserId] = useState('');
  const [badgeCodePick, setBadgeCodePick] = useState<VerifiedBadgeCode>('blue_verified');
  const [badgeNote, setBadgeNote] = useState('Diverifikasi resmi oleh Admin PT GENVAR WORLD');

  // Broadcast notification form
  const [bcTarget, setBcTarget] = useState<'all' | string>('all');
  const [bcCategory, setBcCategory] = useState<NotificationCategoryKey>('system');
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');

  // Manage user banner
  const [bannerUserId, setBannerUserId] = useState('');
  const [bannerUrlInput, setBannerUrlInput] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [authRes, profRes] = await Promise.all([
        authFetch('/api/auth-portal/admin/overview'),
        authFetch('/api/profile-center/admin/overview'),
      ]);
      const d = await authRes.json();
      if (!authRes.ok) {
        setError(d?.error || 'Gagal memuat dashboard autentikasi admin.');
        return;
      }
      setOverview(d);
      setDraftSettings(d.settings);
      if (d.settings?.customLogoUrl !== undefined) {
        setAuthPortalLogoUrl(d.settings.customLogoUrl);
      }
      if (profRes.ok) {
        const pd = (await profRes.json()) as ProfileCenterAdminOverviewPayload;
        setProfileAdmin(pd);
      }
    } catch {
      setError('Gagal terhubung ke server dashboard autentikasi.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, setAuthPortalLogoUrl]);

  useEffect(() => {
    if (isOwner || isAdmin) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [isOwner, isAdmin, loadOverview]);

  if (!isOwner && !isAdmin) {
    return (
      <div className="rounded-2xl border border-rose-800 bg-[#0B1A33] p-8 text-center space-y-4">
        <Lock className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Akses Dibatasi (Owner / Admin)</h2>
        <p className="text-xs text-slate-300 max-w-md mx-auto">
          Halaman kontrol sistem login, verifikasi lencana, logo portal, dan audit keamanan hanya dapat diakses oleh Administrator resmi PT GENVAR WORLD.
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Kembali ke Dashboard
        </button>
      </div>
    );
  }

  const handleSaveSettings = async () => {
    if (!draftSettings) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/auth-portal/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(draftSettings),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal menyimpan pengaturan.');
        return;
      }
      setNotice('Pengaturan autentikasi, metode login, & tampilan 3D berhasil disimpan.');
      await loadOverview();
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId: number, role: string) => {
    setNotice(null);
    setError(null);
    const res = await authFetch(`/api/auth-portal/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || 'Gagal memperbarui role pengguna.');
      return;
    }
    setNotice('Role akun berhasil diperbarui.');
    await loadOverview();
  };

  const handleVerificationDecision = async (id: number, decision: 'approved' | 'rejected') => {
    setError(null);
    setNotice(null);
    const reason = rejectionReasons[id] || '';
    if (decision === 'rejected' && !reason.trim()) {
      setError('Isi alasan penolakan (Rejection Reason) terlebih dahulu sebelum menolak verifikasi.');
      return;
    }
    const res = await authFetch(`/api/profile-center/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, rejectionReason: reason }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || 'Gagal memproses keputusan verifikasi.');
      return;
    }
    setNotice(
      decision === 'approved'
        ? 'Pengajuan verifikasi DISETUJUI dan lencana resmi telah diaktifkan.'
        : 'Pengajuan verifikasi DITOLAK dengan alasan tercatat.'
    );
    await loadOverview();
  };

  const handleBadgeAction = async (action: 'grant' | 'revoke', targetId?: number, code?: VerifiedBadgeCode) => {
    setError(null);
    setNotice(null);
    const uid = targetId ?? Number(badgeTargetUserId);
    const bCode = code ?? badgeCodePick;
    if (!uid || uid <= 0) {
      setError('Pilih atau masukkan ID Pengguna yang valid.');
      return;
    }
    const res = await authFetch('/api/profile-center/admin/badges', {
      method: 'POST',
      body: JSON.stringify({
        userId: uid,
        badgeCode: bCode,
        action,
        note: badgeNote,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || 'Gagal memproses badge.');
      return;
    }
    setNotice(action === 'grant' ? 'Lencana resmi berhasil disematkan!' : 'Lencana resmi dicabut.');
    await loadOverview();
  };

  const handleAdminMembershipUpdate = async (
    userId: number,
    tier: MembershipTierCode,
    paymentVerified: boolean,
    paymentReference: string
  ) => {
    setError(null);
    setNotice(null);
    const res = await authFetch(`/api/profile-center/admin/users/${userId}/membership`, {
      method: 'PATCH',
      body: JSON.stringify({ tier, paymentVerified, paymentReference }),
    });
    if (!res.ok) {
      setError('Gagal memperbarui membership pengguna.');
      return;
    }
    setNotice('Status membership & verifikasi pembayaran berhasil diperbarui.');
    await loadOverview();
  };

  const handleAdminBannerSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = Number(bannerUserId);
    if (!uid) {
      setError('Masukkan User ID target.');
      return;
    }
    const res = await authFetch(`/api/profile-center/admin/users/${uid}/banner`, {
      method: 'PUT',
      body: JSON.stringify({ mediaUrl: bannerUrlInput }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || 'Gagal mengubah banner pengguna.');
      return;
    }
    setBannerUrlInput('');
    setNotice(`Banner profil untuk User #${uid} berhasil diperbarui.`);
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await authFetch('/api/profile-center/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        targetUserId: bcTarget === 'all' ? 'all' : Number(bcTarget),
        category: bcCategory,
        title: bcTitle,
        message: bcMessage,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || 'Gagal mengirim siaran notifikasi.');
      return;
    }
    setBcTitle('');
    setBcMessage('');
    setNotice(`Notifikasi resmi terkirim ke ${d.sentCount} akun.`);
  };

  const handleReportStatus = async (id: number, status: 'resolved' | 'dismissed') => {
    await authFetch(`/api/profile-center/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice(`Laporan #${id} ditandai ${status}.`);
    await loadOverview();
  };

  const handleRecoveryStatus = async (id: number, status: 'in_review' | 'approved' | 'rejected') => {
    await authFetch(`/api/profile-center/admin/recovery/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice(`Permintaan pemulihan/hapus #${id} diperbarui menjadi ${status}.`);
    await loadOverview();
  };

  const filteredUsers = (overview?.users || []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const filteredLogs = (overview?.recentLogs || []).filter((l) => {
    if (logFilter !== 'all' && l.status !== logFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="rounded-2xl border border-emerald-500/40 bg-[#060C1D] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="p-2 rounded-xl border border-slate-700 bg-[#040712] text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              PT GENVAR WORLD · ADMIN CONTROL CENTER
            </p>
            <h1 className="text-lg font-extrabold text-white">
              Pusat Kendali Admin: Verifikasi, Lencana, Membership, Notifikasi & Auth 3D
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenLoginPortal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 hover:bg-emerald-900/50 px-3.5 py-2 text-xs font-bold text-emerald-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Buka Halaman Login 3D</span>
          </button>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Combined KPI Metrics */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Total Akun</p>
            <p className="text-2xl font-extrabold text-white mt-1 tabular-nums">
              {overview.stats.totalUsers}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Antrean Verifikasi</p>
            <p className="text-2xl font-extrabold text-amber-300 mt-1 tabular-nums">
              {profileAdmin?.stats.pendingVerifications || 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Lencana Aktif</p>
            <p className="text-2xl font-extrabold text-blue-400 mt-1 tabular-nums">
              {profileAdmin?.stats.approvedBadgesCount || 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Login Sukses</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums">
              {overview.stats.totalSuccessLogins}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Gagal / Terkunci</p>
            <p className="text-2xl font-extrabold text-rose-400 mt-1 tabular-nums">
              {overview.stats.totalFailedLogins}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060C1D] p-4">
            <p className="text-[11px] font-semibold text-slate-400">Laporan & Pemulihan</p>
            <p className="text-2xl font-extrabold text-cyan-300 mt-1 tabular-nums">
              {(profileAdmin?.stats.openReportsCount || 0) +
                (profileAdmin?.stats.pendingRecoveryCount || 0)}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {(
          [
            { id: 'verifications', label: 'Antrean Verifikasi', icon: BadgeCheck },
            { id: 'badges', label: 'Kelola Badge Resmi', icon: ShieldCheck },
            { id: 'memberships', label: 'Membership & Banner', icon: Crown },
            { id: 'broadcast', label: 'Kirim Notifikasi', icon: Bell },
            { id: 'moderation', label: 'Laporan & Pemulihan', icon: ShieldAlert },
            { id: 'methods', label: '6 Metode Login', icon: Sliders },
            { id: 'appearance', label: 'Tema 3D, Audio & Logo', icon: Palette },
            { id: 'users', label: 'Pengguna & Role', icon: Users },
            { id: 'logs', label: 'Riwayat Login', icon: Activity },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                  : 'border border-slate-800 bg-[#060C1D] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VERIFICATION APPROVAL QUEUE */}
      {activeTab === 'verifications' && (
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-white">
            Pemeriksaan Pengajuan Lencana Verified ({profileAdmin?.verificationQueue.length || 0})
          </h3>
          {(profileAdmin?.verificationQueue || []).length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada pengajuan verifikasi pengguna.</p>
          ) : (
            <div className="space-y-3">
              {(profileAdmin?.verificationQueue || []).map((vr) => (
                <div
                  key={vr.id}
                  className="rounded-xl border border-slate-800 bg-[#040712] p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-white">
                        {vr.fullName} ({vr.userEmail}) ·{' '}
                        <span className="text-emerald-300 uppercase">{vr.requestedBadge}</span>
                      </p>
                      <p className="text-slate-300 mt-1">{vr.documentSummary}</p>
                      {vr.notes && <p className="text-slate-400 mt-0.5">Catatan: {vr.notes}</p>}
                    </div>
                    <span
                      className={`font-bold uppercase text-[11px] ${
                        vr.status === 'approved'
                          ? 'text-emerald-400'
                          : vr.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {vr.status}
                    </span>
                  </div>

                  {vr.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                      <input
                        type="text"
                        value={rejectionReasons[vr.id] || ''}
                        onChange={(e) =>
                          setRejectionReasons((prev) => ({ ...prev, [vr.id]: e.target.value }))
                        }
                        placeholder="Isi Rejection Reason jika ditolak..."
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#060C1D] px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleVerificationDecision(vr.id, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerificationDecision(vr.id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-600/60 bg-rose-950/60 hover:bg-rose-900/60 px-3 py-1.5 font-bold text-rose-200 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GRANT / REVOKE OFFICIAL BADGES */}
      {activeTab === 'badges' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-4 text-xs">
            <h3 className="text-sm font-extrabold text-white">
              Sematkan atau Cabut Lencana Resmi Secara Langsung
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={badgeTargetUserId}
                onChange={(e) => setBadgeTargetUserId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              >
                <option value="">-- Pilih Akun Pengguna --</option>
                {(overview?.users || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} · {u.displayName} ({u.email})
                  </option>
                ))}
              </select>

              <select
                value={badgeCodePick}
                onChange={(e) => setBadgeCodePick(e.target.value as VerifiedBadgeCode)}
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              >
                {BADGE_OPTIONS.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={badgeNote}
                onChange={(e) => setBadgeNote(e.target.value)}
                placeholder="Catatan Admin"
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleBadgeAction('grant')}
                className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 font-extrabold text-white cursor-pointer"
              >
                Berikan Lencana Resmi
              </button>
              <button
                type="button"
                onClick={() => handleBadgeAction('revoke')}
                className="rounded-xl border border-rose-700/60 bg-rose-950/40 px-4 py-2 font-bold text-rose-200 cursor-pointer"
              >
                Cabut Lencana
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-white">
              Daftar Seluruh Lencana Resmi Pengguna ({profileAdmin?.allBadges.length || 0})
            </h3>
            {(profileAdmin?.allBadges || []).map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-800 bg-[#040712] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold text-white">{b.userDisplayName}</span>{' '}
                  <span className="text-slate-400">({b.userEmail})</span> ·{' '}
                  <span className="text-emerald-300 font-bold">{b.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={b.isActive ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
                    {b.isActive ? 'AKTIF' : 'DICABUT'}
                  </span>
                  {b.isActive && (
                    <button
                      type="button"
                      onClick={() => handleBadgeAction('revoke', b.userId, b.badgeCode)}
                      className="rounded-lg border border-rose-700/60 px-2.5 py-1 text-[11px] text-rose-300 cursor-pointer"
                    >
                      Cabut
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MEMBERSHIPS & USER BANNERS */}
      {activeTab === 'memberships' && (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white">
              Verifikasi Pembayaran & Paket Membership ({profileAdmin?.memberships.length || 0})
            </h3>
            {(profileAdmin?.memberships || []).map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-800 bg-[#040712] p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-white">
                    #{m.userId} · {m.userDisplayName} ({m.userEmail})
                  </p>
                  <p className="text-slate-400 font-mono">
                    Ref: {m.paymentReference || '—'} · Pembayaran:{' '}
                    <strong className={m.paymentVerified ? 'text-emerald-400' : 'text-amber-300'}>
                      {m.paymentVerified ? 'TERVERIFIKASI' : 'BELUM TERVERIFIKASI'}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={m.tier}
                    onChange={(e) =>
                      handleAdminMembershipUpdate(
                        m.userId,
                        e.target.value as MembershipTierCode,
                        m.paymentVerified,
                        m.paymentReference
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-[#060C1D] px-2.5 py-1.5 text-white"
                  >
                    {TIER_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      handleAdminMembershipUpdate(
                        m.userId,
                        m.tier,
                        !m.paymentVerified,
                        m.paymentReference
                      )
                    }
                    className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                      m.paymentVerified
                        ? 'border border-rose-600/50 bg-rose-950/50 text-rose-200'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {m.paymentVerified ? 'Batalkan Verifikasi Bayar' : 'Verifikasi Pembayaran'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAdminBannerSave}
            className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-white">
              Kelola Banner Profil Pengguna (Admin Override)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={bannerUserId}
                onChange={(e) => setBannerUserId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              >
                <option value="">-- Pilih Pengguna --</option>
                {(overview?.users || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} · {u.displayName}
                  </option>
                ))}
              </select>
              <input
                type="url"
                required
                value={bannerUrlInput}
                onChange={(e) => setBannerUrlInput(e.target.value)}
                placeholder="URL Gambar Banner https://..."
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
            >
              Terapkan Banner Pengguna
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: BROADCAST NOTIFICATIONS */}
      {activeTab === 'broadcast' && (
        <form
          onSubmit={handleSendBroadcast}
          className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-400" />
            Kirim Notifikasi Resmi ke Pengguna
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={bcTarget}
              onChange={(e) => setBcTarget(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
            >
              <option value="all">Semua Pengguna Terdaftar</option>
              {(overview?.users || []).map((u) => (
                <option key={u.id} value={String(u.id)}>
                  #{u.id} · {u.displayName} ({u.email})
                </option>
              ))}
            </select>
            <select
              value={bcCategory}
              onChange={(e) => setBcCategory(e.target.value as NotificationCategoryKey)}
              className="rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-white"
            >
              <option value="system">System Updates</option>
              <option value="account">Account</option>
              <option value="security">Security</option>
              <option value="verification">Profile Verification</option>
              <option value="genvar_ai">GENVAR AI</option>
              <option value="gjtv">GJTV</option>
              <option value="genvar_chat">GENVAR CHAT</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={bcTitle}
            onChange={(e) => setBcTitle(e.target.value)}
            placeholder="Judul Notifikasi"
            className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-white"
          />
          <textarea
            rows={3}
            required
            value={bcMessage}
            onChange={(e) => setBcMessage(e.target.value)}
            placeholder="Isi pesan resmi dari Admin PT GENVAR WORLD..."
            className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 font-extrabold text-white cursor-pointer"
          >
            Kirim Notifikasi Sekarang
          </button>
        </form>
      )}

      {/* TAB 5: REPORTS & ACCOUNT RECOVERY */}
      {activeTab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white">
              Laporan Pengguna ({profileAdmin?.reports.length || 0})
            </h3>
            {(profileAdmin?.reports || []).length === 0 ? (
              <p className="text-slate-400">Belum ada laporan masuk.</p>
            ) : (
              (profileAdmin?.reports || []).map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-800 bg-[#040712] p-3.5 space-y-2">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">{r.reason}</span>
                    <span className="text-amber-300 uppercase">{r.status}</span>
                  </div>
                  <p className="text-slate-400">{r.details}</p>
                  {r.status === 'open' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleReportStatus(r.id, 'resolved')}
                        className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
                      >
                        Selesaikan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportStatus(r.id, 'dismissed')}
                        className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300 cursor-pointer"
                      >
                        Abaikan
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white">
              Pemulihan & Permintaan Hapus Akun ({profileAdmin?.recoveryRequests.length || 0})
            </h3>
            {(profileAdmin?.recoveryRequests || []).length === 0 ? (
              <p className="text-slate-400">Belum ada permohonan pemulihan atau penghapusan akun.</p>
            ) : (
              (profileAdmin?.recoveryRequests || []).map((rr) => (
                <div key={rr.id} className="rounded-xl border border-slate-800 bg-[#040712] p-3.5 space-y-2">
                  <div className="flex justify-between">
                    <span className="font-bold text-white uppercase">
                      {rr.requestType} · {rr.email}
                    </span>
                    <span className="text-emerald-300 uppercase">{rr.status}</span>
                  </div>
                  <p className="text-slate-400">{rr.reason}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRecoveryStatus(rr.id, 'approved')}
                      className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecoveryStatus(rr.id, 'rejected')}
                      className="rounded-lg border border-rose-700/60 px-3 py-1 text-rose-300 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 6: 6 LOGIN METHODS & SECURITY */}
      {activeTab === 'methods' && draftSettings && (
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(
              [
                { field: 'enableGoogle', label: 'Google / Gmail OAuth' },
                { field: 'enableWhatsapp', label: 'WhatsApp Business API OTP' },
                { field: 'enablePhoneSms', label: 'Nomor Telepon (SMS OTP)' },
                { field: 'enableFacebook', label: 'Facebook Meta OAuth' },
                { field: 'enableInstagram', label: 'Instagram Official OAuth' },
                { field: 'enableTiktok', label: 'TikTok Login Kit OAuth v2' },
                { field: 'enableQrLogin', label: 'QR Code Login Otomatis' },
              ] as const
            ).map((item) => (
              <label
                key={item.field}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#040712] px-4 py-3 text-xs cursor-pointer"
              >
                <span className="font-semibold text-white">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draftSettings[item.field])}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, [item.field]: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-400 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                Batas Gagal OTP (Brute Force)
              </label>
              <input
                type="number"
                min={3}
                max={10}
                value={draftSettings.otpMaxAttempts}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    otpMaxAttempts: Number(e.target.value) || 5,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                Durasi Kunci OTP (Menit)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={draftSettings.otpLockoutMinutes}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    otpLockoutMinutes: Number(e.target.value) || 15,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                Masa Sesi Portal (Menit)
              </label>
              <input
                type="number"
                min={5}
                max={10080}
                value={draftSettings.idleTimeoutMinutes}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    idleTimeoutMinutes: Number(e.target.value) || 120,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white tabular-nums"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Keamanan & Metode'}</span>
          </button>
        </div>
      )}

      {/* TAB 7: APPEARANCE & MAIN LOGO */}
      {activeTab === 'appearance' && draftSettings && (
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#040712] p-4">
            <div className="flex items-center gap-3">
              <DivisionEmblem
                divisionId="pt_genvar_world"
                size={48}
                customUrl={draftSettings.customLogoUrl || undefined}
              />
              <div>
                <p className="text-xs font-bold text-white">Logo Halaman Login & Portal</p>
                <p className="text-[11px] text-slate-400">
                  {draftSettings.customLogoUrl ? 'Menggunakan logo kustom Admin' : 'Menggunakan lambang resmi default'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLogoModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Kelola / Ganti Logo (+)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Preset Tema 3D</label>
              <select
                value={draftSettings.visualPreset}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    visualPreset: e.target.value as AuthPortalThemePreset,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white"
              >
                <option value="cyber_neon">Cyber Neon (Royal Blue + Emerald)</option>
                <option value="hologram_blue">Hologram Blue Executive</option>
                <option value="obsidian_purple">Obsidian Emerald Futuristik</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Kepadatan Partikel 3D</label>
              <select
                value={draftSettings.particleDensity}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    particleDensity: e.target.value as 'low' | 'medium' | 'high',
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white"
              >
                <option value="low">Ringan (Hemat Baterai)</option>
                <option value="medium">Seimbang</option>
                <option value="high">Tinggi (Full 3D)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                Intensitas Cahaya Neon ({draftSettings.glowIntensityPct}%)
              </label>
              <input
                type="range"
                min={25}
                max={100}
                value={draftSettings.glowIntensityPct}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    glowIntensityPct: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-400 cursor-pointer mt-2"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#040712] px-4 py-3 text-xs cursor-pointer">
            <span className="font-semibold text-white">
              Efek Suara Digital Portal Aktif secara Default
            </span>
            <input
              type="checkbox"
              checked={draftSettings.soundDefaultEnabled}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, soundDefaultEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-emerald-400 cursor-pointer"
            />
          </label>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Visual 3D & Audio'}</span>
          </button>
        </div>
      )}

      {/* TAB 8: USERS & ROLES */}
      {activeTab === 'users' && overview && (
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama, email, atau role..."
              className="w-full rounded-xl border border-slate-700 bg-[#040712] pl-9 pr-3 py-2 text-xs text-white"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3">ID & Pengguna</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Login Terakhir</th>
                  <th className="py-2.5">Role Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#040712]/60">
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      #{u.id} · {u.displayName}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300 font-mono text-[11px]">{u.email}</td>
                    <td className="py-2.5 pr-3 text-slate-400 tabular-nums text-[11px]">
                      {u.lastLoginAt
                        ? `${new Date(u.lastLoginAt).toLocaleString('id-ID')} (${u.lastLoginMethod})`
                        : '—'}
                    </td>
                    <td className="py-2.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded-lg border border-slate-700 bg-[#040712] px-2.5 py-1 text-[11px] text-emerald-200"
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {MEGA_ROLE_LABELS[r] || r}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 9: LOGIN LOGS */}
      {activeTab === 'logs' && overview && (
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'success', 'failed', 'locked'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setLogFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase cursor-pointer ${
                  logFilter === st
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-700 bg-[#040712] text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3">Waktu</th>
                  <th className="py-2.5 pr-3">Metode</th>
                  <th className="py-2.5 pr-3">Identitas</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">IP</th>
                  <th className="py-2.5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Belum ada riwayat aktivitas login yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-[#040712]/60">
                      <td className="py-2 pr-3 text-slate-300 tabular-nums text-[11px] whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2 pr-3 font-bold uppercase text-emerald-300">{l.method}</td>
                      <td className="py-2 pr-3 text-slate-200 font-mono text-[11px]">
                        {l.identifierMasked || l.email || '—'}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`font-bold uppercase text-[11px] ${
                            l.status === 'success'
                              ? 'text-emerald-400'
                              : l.status === 'locked'
                              ? 'text-rose-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-slate-400 font-mono text-[11px]">
                        {l.ipAddress || '—'}
                      </td>
                      <td className="py-2 text-slate-400 text-[11px]">
                        {l.failureReason || 'Sesi terverifikasi'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showLogoModal && (
        <AdminLogoModal
          currentLogoUrl={draftSettings?.customLogoUrl || ''}
          soundEnabled={true}
          onClose={() => setShowLogoModal(false)}
          onUpdated={(nextUrl) => {
            setDraftSettings((prev) => (prev ? { ...prev, customLogoUrl: nextUrl } : prev));
            loadOverview();
          }}
        />
      )}
    </div>
  );
};
