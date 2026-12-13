import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Film,
  Globe,
  HelpCircle,
  Landmark,
  Languages,
  LayoutDashboard,
  Moon,
  Newspaper,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Tv,
  Wallet,
} from 'lucide-react';
import { TrustAndAiMascot3D } from '../../components/expansion/TrustAndAiMascot3D.tsx';
import { formatIdr, megaApiFetch } from '../../components/mega/mega-types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type { GfwBootstrapPayload, GfwCountryItem, ModuleId } from '../../types/ecosystem.ts';
import { GfwBankingAndPaymentPanel } from './GfwBankingAndPaymentPanel.tsx';
import { GfwBusinessAndInvestPanel } from './GfwBusinessAndInvestPanel.tsx';
import { GfwEduSecuritySupportAdminPanel } from './GfwEduSecuritySupportAdminPanel.tsx';
import { GfwGlobe3D } from './GfwGlobe3D.tsx';
import { GfwMediaAndCreatorStudio } from './GfwMediaAndCreatorStudio.tsx';

type GfwTab =
  | 'dashboard'
  | 'banking'
  | 'money'
  | 'payment'
  | 'invest'
  | 'business'
  | 'globe3d'
  | 'countries'
  | 'media_creator'
  | 'news'
  | 'education'
  | 'security'
  | 'support'
  | 'admin';

interface GenvarFinanceWorldPageProps {
  onBackHome: () => void;
  onNavigateEcosystem: (mod: ModuleId) => void;
}

const HERO_IMG = '/src/assets/images/gfw_hero_global_finance_1795784482237.jpg';
const STUDIO_IMG = '/src/assets/images/gfw_media_studio_banner_1795784482342.jpg';

