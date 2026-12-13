import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Download,
  Lock,
  LogIn,
  Plus,
  ShieldAlert,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { PrivateBusinessEntry } from '../types/ecosystem.ts';

const PRIVATE_SECTIONS = [
  'Our Business Story',
  'Private Memories',
  'Business Journey',
  'Special Moments',
  'Future Planning',
  'Business Ideas',
  'Project Planning',
  'Financial Planning',
  'Business Notes',
  'Important Documents',
  'Private Gallery',
  'Personal Messages',
  'Goals & Dreams',
  'Business Timeline',
  'Partnership Records',
  'Achievement Records',
];

function formatIdr(v: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(v);
}

export const PrivateBusiness: React.FC = () => {
  const { firebaseUser, isOwner, isAdmin, signInWithGoogle, authFetch } = useAuth();
  const [records, setRecords] = useState<PrivateBusinessEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState('Semua Seksi');
  const [showForm, setShowForm] = useState(false);

  const [section, setSection] = useState(PRIVATE_SECTIONS[0]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [amountIdr, setAmountIdr] = useState('0');
  const [recordDate, setRecordDate] = useState(new Date().toISOString().slice(0, 10));
  const [coOwnerEmail, setCoOwnerEmail] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const canAccess = Boolean(firebaseUser && (isOwner || isAdmin));

  const loadVault = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/private-business');
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal memuat brankas Genvar Business Private.');
      }
      const data = await res.json();
      setRecords(data.records || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat brankas.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, canAccess]);

  useEffect(() => {
    loadVault();
  }, [loadVault]);

  const filtered = useMemo(() => {
    if (activeSection === 'Semua Seksi') return records;
    return records.filter((r) => r.section === activeSection);
  }, [records, activeSection]);

  const totalFinancialIdr = useMemo(
    () => records.reduce((acc, r) => acc + (Number(r.amountIdr) || 0), 0),
    [records]
  );

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setMediaUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await authFetch('/api/private-business', {
        method: 'POST',
        body: JSON.stringify({
          section,
          title,
          content,
          amountIdr: Number(amountIdr) || 0,
          recordDate,
          coOwnerEmail,
          mediaUrl,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Gagal menyimpan catatan privat.');
      }
      setTitle('');
      setContent('');
      setAmountIdr('0');
      setMediaUrl('');
      setShowForm(false);
      await loadVault();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/private-business/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const exportPrivateBackup = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            vault: 'GENVAR BUSINESS — PRIVATE CO-OWNER VAULT',
            exportedAt: new Date().toISOString(),
            records,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-private-business-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!firebaseUser) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center space-y-4">
        <Lock className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-xl font-bold font-display text-white">
          GENVAR BUSINESS — PRIVATE VAULT
        </h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          Brankas ini hanya dapat diakses oleh Owner & Co-Owner resmi PT GENVAR WORLD melalui Google Sign-In terverifikasi.
        </p>
        <button
          onClick={signInWithGoogle}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          Masuk dengan Akun Owner
        </button>
      </div>
    );
  }

  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-red-900/60 bg-[#0B1A33] p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
        <h2 className="text-lg font-bold font-display text-white">
          Akses Brankas Privat Ditolak
        </h2>
        <p className="text-sm text-slate-300 max-w-md mx-auto">
          Halaman GENVAR PRIVATE BUSINESS bersifat rahasia dan tidak tersedia untuk akun publik ({firebaseUser.email}).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-800/40 bg-[#0B1A33] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-emerald-400">
            CONFIDENTIAL · CO-OWNER VAULT (16 SECTORS)
          </p>
          <h2 className="text-2xl font-bold font-display text-white mt-1 flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-emerald-400" />
            GENVAR BUSINESS — PRIVATE
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Ruang catatan strategis, perencanaan keuangan, dokumen kemitraan, dan memori perjalanan PT GENVAR WORLD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={exportPrivateBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Backup JSON
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Catatan Privat
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
          <p className="text-xs text-slate-400">Total Catatan & Dokumen</p>
          <p className="text-2xl font-bold font-mono-tabular text-white mt-1">
            {records.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
          <p className="text-xs text-slate-400">Akumulasi Nilai Finansial Tercatat</p>
          <p className="text-2xl font-bold font-mono-tabular text-emerald-400 mt-1">
            {formatIdr(totalFinancialIdr)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
          <p className="text-xs text-slate-400">Seksi Tersedia</p>
          <p className="text-2xl font-bold font-mono-tabular text-blue-300 mt-1">
            16 Sektor
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-800 bg-red-950/60 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-emerald-700/60 bg-[#0B1A33] p-6 space-y-4"
        >
          <h3 className="text-base font-bold text-white">
            Simpan Entri Baru ke Brankas Privat
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Seksi (16 Kategori)</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              >
                {PRIVATE_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Judul *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul catatan, ide, atau rencana..."
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Tanggal</label>
              <input
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Nominal Finansial / Anggaran (IDR, opsional)
              </label>
              <input
                type="number"
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Email Co-Owner Terotorisasi (opsional)
              </label>
              <input
                type="email"
                value={coOwnerEmail}
                onChange={(e) => setCoOwnerEmail(e.target.value)}
                placeholder="partner@genvarworld.com"
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Isi Catatan / Dokumen *</label>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan detail rencana bisnis, pesan pribadi, atau pencapaian..."
              className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 cursor-pointer">
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              Lampirkan Gambar / Bukti
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Brankas'}
            </button>
          </div>
        </form>
      )}

      {/* 16 Sections Filter */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setActiveSection('Semua Seksi')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
            activeSection === 'Semua Seksi'
              ? 'bg-emerald-600 text-white'
              : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
          }`}
        >
          Semua Seksi ({records.length})
        </button>
        {PRIVATE_SECTIONS.map((s) => (
          <button
            key={s}
            onClick={() => setActiveSection(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              activeSection === s
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center text-sm text-slate-400">
          Memuat catatan brankas privat...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-10 text-center text-sm text-slate-400">
          Belum ada catatan pada seksi ini. Klik “Tambah Catatan Privat” untuk mulai mendokumentasikan.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-emerald-400 uppercase">
                    {rec.section} · {rec.recordDate}
                  </p>
                  <h4 className="text-base font-bold text-white mt-0.5">{rec.title}</h4>
                </div>
                <button
                  onClick={() => handleDelete(rec.id)}
                  className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                  aria-label="Hapus catatan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {rec.mediaUrl && (
                <img
                  src={rec.mediaUrl}
                  alt={rec.title}
                  className="w-full max-h-48 object-cover rounded-xl border border-slate-800"
                />
              )}

              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                {rec.content}
              </p>

              <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                <span>
                  {rec.coOwnerEmail ? `Co-Owner: ${rec.coOwnerEmail}` : 'Owner Private Note'}
                </span>
                {rec.amountIdr > 0 && (
                  <span className="font-mono-tabular font-semibold text-emerald-300">
                    {formatIdr(rec.amountIdr)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
