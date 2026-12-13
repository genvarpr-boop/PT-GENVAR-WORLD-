import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Briefcase,
  Calculator,
  ExternalLink,
  FileText,
  Globe,
  Landmark,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { ExpansionGenlokerEntryItem } from '../types/ecosystem.ts';

export const GenlokerModule: React.FC<{ onBackHome: () => void }> = ({ onBackHome }) => {
  const { firebaseUser } = useAuth();
  const [tab, setTab] = useState<'jobs' | 'cv_tracker' | 'ai_interview' | 'salary_fx' | 'government'>('jobs');

  const [entries, setEntries] = useState<ExpansionGenlokerEntryItem[]>([]);
  const [countries, setCountries] = useState<Array<{ code: string; name: string; currency: string }>>([]);
  const [fx, setFx] = useState<{ rates: Record<string, number>; isLive: boolean; sourceLabel: string }>({
    rates: { USD: 1, IDR: 15850, MYR: 4.45, SGD: 1.34, JPY: 154, KRW: 1390, SAR: 3.75, GBP: 0.79, AUD: 1.53, EUR: 0.94 },
    isLive: false,
    sourceLabel: 'Memuat kurs...',
  });

  // Job filters
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [eduFilter, setEduFilter] = useState('Semua');
  const [expFilter, setExpFilter] = useState('Semua');
  const [searchQ, setSearchQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // Private CV & Application form
  const [cvName, setCvName] = useState('');
  const [cvCountry, setCvCountry] = useState('ID');
  const [cvEdu, setCvEdu] = useState('SMA/SMK');
  const [cvSkills, setCvSkills] = useState('');
  const [cvSummary, setCvSummary] = useState('');
  const [cvFileNote, setCvFileNote] = useState('');

  // Cover letter & AI interview
  const [aiRole, setAiRole] = useState('Software Engineer / Staf Operasional');
  const [aiCountry, setAiCountry] = useState('Indonesia');
  const [aiMode, setAiMode] = useState<'interview' | 'cover_letter'>('interview');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiOutput, setAiOutput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Salary & currency calculator
  const [salaryAmount, setSalaryAmount] = useState(6500000);
  const [salaryPeriod, setSalaryPeriod] = useState<'month' | 'year' | 'hour'>('month');
  const [fromCurrency, setFromCurrency] = useState('IDR');
  const [toCurrency, setToCurrency] = useState('USD');

  const loadData = async () => {
    setLoading(true);
    try {
      const [entRes, fxRes] = await Promise.all([
        megaApiFetch<{ entries: ExpansionGenlokerEntryItem[]; countries: Array<{ code: string; name: string; currency: string }> }>(
          '/api/expansion/genloker/entries'
        ),
        megaApiFetch<{ fx: { rates: Record<string, number>; isLive: boolean; sourceLabel: string } }>(
          '/api/expansion/genloker/fx'
        ),
      ]);
      setEntries(entRes.entries || []);
      setCountries(entRes.countries || []);
      if (fxRes.fx) setFx(fxRes.fx);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal memuat data GENLOKER.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [firebaseUser]);

  const jobListings = useMemo(() => {
    return entries.filter((e) => {
      if (e.entryKind !== 'job') return false;
      if (countryFilter !== 'ALL' && e.countryCode !== countryFilter) return false;
      if (eduFilter !== 'Semua' && !e.educationLevel.toLowerCase().includes(eduFilter.toLowerCase())) return false;
      if (expFilter !== 'Semua' && !e.experienceLevel.toLowerCase().includes(expFilter.toLowerCase())) return false;
      if (searchQ.trim()) {
        const q = searchQ.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.organization.toLowerCase().includes(q) ||
          e.sector.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [entries, countryFilter, eduFilter, expFilter, searchQ]);

  const myPrivateEntries = useMemo(
    () => entries.filter((e) => e.entryKind === 'cv_profile' || e.entryKind === 'application'),
    [entries]
  );

  const govAndVisaEntries = useMemo(
    () => entries.filter((e) => e.entryKind === 'government' || e.entryKind === 'visa_guide'),
    [entries]
  );

  const handleTrackJob = async (job: ExpansionGenlokerEntryItem) => {
    setNotice('');
    try {
      const res = await megaApiFetch<{ entry: ExpansionGenlokerEntryItem }>('/api/expansion/genloker/entries', {
        method: 'POST',
        body: JSON.stringify({
          entryKind: 'application',
          countryCode: job.countryCode,
          countryName: job.countryName,
          sector: job.sector,
          title: `Lamaran: ${job.title}`,
          organization: job.organization,
          officialUrl: job.officialUrl,
          salaryMonthly: job.salaryMonthly,
          salaryCurrency: job.salaryCurrency,
          status: 'Terkirim',
          summary: `Catatan lamaran ke ${job.organization} (${job.countryName}).`,
        }),
      });
      setEntries((prev) => [res.entry, ...prev]);
      setNotice(`Lamaran "${job.title}" ditambahkan ke pelacak status pribadi Anda.`);
      setTab('cv_tracker');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Silakan masuk dengan Google untuk melacak lamaran.');
    }
  };

  const handleSaveCv = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      const cName = countries.find((c) => c.code === cvCountry)?.name || cvCountry;
      const res = await megaApiFetch<{ entry: ExpansionGenlokerEntryItem }>('/api/expansion/genloker/entries', {
        method: 'POST',
        body: JSON.stringify({
          entryKind: 'cv_profile',
          countryCode: cvCountry,
          countryName: cName,
          sector: 'CV Pribadi',
          title: cvName,
          educationLevel: cvEdu,
          experienceLevel: cvSkills,
          summary: `${cvSummary}${cvFileNote ? `\nBerkas CV: ${cvFileNote}` : ''}`,
          status: 'Tersimpan (Privat)',
        }),
      });
      setEntries((prev) => [res.entry, ...prev]);
      setCvName('');
      setCvSkills('');
      setCvSummary('');
      setCvFileNote('');
      setNotice('CV pribadi berhasil disimpan (hanya dapat dilihat oleh akun Anda).');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menyimpan CV.');
    }
  };

  const handleUpdateAppStatus = async (id: number, status: string) => {
    try {
      const res = await megaApiFetch<{ entry: ExpansionGenlokerEntryItem }>(`/api/expansion/genloker/entries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setEntries((prev) => prev.map((item) => (item.id === id ? res.entry : item)));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const handleDeleteEntry = async (id: number) => {
    try {
      await megaApiFetch(`/api/expansion/genloker/entries/${id}`, { method: 'DELETE' });
      setEntries((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiBusy(true);
    setAiOutput('');
    try {
      const res = await megaApiFetch<{ text: string }>('/api/expansion/genloker/ai-interview', {
        method: 'POST',
        body: JSON.stringify({
          roleTitle: aiRole,
          countryName: aiCountry,
          mode: aiMode,
          answerText: aiAnswer,
        }),
      });
      setAiOutput(res.text || '');
    } catch (err) {
      setAiOutput(err instanceof Error ? err.message : 'Gagal menghubungi AI Wawancara.');
    } finally {
      setAiBusy(false);
    }
  };

  // Salary conversions
  const salaryCalc = useMemo(() => {
    const monthlyBase =
      salaryPeriod === 'month'
        ? salaryAmount
        : salaryPeriod === 'year'
        ? salaryAmount / 12
        : salaryAmount * 173; // 40h/week * 4.33 weeks
    const rateFrom = fx.rates[fromCurrency] || 1;
    const rateTo = fx.rates[toCurrency] || 1;
    const usdMonthly = monthlyBase / rateFrom;
    const targetMonthly = usdMonthly * rateTo;
    return {
      monthlyTarget: targetMonthly,
      yearlyTarget: targetMonthly * 12,
      hourlyTarget: targetMonthly / 173,
    };
  }, [salaryAmount, salaryPeriod, fromCurrency, toCurrency, fx.rates]);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Ekosistem PT GENVAR WORLD
            </button>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                <Briefcase className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                  GENLOKER — Global Job & Public Directory Center
                </h1>
                <p className="text-xs text-slate-300">
                  Lowongan Dunia (ID, MY, SG, JP, KR, SA, US, GB, AU) · CV Privat · Wawancara AI · Konversi Gaji · Direktori Pemerintah
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-blue-800/50 bg-[#071224] px-3.5 py-2 text-[11px] text-blue-200">
            Pengingat Resmi: Jangan pernah membayar biaya penempatan ilegal. Selalu verifikasi kontrak kerja dan visa di portal resmi pemerintah tujuan.
          </div>
        </div>
        <div className="lg:col-span-4 relative min-h-[160px] bg-slate-900">
          <img
            src="/src/assets/images/expansion_genloker_hero_1795590395875.jpg"
            alt="GENLOKER Global Career Network"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1A33] via-transparent to-transparent" />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'jobs', label: `Lowongan Dunia (${jobListings.length})`, icon: Briefcase },
          { id: 'cv_tracker', label: `CV Privat & Status Lamaran (${myPrivateEntries.length})`, icon: FileText },
          { id: 'ai_interview', label: 'Wawancara AI & Surat Lamaran', icon: Bot },
          { id: 'salary_fx', label: 'Kalkulator Gaji & Kurs Dunia', icon: Calculator },
          { id: 'government', label: 'Direktori Pemerintah & Visa Resmi', icon: Landmark },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: JOBS */}
      {tab === 'jobs' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari posisi, sektor, remote..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-9 pr-3 py-2 text-white outline-none"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            >
              <option value="ALL">Semua Negara</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <select
              value={eduFilter}
              onChange={(e) => setEduFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            >
              <option value="Semua">Semua Pendidikan</option>
              <option value="SMA/SMK">Lulusan SMA / SMK</option>
              <option value="Universitas">Lulusan Universitas (S1/D3)</option>
              <option value="Semua Lulusan">Semua Lulusan</option>
            </select>
            <select
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            >
              <option value="Semua">Semua Pengalaman</option>
              <option value="Tanpa Pengalaman">Tanpa Pengalaman</option>
              <option value="Fresh Graduate">Fresh Graduate</option>
              <option value="Profesional">Profesional</option>
            </select>
          </div>

          {loading ? (
            <p className="text-xs text-slate-400">Memuat daftar lowongan internasional...</p>
          ) : jobListings.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300">
              Tidak ada lowongan yang cocok dengan filter saat ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {jobListings.map((job) => (
                <div key={job.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-blue-300">{job.countryName} · {job.sector}</span>
                      <span className="font-mono-tabular font-bold text-emerald-400">
                        {job.salaryMonthly > 0
                          ? `${job.salaryMonthly.toLocaleString('id-ID')} ${job.salaryCurrency}/bln`
                          : 'Sesuai Skema Resmi'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{job.title}</h3>
                    <p className="text-xs text-slate-300 font-semibold">{job.organization}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{job.summary}</p>
                    <div className="text-[11px] text-slate-300 space-y-0.5 pt-1">
                      <p>Pendidikan: {job.educationLevel} · Pengalaman: {job.experienceLevel}</p>
                      <p className="text-amber-300">Syarat Usia & Legalitas: {job.minAgeNote}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                    {job.officialUrl && (
                      <a
                        href={job.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Portal Resmi <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleTrackJob(job)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/60 bg-emerald-950/50 hover:bg-emerald-900/60 px-3.5 py-2 text-xs font-bold text-emerald-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Lacak Lamaran
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRIVATE CV BUILDER & APPLICATION TRACKER */}
      {tab === 'cv_tracker' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveCv} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white">Pembuat CV Privat & Unggah Ringkasan</h2>
            <p className="text-[11px] text-slate-400">
              Data CV disimpan privat (`isPrivate = true`) dan hanya bisa dilihat oleh akun Anda.
            </p>
            <input
              type="text"
              required
              value={cvName}
              onChange={(e) => setCvName(e.target.value)}
              placeholder="Nama Lengkap & Posisi Target"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={cvCountry}
                onChange={(e) => setCvCountry(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={cvEdu}
                onChange={(e) => setCvEdu(e.target.value)}
                placeholder="Pendidikan (SMA/SMK/S1)"
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              />
            </div>
            <input
              type="text"
              value={cvSkills}
              onChange={(e) => setCvSkills(e.target.value)}
              placeholder="Keahlian utama & bahasa (mis. Desain, Bahasa Inggris, Welder)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <textarea
              rows={4}
              value={cvSummary}
              onChange={(e) => setCvSummary(e.target.value)}
              placeholder="Ringkasan pengalaman kerja, sertifikat, dan pencapaian..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <label className="block text-[11px] text-slate-400">
              Lampirkan nama berkas CV lokal (PDF/DOCX):
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setCvFileNote(e.target.files?.[0]?.name || '')}
                className="mt-1 block w-full text-xs text-slate-300"
              />
            </label>
            <button
              type="submit"
              disabled={!firebaseUser}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
            >
              {firebaseUser ? 'Simpan CV Privat' : 'Masuk dengan Google untuk Simpan CV'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">CV Tersimpan & Status Lamaran Saya</h2>
            {!firebaseUser ? (
              <p className="text-xs text-slate-400">Silakan masuk dengan Google di pojok kanan atas untuk melihat dan mengelola CV serta lamaran kerja privat Anda.</p>
            ) : myPrivateEntries.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada CV atau lamaran yang dilacak.</p>
            ) : (
              <div className="space-y-3">
                {myPrivateEntries.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-cyan-400">
                          {item.entryKind === 'cv_profile' ? 'CV Privat' : 'Status Lamaran'} · {item.countryName}
                        </span>
                        <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-slate-300 whitespace-pre-line">{item.summary}</p>
                    {item.entryKind === 'application' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-slate-400">Status:</span>
                        {['Terkirim', 'Seleksi Berkas', 'Wawancara', 'Diterima', 'Belum Lolos'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleUpdateAppStatus(item.id, st)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                              item.status === st ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AI INTERVIEW & COVER LETTER */}
      {tab === 'ai_interview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleRunAi} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-400" /> Asisten Wawancara & Surat Lamaran AI
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAiMode('interview')}
                className={`rounded-xl py-2 font-bold cursor-pointer ${
                  aiMode === 'interview' ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-700'
                }`}
              >
                Latihan Wawancara
              </button>
              <button
                type="button"
                onClick={() => setAiMode('cover_letter')}
                className={`rounded-xl py-2 font-bold cursor-pointer ${
                  aiMode === 'cover_letter' ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-700'
                }`}
              >
                Buat Surat Lamaran
              </button>
            </div>
            <input
              type="text"
              value={aiRole}
              onChange={(e) => setAiRole(e.target.value)}
              placeholder="Jabatan yang dilamar..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <input
              type="text"
              value={aiCountry}
              onChange={(e) => setAiCountry(e.target.value)}
              placeholder="Negara tujuan (Indonesia / Jepang / Singapura...)"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <textarea
              rows={4}
              value={aiAnswer}
              onChange={(e) => setAiAnswer(e.target.value)}
              placeholder={
                aiMode === 'interview'
                  ? 'Tulis jawaban latihan Anda untuk dievaluasi AI (atau kosongkan untuk meminta 5 soal latihan HR)...'
                  : 'Ceritakan pengalaman, pendidikan, dan motivasi Anda...'
              }
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
            />
            <button
              type="submit"
              disabled={aiBusy || !firebaseUser}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 font-bold text-white cursor-pointer"
            >
              {aiBusy ? 'Memproses dengan Gemini AI...' : firebaseUser ? 'Jalankan Pelatih AI' : 'Masuk untuk Menggunakan AI'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
            <h3 className="text-sm font-bold text-white">Hasil Latihan & Rekomendasi</h3>
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 min-h-[240px] text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
              {aiOutput || 'Hasil evaluasi jawaban wawancara atau draf surat lamaran profesional akan tampil di sini.'}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SALARY & CURRENCY CALCULATOR */}
      {tab === 'salary_fx' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" /> Kalkulator Gaji & Konversi Mata Uang Dunia
            </h2>
            <span className={`text-xs font-bold ${fx.isLive ? 'text-emerald-400' : 'text-amber-300'}`}>
              {fx.sourceLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Nominal Gaji</span>
              <input
                type="number"
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Periode Input</span>
              <select
                value={salaryPeriod}
                onChange={(e) => setSalaryPeriod(e.target.value as typeof salaryPeriod)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white outline-none"
              >
                <option value="month">Per Bulan</option>
                <option value="year">Per Tahun</option>
                <option value="hour">Per Jam (173 jam/bln)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Mata Uang Asal</span>
              <select
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              >
                {Object.keys(fx.rates).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Konversi Ke</span>
              <select
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular outline-none"
              >
                {Object.keys(fx.rates).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
              <p className="text-slate-400">Estimasi Gaji Bulanan ({toCurrency})</p>
              <p className="text-xl font-extrabold font-mono-tabular text-emerald-400 mt-1">
                {salaryCalc.monthlyTarget.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {toCurrency}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
              <p className="text-slate-400">Estimasi Gaji Tahunan ({toCurrency})</p>
              <p className="text-xl font-extrabold font-mono-tabular text-blue-300 mt-1">
                {salaryCalc.yearlyTarget.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {toCurrency}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
              <p className="text-slate-400">Estimasi Per Jam ({toCurrency})</p>
              <p className="text-xl font-extrabold font-mono-tabular text-white mt-1">
                {salaryCalc.hourlyTarget.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {toCurrency}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GOVERNMENT & VISA DIRECTORY */}
      {tab === 'government' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 text-xs text-slate-300">
            <strong>Kepatuhan Informasi Publik:</strong> Direktori lembaga pemerintahan dan panduan visa kerja di bawah ini adalah rujukan netral berbasis situs resmi negara masing-masing (bukan klaim kemitraan komersial).
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {govAndVisaEntries.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-emerald-400">
                    {item.entryKind === 'visa_guide' ? 'Panduan Visa Resmi' : 'Direktori Pemerintah'} · {item.countryName}
                  </span>
                  <h3 className="text-base font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-blue-300 font-semibold">{item.organization}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.summary}</p>
                  <p className="text-[11px] text-slate-400">{item.minAgeNote}</p>
                </div>
                {item.officialUrl && (
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300"
                  >
                    Buka Situs Resmi Pemerintah <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