export const GenvarFinanceWorldPage: React.FC<GenvarFinanceWorldPageProps> = ({
  onBackHome,
  onNavigateEcosystem,
}) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<GfwTab>('dashboard');
  const [isDark, setIsDark] = useState(true);
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [showMascot3D, setShowMascot3D] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [fxPair, setFxPair] = useState('USD_IDR');
  const [data, setData] = useState<GfwBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<GfwCountryItem | null>(null);
  const [countrySearch, setCountrySearch] = useState('');

  // Dashboard Ledger & Calendar forms
  const [entryKind, setEntryKind] = useState<'income' | 'expense'>('income');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryCategory, setEntryCategory] = useState('Operasional');
  const [entryAmount, setEntryAmount] = useState('');
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState(new Date().toISOString().slice(0, 10));

  const loadBootstrap = async (pair = fxPair) => {
    try {
      const payload = await megaApiFetch<GfwBootstrapPayload>(
        `/api/finance-world/bootstrap?pair=${encodeURIComponent(pair)}`
      );
      setData(payload);
      if (!selectedCountry && payload.countries?.length) {
        setSelectedCountry(payload.countries[0]);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal memuat GENVAR FINANCE WORLD.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap(fxPair);
  }, [firebaseUser, fxPair]);

  const tabs: Array<{ id: GfwTab; labelId: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', labelId: 'A. Dashboard', labelEn: 'A. Dashboard', icon: LayoutDashboard },
    { id: 'banking', labelId: 'B. Banking (14)', labelEn: 'B. Banking (14)', icon: Landmark },
    { id: 'money', labelId: 'C. Global Money FX', labelEn: 'C. Global Money FX', icon: Coins },
    { id: 'payment', labelId: 'D. Payment (12)', labelEn: 'D. Payment (12)', icon: CreditCard },
    { id: 'invest', labelId: 'E. Investasi', labelEn: 'E. Investments', icon: TrendingUp },
    { id: 'business', labelId: 'F. Keuangan Bisnis', labelEn: 'F. Business Finance', icon: Briefcase },
    { id: 'globe3d', labelId: 'G. Peta Dunia 3D', labelEn: 'G. 3D Financial Map', icon: Globe },
    { id: 'media_creator', labelId: 'H & M. Media Studio & Kreator', labelEn: 'H & M. Media & Creator', icon: Film },
    { id: 'news', labelId: 'I. Berita Keuangan', labelEn: 'I. Financial News', icon: Newspaper },
    { id: 'education', labelId: 'J. Edukasi & Sertifikat', labelEn: 'J. Education & Quiz', icon: BookOpen },
    { id: 'security', labelId: 'K. Pusat Keamanan', labelEn: 'K. Security Center', icon: ShieldCheck },
    { id: 'countries', labelId: 'L. Negara Dunia', labelEn: 'L. World Countries', icon: Building2 },
    { id: 'support', labelId: 'N. Bantuan & AI', labelEn: 'N. Support & AI', icon: HelpCircle },
    ...(isOwner || isAdmin
      ? [{ id: 'admin' as GfwTab, labelId: 'O. Admin Center', labelEn: 'O. Admin Center', icon: Crown }]
      : []),
  ];

  const filteredTabs = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return tabs;
    return tabs.filter(
      (t) => t.labelId.toLowerCase().includes(q) || t.labelEn.toLowerCase().includes(q)
    );
  }, [globalQuery, isOwner, isAdmin]);

  const handleAddLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setNotice('Harap login untuk mencatat transaksi keuangan pribadi Anda.');
      return;
    }
    if (!entryTitle.trim()) return;
    try {
      await megaApiFetch('/api/finance-world/ledger', {
        method: 'POST',
        body: JSON.stringify({
          entryKind,
          serviceCategory: entryCategory,
          title: entryTitle.trim(),
          amount: Math.max(0, Number(entryAmount) || 0),
          currency: 'IDR',
        }),
      });
      setEntryTitle('');
      setEntryAmount('');
      setNotice(
        entryKind === 'income'
          ? 'Pemasukan tercatat di buku kas.'
          : 'Pengeluaran tercatat di buku kas.'
      );
      loadBootstrap();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    }
  };

  const handleAddCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setNotice('Harap login untuk menambah agenda kalender keuangan.');
      return;
    }
    if (!calTitle.trim()) return;
    try {
      await megaApiFetch('/api/finance-world/support-creator', {
        method: 'POST',
        body: JSON.stringify({
          itemKind: 'calendar_event',
          category: 'financial_calendar',
          title: calTitle.trim(),
          scheduledDate: calDate,
        }),
      });
      setCalTitle('');
      setNotice('Jadwal kalender keuangan berhasil disimpan.');
      loadBootstrap();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    }
  };

  const handleExportReport = async (fmt: 'json' | 'csv') => {
    if (!firebaseUser) {
      setNotice('Harap login terlebih dahulu untuk mengekspor laporan keuangan.');
      return;
    }
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch(`/api/finance-world/export?format=${fmt}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gfw-report-${new Date().toISOString().slice(0, 10)}.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setNotice('Gagal mengekspor laporan.');
    }
  };

  const rootBg = isDark ? 'bg-[#050C1B] text-slate-100' : 'bg-slate-100 text-slate-900';
  const cardClass = isDark
    ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-sm';
  const subBoxClass = isDark
    ? 'border-slate-800 bg-slate-950/60 text-slate-200'
    : 'border-slate-200 bg-slate-50 text-slate-800';
  const inputClass = isDark
    ? 'border-slate-700 bg-slate-950 text-white'
    : 'border-slate-300 bg-white text-slate-900';

  const summary = data?.userData?.ledgerSummary || {
    balanceIdr: 0,
    totalIncomeIdr: 0,
    totalExpenseIdr: 0,
    pendingGatewayCount: 0,
    simulationCount: 0,
    verifiedSettledCount: 0,
  };
  const ledgerEntries = data?.userData?.ledgerEntries || [];
  const supportAndCreator = data?.userData?.supportAndCreator || [];
  const calendarEvents = supportAndCreator.filter((i) => i.itemKind === 'calendar_event');
  const creatorWorks = supportAndCreator.filter((i) => i.itemKind === 'creator_work');

  const filteredCountries = (data?.countries || []).filter((c) => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.countryName.toLowerCase().includes(q) ||
      c.countryCode.toLowerCase().includes(q) ||
      c.currencyCode.toLowerCase().includes(q) ||
      c.centralBankName.toLowerCase().includes(q)
    );
  });

  return (
    <div className={`min-h-screen rounded-3xl p-4 sm:p-6 space-y-6 transition-colors ${rootBg}`}>
      {/* Hero Banner & Top Controls */}
      <div className="rounded-3xl border border-blue-900/60 overflow-hidden shadow-2xl bg-[#07132A]">
        <div className="relative h-56 sm:h-64">
          <img
            src={HERO_IMG}
            alt="GENVAR FINANCE WORLD"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#040B1A] via-[#061533]/85 to-transparent p-5 sm:p-7 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-slate-950/70 px-3 py-1.5 text-xs font-bold text-blue-300 hover:bg-blue-600 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {lang === 'id' ? 'Kembali ke PT GENVAR WORLD' : 'Back to PT GENVAR WORLD'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMascot3D((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-600/20 px-3 py-1.5 text-xs font-bold text-emerald-300 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  {showMascot3D ? 'Tutup Maskot 3D' : 'Maskot Robot 3D GENVAR'}
                </button>
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5 text-blue-400" />
                  {lang.toUpperCase()}
                </button>
                <button
                  type="button"
                  onClick={() => setIsDark((d) => !d)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-400" />}
                  {isDark ? 'Dark' : 'Light'}
                </button>
              </div>
            </div>

            <div className="max-w-3xl space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-400">
                POWERED BY PT GENVAR WORLD · GLOBAL DIGITAL FINANCIAL ECOSYSTEM
              </p>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                GENVAR FINANCE WORLD (GFW)
              </h1>
              <p className="text-xs sm:text-sm font-bold text-blue-300 tracking-wide">
                ONE WORLD. ONE FINANCE. ONE FUTURE.
              </p>
            </div>
          </div>
        </div>

        {/* Mandatory Regulatory & Transparency Bar (Section Q) */}
        <div className="bg-[#081938] border-t border-blue-900/60 px-5 py-3 text-[11px] text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Transparansi Regulasi:</strong> PT GENVAR WORLD bukan bank berizin dan tidak menjamin profit investasi. Data pasar/kalkulator bersifat informasi & simulasi; transaksi dana riil diproses hanya melalui mitra bank/gateway berizin OJK & Bank Indonesia.
            </span>
          </div>
          {!firebaseUser && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              Login Google untuk Buku Kas & Sertifikat
            </button>
          )}
        </div>
      </div>

      {/* Optional 3D GENVAR Blue & Green Robot Mascot Stage */}
      {showMascot3D && (
        <div className={`rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center ${cardClass}`}>
          <div className="md:col-span-5">
            <TrustAndAiMascot3D
              styleType="guardian"
              animationMode="wave"
              mood="safe"
              accentHex="#1D4ED8"
              heightClass="h-[240px]"
            />
          </div>
          <div className="md:col-span-7 space-y-2 text-xs">
            <p className="text-emerald-500 font-extrabold uppercase tracking-wider">
              GENVAR FINANCIAL GUARDIAN 3D
            </p>
            <h3 className="text-lg font-extrabold">
              Pemandu Keamanan & Literasi Keuangan Global PT GENVAR WORLD
            </h3>
            <p className="opacity-85 leading-relaxed">
              Halo {dbUser?.displayName || 'Pengguna Global'}! Saya membantu Anda menavigasi Perbankan Dunia, Konversi Kurs Real-Time ECB, Akuntansi Bisnis, Peta Keuangan 3D, Edukasi & Sertifikat, serta menjaga keamanan akun tanpa pernah meminta PIN, kata sandi, atau kode OTP Anda.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('globe3d')}
                className="rounded-xl bg-blue-600 text-white px-3 py-1.5 font-bold cursor-pointer"
              >
                Buka Globe Keuangan 3D
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('support')}
                className="rounded-xl bg-emerald-600 text-white px-3 py-1.5 font-bold cursor-pointer"
              >
                Tanya AI Keuangan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Main Navigation Tabs */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-60" />
            <input
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari seluruh layanan GFW (Banking, FX, Payment, Bisnis, Globe 3D, Keamanan)...'
                  : 'Search all GFW services...'
              }
              className={`w-full rounded-xl border pl-9 pr-3 py-2 text-xs ${inputClass}`}
            />
          </div>
          {data?.fx && (
            <div className="text-xs font-mono tabular-nums flex items-center gap-3">
              <span className="text-emerald-500 font-bold">
                1 USD = Rp {Math.round(data.fx.rates.IDR || 15850).toLocaleString('id-ID')}
              </span>
              <span className="opacity-70">
                1 EUR = Rp {Math.round((data.fx.rates.IDR || 15850) / (data.fx.rates.EUR || 0.92)).toLocaleString('id-ID')}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filteredTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow'
                    : subBoxClass
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lang === 'id' ? t.labelId : t.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-600/15 px-4 py-2.5 text-xs font-semibold text-emerald-400 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className={`rounded-2xl border p-8 text-center text-xs ${cardClass}`}>
          Memuat GENVAR FINANCE WORLD...
        </div>
      ) : (
        <>
          {/* A. GLOBAL FINANCIAL DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Real Summary Cards (Rp 0 on fresh account) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`rounded-2xl border p-4 ${cardClass}`}>
                  <p className="text-xs opacity-70 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-emerald-500" />
                    Saldo Buku Kas Terverifikasi
                  </p>
                  <p className="text-2xl font-black font-mono tabular-nums text-emerald-500 mt-1">
                    {formatIdr(summary.balanceIdr)}
                  </p>
                  <p className="text-[11px] opacity-70 mt-1">
                    Mulai dari Rp 0 · Murni catatan kas pribadi & settlement resmi
                  </p>
                </div>

                <div className={`rounded-2xl border p-4 ${cardClass}`}>
                  <p className="text-xs opacity-70">Total Pemasukan Tercatat</p>
                  <p className="text-2xl font-black font-mono tabular-nums text-blue-500 mt-1">
                    {formatIdr(summary.totalIncomeIdr)}
                  </p>
                  <p className="text-[11px] opacity-70 mt-1">Catatan pemasukan aktual Anda</p>
                </div>

                <div className={`rounded-2xl border p-4 ${cardClass}`}>
                  <p className="text-xs opacity-70">Total Pengeluaran Tercatat</p>
                  <p className="text-2xl font-black font-mono tabular-nums text-rose-400 mt-1">
                    {formatIdr(summary.totalExpenseIdr)}
                  </p>
                  <p className="text-[11px] opacity-70 mt-1">
                    Gateway Pending: {summary.pendingGatewayCount} · Simulasi: {summary.simulationCount}
                  </p>
                </div>

                <div className={`rounded-2xl border p-4 space-y-2 ${cardClass}`}>
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-blue-500" />
                    Laporan Keuangan & Ekspor
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportReport('csv')}
                      className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white py-2 text-xs font-bold cursor-pointer"
                    >
                      Ekspor CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportReport('json')}
                      className="flex-1 rounded-xl border border-emerald-500 text-emerald-400 py-2 text-xs font-bold cursor-pointer"
                    >
                      Ekspor JSON
                    </button>
                  </div>
                </div>
              </div>

              {/* Financial Cashflow Chart + Add Transaction Form */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form onSubmit={handleAddLedger} className={`lg:col-span-5 rounded-2xl border p-5 space-y-3 text-xs ${cardClass}`}>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-500" />
                    Catat Pemasukan / Pengeluaran Pribadi
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEntryKind('income')}
                      className={`rounded-xl py-2 font-bold cursor-pointer ${
                        entryKind === 'income' ? 'bg-emerald-600 text-white' : subBoxClass
                      }`}
                    >
                      + Pemasukan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryKind('expense')}
                      className={`rounded-xl py-2 font-bold cursor-pointer ${
                        entryKind === 'expense' ? 'bg-rose-600 text-white' : subBoxClass
                      }`}
                    >
                      - Pengeluaran
                    </button>
                  </div>
                  <input
                    value={entryTitle}
                    onChange={(e) => setEntryTitle(e.target.value)}
                    placeholder="Keterangan transaksi..."
                    required
                    className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={entryCategory}
                      onChange={(e) => setEntryCategory(e.target.value)}
                      className={`rounded-xl border px-3 py-2 ${inputClass}`}
                    >
                      <option>Operasional</option>
                      <option>Gaji & Pendapatan</option>
                      <option>Tabungan & Dana Darurat</option>
                      <option>Belanja & Tagihan</option>
                      <option>Bisnis & Proyek</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={entryAmount}
                      onChange={(e) => setEntryAmount(e.target.value)}
                      placeholder="Nominal (Rp)"
                      required
                      className={`rounded-xl border px-3 py-2 font-mono ${inputClass}`}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-white py-2.5 font-bold cursor-pointer"
                  >
                    Simpan ke Buku Kas PostgreSQL
                  </button>
                </form>

                {/* Interactive SVG Financial Chart & Stats */}
                <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-blue-500" />
                      Grafik & Statistik Transaksi Nyata ({ledgerEntries.length} entri)
                    </h3>
                    <span className="text-xs font-mono text-emerald-400">
                      Net: {formatIdr(summary.totalIncomeIdr - summary.totalExpenseIdr)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 items-end h-40 rounded-xl bg-[#061024] border border-slate-800 p-5">
                    <div className="flex flex-col items-center justify-end h-full">
                      <div
                        className="w-20 rounded-t-xl bg-emerald-500 transition-all"
                        style={{
                          height: `${
                            Math.max(summary.totalIncomeIdr, summary.totalExpenseIdr, 1) > 0
                              ? Math.max(
                                  8,
                                  Math.round(
                                    (summary.totalIncomeIdr /
                                      Math.max(summary.totalIncomeIdr, summary.totalExpenseIdr, 1)) *
                                      96
                                  )
                                )
                              : 8
                          }%`,
                        }}
                      />
                      <span className="text-[11px] font-bold text-emerald-300 mt-2">Pemasukan</span>
                    </div>
                    <div className="flex flex-col items-center justify-end h-full">
                      <div
                        className="w-20 rounded-t-xl bg-rose-500 transition-all"
                        style={{
                          height: `${
                            Math.max(summary.totalIncomeIdr, summary.totalExpenseIdr, 1) > 0
                              ? Math.max(
                                  8,
                                  Math.round(
                                    (summary.totalExpenseIdr /
                                      Math.max(summary.totalIncomeIdr, summary.totalExpenseIdr, 1)) *
                                      96
                                  )
                                )
                              : 8
                          }%`,
                        }}
                      />
                      <span className="text-[11px] font-bold text-rose-300 mt-2">Pengeluaran</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Financial Calendar, Notifications & Recent Ledger History */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                <div className={`lg:col-span-5 rounded-2xl border p-5 space-y-3 ${cardClass}`}>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-500" />
                    Kalender Keuangan & Pengingat Jadwal
                  </h3>
                  <form onSubmit={handleAddCalendar} className="flex gap-2">
                    <input
                      value={calTitle}
                      onChange={(e) => setCalTitle(e.target.value)}
                      placeholder="Agenda (mis. Bayar Pajak PPN)"
                      className={`flex-1 rounded-xl border px-3 py-2 ${inputClass}`}
                    />
                    <input
                      type="date"
                      value={calDate}
                      onChange={(e) => setCalDate(e.target.value)}
                      className={`rounded-xl border px-2 py-2 ${inputClass}`}
                    />
                    <button type="submit" className="rounded-xl bg-emerald-600 text-white px-3 py-2 font-bold cursor-pointer">
                      +
                    </button>
                  </form>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {calendarEvents.length === 0 ? (
                      <p className="opacity-65">Belum ada jadwal keuangan tersimpan.</p>
                    ) : (
                      calendarEvents.map((ev) => (
                        <div key={ev.id} className={`rounded-xl border p-2.5 flex justify-between ${subBoxClass}`}>
                          <span className="font-bold">{ev.title}</span>
                          <span className="font-mono text-emerald-400">{ev.scheduledDate}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-3 ${cardClass}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold flex items-center gap-2">
                      <Bell className="w-4 h-4 text-blue-500" />
                      Riwayat Transaksi & Notifikasi Status
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('security')}
                      className="text-emerald-400 font-bold hover:underline cursor-pointer"
                    >
                      Keamanan Akun →
                    </button>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {ledgerEntries.length === 0 ? (
                      <p className="opacity-65">
                        Belum ada catatan transaksi. Mulai catat pemasukan, pengeluaran, atau simulasi transfer/pembayaran.
                      </p>
                    ) : (
                      ledgerEntries.slice(0, 12).map((tx) => (
                        <div key={tx.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${subBoxClass}`}>
                          <div>
                            <p className="font-bold">{tx.title}</p>
                            <p className="text-[11px] opacity-70 font-mono">
                              {tx.txCode} · {tx.entryKind} · {tx.status}
                            </p>
                          </div>
                          <p className="font-mono font-extrabold text-emerald-400">
                            {tx.currency} {tx.amount.toLocaleString('id-ID')}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* B, C, D: BANKING, MONEY FX, PAYMENT */}
          {(activeTab === 'banking' || activeTab === 'money' || activeTab === 'payment') && data && (
            <GfwBankingAndPaymentPanel
              mode={activeTab}
              isDark={isDark}
              lang={lang}
              isAuthenticated={Boolean(firebaseUser)}
              gatewayConfigured={data.gatewayConfigured}
              fx={data.fx}
              countries={data.countries}
              banks={data.banksAndPartners}
              ledgerEntries={ledgerEntries}
              onSwitchFxPair={(pair) => setFxPair(pair)}
              onRefreshBootstrap={() => loadBootstrap()}
              onNotify={(msg) => setNotice(msg)}
            />
          )}

          {/* E & F: INVESTMENT & BUSINESS FINANCE */}
          {(activeTab === 'invest' || activeTab === 'business') && data && (
            <GfwBusinessAndInvestPanel
              mode={activeTab}
              isDark={isDark}
              lang={lang}
              isAuthenticated={Boolean(firebaseUser)}
              investments={data.investments}
              businessRecords={data.userData?.businessRecords || []}
              onRefreshBootstrap={() => loadBootstrap()}
              onNotify={(msg) => setNotice(msg)}
            />
          )}

          {/* G: 3D GLOBAL FINANCIAL MAP */}
          {activeTab === 'globe3d' && data && (
            <GfwGlobe3D
              countries={data.countries}
              fx={data.fx}
              selectedCountry={selectedCountry}
              onSelectCountry={(c) => setSelectedCountry(c)}
              isDark={isDark}
              lang={lang}
            />
          )}

          {/* H & M: FINANCIAL MEDIA STUDIO & CREATOR */}
          {activeTab === 'media_creator' && data && (
            <GfwMediaAndCreatorStudio
              isDark={isDark}
              lang={lang}
              isAuthenticated={Boolean(firebaseUser)}
              aiConfigured={data.aiConfigured}
              studioBannerUrl={STUDIO_IMG}
              creatorWorks={creatorWorks}
              onRefreshBootstrap={() => loadBootstrap()}
              onNavigateEcosystem={onNavigateEcosystem}
              onNotify={(msg) => setNotice(msg)}
            />
          )}

          {/* I, J, K, N, O: NEWS, EDUCATION, SECURITY, SUPPORT, ADMIN */}
          {(activeTab === 'news' ||
            activeTab === 'education' ||
            activeTab === 'security' ||
            activeTab === 'support' ||
            activeTab === 'admin') &&
            data && (
              <GfwEduSecuritySupportAdminPanel
                mode={activeTab}
                isDark={isDark}
                lang={lang}
                isAuthenticated={Boolean(firebaseUser)}
                isOwnerOrAdmin={isOwner || isAdmin}
                userEmail={dbUser?.email || ''}
                userName={dbUser?.displayName || ''}
                aiConfigured={data.aiConfigured}
                settings={data.settings}
                news={data.news}
                educationModules={data.educationModules}
                certificates={data.userData?.certificates || []}
                securityEvents={data.userData?.securityEvents || []}
                supportItems={supportAndCreator}
                banksAndPartners={data.banksAndPartners}
                onRefreshBootstrap={() => loadBootstrap()}
                onNotify={(msg) => setNotice(msg)}
              />
            )}

          {/* L: GLOBAL COUNTRIES DIRECTORY (Dedicated Search & Country Detail Pages) */}
          {activeTab === 'countries' && data && (
            <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                    GENVAR GLOBAL COUNTRIES · DIREKTORI SISTEM KEUANGAN NEGARA DUNIA
                  </p>
                  <h2 className="text-xl font-extrabold mt-0.5">
                    Pilih Negara untuk Membuka Halaman Profil Keuangan, Bank Sentral, Regulasi & Pajak
                  </h2>
                </div>
                <input
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Cari negara, kode, mata uang, bank sentral..."
                  className={`rounded-xl border px-3 py-2 text-xs w-64 ${inputClass}`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {filteredCountries.map((c) => {
                  const idrPerUsd = data.fx.rates.IDR || 15850;
                  const unitToIdr = c.currencyCode === 'IDR' ? 1 : idrPerUsd / (data.fx.rates[c.currencyCode] || 1);
                  return (
                    <div key={c.countryCode} className={`rounded-2xl border p-4 space-y-2.5 flex flex-col justify-between ${subBoxClass}`}>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-extrabold">
                            {c.flagEmoji} {c.countryName}
                          </h3>
                          <span className="font-mono font-bold text-emerald-400">
                            {c.currencyCode} ({c.currencySymbol})
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-blue-400">
                          1 {c.currencyCode} ≈ Rp {Math.round(unitToIdr).toLocaleString('id-ID')}
                        </p>
                        <p><strong>Bank Sentral:</strong> {c.centralBankName}</p>
                        <p><strong>Bursa:</strong> {c.stockExchange} ({c.marketIndex})</p>
                        <p className="opacity-80">{c.regulationsSummary}</p>
                        <p className="opacity-80"><strong>Pajak:</strong> {c.taxSummary}</p>
                      </div>
                      <div className="pt-2 border-t border-slate-700/30 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCountry(c);
                            setActiveTab('globe3d');
                          }}
                          className="text-blue-400 font-bold hover:underline cursor-pointer"
                        >
                          Lihat di Peta 3D →
                        </button>
                        {c.centralBankUrl && (
                          <a
                            href={c.centralBankUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-400 font-bold hover:underline"
                          >
                            Layanan Resmi <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* R. ECOSYSTEM INTEGRATIONS FOOTER PANEL */}
      <div className={`rounded-2xl border p-5 space-y-3 ${cardClass}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold flex items-center gap-2 text-emerald-500">
            <Sparkles className="w-4 h-4" />
            Integrasi Ekosistem Resmi PT GENVAR WORLD
          </h3>
          <span className="text-[11px] opacity-70">Single Account · Database & Keamanan Terpadu</span>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'genvar_ai' as ModuleId, label: 'GENVAR AI', icon: Bot },
            { id: 'genvar_connect' as ModuleId, label: 'GENVAR CONNECT', icon: CheckCircle2 },
            { id: 'television' as ModuleId, label: 'GJTV (Televisi & Berita)', icon: Tv },
            { id: 'ecommerce' as ModuleId, label: 'GENVAR Marketplace', icon: ArrowRightLeft },
            { id: 'genvar_partner_center' as ModuleId, label: 'GENVAR Business & Partner', icon: Briefcase },
            { id: 'genvar_education' as ModuleId, label: 'GENVAR Education', icon: BookOpen },
            { id: 'design_center' as ModuleId, label: 'GJ Studio (Design)', icon: Sparkles },
            { id: 'website_builder' as ModuleId, label: 'Build Studio', icon: Building2 },
            { id: 'social_media' as ModuleId, label: 'Social Media Center', icon: Globe },
            { id: 'creator' as ModuleId, label: 'Creator Platform', icon: Crown },
          ].map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigateEcosystem(link.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold hover:border-blue-500 transition cursor-pointer ${subBoxClass}`}
              >
                <Icon className="w-3.5 h-3.5 text-blue-400" />
                {link.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
