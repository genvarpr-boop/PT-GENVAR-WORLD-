import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Flag,
  Globe,
  Info,
  Laptop,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenvarAppFavorite,
  GenvarAppItem,
  GenvarAppReview,
  GenvarAppUpdateItem,
  ModuleId,
} from '../../types/ecosystem.ts';
import { AppIconTile, formatAppPrice, isAppAvailableInCountry } from './AppWorldShared.tsx';

interface AppDetailModalProps {
  app: GenvarAppItem;
  currency: string;
  countryCode: string;
  favorite?: GenvarAppFavorite;
  isAuthenticated: boolean;
  onClose: () => void;
  onToggleFavorite: (appId: number, folderName: string, listStatus: string, personalNote: string) => Promise<void>;
  onRemoveFavorite: (appId: number) => Promise<void>;
  onOpenViaUrlWorld: (targetMod: ModuleId, url?: string) => void;
  onAppUpdated: (appId: number, ratingAvg: number, ratingCount: number) => void;
}

const DEFAULT_FOLDERS = ['Favorit Utama', 'Ingin Dipasang', 'Kerja & Bisnis', 'Desain & Kreator', 'Belajar & AI'];

export const AppDetailModal: React.FC<AppDetailModalProps> = ({
  app,
  currency,
  countryCode,
  favorite,
  isAuthenticated,
  onClose,
  onToggleFavorite,
  onRemoveFavorite,
  onOpenViaUrlWorld,
  onAppUpdated,
}) => {
  const [reviews, setReviews] = useState<GenvarAppReview[]>([]);
  const [updates, setUpdates] = useState<GenvarAppUpdateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [folderName, setFolderName] = useState(favorite?.folderName || 'Favorit Utama');
  const [listStatus, setListStatus] = useState(favorite?.listStatus || 'favorite');
  const [personalNote, setPersonalNote] = useState(favorite?.personalNote || '');
  const [savingFav, setSavingFav] = useState(false);

  // Review state
  const [revRating, setRevRating] = useState(5);
  const [revPlatform, setRevPlatform] = useState(app.platformsJson[0] || 'Android');
  const [revComment, setRevComment] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Report state
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('suspicious_link');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    megaApiFetch<{ reviews: GenvarAppReview[]; updates: GenvarAppUpdateItem[] }>(
      `/api/app-world/apps/${app.id}`
    )
      .then((res) => {
        if (!active) return;
        setReviews(res.reviews || []);
        setUpdates(res.updates || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    megaApiFetch(`/api/app-world/apps/${app.id}/view`, { method: 'POST' }).catch(() => {});
    return () => {
      active = false;
    };
  }, [app.id]);

  const availableInRegion = isAppAvailableInCountry(app, countryCode);

  const handleSaveFav = async () => {
    setSavingFav(true);
    setFeedbackMsg('');
    try {
      await onToggleFavorite(app.id, folderName, listStatus, personalNote);
      setFeedbackMsg('Tersimpan ke koleksi pribadi Anda.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Silakan masuk untuk menyimpan favorit.');
    } finally {
      setSavingFav(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revComment.trim()) return;
    setSubmittingRev(true);
    setFeedbackMsg('');
    try {
      const res = await megaApiFetch<{
        review: GenvarAppReview;
        ratingAvg: number;
        ratingCount: number;
      }>('/api/app-world/reviews', {
        method: 'POST',
        body: JSON.stringify({
          appId: app.id,
          rating: revRating,
          platformUsed: revPlatform,
          comment: revComment,
        }),
      });
      setReviews((prev) => [res.review, ...prev]);
      onAppUpdated(app.id, res.ratingAvg, res.ratingCount);
      setRevComment('');
      setFeedbackMsg('Ulasan berhasil diterbitkan.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Masuk terlebih dahulu untuk mengirim ulasan.');
    } finally {
      setSubmittingRev(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDetails.trim()) return;
    setSubmittingReport(true);
    try {
      await megaApiFetch('/api/app-world/reports', {
        method: 'POST',
        body: JSON.stringify({
          appId: app.id,
          appName: app.name,
          reasonCategory: reportReason,
          details: reportDetails,
        }),
      });
      setReportDetails('');
      setShowReportForm(false);
      setFeedbackMsg('Laporan keamanan dikirim ke Tim Admin PT GENVAR WORLD.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleCopyShare = () => {
    const shareText = `${app.name} (${app.developerName}) — ${app.tagline}\nWebsite Resmi: ${app.officialWebsiteUrl || app.googlePlayUrl || app.appStoreUrl}\nDitemukan melalui GENVAR APP WORLD (PT GENVAR WORLD)`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail ${app.name}`}
    >
      <div className="w-full max-w-4xl rounded-2xl border border-slate-800 bg-[#0B1A33] text-white shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-800 bg-[#071224]">
          <div className="flex items-start gap-4 min-w-0">
            <AppIconTile app={app} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                <span>{app.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {app.sourceStatus === 'genvar_ecosystem'
                    ? 'Ekosistem Resmi PT GENVAR WORLD'
                    : 'Sumber Resmi Terverifikasi'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5 truncate">
                {app.name}
              </h2>
              <p className="text-xs sm:text-sm text-blue-300 font-medium">
                Pengembang: {app.developerName}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Tutup detail aplikasi"
            className="w-10 h-10 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-6">
          {feedbackMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
              {feedbackMsg}
            </div>
          )}

          {/* Key Metadata Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-800 pb-5">
            <div>
              <p className="text-[11px] text-slate-400">Rating & Ulasan</p>
              <p className="text-sm font-bold text-white tabular-nums inline-flex items-center gap-1 mt-0.5">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                {app.ratingAvg.toFixed(1)} ({app.ratingCount.toLocaleString('id-ID')})
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Harga ({currency})</p>
              <p className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                {formatAppPrice(app, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Versi · Ukuran</p>
              <p className="text-sm font-bold text-white tabular-nums mt-0.5">
                v{app.versionLabel} · {app.sizeLabel}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Pembaruan Terakhir</p>
              <p className="text-sm font-bold text-white tabular-nums mt-0.5">
                {app.lastUpdatedDate}
              </p>
            </div>
          </div>

          {/* Regional availability notice */}
          {!availableInRegion && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Catatan Ketersediaan Wilayah ({countryCode})</p>
                <p className="text-amber-200/90 mt-0.5">
                  Aplikasi ini belum tersedia secara resmi di wilayah {countryCode}. {app.regionalNotes}
                </p>
              </div>
            </div>
          )}

          {/* Description & Official Download / Store Links */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">Tentang Aplikasi</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-1.5">
                  {app.description}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-300">Fitur Utama</h4>
                <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(app.featuresJson || []).map((feat) => (
                    <li
                      key={feat}
                      className="text-xs text-slate-200 flex items-center gap-2 rounded-lg border border-slate-800 bg-[#071224] px-3 py-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-300">Kompatibilitas Perangkat & OS</h4>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300">
                  {app.platformsJson.map((plat) => (
                    <span
                      key={plat}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 inline-flex items-center gap-1.5"
                    >
                      {plat === 'Windows' || plat === 'macOS' || plat === 'Linux' ? (
                        <Laptop className="w-3.5 h-3.5 text-blue-400" />
                      ) : (
                        <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      {plat}
                      {app.osCompatibilityJson?.[plat] ? ` (${app.osCompatibilityJson[plat]})` : ''}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-300">Izin Aplikasi yang Diminta</h4>
                <p className="text-xs text-slate-400 mt-1">
                  {(app.permissionsJson || []).length
                    ? app.permissionsJson.join(' · ')
                    : 'Izin standar sistem operasi sesuai kebutuhan fitur.'}
                </p>
              </div>
            </div>

            {/* Official Action Links Column */}
            <div className="lg:col-span-5 space-y-3 rounded-2xl border border-slate-800 bg-[#071224] p-4">
              <h3 className="text-sm font-bold text-white">Sumber Unduh & Akses Resmi</h3>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                PT GENVAR WORLD hanya mengarahkan ke toko resmi & situs pengembang asli. Kami tidak mengunggah ulang atau memodifikasi APK pihak ketiga.
              </p>

              <div className="space-y-2 pt-1">
                {app.googlePlayUrl && (
                  <a
                    href={app.googlePlayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition-colors"
                  >
                    <span>Buka di Google Play Store (Android)</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                {app.appStoreUrl && (
                  <a
                    href={app.appStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs font-bold text-white transition-colors"
                  >
                    <span>Buka di Apple App Store (iPhone / iPad)</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                {app.desktopDownloadUrl && (
                  <a
                    href={app.desktopDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between rounded-xl border border-blue-500/60 bg-blue-950/60 hover:bg-blue-900/60 px-4 py-2.5 text-xs font-bold text-blue-100 transition-colors"
                  >
                    <span>Unduh Resmi Versi PC / Desktop</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                {app.officialApkUrl && (
                  <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3 space-y-1.5">
                    <a
                      href={app.officialApkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between text-xs font-bold text-emerald-300 hover:text-emerald-200"
                    >
                      <span>Halaman Paket Android Resmi Pengembang</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    <p className="text-[11px] text-slate-400">
                      {app.apkSafetyNote} Hanya untuk Android; file APK tidak berjalan di iPhone/iOS.
                    </p>
                  </div>
                )}

                {app.officialWebsiteUrl && (
                  <a
                    href={app.officialWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors"
                  >
                    <span>Kunjungi Website Resmi Pengembang</span>
                    <Globe className="w-4 h-4 shrink-0" />
                  </a>
                )}

                <button
                  onClick={() => onOpenViaUrlWorld('genvar_google_world', app.officialWebsiteUrl)}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 hover:border-blue-500 px-4 py-2.5 text-xs font-semibold text-blue-300 transition-colors cursor-pointer"
                >
                  <span>Telusuri via GENVAR URL WORLD</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {/* Save to Favorites / Folder / Wishlist */}
              <div className="border-t border-slate-800 pt-3 mt-3 space-y-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                  Simpan ke Favorit & Daftar Pribadi
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    aria-label="Folder Favorit"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
                  >
                    {DEFAULT_FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select
                    value={listStatus}
                    onChange={(e) => setListStatus(e.target.value)}
                    aria-label="Status Daftar"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="favorite">Favorit</option>
                    <option value="wishlist">Ingin Dipasang</option>
                    <option value="installed_check">Sudah Terpasang</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  placeholder="Catatan pribadi (opsional)..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveFav}
                    disabled={savingFav}
                    className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingFav ? 'Menyimpan...' : favorite ? 'Perbarui Favorit' : 'Simpan ke Favorit'}
                  </button>
                  {favorite && (
                    <button
                      onClick={() => onRemoveFavorite(app.id)}
                      className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                <button
                  onClick={handleCopyShare}
                  className="text-slate-300 hover:text-white underline-offset-4 hover:underline cursor-pointer"
                >
                  {copiedShare ? 'Tautan Rekomendasi Disalin' : 'Bagikan Rekomendasi Aplikasi'}
                </button>
                <button
                  onClick={() => setShowReportForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Laporkan Masalah
                </button>
              </div>
            </div>
          </div>

          {/* Ownership Transparency Disclaimer */}
          <div className="rounded-xl border border-slate-800 bg-[#071224] px-4 py-3 text-xs text-slate-400 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <span>{app.ownershipDisclaimer}</span>
          </div>

          {/* Report Suspicious App Drawer */}
          {showReportForm && (
            <form
              onSubmit={handleSubmitReport}
              className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-4 space-y-3"
            >
              <h4 className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Laporkan Aplikasi Mencurigakan / Tautan Rusak
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="suspicious_link">Tautan Mencurigakan / Phishing</option>
                  <option value="fake_impersonation">Peniruan Merek / Aplikasi Palsu</option>
                  <option value="broken_link">Tautan Toko Resmi Rusak</option>
                  <option value="outdated_info">Informasi Versi / Harga Usang</option>
                </select>
                <input
                  type="text"
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Jelaskan temuan agar tim keamanan menindaklanjuti..."
                  className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportForm(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  {submittingReport ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
              </div>
            </form>
          )}

          {/* Changelog & Reviews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 border-t border-slate-800 pt-5">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Riwayat Pembaruan</h3>
              {loading ? (
                <p className="text-xs text-slate-400">Memuat riwayat pembaruan...</p>
              ) : updates.length === 0 ? (
                <p className="text-xs text-slate-400">Versi terbaru v{app.versionLabel} ({app.lastUpdatedDate}).</p>
              ) : (
                <div className="space-y-2">
                  {updates.map((u) => (
                    <div key={u.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-bold text-emerald-300 tabular-nums">v{u.versionLabel}</span>
                        <span className="tabular-nums">{u.releaseDate}</span>
                      </div>
                      <p className="text-slate-200 mt-1">{u.changelog}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Ulasan Pengguna</h3>
              {isAuthenticated ? (
                <form onSubmit={handleSubmitReview} className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={revRating}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                      aria-label="Rating Bintang"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value={5}>5 Bintang</option>
                      <option value={4}>4 Bintang</option>
                      <option value={3}>3 Bintang</option>
                      <option value={2}>2 Bintang</option>
                      <option value={1}>1 Bintang</option>
                    </select>
                    <select
                      value={revPlatform}
                      onChange={(e) => setRevPlatform(e.target.value)}
                      aria-label="Perangkat yang Dipakai"
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      {app.platformsJson.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Tulis pengalaman Anda menggunakan aplikasi ini..."
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={submittingRev}
                      className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {submittingRev ? '...' : 'Kirim'}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-xs text-slate-400">Masuk ke akun PT GENVAR WORLD untuk menulis ulasan.</p>
              )}

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada ulasan komunitas untuk aplikasi ini.</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-bold text-white">{rev.authorName} · {rev.platformUsed}</span>
                        <span className="text-amber-400 tabular-nums">{rev.rating}/5 ★</span>
                      </div>
                      <p className="text-slate-300 mt-1">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
