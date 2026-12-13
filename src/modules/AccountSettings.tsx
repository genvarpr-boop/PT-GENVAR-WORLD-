import React, { useEffect, useState } from 'react';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Crown,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Shield,
  Smartphone,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { MEGA_ROLE_LABELS } from '../components/mega/mega-types.ts';
import type { Language, MegaActivityLogItem, ModuleId } from '../types/ecosystem.ts';

interface AccountSettingsProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (module: ModuleId) => void;
}

export const AccountSettings: React.FC<AccountSettingsProps> = ({
  language,
  onLanguageChange,
  onNavigate,
}) => {
  const {
    firebaseUser,
    dbUser,
    isAuthenticated,
    isOwner,
    isAdmin,
    authError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    resendVerification,
    logout,
    authFetch,
    refreshProfile,
  } = useAuth();

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [regNameInput, setRegNameInput] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(dbUser?.displayName || '');
  const [bio, setBio] = useState(dbUser?.bio || '');
  const [photoUrl, setPhotoUrl] = useState(dbUser?.photoUrl || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [activityLogs, setActivityLogs] = useState<MegaActivityLogItem[]>([]);

  useEffect(() => {
    if (dbUser) {
      setDisplayName(dbUser.displayName);
      setBio(dbUser.bio || '');
      setPhotoUrl(dbUser.photoUrl || '');
    }
  }, [dbUser]);

  useEffect(() => {
    if (isAuthenticated) {
      authFetch('/api/auth/activity')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.logs) setActivityLogs(d.logs);
        })
        .catch(() => {});
    }
  }, [isAuthenticated, authFetch]);

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setSavedNotice('Ukuran foto profil maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio, photoUrl }),
      });
      if (res.ok) {
        await refreshProfile();
        setSavedNotice('Profil, foto, dan preferensi akun berhasil diperbarui.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    if (authTab === 'login') {
      await signInWithEmail(emailInput, passwordInput);
    } else if (authTab === 'register') {
      const ok = await signUpWithEmail(emailInput, passwordInput, regNameInput);
      if (ok) setAuthMsg('Akun berhasil didaftarkan & tautan verifikasi telah dikirim ke email Anda.');
    } else {
      const ok = await resetPassword(emailInput);
      if (ok) setAuthMsg('Tautan reset kata sandi telah dikirim ke email Anda.');
    }
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="PROFILE CENTER, AUTHENTICATION & SYSTEM SETTINGS"
        subtitle="Pusat login Google & Email/Password, daftar akun, lupa kata sandi, verifikasi email, upload foto profil, riwayat aktivitas, serta gerbang Master Control Center."
        stepsId={[
          'Masuk dengan Google Sign-In atau Email & Kata Sandi untuk menyinkronkan peran RBAC (9 role) dan data pribadi Anda.',
          'Unggah foto profil, ubah nama tampilan atau bio resmi Anda lalu klik Simpan Perubahan.',
          'Pasang aplikasi melalui tombol Install PWA atau tinjau Riwayat Aktivitas Akun Anda secara transparan.',
        ]}
        stepsEn={[
          'Sign in with Google or Email & Password to synchronize your 9-tier RBAC role and personal records.',
          'Upload a profile photo, update your display name or biography, and save.',
          'Install the PWA or inspect your real personal account activity history.',
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-400" />
              Identitas Akun Pengguna PT GENVAR WORLD
            </h3>
            {isAuthenticated && (
              <button
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            )}
          </div>

          {authError && (
            <div className="rounded-xl border border-red-800 bg-red-950/60 px-4 py-2.5 text-xs text-red-200 leading-relaxed">
              {authError}
            </div>
          )}
          {authMsg && (
            <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200">
              {authMsg}
            </div>
          )}

          {!isAuthenticated ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-blue-500/40 bg-[#071224] p-4 space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Masuk melalui Portal Login Futuristik 3D (6 Metode: WhatsApp, No. HP, Google, Facebook, Instagram, TikTok + QR Code Otomatis) atau gunakan Google Sign-In di bawah.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('auth_portal')}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white hover:opacity-95 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    Buka Portal Login 3D
                  </button>
                  <button
                    onClick={signInWithGoogle}
                    className="inline-flex items-center gap-2 rounded-xl border border-blue-500/60 bg-blue-950/60 px-4 py-2.5 text-xs font-semibold text-blue-100 hover:bg-blue-900/60 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Masuk Cepat Google
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2.5">
                  {[
                    { id: 'login', label: 'Masuk Email' },
                    { id: 'register', label: 'Daftar Akun Baru' },
                    { id: 'reset', label: 'Lupa Password' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setAuthTab(t.id as typeof authTab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        authTab === t.id ? 'bg-emerald-600 text-white' : 'bg-[#0B1A33] text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                  {authTab === 'register' && (
                    <input
                      type="text"
                      required
                      value={regNameInput}
                      onChange={(e) => setRegNameInput(e.target.value)}
                      placeholder="Nama Lengkap"
                      className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs text-white"
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Alamat Email Aktif"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs text-white"
                  />
                  {authTab !== 'reset' && (
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Kata Sandi (min. 6 karakter)"
                      className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs text-white"
                    />
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {authTab === 'login' ? 'Masuk Email' : authTab === 'register' ? 'Daftar Sekarang' : 'Kirim Reset Password'}
                  </button>
                </form>

                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Ingin verifikasi / nomor kerja via WhatsApp?</span>
                  <button
                    onClick={() => onNavigate('genvar_connect')}
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Buka GENVAR CONNECT
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={dbUser?.displayName || 'Profil'}
                      className="w-12 h-12 rounded-full object-cover border border-blue-500/60"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                      {(dbUser?.email || firebaseUser?.email || 'G').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {dbUser?.displayName || firebaseUser?.email || 'Anggota PT GENVAR WORLD'}
                    </p>
                    <p className="text-xs text-emerald-400">
                      Role: {MEGA_ROLE_LABELS[dbUser?.role || 'user'] || dbUser?.role || 'User'} · {dbUser?.email || firebaseUser?.email}
                    </p>
                    {dbUser?.lastLoginAt && (
                      <p className="text-[11px] text-cyan-300 font-mono-tabular mt-0.5">
                        Login terakhir: {new Date(dbUser.lastLoginAt).toLocaleString('id-ID')} ({dbUser.lastLoginMethod || 'portal'})
                      </p>
                    )}
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1A33] hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-blue-300 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Unggah Foto Profil
                  <input type="file" accept="image/*" onChange={handlePhotoPick} className="hidden" />
                </label>
              </div>

              {firebaseUser && (
                <div className="rounded-xl border border-slate-800 bg-[#071224] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-300">
                    <Mail className="w-4 h-4 text-blue-400" />
                    Status Verifikasi Email:{' '}
                    <strong className={firebaseUser.emailVerified ? 'text-emerald-400' : 'text-amber-300'}>
                      {firebaseUser.emailVerified ? 'Terverifikasi' : 'Belum Terverifikasi'}
                    </strong>
                  </span>
                  {!firebaseUser.emailVerified && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await resendVerification();
                        if (ok) setSavedNotice('Email verifikasi berhasil dikirim ulang.');
                      }}
                      className="rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Kirim Verifikasi Email
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1">Nama Tampilan</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Bio / Deskripsi Divisi</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Produser, jurnalis, kreator, atau perwakilan divisi..."
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                />
              </div>

              {savedNotice && (
                <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> {savedNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Language & PWA */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
            <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400" />
              Bahasa & Aplikasi Mobile (PWA)
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                Preferensi Bahasa Antarmuka
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onLanguageChange('id')}
                  className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                    language === 'id'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-700 bg-[#071224] text-slate-300'
                  }`}
                >
                  Bahasa Indonesia
                </button>
                <button
                  onClick={() => onLanguageChange('en')}
                  className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                    language === 'en'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-700 bg-[#071224] text-slate-300'
                  }`}
                >
                  English (International)
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  Instalasi Aplikasi Mandiri (PWA)
                </div>
                <PWAInstallButton />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Aplikasi ini siap dipasang sebagai Progressive Web App (Android, iOS, & Desktop) dengan dukungan offline manifest & service worker.
              </p>
            </div>
          </div>

          {/* Personal Activity History */}
          {isAuthenticated && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-400" />
                Riwayat Aktivitas Akun Anda ({activityLogs.length})
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {activityLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada catatan aktivitas pribadi.</p>
                ) : (
                  activityLogs.map((l) => (
                    <div key={l.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-[11px] flex justify-between gap-2">
                      <span className="text-slate-200 truncate">{l.action} · {l.targetModule}</span>
                      <span className="text-slate-400 font-mono-tabular shrink-0">
                        {new Date(l.createdAt).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Owner / Admin Protected Shortcuts */}
          {(isOwner || isAdmin) && (
            <div className="rounded-2xl border border-emerald-700/50 bg-[#0B1A33] p-6 space-y-3">
              <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider">
                Akses Khusus Owner & Admin
              </h3>
              <p className="text-xs text-slate-300">
                Akun Anda terverifikasi sebagai pengelola resmi PT GENVAR WORLD.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => onNavigate('genvar_master_control')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5" />
                  Master Control Center
                </button>
                <button
                  onClick={() => onNavigate('private_business')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  Genvar Private Vault
                </button>
                <button
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 bg-blue-950/60 px-4 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-900/60 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  RBAC & Admin Console
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
