import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  History,
  Image as ImageIcon,
  Layers,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useSiteConfig } from '../context/SiteConfigContext.tsx';
import { DivisionEmblem, OFFICIAL_DIVISIONS } from '../components/BrandLogos.tsx';
import type { ModuleId, SiteConfigItem } from '../types/ecosystem.ts';

export const AdminControlCenter: React.FC<{
  onNavigate?: (mod: ModuleId) => void;
}> = ({ onNavigate }) => {
  const { authFetch, isOwner, isAdmin, firebaseUser, signInWithGoogle } = useAuth();
  const {
    liveConfig,
    setPreviewDraft,
    isPreviewMode,
    refreshSiteConfig,
  } = useSiteConfig();

  const [tab, setTab] = useState<'homepage' | 'logos' | 'motion' | 'history'>('homepage');
  const [draft, setDraft] = useState<SiteConfigItem>(liveConfig);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [historyList, setHistoryList] = useState<SiteConfigItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(liveConfig);
  }, [liveConfig]);

  const loadHistory = useCallback(async () => {
    if (!isOwner && !isAdmin) return;
    try {
      const res = await authFetch('/api/upgrade/site-config/history');
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.history || []);
      }
    } catch {
      // ignore
    }
  }, [authFetch, isAdmin, isOwner]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const readFileAsDataUrl = (
    file: File,
    maxMb: number,
    onDone: (url: string) => void
  ) => {
    if (file.size > maxMb * 1024 * 1024) {
      setErrorMsg(`Ukuran file maksimal ${maxMb}MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setErrorMsg('');
      onDone(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setSaving(true);
    try {
      const res = await authFetch('/api/upgrade/site-config', {
        method: 'POST',
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal menerbitkan pembaruan.');
      } else {
        setPreviewDraft(null);
        await refreshSiteConfig();
        await loadHistory();
        setStatusMsg(
          `Berhasil! Konfigurasi v${data.config.versionNumber} telah diterbitkan ke seluruh website PT GENVAR WORLD.`
        );
      }
    } catch {
      setErrorMsg('Gagal menghubungi server saat menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (id: number, versionNumber: number) => {
    setErrorMsg('');
    setStatusMsg('');
    const res = await authFetch(`/api/upgrade/site-config/rollback/${id}`, {
      method: 'POST',
    });
    if (res.ok) {
      setPreviewDraft(null);
      await refreshSiteConfig();
      await loadHistory();
      setStatusMsg(`Tampilan & logo berhasil dikembalikan ke Versi v${versionNumber}!`);
    } else {
      setErrorMsg('Gagal memulihkan versi sebelumnya.');
    }
  };

  if (!firebaseUser || (!isOwner && !isAdmin)) {
    return (
      <div className="rounded-2xl border border-amber-700/50 bg-[#0B1A33] p-8 text-center space-y-4">
        <Shield className="w-10 h-10 text-amber-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">
          Akses Khusus Owner & Admin PT GENVAR WORLD
        </h2>
        <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
          Pusat Kendali Homepage Editor, Logo & Branding Editor, Favicon, Motion Settings, dan Rollback Versi hanya dapat diakses oleh akun administrator resmi PT GENVAR WORLD.
        </p>
        {!firebaseUser && (
          <button
            onClick={signInWithGoogle}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
          >
            Masuk dengan Google Admin
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            ADMIN CONTROL CENTER · VERSI AKTIF v{liveConfig.versionNumber}
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white mt-0.5">
            Editor Halaman Depan, Logo, Branding & Kontrol Ekosistem
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Ubah foto karakter, profil perusahaan, video background, logo utama & 13 divisi, favicon, warna, animasi, lalu pratinjau sebelum terbit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPreviewDraft(draft);
              if (onNavigate) onNavigate('home');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/60 bg-cyan-950/40 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/50 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            Pratinjau Penuh di Beranda
          </button>
          {isPreviewMode && (
            <button
              type="button"
              onClick={() => setPreviewDraft(null)}
              className="rounded-xl border border-amber-600/60 px-3 py-2 text-xs font-semibold text-amber-300 cursor-pointer"
            >
              Keluar Mode Pratinjau
            </button>
          )}
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Terbitkan ke Website'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-700/60 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'homepage', label: '1. Premium Homepage Editor', icon: Layers },
          { id: 'logos', label: '2. Logo, Favicon & Divisi', icon: Palette },
          { id: 'motion', label: '3. Motion, Audio & Modul', icon: Sparkles },
          { id: 'history', label: `4. Riwayat & Rollback (${historyList.length})`, icon: History },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: HOMEPAGE EDITOR + LIVE PREVIEW */}
      {tab === 'homepage' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-6 space-y-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
            <h2 className="text-sm font-bold text-white">
              Pengaturan Teks, Tombol & Warna Hero
            </h2>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Tagline Atas</label>
                <input
                  value={draft.heroTagline}
                  onChange={(e) => setDraft({ ...draft, heroTagline: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Judul Utama (Hero Title)</label>
                <input
                  value={draft.heroTitle}
                  onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Deskripsi Samping / Subjudul</label>
                <textarea
                  value={draft.heroSubtitle}
                  onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
                  rows={3}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Slogan</label>
                  <input
                    value={draft.heroSlogan}
                    onChange={(e) => setDraft({ ...draft, heroSlogan: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-[11px] text-slate-400 block mb-1">Warna Utama</label>
                    <input
                      type="color"
                      value={draft.primaryColor}
                      onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                      className="w-full h-9 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] text-slate-400 block mb-1">Warna Aksen</label>
                    <input
                      type="color"
                      value={draft.accentColor}
                      onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                      className="w-full h-9 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Teks Tombol Utama</label>
                  <input
                    value={draft.heroPrimaryBtnText}
                    onChange={(e) =>
                      setDraft({ ...draft, heroPrimaryBtnText: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Teks Tombol Kedua</label>
                  <input
                    value={draft.heroSecondaryBtnText}
                    onChange={(e) =>
                      setDraft({ ...draft, heroSecondaryBtnText: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-white">
                Foto Karakter / Orang, Foto Profil Perusahaan & Video Background
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-slate-200 hover:border-blue-500 cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-blue-400" />
                  Ganti Foto Depan (Galeri)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        readFileAsDataUrl(f, 8, (url) =>
                          setDraft({ ...draft, heroImageUrl: url })
                        );
                    }}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-slate-200 hover:border-emerald-500 cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  Foto Profil Perusahaan
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        readFileAsDataUrl(f, 8, (url) =>
                          setDraft({ ...draft, heroProfilePhotoUrl: url })
                        );
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-slate-200 hover:border-cyan-500 cursor-pointer">
                  <Video className="w-4 h-4 text-cyan-400" />
                  Unggah Video Background
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        readFileAsDataUrl(f, 11, (url) =>
                          setDraft({ ...draft, heroVideoBgUrl: url })
                        );
                    }}
                    className="hidden"
                  />
                </label>
                {draft.heroVideoBgUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, heroVideoBgUrl: '' })}
                    className="rounded-xl border border-rose-700/50 bg-rose-950/30 px-3 py-2 text-xs text-rose-300 cursor-pointer"
                  >
                    Hapus Video Background
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Posisi Gambar</label>
                  <select
                    value={draft.heroImagePosition}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        heroImagePosition: e.target.value as 'right' | 'left' | 'background',
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="right">Kanan (Klasik Profesional)</option>
                    <option value="left">Kiri (Teks di Kanan)</option>
                    <option value="background">Latar Penuh Sinematik</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Ukuran Media Hero</label>
                  <select
                    value={draft.heroImageSize}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        heroImageSize: e.target.value as 'sm' | 'md' | 'lg',
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="sm">Ringkas (Small)</option>
                    <option value="md">Seimbang (Medium)</option>
                    <option value="lg">Besar Sinematik (Large)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Desktop / Mobile Preview Pane */}
          <div className="xl:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Pratinjau Langsung (Desktop & Mobile)
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile
                </button>
              </div>
            </div>

            <div className="flex justify-center bg-[#050C18] rounded-xl p-4 border border-slate-800">
              <div
                className={`rounded-2xl border border-slate-700 bg-[#0B1A33] overflow-hidden transition-all ${
                  previewDevice === 'mobile' ? 'w-[320px]' : 'w-full'
                }`}
              >
                <div className="relative p-5 space-y-3">
                  {draft.heroVideoBgUrl && (
                    <video
                      src={draft.heroVideoBgUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-2">
                    {draft.heroProfilePhotoUrl && (
                      <img
                        src={draft.heroProfilePhotoUrl}
                        alt="Profile"
                        className="w-8 h-8 rounded-full object-cover border border-white/20"
                      />
                    )}
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: draft.accentColor }}
                    >
                      {draft.heroTagline}
                    </p>
                  </div>

                  <div
                    className={`relative z-10 grid gap-4 items-center ${
                      previewDevice === 'mobile' || draft.heroImagePosition === 'background'
                        ? 'grid-cols-1'
                        : 'grid-cols-12'
                    }`}
                  >
                    <div
                      className={
                        previewDevice === 'mobile' || draft.heroImagePosition === 'background'
                          ? 'space-y-2'
                          : draft.heroImagePosition === 'left'
                          ? 'col-span-7 order-2 space-y-2'
                          : 'col-span-7 space-y-2'
                      }
                    >
                      <h4 className="text-lg font-extrabold text-white leading-tight">
                        {draft.heroTitle}
                      </h4>
                      <p className="text-xs text-slate-300 line-clamp-3">
                        {draft.heroSubtitle}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span
                          className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: draft.primaryColor }}
                        >
                          {draft.heroPrimaryBtnText}
                        </span>
                        <span
                          className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: draft.accentColor }}
                        >
                          {draft.heroSecondaryBtnText}
                        </span>
                      </div>
                    </div>

                    <div
                      className={
                        previewDevice === 'mobile' || draft.heroImagePosition === 'background'
                          ? 'h-32 rounded-xl overflow-hidden'
                          : draft.heroImagePosition === 'left'
                          ? 'col-span-5 order-1 h-40 rounded-xl overflow-hidden'
                          : 'col-span-5 h-40 rounded-xl overflow-hidden'
                      }
                    >
                      <img
                        src={draft.heroImageUrl}
                        alt="Hero Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LOGO, FAVICON & DIVISION LOGOS EDITOR */}
      {tab === 'logos' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Main PT GENVAR WORLD Logo */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">
                Logo Utama PT GENVAR WORLD & Favicon Website
              </h2>
              <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-800 bg-[#071224]">
                {draft.customSiteLogoUrl ? (
                  <img
                    src={draft.customSiteLogoUrl}
                    alt="Custom Site Logo"
                    style={{ width: draft.logoSizePx, height: draft.logoSizePx }}
                    className="object-contain rounded-lg"
                  />
                ) : (
                  <DivisionEmblem divisionId="gjtv_hd" size={draft.logoSizePx} />
                )}
                <div className="text-xs">
                  <p className="font-bold text-white">Preview Header Logo</p>
                  <p className="text-slate-400">
                    Ukuran: {draft.logoSizePx}px · Posisi: {draft.logoPosition}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Unggah Logo Utama (PNG/JPG/SVG/WebP)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        readFileAsDataUrl(f, 4, (url) =>
                          setDraft({ ...draft, customSiteLogoUrl: url })
                        );
                    }}
                    className="hidden"
                  />
                </label>
                {draft.customSiteLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, customSiteLogoUrl: '' })}
                    className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
                  >
                    Reset Logo Bawaan
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Ukuran Logo ({draft.logoSizePx} px)
                  </label>
                  <input
                    type="range"
                    min={24}
                    max={64}
                    value={draft.logoSizePx}
                    onChange={(e) =>
                      setDraft({ ...draft, logoSizePx: Number(e.target.value) })
                    }
                    className="w-full accent-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Posisi Header</label>
                  <select
                    value={draft.logoPosition}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        logoPosition: e.target.value as 'left' | 'center',
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="left">Kiri (Standar Navigasi)</option>
                    <option value="center">Tengah (Editorial)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Favicon Editor */}
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <h2 className="text-sm font-bold text-white">Favicon Tab Browser Resmi</h2>
              <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-800 bg-[#071224]">
                {draft.customFaviconUrl ? (
                  <img
                    src={draft.customFaviconUrl}
                    alt="Favicon"
                    className="w-10 h-10 object-contain rounded"
                  />
                ) : (
                  <DivisionEmblem divisionId="pt_genvar_world" size={40} />
                )}
                <div className="text-xs">
                  <p className="font-bold text-white">Ikon Tab Browser</p>
                  <p className="text-slate-400">
                    Otomatis diperbarui pada metadata ikon tab aktif.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Ganti Favicon (PNG/SVG/WebP)
                  <input
                    type="file"
                    accept="image/png,image/webp,image/svg+xml,image/x-icon"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        readFileAsDataUrl(f, 2, (url) =>
                          setDraft({ ...draft, customFaviconUrl: url })
                        );
                    }}
                    className="hidden"
                  />
                </label>
                {draft.customFaviconUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, customFaviconUrl: '' })}
                    className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
                  >
                    Reset Favicon
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Per-Division Logos Editor */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Editor Logo Masing-Masing Anak Perusahaan & Divisi ({OFFICIAL_DIVISIONS.length} Divisi)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {OFFICIAL_DIVISIONS.map((div) => {
                const customUrl = draft.divisionLogosJson?.[div.id];
                return (
                  <div
                    key={div.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <DivisionEmblem
                        divisionId={div.id}
                        size={36}
                        customUrl={customUrl}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{div.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {customUrl ? 'Logo Kustom Aktif' : 'Logo SVG Resmi'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <label className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:border-blue-500 cursor-pointer">
                        Ganti
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              readFileAsDataUrl(f, 3, (url) =>
                                setDraft({
                                  ...draft,
                                  divisionLogosJson: {
                                    ...(draft.divisionLogosJson || {}),
                                    [div.id]: url,
                                  },
                                })
                              );
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      {customUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...(draft.divisionLogosJson || {}) };
                            delete next[div.id];
                            setDraft({ ...draft, divisionLogosJson: next });
                          }}
                          className="text-[11px] text-rose-400 hover:text-rose-300 px-1 cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MOTION, AUDIO & MODULE VISIBILITY */}
      {tab === 'motion' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
            <h2 className="text-sm font-bold text-white">
              Pengaturan Animasi (Motion) & Pengalaman Suara
            </h2>
            <div>
              <label className="text-xs text-slate-300 block mb-1.5">
                Preset Animasi Perpindahan & Kartu
              </label>
              <select
                value={draft.motionPreset}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    motionPreset: e.target.value as 'cinematic' | 'minimal' | 'energetic',
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                <option value="cinematic">Cinematic International (Halus & Berkelas)</option>
                <option value="energetic">Energetic Broadcast (Dinamis & Cepat)</option>
                <option value="minimal">Minimal Ultra-Fast (Hemat Baterai)</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.smoothScroll}
                onChange={(e) => setDraft({ ...draft, smoothScroll: e.target.checked })}
                className="accent-blue-500"
              />
              Aktifkan Smooth Scrolling Global
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.uiSfxEnabled}
                onChange={(e) => setDraft({ ...draft, uiSfxEnabled: e.target.checked })}
                className="accent-emerald-500"
              />
              Aktifkan Efek Suara Interaktif Ringan (saat pengguna berinteraksi)
            </label>
            <p className="text-[11px] text-slate-400">
              Catatan: Musik latar ambient pada header tetap memakai tombol Play/Pause/Mute/Volume manual agar mematuhi kebijakan anti-autoplay browser.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">
              Visibilitas Modul di Halaman Depan
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: 'creative_studio', label: 'GENVAR Creative Studio' },
                { id: 'creator_platforms', label: 'YouTube, TikTok & AI' },
                { id: 'media_gallery', label: 'GENVAR Media Gallery' },
                { id: 'whatsapp_center', label: 'WhatsApp & WA Business' },
                { id: 'ecommerce', label: 'GENVAR E-Commerce' },
                { id: 'genvar_connect', label: 'GENVAR CONNECT' },
              ].map((m) => {
                const isVisible = draft.moduleVisibilityJson?.[m.id] !== false;
                return (
                  <label
                    key={m.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#071224] p-2.5 text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          moduleVisibilityJson: {
                            ...(draft.moduleVisibilityJson || {}),
                            [m.id]: e.target.checked,
                          },
                        })
                      }
                      className="accent-blue-500"
                    />
                    <span className="truncate">{m.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: VERSION HISTORY & ROLLBACK */}
      {tab === 'history' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">
            Riwayat Perubahan & Pemulihan (Rollback 1-Klik)
          </h2>
          {historyList.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada riwayat versi tersimpan.</p>
          ) : (
            <div className="space-y-2.5">
              {historyList.map((ver) => (
                <div
                  key={ver.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        Versi v{ver.versionNumber}
                      </span>
                      {ver.isActive && (
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          SEDANG AKTIF
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Judul: {ver.heroTitle} · Oleh: {ver.updatedByEmail || 'Admin'}
                    </p>
                  </div>
                  {!ver.isActive && ver.id && (
                    <button
                      type="button"
                      onClick={() => handleRollback(ver.id!, ver.versionNumber)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600/60 bg-blue-950/40 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-900/50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Kembalikan Versi Ini
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
