import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ProfileCenterMePayload } from '../../types/ecosystem.ts';

interface SecurityCenterViewProps {
  payload: ProfileCenterMePayload | null;
  onRefresh: () => Promise<void>;
  onBackDashboard?: () => void;
  onOpenLoginPortal?: () => void;
  embedded?: boolean;
}

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({
  payload,
  onRefresh,
  onBackDashboard,
  onOpenLoginPortal,
  embedded = false,
}) => {
  const { firebaseUser, resendVerification, authFetch, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [twoFaMethod, setTwoFaMethod] = useState(
    payload?.securitySummary?.twoFactorMethod && payload.securitySummary.twoFactorMethod !== 'none'
      ? payload.securitySummary.twoFactorMethod
      : 'authenticator_pin'
  );
  const [recoveryEmailInput, setRecoveryEmailInput] = useState(
    payload?.securitySummary?.recoveryEmail || payload?.user?.email || ''
  );

  const [recType, setRecType] = useState<'recovery' | 'delete_account'>('recovery');
  const [recEmail, setRecEmail] = useState(payload?.user?.email || '');
  const [recReason, setRecReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sessions = payload?.sessions || [];
  const loginLogs = payload?.loginLogs || [];
  const summary = payload?.securitySummary;
  const profile = payload?.profile;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/security/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal memperbarui kata sandi.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setNotice(d.message || 'Kata sandi keamanan akun berhasil diperbarui.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleToggle2Fa = async (enabled: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/security/2fa', {
        method: 'POST',
        body: JSON.stringify({
          enabled,
          method: twoFaMethod,
          recoveryEmail: recoveryEmailInput,
        }),
      });
      if (!res.ok) {
        setError('Gagal memperbarui Two-Factor Authentication.');
        return;
      }
      setNotice(enabled ? '2FA berhasil diaktifkan.' : '2FA dinonaktifkan.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleTrustSession = async (id: number, isTrusted: boolean) => {
    await authFetch(`/api/profile-center/security/sessions/${id}/trust`, {
      method: 'PATCH',
      body: JSON.stringify({ isTrusted }),
    });
    await onRefresh();
  };

  const handleRevokeSession = async (id: number) => {
    await authFetch(`/api/profile-center/security/sessions/${id}`, { method: 'DELETE' });
    setNotice('Sesi perangkat tersebut telah dicabut.');
    await onRefresh();
  };

  const handleLogoutAllDevices = async () => {
    setBusy(true);
    try {
      const res = await authFetch('/api/profile-center/security/sessions/logout-all', {
        method: 'POST',
      });
      if (res.ok) {
        setNotice('Semua token sesi perangkat telah dicabut. Mengakhiri sesi lokal saat ini...');
        window.setTimeout(() => {
          logout();
        }, 900);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/security/recovery-request', {
        method: 'POST',
        body: JSON.stringify({
          requestType: recType,
          email: recEmail,
          reason: recReason,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal mengirim permintaan keamanan.');
        return;
      }
      setRecReason('');
      setNotice('Permintaan resmi telah masuk ke antrean Tim Keamanan Admin PT GENVAR WORLD.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="rounded-2xl border border-blue-500/40 bg-[#060C1D] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {onBackDashboard && (
              <button
                type="button"
                onClick={onBackDashboard}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#040712] text-slate-300 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                PT GENVAR WORLD · ACCOUNT SECURITY CENTER
              </p>
              <h1 className="text-xl font-extrabold text-white">
                Pusat Keamanan Akun, Perangkat & Autentikasi Ganda
              </h1>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleLogoutAllDevices}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-600/60 bg-rose-950/60 hover:bg-rose-900/60 px-4 py-2.5 min-h-[42px] text-xs font-extrabold text-rose-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout All Devices</span>
          </button>
        </div>
      )}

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

      {/* Suspicious Login Alert Banner */}
      {(summary?.suspiciousAlertCount || 0) > 0 && (
        <div className="rounded-xl border border-amber-500/60 bg-amber-950/40 p-4 flex items-start gap-3 text-xs text-amber-100">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <p className="font-bold text-amber-300">
              Peringatan Keamanan: Terdeteksi {summary?.suspiciousAlertCount} Percobaan Login Gagal / Terkunci
            </p>
            <p className="text-slate-300 mt-0.5">
              Periksa riwayat login dan daftar perangkat aktif di bawah. Aktifkan 2FA atau klik Logout All Devices bila bukan Anda.
            </p>
          </div>
        </div>
      )}

      {/* Email & Phone Verification + 2FA Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-blue-400" /> Email Verification
            </span>
            <span
              className={
                firebaseUser?.emailVerified || profile?.emailVerified
                  ? 'text-emerald-400 font-bold'
                  : 'text-amber-300 font-bold'
              }
            >
              {firebaseUser?.emailVerified || profile?.emailVerified ? 'TERVERIFIKASI' : 'BELUM'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">{payload?.user?.email}</p>
          {firebaseUser && !firebaseUser.emailVerified && (
            <button
              type="button"
              onClick={async () => {
                const ok = await resendVerification();
                if (ok) setNotice('Tautan verifikasi email dikirim ke kotak masuk Anda.');
              }}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
            >
              Kirim Email Verifikasi
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-emerald-400" /> Phone / WhatsApp
            </span>
            <span className={profile?.phoneVerified ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
              {profile?.phoneVerified ? 'TERVERIFIKASI' : 'BELUM'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono-tabular">
            {profile?.whatsappNumber || 'Belum tertaut nomor'}
          </p>
          {onOpenLoginPortal && (
            <button
              type="button"
              onClick={onOpenLoginPortal}
              className="rounded-lg border border-slate-700 bg-[#040712] px-3 py-1.5 text-[11px] font-bold text-emerald-300 cursor-pointer"
            >
              Verifikasi via OTP Portal →
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Two-Factor Auth (2FA)
            </span>
            <span
              className={
                summary?.twoFactorEnabled ? 'text-emerald-400 font-bold' : 'text-slate-400 font-bold'
              }
            >
              {summary?.twoFactorEnabled ? 'AKTIF' : 'NONAKTIF'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Metode: {summary?.twoFactorEnabled ? summary.twoFactorMethod : 'Belum diaktifkan'}
          </p>
          <button
            type="button"
            onClick={() => handleToggle2Fa(!summary?.twoFactorEnabled)}
            className={`rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
              summary?.twoFactorEnabled
                ? 'border border-rose-600/50 bg-rose-950/40 text-rose-200'
                : 'bg-emerald-600 text-white'
            }`}
          >
            {summary?.twoFactorEnabled ? 'Nonaktifkan 2FA' : 'Aktifkan 2FA Sekarang'}
          </button>
        </div>
      </div>

      {/* Password Change + 2FA Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3.5"
        >
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-400" />
            Ubah Kata Sandi Keamanan Akun (Scrypt Encrypted)
          </h3>
          {summary?.hasCustomPassword && (
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Kata sandi saat ini"
              className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white"
            />
          )}
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Kata sandi baru (minimal 8 karakter)"
            className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
          >
            Simpan Kata Sandi Baru
          </button>
        </form>

        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3.5">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            Konfigurasi Two-Factor & Email Pemulihan
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Metode 2FA</label>
              <select
                value={twoFaMethod}
                onChange={(e) => setTwoFaMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white"
              >
                <option value="authenticator_pin">Authenticator / Security PIN</option>
                <option value="email_otp">Email Verification OTP</option>
                <option value="whatsapp_otp">WhatsApp Business OTP</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Email Pemulihan</label>
              <input
                type="email"
                value={recoveryEmailInput}
                onChange={(e) => setRecoveryEmailInput(e.target.value)}
                placeholder="recovery@email.com"
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleToggle2Fa(true)}
            className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/60 px-4 py-2.5 text-xs font-bold text-emerald-200 cursor-pointer"
          >
            Simpan & Aktifkan Perlindungan 2FA
          </button>
        </div>
      </div>

      {/* Active Sessions & Trusted Devices */}
      <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Laptop className="w-4 h-4 text-blue-400" />
            Active Sessions & Device Management ({sessions.length})
          </h3>
          <button
            type="button"
            onClick={handleLogoutAllDevices}
            className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
          >
            Logout All Devices
          </button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada sesi custom token tercatat pada perangkat lain.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-800 bg-[#040712] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-bold text-white flex items-center gap-2">
                    <span>{s.deviceLabel}</span>
                    <span className="text-[10px] uppercase text-emerald-400">· {s.method}</span>
                    {s.isRevoked && <span className="text-[10px] text-rose-400">· DICABUT</span>}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono-tabular">
                    IP: {s.ipAddress || '—'} · Aktif: {new Date(s.lastActiveAt).toLocaleString('id-ID')}
                  </p>
                </div>

                {!s.isRevoked && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTrustSession(s.id, !s.isTrusted)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                        s.isTrusted
                          ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                          : 'border-slate-700 bg-[#060C1D] text-slate-300'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{s.isTrusted ? 'Trusted Device' : 'Tandai Tepercaya'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer"
                    >
                      Cabut
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Login History & Account Recovery / Delete Account Request */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-400" />
            Login History (Audit Keamanan)
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {loginLogs.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada riwayat login tercatat.</p>
            ) : (
              loginLogs.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xl border border-slate-800 bg-[#040712] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white uppercase">
                      {l.method}{' '}
                      <span
                        className={
                          l.status === 'success'
                            ? 'text-emerald-400'
                            : l.status === 'locked'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }
                      >
                        · {l.status}
                      </span>
                    </p>
                    <p className="text-slate-400 truncate">
                      {l.ipAddress || '—'} · {l.failureReason || 'Sesi terverifikasi'}
                    </p>
                  </div>
                  <span className="text-slate-400 font-mono-tabular shrink-0">
                    {new Date(l.createdAt).toLocaleString('id-ID')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <form
          onSubmit={handleRecoverySubmit}
          className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-400" />
            Account Recovery & Delete Account Request
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRecType('recovery')}
              className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                recType === 'recovery'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-700 bg-[#040712] text-slate-300'
              }`}
            >
              Account Recovery
            </button>
            <button
              type="button"
              onClick={() => setRecType('delete_account')}
              className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                recType === 'delete_account'
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-700 bg-[#040712] text-slate-300'
              }`}
            >
              Delete Account Request
            </button>
          </div>
          <input
            type="email"
            required
            value={recEmail}
            onChange={(e) => setRecEmail(e.target.value)}
            placeholder="Email kontak resmi"
            className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2 text-xs text-white"
          />
          <textarea
            rows={3}
            required
            value={recReason}
            onChange={(e) => setRecReason(e.target.value)}
            placeholder={
              recType === 'recovery'
                ? 'Jelaskan kendala pemulihan akun Anda...'
                : 'Jelaskan alasan permintaan penghapusan akun (ditinjau Admin sebelum dieksekusi)...'
            }
            className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className={`rounded-xl px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer ${
              recType === 'delete_account' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            Kirim Permintaan Resmi
          </button>
        </form>
      </div>
    </div>
  );
};
