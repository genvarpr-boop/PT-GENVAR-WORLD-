import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Handshake,
  LogIn,
  Plus,
  Send,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import type { CreatorTransactionItem, StudioProjectItem } from '../types/ecosystem.ts';

interface DirectoryCreator {
  id: number;
  displayName: string;
  photoUrl: string;
  creatorTier: string;
  creatorProgram: string;
  bio: string;
  followersCount: number;
}

const CREATOR_PROGRAMS = [
  'Content Creator',
  'Affiliate Creator',
  'Video Creator',
  'Photographer',
  'Animator',
  'Film Maker',
  'Digital Publisher',
];

const GJTV_VERIFICATION_TIERS = [
  {
    name: 'Official GJTV',
    scope: 'Akun penyiaran & unit resmi PT GENVAR WORLD (disetujui Super Admin).',
  },
  {
    name: 'Verified Creator',
    scope: 'Kreator terverifikasi identitas & portofolio orisinal di dalam ekosistem GJTV.',
  },
  {
    name: 'Professional Creator',
    scope: 'Produser film, animator, dan jurnalis dengan rekam karya aktif.',
  },
  {
    name: 'Affiliate Partner',
    scope: 'Mitra afiliasi kampanye resmi GJTV & produk VAR ALAM NUSANTARA.',
  },
  {
    name: 'Official Partner',
    scope: 'Mitra korporasi, sponsor, & lembaga pendidikan terverifikasi redaksi.',
  },
];

const PAYMENT_METHODS = [
  'Bank Transfer (BCA / Mandiri / BRI / BNI)',
  'Virtual Account Indonesia',
  'QRIS',
  'E-Wallet (GoPay / OVO / DANA / ShopeePay)',
  'Payment Gateway Indonesia',
];

