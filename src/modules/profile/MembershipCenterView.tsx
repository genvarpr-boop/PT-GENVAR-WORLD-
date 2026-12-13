import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  History,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  MembershipTierCode,
  ProfileCenterMePayload,
} from '../../types/ecosystem.ts';
import { AVATAR_FRAME_STYLES, MEMBERSHIP_TIER_DISPLAY } from './BadgeRenderer.tsx';

interface CatalogTierItem {
  tier: MembershipTierCode;
  name: string;
  priceMonthlyLabel: string;
  badgeCode: string | null;
  exclusiveFrame: string;
  exclusiveTheme: string;
  benefits: string[];
}

interface MembershipCenterViewProps {
  payload: ProfileCenterMePayload | null;
  onRefresh: () => Promise<void>;
  onBackDashboard?: () => void;
  embedded?: boolean;
}

export const MembershipCenterView: React.FC<MembershipCenterViewProps> = ({
  payload,
  onRefresh,
  onBackDashboard,
  embedded = false,
}) => {
  const { authFetch } = useAuth();
  const [catalog, setCatalog] = useState<CatalogTierItem[]>([]);
  const [selectedTier, setSelectedTier] = useState<MembershipTierCode | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/profile-center/membership/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.tiers) setCatalog(d.tiers);
      })
      .catch(() => {});
  }, []);

  const membership = payload?.membership;
  const history = payload?.membershipHistory || [];

  const handleSelectTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTier) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authFetch('/api/profile-center/membership/select', {
        method: 'POST',
        body: JSON.stringify({
          tier: selectedTier,
          paymentReference: paymentRefInput,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || 'Gagal memperbarui paket membership.');
        return;
      }
      setNotice(
        selectedTier === 'FREE_MEMBER'
          ? 'Paket beralih ke FREE MEMBER.'
          : 'Pengajuan paket berbayar berhasil dikirim dengan status MENUNGGU VERIFIKASI PEMBAYARAN oleh Admin.'
      );
      setSelectedTier(null);
      setPaymentRefInput('');
      await onRefresh();
    } catch {
      setError('Gagal menghubungi server membership.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="rounded-2xl border border-emerald-500/40 bg-[#060C1D] p-5 flex flex-wrap items-center justify-between gap-4">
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
                PT GENVAR WORLD · GENVAR PREMIUM MEMBERSHIP
              </p>
              <h1 className="text-xl font-extrabold text-white">
                Keanggotaan Resmi, Bingkai Eksklusif & Manfaat Ekosistem
              </h1>
            </div>
          </div>

          {membership && (
            <div className="rounded-xl border border-blue-500/40 bg-[#040712] px-4 py-2 text-right">
              <p className="text-[10px] font-bold uppercase text-slate-400">Status Paket Aktif</p>
              <p className="text-sm font-extrabold text-emerald-300">
                {MEMBERSHIP_TIER_DISPLAY[membership.tier]?.name || membership.tier}
              </p>
              <p className="text-[10px] text-amber-300">
                {membership.tier === 'FREE_MEMBER'
                  ? 'Paket Gratis Aktif'
                  : membership.paymentVerified
                  ? 'Pembayaran Terverifikasi Admin'
                  : 'Menunggu Verifikasi Pembayaran'}
              </p>
            </div>
          )}
        </div>
      )}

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

      {/* Honest Payment Notice */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 flex items-start gap-3 text-xs text-amber-100">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Transparansi Sistem: Pembayaran paket berbayar (Member, Premium, VIP, Business, Creator) tidak pernah dianggap lunas secara otomatis tanpa referensi transaksi dan verifikasi resmi Administrator Keuangan PT GENVAR WORLD.
        </p>
      </div>

      {/* 6 Membership Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {catalog.map((item) => {
          const isCurrent = membership?.tier === item.tier;
          const frameInfo = AVATAR_FRAME_STYLES[item.exclusiveFrame];
          return (
            <div
              key={item.tier}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                isCurrent
                  ? 'border-emerald-400 bg-gradient-to-b from-[#071936] to-[#060C1D] shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                  : 'border-slate-800 bg-[#060C1D] hover:border-blue-500/50'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                      <Crown className="w-4 h-4" />
                      <span>{item.name}</span>
                    </p>
                    <p className="text-lg font-extrabold text-white mt-1 tabular-nums">
                      {item.priceMonthlyLabel}
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="rounded-md border border-emerald-500/60 bg-emerald-950/70 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      DIPILIH
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#040712] p-3 flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full bg-[#0B1A33] shrink-0 ${
                      frameInfo?.borderClass || 'ring-2 ring-blue-500'
                    }`}
                  />
                  <div className="min-w-0 text-[11px]">
                    <p className="font-bold text-white truncate">
                      Bingkai: {frameInfo?.label || item.exclusiveFrame}
                    </p>
                    <p className="text-slate-400 truncate">Tema: {item.exclusiveTheme}</p>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-300">
                  {item.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedTier(item.tier);
                  setError(null);
                  setNotice(null);
                }}
                className={`w-full rounded-xl py-2.5 min-h-[42px] text-xs font-extrabold cursor-pointer ${
                  isCurrent
                    ? 'border border-emerald-500/60 bg-emerald-950/50 text-emerald-200'
                    : 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white hover:opacity-95'
                }`}
              >
                {isCurrent ? 'Kelola Paket Ini' : `Pilih ${item.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Selected Tier Confirmation Form */}
      {selectedTier && (
        <form
          onSubmit={handleSelectTier}
          className="rounded-2xl border border-blue-500/50 bg-[#060C1D] p-5 space-y-4"
        >
          <h3 className="text-sm font-extrabold text-white">
            Konfirmasi Pilihan Membership: {MEMBERSHIP_TIER_DISPLAY[selectedTier]?.name}
          </h3>
          {selectedTier !== 'FREE_MEMBER' && (
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-300">
                Nomor Referensi Pembayaran / Bukti Transfer (Wajib untuk Verifikasi Admin)
              </label>
              <input
                type="text"
                required
                value={paymentRefInput}
                onChange={(e) => setPaymentRefInput(e.target.value)}
                placeholder="Contoh: INV-PGW-2026-88412"
                className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white font-mono"
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
            >
              {busy ? 'Menyimpan...' : 'Simpan & Ajukan Status Paket'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedTier(null)}
              className="rounded-xl border border-slate-700 bg-[#040712] px-4 py-2.5 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Membership History Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#060C1D] p-5 space-y-3">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-400" />
          Riwayat Keanggotaan (Membership History)
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada perubahan paket membership tercatat.</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-slate-800 bg-[#040712] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    {h.fromTier} → <span className="text-emerald-300">{h.toTier}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">{h.note}</p>
                </div>
                <div className="text-right text-[11px] font-mono-tabular">
                  <span className={h.paymentVerified ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                    {h.paymentVerified ? 'VERIFIED' : 'PENDING / FREE'}
                  </span>
                  <p className="text-slate-400">{new Date(h.createdAt).toLocaleString('id-ID')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
