import React, { useState } from 'react';
import { CheckCircle2, ImagePlus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { DivisionEmblem } from '../../components/BrandLogos.tsx';
import { playPortalSfx } from './AuthAudioEngine.ts';

interface AdminLogoModalProps {
  currentLogoUrl: string;
  soundEnabled: boolean;
  onClose: () => void;
  onUpdated: (nextLogoUrl: string) => void;
}

export const AdminLogoModal: React.FC<AdminLogoModalProps> = ({
  currentLogoUrl,
  soundEnabled,
  onClose,
  onUpdated,
}) => {
  const { authFetch } = useAuth();
  const { setAuthPortalLogoUrl, refreshSiteConfig } = useSiteConfig();

  const [previewUrl, setPreviewUrl] = useState<string>(currentLogoUrl);
  const [urlInput, setUrlInput] = useState<string>(
    currentLogoUrl.startsWith('data:') ? '' : currentLogoUrl
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setError('Format file harus PNG, JPG, SVG, atau WEBP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran file logo maksimal 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        try {
          const b64 = dataUrl.split(',')[1] || '';
          const decoded = atob(b64);
          if (/<script\b|<foreignObject\b|\bon[a-z]+\s*=|javascript:/i.test(decoded)) {
            setError('SVG mengandung skrip atau event handler yang tidak diizinkan.');
            return;
          }
        } catch {
          setError('File SVG tidak valid.');
          return;
        }
      }
      playPortalSfx('click', soundEnabled);
      setPreviewUrl(dataUrl);
      setUrlInput('');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLogo = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const candidate = urlInput.trim() || previewUrl;
      const res = await authFetch('/api/auth-portal/admin/logo', {
        method: 'PUT',
        body: JSON.stringify({ customLogoUrl: candidate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Gagal menyimpan logo.');
        return;
      }
      const nextUrl = String(data?.settings?.customLogoUrl || '');
      setAuthPortalLogoUrl(nextUrl);
      onUpdated(nextUrl);
      await refreshSiteConfig();
      playPortalSfx('verify_success', soundEnabled);
      setSuccess('Logo PT GENVAR WORLD berhasil diperbarui dan disinkronkan.');
    } catch {
      setError('Terjadi gangguan jaringan saat menyimpan logo.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteResetLogo = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await authFetch('/api/auth-portal/admin/logo', {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d?.error || 'Gagal mereset logo.');
        return;
      }
      setPreviewUrl('');
      setUrlInput('');
      setAuthPortalLogoUrl('');
      onUpdated('');
      await refreshSiteConfig();
      playPortalSfx('click', soundEnabled);
      setSuccess('Logo dikembalikan ke lambang resmi default PT GENVAR WORLD.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-blue-500/40 bg-[#070E20] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-cyan-300">
              <ImagePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Manajemen Logo Resmi (Khusus Admin)</h3>
              <p className="text-[11px] text-slate-400">
                Mendukung PNG, JPG, SVG aman, & WEBP · Sinkron ke Portal Login & Header
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview */}
        <div className="rounded-xl border border-slate-800 bg-[#040712] p-5 flex flex-col items-center gap-3">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
            Pratinjau Langsung Logo
          </span>
          <div className="w-24 h-24 rounded-2xl border border-blue-500/40 bg-[#0B1A33] flex items-center justify-center overflow-hidden p-2 shadow-[0_0_28px_rgba(37,99,235,0.35)]">
            <DivisionEmblem
              divisionId="pt_genvar_world"
              size={76}
              customUrl={urlInput.trim() || previewUrl || undefined}
            />
          </div>
          <p className="text-[11px] text-slate-400 text-center">
            {urlInput.trim() || previewUrl
              ? 'Menampilkan logo kustom Admin sebelum disimpan'
              : 'Menampilkan lambang default resmi PT GENVAR WORLD'}
          </p>
        </div>

        {/* Upload / URL Controls */}
        <div className="space-y-3">
          <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/50 bg-blue-950/25 hover:bg-blue-950/45 py-3 px-4 text-xs font-semibold text-cyan-200 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Pilih File Gambar (PNG / JPG / SVG / WEBP, maks. 2 MB)</span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">
              Atau Tempel URL Logo HTTPS Resmi
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (e.target.value.trim()) {
                  setPreviewUrl(e.target.value.trim());
                }
              }}
              placeholder="https://domain-resmi-anda.com/logo.png"
              className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3 py-2 text-xs text-white focus:border-cyan-400 outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            disabled={busy}
            onClick={handleDeleteResetLogo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-700/60 bg-rose-950/40 hover:bg-rose-900/50 px-3.5 py-2 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus & Reset Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPreviewUrl(currentLogoUrl);
                setUrlInput(currentLogoUrl.startsWith('data:') ? '' : currentLogoUrl);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Batal</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveLogo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:opacity-95 px-4 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{busy ? 'Menyimpan...' : 'Simpan Logo'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