function formatIdr(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const CreatorHub: React.FC = () => {
  const { firebaseUser, dbUser, signInWithGoogle, authFetch, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'overview' | 'directory' | 'affiliate' | 'ledger'>(
    'overview'
  );
  const [creators, setCreators] = useState<DirectoryCreator[]>([]);
  const [projects, setProjects] = useState<StudioProjectItem[]>([]);
  const [transactions, setTransactions] = useState<CreatorTransactionItem[]>([]);
  const [selectedProgram, setSelectedProgram] = useState(
    dbUser?.creatorProgram || 'Content Creator'
  );
  const [savingProgram, setSavingProgram] = useState(false);

  // Transaction / Withdrawal form
  const [txType, setTxType] = useState<'creator_earning' | 'brand_deal' | 'withdrawal'>(
    'withdrawal'
  );
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txMethod, setTxMethod] = useState(PAYMENT_METHODS[0]);
  const [txSaving, setTxSaving] = useState(false);
  const [txFeedback, setTxFeedback] = useState<string | null>(null);

  const loadDirectoryAndProjects = useCallback(async () => {
    try {
      const [dirRes, projRes] = await Promise.all([
        fetch('/api/creator/directory'),
        fetch('/api/projects'),
      ]);
      if (dirRes.ok) {
        const d = await dirRes.json();
        setCreators(d.creators || []);
      }
      if (projRes.ok) {
        const p = await projRes.json();
        setProjects(p.projects || []);
      }
    } catch (err) {
      console.error('Creator hub load error:', err);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const res = await authFetch('/api/creator/transactions');
      if (res.ok) {
        const d = await res.json();
        setTransactions(d.transactions || []);
      }
    } catch (err) {
      console.error('Transactions load error:', err);
    }
  }, [firebaseUser, authFetch]);

  useEffect(() => {
    loadDirectoryAndProjects();
  }, [loadDirectoryAndProjects]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    if (dbUser?.creatorProgram) {
      setSelectedProgram(dbUser.creatorProgram);
    }
  }, [dbUser?.creatorProgram]);

  const handleSaveProgram = async () => {
    if (!firebaseUser) return;
    setSavingProgram(true);
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ creatorProgram: selectedProgram }),
      });
      if (res.ok) {
        await refreshProfile();
      }
    } finally {
      setSavingProgram(false);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxFeedback(null);
    const num = Number(txAmount);
    if (!txDesc.trim() || !Number.isFinite(num) || num <= 0) {
      setTxFeedback('Masukkan deskripsi dan nominal IDR yang valid.');
      return;
    }
    setTxSaving(true);
    try {
      const res = await authFetch('/api/creator/transactions', {
        method: 'POST',
        body: JSON.stringify({
          type: txType,
          description: txDesc.trim(),
          amountIdr: num,
          paymentMethod: txMethod,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTxFeedback(d.error || 'Gagal mencatat transaksi.');
      } else {
        setTxDesc('');
        setTxAmount('');
        setTxFeedback(
          `Transaksi tercatat dengan referensi ${d.transaction?.referenceCode || ''}. Status menunggu verifikasi Finance Admin.`
        );
        await loadTransactions();
      }
    } finally {
      setTxSaving(false);
    }
  };

  const ledgerSummary = useMemo(() => {
    let settled = 0;
    let pending = 0;
    for (const tx of transactions) {
      if (tx.status === 'settled' || tx.status === 'approved') {
        settled += tx.amountIdr;
      } else if (tx.status === 'pending') {
        pending += tx.amountIdr;
      }
    }
    return { settled, pending };
  }, [transactions]);

  const affiliateLink = dbUser
    ? `${window.location.origin}/?ref=gjtv-${dbUser.id}`
    : `${window.location.origin}/?ref=gjtv-partner`;

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV CREATOR & MONETIZATION CENTER"
        subtitle="Pusat kreator resmi PT GENVAR WORLD: program talenta, verifikasi internal GJTV, afiliasi, serta buku besar transaksi IDR yang dapat diaudit."
        stepsId={[
          'Masuk dengan Google untuk mengaktifkan profil kreator dan memilih salah satu dari 7 Program Kreator GJTV.',
          'Kelola pengajuan penarikan atau pencatatan pendapatan lewat metode pembayaran Indonesia (Bank, VA, QRIS, E-Wallet).',
          'Seluruh lencana verifikasi GJTV bersifat internal dan hanya diberikan setelah peninjauan resmi Admin GJTV.',
        ]}
        stepsEn={[
          'Sign in with Google to activate your creator profile and choose one of the 7 GJTV Creator Programs.',
          'Record earnings or submit withdrawal requests via Indonesian payment methods (Bank Transfer, VA, QRIS, E-Wallet).',
          'All GJTV verification tiers are ecosystem-scoped and granted strictly upon GJTV Admin review.',
        ]}
        onCreateClick={() => setTab('ledger')}
        createLabel="Catat Transaksi"
      />

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'overview', label: 'Profil & 7 Program' },
          { id: 'directory', label: 'Direktori Kreator & Karya' },
          { id: 'affiliate', label: 'Afiliasi & Kemitraan Brand' },
          { id: 'ledger', label: 'Monetisasi & Pembayaran RI' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() =>
              setTab(item.id as 'overview' | 'directory' | 'affiliate' | 'ledger')
            }
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
            {firebaseUser && dbUser ? (
              <>
                <div className="flex items-center gap-4">
                  {dbUser.photoUrl ? (
                    <img
                      src={dbUser.photoUrl}
                      alt={dbUser.displayName}
                      className="w-14 h-14 rounded-full object-cover border border-slate-700"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center text-lg font-bold text-white">
                      {dbUser.displayName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="text-lg font-bold font-display text-white">
                      {dbUser.displayName}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Tier Internal:{' '}
                      <span className="text-emerald-400 font-semibold">
                        {dbUser.creatorTier}
                      </span>{' '}
                      · Role: {dbUser.role}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    Pilih Program Kreator Aktif (7 Program Resmi)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={selectedProgram}
                      onChange={(e) => setSelectedProgram(e.target.value)}
                      className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    >
                      {CREATOR_PROGRAMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleSaveProgram}
                      disabled={savingProgram}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      {savingProgram ? 'Menyimpan...' : 'Simpan Program'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <h3 className="text-lg font-bold font-display text-white">
                  Bergabung ke Ekosistem Kreator PT GENVAR WORLD
                </h3>
                <p className="text-sm text-slate-300">
                  Masuk dengan Google untuk membuat profil kreator, menerbitkan karya ke portofolio GJTV, dan mengakses buku besar monetisasi resmi.
                </p>
                <button
                  onClick={signInWithGoogle}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Masuk dengan Google
                </button>
              </div>
            )}

            <div className="pt-4 border-t border-slate-800">
              <h4 className="text-sm font-bold text-white mb-3">
                7 Kategori Program Kreator GJTV
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CREATOR_PROGRAMS.map((prog, idx) => (
                  <div
                    key={prog}
                    className="rounded-xl border border-slate-800 bg-[#071224] px-3.5 py-2.5 flex items-center justify-between"
                  >
                    <span className="text-xs font-medium text-slate-200">{prog}</span>
                    <span className="text-[11px] font-mono-tabular text-blue-400">
                      0{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-bold font-display text-white">
                5 Tingkatan Verifikasi Internal GJTV
              </h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Seluruh lencana berlaku eksklusif di dalam platform PT GENVAR WORLD / GJTV setelah validasi resmi Admin GJTV (bukan klaim centang platform eksternal).
            </p>
            <div className="space-y-2.5">
              {GJTV_VERIFICATION_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-3"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {tier.name}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1">{tier.scope}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'directory' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-blue-400" />
              <h3 className="text-base font-bold font-display text-white">
                Direktori Kreator Terdaftar ({creators.length})
              </h3>
            </div>
            {creators.length === 0 ? (
              <p className="text-sm text-slate-400">
                Belum ada kreator terdaftar di database. Masuk dengan Google untuk mendaftarkan profil pertama.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {creators.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      {c.photoUrl ? (
                        <img
                          src={c.photoUrl}
                          alt={c.displayName}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-blue-700 flex items-center justify-center text-sm font-bold text-white">
                          {c.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {c.displayName}
                        </p>
                        <p className="text-[11px] text-emerald-400 truncate">
                          {c.creatorProgram} · {c.creatorTier}
                        </p>
                      </div>
                    </div>
                    {c.bio && (
                      <p className="text-xs text-slate-400 line-clamp-2">{c.bio}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6">
            <h3 className="text-base font-bold font-display text-white mb-4">
              Portofolio Karya Publik Studio ({projects.length})
            </h3>
            {projects.length === 0 ? (
              <p className="text-sm text-slate-400">
                Belum ada proyek studio yang disimpan ke database. Simpan karya dari Film, Animasi, Gambar, atau Desain Studio untuk menampilkannya di sini.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.slice(0, 12).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5"
                  >
                    <p className="text-[11px] text-blue-400 font-semibold uppercase">
                      {p.module} · {p.category}
                    </p>
                    <h4 className="text-sm font-bold text-white truncate">{p.title}</h4>
                    {p.summary && (
                      <p className="text-xs text-slate-400 line-clamp-2">{p.summary}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'affiliate' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Handshake className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold font-display text-white">
              Pusat Kemitraan Brand & Tautan Afiliasi Resmi
            </h3>
          </div>
          <p className="text-sm text-slate-300 max-w-3xl">
            Kreator terverifikasi dapat membagikan tautan kemitraan resmi untuk kampanye produk PT GENVAR WORLD, film dokumenter VAR ALAM NUSANTARA, maupun sponsor penyiaran GJTV.
          </p>

          <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
            <p className="text-xs text-slate-400">Tautan Rujukan Resmi Anda</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs text-emerald-300 font-mono-tabular break-all">
                {affiliateLink}
              </code>
              <button
                onClick={() => navigator.clipboard.writeText(affiliateLink)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Salin Tautan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: 'Sponsor Program GJTV News & Doc',
                desc: 'Kemitraan produksi konten berita dan dokumenter Nusantara.',
              },
              {
                title: 'Kampanye VAR ALAM NUSANTARA',
                desc: 'Kolaborasi produk ramah lingkungan dan eduwisata alam Indonesia.',
              },
              {
                title: 'Lisensi IP & Desain GJ STUDIO',
                desc: 'Pemasaran aset vektor, template opening TV, dan merchandise resmi.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5"
              >
                <Award className="w-5 h-5 text-blue-400" />
                <h4 className="text-sm font-bold text-white">{item.title}</h4>
                <p className="text-xs text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-6">
          {!firebaseUser ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-8 text-center space-y-3">
              <Wallet className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-base font-bold text-white">
                Masuk untuk Mengakses Buku Besar Monetisasi Kreator
              </h3>
              <p className="text-xs text-slate-400">
                Seluruh catatan transaksi IDR dan pengajuan penarikan terikat ke akun terautentikasi Anda.
              </p>
              <button
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Google
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
                  <p className="text-xs text-slate-400">Transaksi Disetujui / Selesai</p>
                  <p className="text-2xl font-bold font-mono-tabular text-emerald-400 mt-1">
                    {formatIdr(ledgerSummary.settled)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
                  <p className="text-xs text-slate-400">Menunggu Verifikasi Finance</p>
                  <p className="text-2xl font-bold font-mono-tabular text-amber-300 mt-1">
                    {formatIdr(ledgerSummary.pending)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
                  <p className="text-xs text-slate-400">Total Entri Buku Besar</p>
                  <p className="text-2xl font-bold font-mono-tabular text-white mt-1">
                    {transactions.length}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleCreateTransaction}
                  className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-blue-400" />
                    <h3 className="text-base font-bold font-display text-white">
                      Catat Transaksi / Pengajuan Penarikan
                    </h3>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Jenis Entri</label>
                    <select
                      value={txType}
                      onChange={(e) =>
                        setTxType(
                          e.target.value as 'creator_earning' | 'brand_deal' | 'withdrawal'
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    >
                      <option value="withdrawal">Pengajuan Penarikan Dana (Payout)</option>
                      <option value="creator_earning">Klaim Honorarium Karya / Konten</option>
                      <option value="brand_deal">Catatan Kampanye Brand / Afiliasi</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Metode Pembayaran Indonesia
                    </label>
                    <select
                      value={txMethod}
                      onChange={(e) => setTxMethod(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Nominal (IDR)</label>
                    <input
                      type="number"
                      min={1000}
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="Contoh: 500000"
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Deskripsi & Tujuan Rekening / Referensi
                    </label>
                    <input
                      required
                      value={txDesc}
                      onChange={(e) => setTxDesc(e.target.value)}
                      placeholder="Contoh: Pencairan honor dokumenter Nusantara"
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    />
                  </div>

                  {txFeedback && (
                    <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-800/60 rounded-lg px-3 py-2">
                      {txFeedback}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={txSaving}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {txSaving ? 'Mengirim...' : 'Kirim ke Buku Besar Audit'}
                  </button>
                </form>

                <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold font-display text-white">
                      Riwayat Transaksi Terverifikasi
                    </h3>
                    <button
                      onClick={() => setTab('ledger')}
                      className="inline-flex items-center gap-1 text-xs text-blue-400"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Audit Ledger
                    </button>
                  </div>

                  {transactions.length === 0 ? (
                    <p className="text-sm text-slate-400 py-8 text-center">
                      Belum ada transaksi tercatat. Setiap klaim dan penarikan yang Anda kirim akan muncul di sini secara kronologis.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 text-slate-400">
                          <tr>
                            <th className="py-2 pr-3">Referensi</th>
                            <th className="py-2 pr-3">Deskripsi & Metode</th>
                            <th className="py-2 pr-3 text-right">Nominal</th>
                            <th className="py-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 pr-3 font-mono-tabular text-blue-300">
                                {tx.referenceCode}
                              </td>
                              <td className="py-3 pr-3">
                                <p className="text-white font-medium">{tx.description}</p>
                                <p className="text-[11px] text-slate-400">
                                  {tx.paymentMethod}
                                </p>
                              </td>
                              <td className="py-3 pr-3 text-right font-mono-tabular font-semibold text-white">
                                {formatIdr(tx.amountIdr)}
                              </td>
                              <td className="py-3 text-right">
                                <span
                                  className={`font-semibold uppercase text-[11px] ${
                                    tx.status === 'approved' || tx.status === 'settled'
                                      ? 'text-emerald-400'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
