import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Flag,
  KeyRound,
  Lock,
  Mail,
  Palette,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  VanContentReportItem,
  VanCropCategory,
  VanIconKey,
  VanMarketplaceOrderItem,
  VanSiteSettingsItem,
  VanUserAccountItem,
} from '../../types/ecosystem.ts';
import { VAN_COUNTRIES, VAN_ICON_LABELS, VAN_LANGUAGES, VanIcon } from './VanBrandIcons.tsx';

interface VanAdminAndAccountProps {
  token: string | null;
  account: VanUserAccountItem | null;
  settings: VanSiteSettingsItem;
  isAdmin: boolean;
  onAuthTokenChange: (newToken: string | null, newAcc: VanUserAccountItem | null) => void;
  onSettingsUpdated: (updated: VanSiteSettingsItem) => void;
  onRefreshAll: () => void;
}

export const VanAdminAndAccount: React.FC<VanAdminAndAccountProps> = ({
  token,
  account,
  settings,
  isAdmin,
  onAuthTokenChange,
  onSettingsUpdated,
  onRefreshAll,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'recover'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('ID');
  const [preferredLanguage, setPreferredLanguage] = useState('id');
  const [accountRole, setAccountRole] = useState<'user' | 'creator' | 'seller'>('user');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Profile editor state
  const [profName, setProfName] = useState(account?.fullName || '');
  const [profChannel, setProfChannel] = useState(account?.channelName || '');
  const [profBio, setProfBio] = useState(account?.channelBio || '');
  const [profRole, setProfRole] = useState<'user' | 'creator' | 'seller'>(
    account?.accountRole === 'creator' || account?.accountRole === 'seller'
      ? account.accountRole
      : 'user'
  );

  // Admin visual editor state
  const [brandDraft, setBrandDraft] = useState<VanSiteSettingsItem>(settings);
  const [adminOverview, setAdminOverview] = useState<{
    counts: Record<string, number>;
    accounts: VanUserAccountItem[];
    reports: VanContentReportItem[];
    orders: VanMarketplaceOrderItem[];
  } | null>(null);

  // Admin add crop state
  const [newCropName, setNewCropName] = useState('');
  const [newCropLatin, setNewCropLatin] = useState('');
  const [newCropCat, setNewCropCat] = useState<VanCropCategory>('sayuran');
  const [newCropMethod, setNewCropMethod] = useState('');
  const [newCropHarvest, setNewCropHarvest] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBrandDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (account) {
      setProfName(account.fullName);
      setProfChannel(account.channelName);
      setProfBio(account.channelBio);
      if (account.accountRole === 'creator' || account.accountRole === 'seller' || account.accountRole === 'user') {
        setProfRole(account.accountRole);
      }
    }
  }, [account]);

  const headersWithAuth = (): HeadersInit => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadAdminOverview = async () => {
    if (!token || !isAdmin) return;
    try {
      const res = await fetch('/api/van/admin/overview', { headers: headersWithAuth() });
      const data = await res.json();
      if (res.ok) setAdminOverview(data);
    } catch {
      // ignore background poll error
    }
  };

  useEffect(() => {
    if (isAdmin && token) {
      loadAdminOverview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, token]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/van/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone,
          countryCode,
          preferredLanguage,
          accountRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pendaftaran gagal');
      onAuthTokenChange(data.token, data.account);
      setStatusMsg(data.deliveryNotice || 'Pendaftaran akun berhasil.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftar');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/van/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login gagal');
      onAuthTokenChange(data.token, data.account);
      setStatusMsg('Login berhasil.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal login');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/van/auth/recover-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memproses pemulihan');
      setStatusMsg(data.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses pemulihan');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/van/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, resetToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset sandi gagal');
      setStatusMsg(data.message);
      setAuthTab('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset sandi gagal');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/van/auth/profile', {
        method: 'PATCH',
        headers: headersWithAuth(),
        body: JSON.stringify({
          fullName: profName,
          channelName: profChannel,
          channelBio: profBio,
          accountRole: profRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil');
      onAuthTokenChange(token, data.account);
      setStatusMsg('Profil & peran akun berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/van/auth/verify', {
        method: 'POST',
        headers: headersWithAuth(),
        body: JSON.stringify({ code: otpCode, channel: 'email' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verifikasi gagal');
      onAuthTokenChange(token, data.account);
      setStatusMsg('Akun berhasil terverifikasi.');
      setOtpCode('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verifikasi gagal');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVisualSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdmin) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/van/admin/settings', {
        method: 'PUT',
        headers: headersWithAuth(),
        body: JSON.stringify(brandDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan tampilan');
      onSettingsUpdated(data.settings);
      setStatusMsg('Tema warna, logo, banner, dan 12 ikon kustom berhasil diperbarui ke publik.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan visual');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCropAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !isAdmin || !newCropName.trim()) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/van/admin/crops', {
        method: 'POST',
        headers: headersWithAuth(),
        body: JSON.stringify({
          name: newCropName,
          latinName: newCropLatin,
          category: newCropCat,
          plantingMethod: newCropMethod || 'Sesuaikan panduan agroteknologi standar.',
          harvestTime: newCropHarvest || '60 - 90 HST',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah tanaman');
      setNewCropName('');
      setNewCropLatin('');
      setNewCropMethod('');
      setNewCropHarvest('');
      setStatusMsg(`Tanaman "${data.crop.name}" berhasil ditambahkan ke Katalog Dunia.`);
      onRefreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah tanaman');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveReport = async (reportId: number, status: 'reviewed' | 'removed' | 'dismissed') => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/van/admin/reports/${reportId}`, {
      method: 'PATCH',
      headers: headersWithAuth(),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadAdminOverview();
      onRefreshAll();
    }
  };

  const handleToggleUserRoleOrSuspend = async (
    accId: number,
    payload: { accountRole?: string; monetizationStatus?: string; isSuspended?: boolean }
  ) => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/van/admin/users/${accId}`, {
      method: 'PATCH',
      headers: headersWithAuth(),
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      loadAdminOverview();
    }
  };

  const handleDownloadBackup = async () => {
    if (!token || !isAdmin) return;
    const res = await fetch('/api/van/admin/backup', { headers: headersWithAuth() });
    if (!res.ok) return;
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `var_alam_nusantara_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          {errorMsg}
        </div>
      )}

      {/* Account Registration / Profile Section */}
      {!account ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <VanIcon iconKey="profil" customUrl={settings.customIconsJson?.profil} size={36} />
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Akun Resmi VAR ALAM NUSANTARA
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih peran Pengguna, Kreator Video, atau Penjual Agribisnis. Anda juga dapat masuk langsung via Google di pojok kanan atas PT GENVAR WORLD.
                </p>
              </div>
            </div>
            <div className="flex border border-slate-200 rounded-xl p-1 bg-slate-50 gap-1">
              {[
                { id: 'login', label: 'Masuk' },
                { id: 'register', label: 'Daftar Baru' },
                { id: 'recover', label: 'Pemulihan Sandi' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setAuthTab(t.id as 'login' | 'register' | 'recover')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    authTab === t.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                Keamanan Akun & Data Terenkripsi
              </p>
              <p>
                Kata sandi di-hash menggunakan <span className="font-mono">scrypt</span>, nomor telepon dienkripsi AES-256-GCM, dan token sesi disimpan hanya di memori peramban.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {authTab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@domain.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  Masuk ke VAR ALAM NUSANTARA
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi (Min. 8 karakter)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Telepon</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+628..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Negara</label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    {VAN_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bahasa</label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    {VAN_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Peran Akun</label>
                  <select
                    value={accountRole}
                    onChange={(e) => setAccountRole(e.target.value as 'user' | 'creator' | 'seller')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    <option value="user">Pengguna Umum & Petani</option>
                    <option value="creator">Kreator Video & Edukasi</option>
                    <option value="seller">Penjual Produk Agribisnis (Marketplace)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    Daftarkan Akun Baru
                  </button>
                </div>
              </form>
            )}

            {authTab === 'recover' && (
              <div className="space-y-4">
                <form onSubmit={handleRequestRecover} className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Minta Token Pemulihan Kata Sandi
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email terdaftar"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      Kirim Permintaan
                    </button>
                  </div>
                </form>
                <form onSubmit={handleResetPassword} className="space-y-2.5 pt-3 border-t border-slate-200">
                  <label className="block text-xs font-semibold text-slate-700">
                    Masukkan Token Reset & Kata Sandi Baru
                  </label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Token pemulihan"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Kata sandi baru (min. 8 karakter)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    Simpan Kata Sandi Baru
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <UserCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">{account.fullName}</h3>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    {account.email} · Peran: {account.accountRole.toUpperCase()}
                    {account.emailVerified ? ' · Terverifikasi' : ' · Belum Verifikasi Email'}
                  </p>
                </div>
              </div>
              {token?.startsWith('van_sess_') && (
                <button
                  onClick={() => onAuthTokenChange(null, null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Keluar Sesi
                </button>
              )}
            </div>

            <form onSubmit={handleUpdateProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Tampilan</label>
                <input
                  type="text"
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kanal / Toko</label>
                <input
                  type="text"
                  value={profChannel}
                  onChange={(e) => setProfChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              {!['admin', 'owner'].includes(account.accountRole) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Beralih Peran Aktif</label>
                  <select
                    value={profRole}
                    onChange={(e) => setProfRole(e.target.value as 'user' | 'creator' | 'seller')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    <option value="user">Pengguna / Petani</option>
                    <option value="creator">Kreator VAR VIDEO</option>
                    <option value="seller">Penjual Marketplace</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bio Singkat</label>
                <input
                  type="text"
                  value={profBio}
                  onChange={(e) => setProfBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  Simpan Perubahan Profil
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-sky-600" />
              Verifikasi Email & Telepon
            </h4>
            <p className="text-xs text-slate-600">
              Status Email: <strong>{account.emailVerified ? 'Terverifikasi' : 'Menunggu Verifikasi'}</strong> ·
              Telepon Terenkripsi: <strong>{account.phoneMasked || 'Belum diisi'}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch('/api/van/auth/send-verification', {
                    method: 'POST',
                    headers: headersWithAuth(),
                  });
                  const d = await res.json();
                  setStatusMsg(d.message || 'Kode disiapkan');
                }}
                className="rounded-lg border border-sky-600 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 whitespace-nowrap cursor-pointer"
              >
                Kirim Ulang Kode Verifikasi
              </button>
            </div>
            <form onSubmit={handleVerifyOtp} className="flex gap-2">
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Masukkan 6 digit kode"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <button
                type="submit"
                className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                Verifikasi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin & Owner Full Visual Customizer + Moderation + Backup */}
      {isAdmin && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Palette className="w-5 h-5 text-emerald-600" />
                  Kustomisasi Desain, Warna, Logo, Banner & 12 Ikon (Admin / Pemilik PT GENVAR WORLD)
                </h3>
                <p className="text-xs text-slate-500">
                  Ubah seluruh identitas visual, warna tema, foto profil, gambar banner, dan seluruh 12 ikon tanpa menyentuh kode program.
                </p>
              </div>
              <button
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Backup JSON
              </button>
            </div>

            <form onSubmit={handleSaveVisualSettings} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Platform</label>
                  <input
                    type="text"
                    value={brandDraft.brandName}
                    onChange={(e) => setBrandDraft({ ...brandDraft, brandName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Perusahaan Induk</label>
                  <input
                    type="text"
                    value={brandDraft.parentCompany}
                    onChange={(e) => setBrandDraft({ ...brandDraft, parentCompany: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Slogan / Tagline</label>
                  <input
                    type="text"
                    value={brandDraft.tagline}
                    onChange={(e) => setBrandDraft({ ...brandDraft, tagline: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* 4 Core Brand Colors */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { key: 'primaryGreen', label: 'Hijau Alam (Utama)' },
                  { key: 'secondaryWhite', label: 'Putih (Sekunder)' },
                  { key: 'accentGold', label: 'Emas (Aksen)' },
                  { key: 'techBlue', label: 'Biru Teknologi' },
                ].map((c) => (
                  <div key={c.key} className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">{c.label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={(brandDraft as unknown as Record<string, string>)[c.key]}
                        onChange={(e) =>
                          setBrandDraft({ ...brandDraft, [c.key]: e.target.value })
                        }
                        className="w-9 h-9 rounded border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={(brandDraft as unknown as Record<string, string>)[c.key]}
                        onChange={(e) =>
                          setBrandDraft({ ...brandDraft, [c.key]: e.target.value })
                        }
                        className="w-full font-mono text-xs border border-slate-300 rounded-lg px-2 py-1.5 text-slate-900"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Logo, Banner, Profile & Video Banner URLs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Logo Utama</label>
                  <input
                    type="text"
                    value={brandDraft.logoUrl}
                    onChange={(e) => setBrandDraft({ ...brandDraft, logoUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Banner Utama Pertanian</label>
                  <input
                    type="text"
                    value={brandDraft.heroBannerUrl}
                    onChange={(e) => setBrandDraft({ ...brandDraft, heroBannerUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Foto Profil Resmi</label>
                  <input
                    type="text"
                    value={brandDraft.profileImageUrl}
                    onChange={(e) => setBrandDraft({ ...brandDraft, profileImageUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Banner VAR VIDEO & Studio</label>
                  <input
                    type="text"
                    value={brandDraft.videoBannerUrl}
                    onChange={(e) => setBrandDraft({ ...brandDraft, videoBannerUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              {/* All 12 Editable Icons */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-800">
                  Editor 12 Ikon Kustom (Kosongkan untuk menggunakan SVG vektor bawaan yang tajam)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {VAN_ICON_LABELS.map((item) => {
                    const currentUrl = brandDraft.customIconsJson?.[item.key] || '';
                    return (
                      <div key={item.key} className="rounded-xl border border-slate-200 p-3 flex items-center gap-3">
                        <VanIcon
                          iconKey={item.key as VanIconKey}
                          customUrl={currentUrl}
                          size={30}
                          primaryGreen={brandDraft.primaryGreen}
                          accentGold={brandDraft.accentGold}
                          techBlue={brandDraft.techBlue}
                        />
                        <div className="min-w-0 flex-1">
                          <label className="block text-[11px] font-semibold text-slate-700 truncate">
                            {item.label}
                          </label>
                          <input
                            type="text"
                            value={currentUrl}
                            placeholder="https://... atau data:image/..."
                            onChange={(e) =>
                              setBrandDraft({
                                ...brandDraft,
                                customIconsJson: {
                                  ...(brandDraft.customIconsJson || {}),
                                  [item.key]: e.target.value,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-[11px] text-slate-900"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                Terbitkan Perubahan Desain & Warna
              </button>
            </form>
          </div>

          {/* Admin Quick Add Crop */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">
              Tambah Tanaman Baru ke Katalog Dunia
            </h4>
            <form onSubmit={handleAddCropAdmin} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                type="text"
                required
                placeholder="Nama tanaman"
                value={newCropName}
                onChange={(e) => setNewCropName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="Nama Latin"
                value={newCropLatin}
                onChange={(e) => setNewCropLatin(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <select
                value={newCropCat}
                onChange={(e) => setNewCropCat(e.target.value as VanCropCategory)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 bg-white"
              >
                <option value="sayuran">Sayuran</option>
                <option value="buah">Buah-buahan</option>
                <option value="perkebunan">Perkebunan</option>
                <option value="pangan">Tanaman Pangan</option>
                <option value="herbal">Obat & Herbal</option>
                <option value="hias">Hias & Bunga</option>
              </select>
              <input
                type="text"
                placeholder="Masa panen (mis. 70 HST)"
                value={newCropHarvest}
                onChange={(e) => setNewCropHarvest(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                Tambah Tanaman
              </button>
              <input
                type="text"
                placeholder="Cara penanaman singkat..."
                value={newCropMethod}
                onChange={(e) => setNewCropMethod(e.target.value)}
                className="sm:col-span-5 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </form>
          </div>

          {/* Moderation, Accounts & Orders Console */}
          {adminOverview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-600" />
                    Kelola Pengguna, Kreator & Penjual ({adminOverview.accounts.length})
                  </h4>
                  <button
                    onClick={loadAdminOverview}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
                  {adminOverview.accounts.map((u) => (
                    <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{u.fullName}</p>
                        <p className="text-slate-500 truncate">
                          {u.email} · {u.accountRole} · Monetisasi: {u.monetizationStatus}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {u.monetizationStatus === 'pending' && (
                          <button
                            onClick={() =>
                              handleToggleUserRoleOrSuspend(u.id, { monetizationStatus: 'approved' })
                            }
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Setujui Monetisasi
                          </button>
                        )}
                        {u.accountRole !== 'owner' && (
                          <button
                            onClick={() =>
                              handleToggleUserRoleOrSuspend(u.id, { isSuspended: !u.isSuspended })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                              u.isSuspended
                                ? 'bg-amber-100 text-amber-800'
                                : 'border border-slate-300 text-slate-600'
                            }`}
                          >
                            {u.isSuspended ? 'Aktifkan' : 'Suspend'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Flag className="w-4 h-4 text-rose-600" />
                  Moderasi Laporan Konten & Anti-Penipuan ({adminOverview.reports.length})
                </h4>
                {adminOverview.reports.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada laporan konten masuk.</p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
                    {adminOverview.reports.map((rep) => (
                      <div key={rep.id} className="py-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {rep.targetType.toUpperCase()} #{rep.targetId} · {rep.reason}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">{rep.status}</span>
                        </div>
                        {rep.details && <p className="text-slate-600">{rep.details}</p>}
                        {rep.status === 'open' && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleResolveReport(rep.id, 'removed')}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Takedown Konten
                            </button>
                            <button
                              onClick={() => handleResolveReport(rep.id, 'dismissed')}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                            >
                              Abaikan
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
