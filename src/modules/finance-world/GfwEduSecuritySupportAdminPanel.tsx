import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  Calculator,
  CheckCircle2,
  Crown,
  ExternalLink,
  HelpCircle,
  Lock,
  MessageSquare,
  Newspaper,
  Printer,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { formatIdr, megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GfwBankPartnerItem,
  GfwCertificateItem,
  GfwEducationModuleItem,
  GfwNewsItem,
  GfwSecurityEventItem,
  GfwSettingsItem,
  GfwSupportCreatorItem,
} from '../../types/ecosystem.ts';

interface GfwEduSecuritySupportAdminPanelProps {
  mode: 'news' | 'education' | 'security' | 'support' | 'admin';
  isDark: boolean;
  lang: 'id' | 'en';
  isAuthenticated: boolean;
  isOwnerOrAdmin: boolean;
  userEmail: string;
  userName: string;
  aiConfigured: boolean;
  settings: GfwSettingsItem | null;
  news: GfwNewsItem[];
  educationModules: GfwEducationModuleItem[];
  certificates: GfwCertificateItem[];
  securityEvents: GfwSecurityEventItem[];
  supportItems: GfwSupportCreatorItem[];
  banksAndPartners: GfwBankPartnerItem[];
  onRefreshBootstrap: () => void;
  onNotify: (msg: string) => void;
}

const FAQ_LIST = [
  {
    q: 'Apakah GENVAR FINANCE WORLD (GFW) adalah bank berizin?',
    a: 'Tidak. PT GENVAR WORLD melalui GFW adalah platform teknologi informasi, simulasi, pembukuan, dan edukasi keuangan. Setiap produk simpanan, transfer dana riil, maupun pembayaran terintegrasi hanya diproses melalui mitra bank dan penyelenggara jasa pembayaran yang berizin resmi (OJK, Bank Indonesia, dan regulator setempat).',
  },
  {
    q: 'Mengapa saldo awal akun saya bernilai Rp 0?',
    a: 'Sesuai prinsip transparansi, sistem tidak pernah menampilkan saldo fiktif atau bonus palsu. Saldo berasal murni dari catatan kas yang Anda input sendiri atau penyelesaian gateway resmi yang terverifikasi.',
  },
  {
    q: 'Apakah GFW menyimpan PIN, kata sandi bank, CVV, atau kode OTP?',
    a: 'Tidak pernah. Sistem memblokir input yang mengandung pola PIN, kata sandi, OTP, CVV, atau nomor kartu pembayaran utuh demi keamanan mutlak pengguna.',
  },
  {
    q: 'Dari mana sumber kurs mata uang dunia di GFW?',
    a: 'Kurs mata uang diambil secara langsung dari server Frankfurter / European Central Bank (ECB) serta patokan resmi USD untuk mata uang terkait, lengkap dengan indikator status Live atau Fallback.',
  },
];

export const GfwEduSecuritySupportAdminPanel: React.FC<GfwEduSecuritySupportAdminPanelProps> = ({
  mode,
  isDark,
  lang,
  isAuthenticated,
  isOwnerOrAdmin,
  userEmail,
  userName,
  aiConfigured,
  settings,
  news,
  educationModules,
  certificates,
  securityEvents,
  supportItems,
  onRefreshBootstrap,
  onNotify,
}) => {
  // News
  const [newsCat, setNewsCat] = useState('all');

  // Education & Quiz + 4 Calculators
  const [activeEdu, setActiveEdu] = useState<GfwEducationModuleItem | null>(educationModules[0] || null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{ scorePct: number; passed: boolean; certificate?: GfwCertificateItem | null } | null>(null);
  const [calcLoanAmount, setCalcLoanAmount] = useState('300000000');
  const [calcLoanRate, setCalcLoanRate] = useState('8.5');
  const [calcLoanMonths, setCalcLoanMonths] = useState('60');
  const [calcTaxBase, setCalcTaxBase] = useState('50000000');
  const [calcTaxRate, setCalcTaxRate] = useState('11');
  const [calcRetireTarget, setCalcRetireTarget] = useState('2000000000');
  const [calcRetireYears, setCalcRetireYears] = useState('20');

  // Security Center
  const [consentAnalytics, setConsentAnalytics] = useState(true);
  const [consentPartnerShare, setConsentPartnerShare] = useState(false);
  const [fraudTitle, setFraudTitle] = useState('');
  const [fraudDetails, setFraudDetails] = useState('');

  // Customer Center & AI Financial Assistant
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [ticketKind, setTicketKind] = useState<'support_chat' | 'support_ticket' | 'complaint'>('support_ticket');
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketBody, setTicketBody] = useState('');

  // Admin overview
  const [adminData, setAdminData] = useState<{
    totalRegisteredUsers: number;
    partnerApps: GfwBankPartnerItem[];
    tickets: GfwSupportCreatorItem[];
    fraudReports: GfwSecurityEventItem[];
    recentAudit: Array<{ id: number; actorEmail: string; action: string; details: string; createdAt: string }>;
    gatewayConfigured: boolean;
    aiConfigured: boolean;
  } | null>(null);
  const [newNewsTitle, setNewNewsTitle] = useState('');
  const [newNewsCat, setNewNewsCat] = useState('world_economy');
  const [newNewsSummary, setNewNewsSummary] = useState('');
  const [newNewsSource, setNewNewsSource] = useState('Bank Indonesia / GFW Research');
  const [newNewsUrl, setNewNewsUrl] = useState('https://www.bi.go.id');
  const [newCountryCode, setNewCountryCode] = useState('');
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryCurrency, setNewCountryCurrency] = useState('');
  const [newCountryCentralBank, setNewCountryCentralBank] = useState('');
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<number, string>>({});

  useEffect(() => {
    if (mode === 'admin' && isOwnerOrAdmin && isAuthenticated) {
      megaApiFetch<typeof adminData>('/api/finance-world/admin/overview')
        .then((res) => setAdminData(res))
        .catch(() => {});
    }
  }, [mode, isOwnerOrAdmin, isAuthenticated]);

  const cardClass = isDark
    ? 'border-slate-800 bg-[#0B1A33] text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-sm';
  const subBoxClass = isDark
    ? 'border-slate-800 bg-slate-950/60 text-slate-200'
    : 'border-slate-200 bg-slate-50 text-slate-800';
  const inputClass = isDark
    ? 'border-slate-700 bg-slate-950 text-white'
    : 'border-slate-300 bg-white text-slate-900';

  if (mode === 'news') {
    const filteredNews = news.filter((n) => newsCat === 'all' || n.category === newsCat);
    return (
      <div className="space-y-5">
        <div className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
              GENVAR GLOBAL FINANCIAL NEWS
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">
              Berita Ekonomi Dunia, Perbankan, Kurs, Investasi, Saham, Korporasi & Fintech
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { k: 'all', l: 'Semua Kategori' },
              { k: 'world_economy', l: 'Ekonomi Dunia' },
              { k: 'banking', l: 'Perbankan' },
              { k: 'currencies', l: 'Mata Uang' },
              { k: 'investments', l: 'Investasi' },
              { k: 'stock_markets', l: 'Pasar Saham' },
              { k: 'corporate', l: 'Perusahaan & Bisnis' },
              { k: 'fintech', l: 'Teknologi Keuangan' },
              { k: 'country_economy', l: 'Ekonomi Negara' },
            ].map((c) => (
              <button
                key={c.k}
                type="button"
                onClick={() => setNewsCat(c.k)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  newsCat === c.k ? 'bg-blue-600 text-white' : subBoxClass
                }`}
              >
                {c.l}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNews.map((n) => (
              <article key={n.id} className={`rounded-2xl border overflow-hidden flex flex-col ${subBoxClass}`}>
                <img src={n.imageUrl} alt={n.title} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-emerald-500 uppercase">{n.category.replace('_', ' ')} · {n.countryCode}</span>
                      <span className="opacity-70">{n.publishedAt}</span>
                    </div>
                    <h3 className="font-extrabold text-sm leading-snug">{n.title}</h3>
                    <p className="text-xs opacity-80 leading-relaxed">{n.summary}</p>
                    <p className="text-[11px] opacity-75 leading-relaxed">{n.body}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-700/30 flex items-center justify-between text-[11px]">
                    <span className="font-semibold opacity-80">{n.sourceName}</span>
                    {n.sourceUrl && (
                      <a
                        href={n.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 font-bold hover:underline"
                      >
                        Sumber <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'education') {
    const selectedEdu = activeEdu || educationModules[0] || null;

    // Loan calculator (Annuity)
    const pLoan = Math.max(0, Number(calcLoanAmount) || 0);
    const rMonthly = (Number(calcLoanRate) || 0) / 100 / 12;
    const mCount = Math.max(1, Number(calcLoanMonths) || 1);
    const monthlyInstallment =
      rMonthly > 0
        ? (pLoan * rMonthly * Math.pow(1 + rMonthly, mCount)) / (Math.pow(1 + rMonthly, mCount) - 1)
        : pLoan / mCount;

    const taxCalculated = (Math.max(0, Number(calcTaxBase) || 0) * (Number(calcTaxRate) || 0)) / 100;
    const retireMonthlySave =
      Math.max(0, Number(calcRetireTarget) || 0) / (Math.max(1, Number(calcRetireYears) || 1) * 12);

    const handleQuizSubmit = async () => {
      if (!selectedEdu) return;
      if (!isAuthenticated) {
        onNotify('Harap login untuk mengirimkan jawaban kuis dan memperoleh sertifikat.');
        return;
      }
      const answers = (selectedEdu.quizJson || []).map((_, idx) => quizAnswers[idx] ?? -1);
      try {
        const res = await megaApiFetch<{
          scorePct: number;
          passed: boolean;
          certificate?: GfwCertificateItem | null;
        }>(`/api/finance-world/education/${selectedEdu.slug}/quiz`, {
          method: 'POST',
          body: JSON.stringify({ answers, recipientName: userName || userEmail }),
        });
        setQuizResult(res);
        if (res.passed) {
          onNotify(`Selamat! Anda lulus kuis dengan skor ${res.scorePct}%. Sertifikat resmi diterbitkan.`);
          onRefreshBootstrap();
        } else {
          onNotify(`Skor Anda ${res.scorePct}%. Nilai minimal kelulusan adalah 67%. Silakan pelajari kembali.`);
        }
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal mengirim kuis.');
      }
    };

    return (
      <div className="space-y-6">
        <div className={`rounded-2xl border p-5 space-y-5 ${cardClass}`}>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
              GENVAR FINANCIAL EDUCATION · KURSUS, KALKULATOR, KUIS & SERTIFIKAT
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">
              Akademi Literasi Keuangan Global (Menabung, Perbankan, Investasi, Akuntansi, Bisnis, Pajak & Ekonomi Dunia)
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Course Picker + Lessons + Quiz */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap gap-2">
                {educationModules.map((mod) => (
                  <button
                    key={mod.slug}
                    type="button"
                    onClick={() => {
                      setActiveEdu(mod);
                      setQuizAnswers({});
                      setQuizResult(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      selectedEdu?.slug === mod.slug ? 'bg-blue-600 text-white' : subBoxClass
                    }`}
                  >
                    {mod.title}
                  </button>
                ))}
              </div>

              {selectedEdu && (
                <div className={`rounded-xl border p-4 space-y-4 text-xs ${subBoxClass}`}>
                  <div className="flex items-center justify-between border-b border-slate-700/30 pb-2">
                    <div>
                      <h3 className="font-extrabold text-base text-blue-400">{selectedEdu.title}</h3>
                      <p className="opacity-75">
                        Level: {selectedEdu.level} · Estimasi: {selectedEdu.durationMinutes} menit
                      </p>
                    </div>
                    <BookOpen className="w-5 h-5 text-emerald-500" />
                  </div>
                  <p className="leading-relaxed opacity-90">{selectedEdu.summary}</p>
                  <div className="space-y-2">
                    {(selectedEdu.lessonsJson || []).map((les, idx) => (
                      <div key={idx} className={`rounded-lg border p-3 ${cardClass}`}>
                        <p className="font-bold text-emerald-400">{les.title}</p>
                        <p className="mt-1 opacity-85 leading-relaxed">{les.content}</p>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Quiz */}
                  <div className={`rounded-xl border p-4 space-y-3 ${cardClass}`}>
                    <p className="font-extrabold text-sm">Kuis Evaluasi & Sertifikat Kelulusan</p>
                    {(selectedEdu.quizJson || []).map((q, qIdx) => (
                      <div key={qIdx} className="space-y-1.5">
                        <p className="font-bold">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="space-y-1">
                          {q.options.map((opt, oIdx) => (
                            <label key={oIdx} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name={`q-${qIdx}`}
                                checked={quizAnswers[qIdx] === oIdx}
                                onChange={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleQuizSubmit}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-bold cursor-pointer"
                    >
                      Kirim Jawaban & Cek Kelulusan
                    </button>

                    {quizResult && (
                      <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
                        <p className="font-bold">
                          Skor Anda: {quizResult.scorePct}% ({quizResult.passed ? 'LULUS' : 'BELUM LULUS'})
                        </p>
                        {quizResult.certificate && (
                          <p className="text-[11px] mt-1 font-mono">
                            Kode Sertifikat Resmi: {quizResult.certificate.certificateCode}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Financial Calculators + Earned Certificates */}
            <div className="lg:col-span-5 space-y-4 text-xs">
              <div className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-blue-500" />
                  Kalkulator Pinjaman / KPR, Pajak & Dana Pensiun
                </h3>

                <div className={`rounded-lg border p-3 space-y-2 ${cardClass}`}>
                  <p className="font-bold text-blue-400">Simulasi Cicilan Pinjaman / KPR (Anuitas)</p>
                  <div className="grid grid-cols-3 gap-2">
                    <input type="number" value={calcLoanAmount} onChange={(e) => setCalcLoanAmount(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                    <input type="number" step="0.1" value={calcLoanRate} onChange={(e) => setCalcLoanRate(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                    <input type="number" value={calcLoanMonths} onChange={(e) => setCalcLoanMonths(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                  </div>
                  <p className="font-mono font-bold text-emerald-500">
                    Estimasi Angsuran/Bulan: {formatIdr(Math.round(monthlyInstallment))}
                  </p>
                </div>

                <div className={`rounded-lg border p-3 space-y-2 ${cardClass}`}>
                  <p className="font-bold text-blue-400">Kalkulator Pajak (PPN / PPh %)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={calcTaxBase} onChange={(e) => setCalcTaxBase(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                    <input type="number" step="0.5" value={calcTaxRate} onChange={(e) => setCalcTaxRate(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                  </div>
                  <p className="font-mono font-bold text-emerald-500">
                    Pajak Terhitung: {formatIdr(Math.round(taxCalculated))}
                  </p>
                </div>

                <div className={`rounded-lg border p-3 space-y-2 ${cardClass}`}>
                  <p className="font-bold text-blue-400">Kalkulator Target Dana Pensiun</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={calcRetireTarget} onChange={(e) => setCalcRetireTarget(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                    <input type="number" value={calcRetireYears} onChange={(e) => setCalcRetireYears(e.target.value)} className={`rounded border px-2 py-1 font-mono ${inputClass}`} />
                  </div>
                  <p className="font-mono font-bold text-emerald-500">
                    Tabungan Pokok/Bulan (tanpa bunga): {formatIdr(Math.round(retireMonthlySave))}
                  </p>
                </div>
              </div>

              {/* Earned Certificates */}
              <div className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-500" />
                    Sertifikat Literasi Keuangan Anda ({certificates.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-400 font-bold cursor-pointer"
                  >
                    <Printer className="w-3 h-3" /> Cetak
                  </button>
                </div>
                {certificates.length === 0 ? (
                  <p className="opacity-70">Selesaikan kuis di sebelah kiri dengan skor ≥ 67% untuk mencetak sertifikat.</p>
                ) : (
                  certificates.map((cert) => (
                    <div key={cert.id} className={`rounded-xl border border-emerald-500/40 p-3 ${cardClass}`}>
                      <p className="text-[10px] font-bold uppercase text-emerald-500">PT GENVAR WORLD · GFW ACADEMY</p>
                      <p className="font-extrabold text-sm">{cert.recipientName}</p>
                      <p className="text-[11px] opacity-80">
                        Lulus Modul: {cert.moduleSlug} · Skor: {cert.scorePct}%
                      </p>
                      <p className="font-mono text-[11px] text-blue-400 mt-1">{cert.certificateCode}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'security') {
    const handleLogSecurityEvent = async (
      eventKind: string,
      title: string,
      details: string,
      severity = 'info'
    ) => {
      if (!isAuthenticated) {
        onNotify('Harap login terlebih dahulu untuk mengelola Pusat Keamanan Akun.');
        return;
      }
      try {
        await megaApiFetch('/api/finance-world/security/event', {
          method: 'POST',
          body: JSON.stringify({ eventKind, severity, title, details }),
        });
        setFraudTitle('');
        setFraudDetails('');
        onNotify('Aktivitas keamanan / persetujuan berhasil dicatat ke audit PostgreSQL.');
        onRefreshBootstrap();
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal mencatat aktivitas keamanan.');
      }
    };

    return (
      <div className="space-y-6">
        <div className={`rounded-2xl border p-5 space-y-5 ${cardClass}`}>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-sm text-emerald-400">
                Kebijakan Perlindungan Data & Keamanan Nol-Kredensial Mentah
              </p>
              <p className="opacity-90 mt-1 leading-relaxed">
                GENVAR FINANCE WORLD menggunakan autentikasi token Firebase/Server terverifikasi, proteksi sesi, validasi anti-injection, serta <strong>tidak pernah meminta atau menyimpan PIN ATM, kata sandi, kode OTP, CVV, maupun nomor kartu pembayaran utuh</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <div className="lg:col-span-6 space-y-4">
              <div className={`rounded-xl border p-4 space-y-2.5 ${subBoxClass}`}>
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Status Verifikasi & Kontrol Persetujuan Pengguna (UU PDP)
                </h3>
                <p>Akun Aktif: <strong>{isAuthenticated ? userEmail : 'Belum Login (Pengunjung Publik)'}</strong></p>
                <p>Status Enkripsi Transport: <strong className="text-emerald-500">HTTPS / TLS Server-Side Active</strong></p>
                <div className="space-y-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentAnalytics}
                      onChange={(e) => setConsentAnalytics(e.target.checked)}
                    />
                    <span>Izinkan analitik grafik pembukuan internal pribadi</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentPartnerShare}
                      onChange={(e) => setConsentPartnerShare(e.target.checked)}
                    />
                    <span>Izinkan pengajuan KYC ke mitra bank resmi saat saya minta</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleLogSecurityEvent(
                        'consent_update',
                        'Pembaruan Persetujuan Privasi Data GFW',
                        `Analitik=${consentAnalytics}, PartnerShare=${consentPartnerShare}`
                      )
                    }
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-2 font-bold cursor-pointer"
                  >
                    Simpan Persetujuan Privasi
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleLogSecurityEvent(
                        'device_login',
                        'Verifikasi Perangkat & Sesi Aktif',
                        'Pengguna memverifikasi sesi browser aktif secara manual.'
                      )
                    }
                    className="rounded-xl border border-emerald-500 text-emerald-400 px-3.5 py-2 font-bold cursor-pointer"
                  >
                    Catat Audit Perangkat Ini
                  </button>
                </div>
              </div>

              {/* Fraud Reporting Center */}
              <div className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
                <h3 className="font-extrabold text-sm flex items-center gap-2 text-rose-400">
                  <ShieldAlert className="w-4 h-4" />
                  Pusat Pelaporan Penipuan & Aktivitas Mencurigakan
                </h3>
                <input
                  value={fraudTitle}
                  onChange={(e) => setFraudTitle(e.target.value)}
                  placeholder="Jenis insiden (mis. Tautan Phishing mengatasnamakan bank)"
                  className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
                />
                <textarea
                  rows={3}
                  value={fraudDetails}
                  onChange={(e) => setFraudDetails(e.target.value)}
                  placeholder="Jelaskan kronologi & domain penipu (JANGAN tulis PIN/OTP/Password Anda)..."
                  className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={() =>
                    handleLogSecurityEvent(
                      'fraud_report',
                      fraudTitle || 'Laporan Indikasi Penipuan',
                      fraudDetails,
                      'high'
                    )
                  }
                  className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 font-bold cursor-pointer"
                >
                  Kirim Laporan Keamanan Resmi
                </button>
              </div>
            </div>

            {/* Device Login History & Security Notifications */}
            <div className={`lg:col-span-6 rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
              <h3 className="font-extrabold text-sm">
                Riwayat Perangkat Login, Notifikasi & Log Keamanan ({securityEvents.length})
              </h3>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {securityEvents.length === 0 ? (
                  <p className="opacity-70">Belum ada log keamanan tercatat pada akun Anda.</p>
                ) : (
                  securityEvents.map((ev) => (
                    <div key={ev.id} className={`rounded-xl border p-3 ${cardClass}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-blue-400">{ev.title}</span>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                          {ev.eventKind}
                        </span>
                      </div>
                      <p className="opacity-85 mt-1">{ev.details}</p>
                      <p className="text-[10px] opacity-65 mt-1 font-mono">
                        {ev.deviceLabel} · {new Date(ev.createdAt).toLocaleString('id-ID')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'support') {
    const handleAiChat = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isAuthenticated) {
        onNotify('Harap login untuk berkonsultasi dengan AI Keuangan.');
        return;
      }
      if (!aiQuestion.trim()) return;
      setAiLoading(true);
      try {
        const res = await megaApiFetch<{ text: string }>('/api/finance-world/ai/assist', {
          method: 'POST',
          body: JSON.stringify({ prompt: aiQuestion.trim(), mode: 'financial_assistant', lang }),
        });
        setAiAnswer(res.text || '');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal menghubungi Asisten AI.');
      } finally {
        setAiLoading(false);
      }
    };

    const handleSubmitSupport = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!isAuthenticated) {
        onNotify('Harap login untuk mengirim pesan dukungan atau pengaduan.');
        return;
      }
      if (!ticketTitle.trim()) return;
      try {
        await megaApiFetch('/api/finance-world/support-creator', {
          method: 'POST',
          body: JSON.stringify({
            itemKind: ticketKind,
            category: 'customer_center',
            title: ticketTitle.trim(),
            body: ticketBody.trim(),
          }),
        });
        setTicketTitle('');
        setTicketBody('');
        onNotify('Tiket / Pesan Layanan Pelanggan GFW berhasil dikirim.');
        onRefreshBootstrap();
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Gagal mengirim tiket.');
      }
    };

    const myTickets = supportItems.filter((i) =>
      ['support_chat', 'support_ticket', 'complaint'].includes(i.itemKind)
    );

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* AI Financial Assistant */}
          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-4 ${cardClass}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-emerald-500" />
                <h2 className="text-base font-extrabold">AI Financial Assistant (Server Gemini)</h2>
              </div>
              <span className="text-[11px] font-bold text-blue-400">
                {aiConfigured ? 'Online' : 'Butuh GEMINI_API_KEY'}
              </span>
            </div>
            <form onSubmit={handleAiChat} className="space-y-3 text-xs">
              <textarea
                rows={3}
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Tanyakan seputar cara membaca Neraca, perbedaan ORI vs Reksa Dana, tata cara BI-FAST, atau manajemen kas bisnis..."
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <button
                type="submit"
                disabled={aiLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 font-bold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {aiLoading ? 'Menganalisis...' : 'Tanya AI Keuangan'}
              </button>
            </form>
            {aiAnswer && (
              <div className={`rounded-xl border p-4 text-xs whitespace-pre-wrap max-h-72 overflow-y-auto ${subBoxClass}`}>
                {aiAnswer}
              </div>
            )}
          </div>

          {/* Live Support / Tickets / Complaints */}
          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-4 ${cardClass}`}>
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              <h2 className="text-base font-extrabold">Live Chat Dukungan, Tiket Bantuan & Pengaduan Resmi</h2>
            </div>
            <form onSubmit={handleSubmitSupport} className="space-y-3 text-xs">
              <select
                value={ticketKind}
                onChange={(e) => setTicketKind(e.target.value as 'support_chat' | 'support_ticket' | 'complaint')}
                className={`w-full rounded-xl border px-3 py-2 font-bold ${inputClass}`}
              >
                <option value="support_chat">Pesan Live Support Customer Center</option>
                <option value="support_ticket">Tiket Bantuan Teknis / Kemitraan</option>
                <option value="complaint">Pengaduan Resmi Pengguna</option>
              </select>
              <input
                value={ticketTitle}
                onChange={(e) => setTicketTitle(e.target.value)}
                placeholder="Subjek pertanyaan atau pengaduan..."
                required
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <textarea
                rows={3}
                value={ticketBody}
                onChange={(e) => setTicketBody(e.target.value)}
                placeholder="Detail pesan Anda..."
                className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-bold cursor-pointer"
              >
                Kirim ke Pusat Pelanggan GFW
              </button>
            </form>

            <div className="space-y-2 max-h-52 overflow-y-auto text-xs">
              {myTickets.map((t) => (
                <div key={t.id} className={`rounded-xl border p-3 ${subBoxClass}`}>
                  <div className="flex justify-between font-bold">
                    <span>{t.title}</span>
                    <span className="text-emerald-400 uppercase text-[10px]">{t.status}</span>
                  </div>
                  {t.body && <p className="opacity-80 mt-1">{t.body}</p>}
                  {t.adminReply && (
                    <p className="mt-2 rounded bg-blue-600/15 px-2.5 py-1.5 text-blue-300 font-semibold">
                      Balasan Admin: {t.adminReply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FAQ & User Guide */}
        <div className={`rounded-2xl border p-5 space-y-3 ${cardClass}`}>
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-500" />
            FAQ, Pusat Informasi & Panduan Pengguna GENVAR FINANCE WORLD
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {FAQ_LIST.map((f, idx) => (
              <div key={idx} className={`rounded-xl border p-4 space-y-1 ${subBoxClass}`}>
                <p className="font-extrabold text-blue-400">{f.q}</p>
                <p className="opacity-85 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ADMINISTRATOR CENTER (Owner & Super Admin Only)
  if (!isOwnerOrAdmin) {
    return (
      <div className={`rounded-2xl border p-8 text-center space-y-2 ${cardClass}`}>
        <Lock className="w-8 h-8 mx-auto text-amber-500" />
        <h3 className="text-lg font-extrabold">Akses Terbatas — Khusus Owner & Super Admin</h3>
        <p className="text-xs opacity-75">
          Panel Administrator Center GENVAR FINANCE WORLD dilindungi oleh kontrol akses RBAC server-side.
        </p>
      </div>
    );
  }

  const handlePublishNews = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/finance-world/admin/news', {
        method: 'POST',
        body: JSON.stringify({
          title: newNewsTitle,
          category: newNewsCat,
          summary: newNewsSummary,
          sourceName: newNewsSource,
          sourceUrl: newNewsUrl,
        }),
      });
      setNewNewsTitle('');
      setNewNewsSummary('');
      onNotify('Berita ekonomi baru berhasil diterbitkan.');
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menerbitkan berita.');
    }
  };

  const handleSaveCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/finance-world/admin/countries', {
        method: 'POST',
        body: JSON.stringify({
          countryCode: newCountryCode,
          countryName: newCountryName,
          currencyCode: newCountryCurrency,
          centralBankName: newCountryCentralBank,
        }),
      });
      setNewCountryCode('');
      setNewCountryName('');
      setNewCountryCurrency('');
      setNewCountryCentralBank('');
      onNotify('Data negara keuangan dunia berhasil diperbarui.');
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan negara.');
    }
  };

  const handleVerifyPartner = async (id: number, verificationStatus: string) => {
    try {
      await megaApiFetch(`/api/finance-world/admin/partners/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      });
      onNotify(`Status mitra diperbarui ke ${verificationStatus}.`);
      const refreshed = await megaApiFetch<typeof adminData>('/api/finance-world/admin/overview');
      setAdminData(refreshed);
      onRefreshBootstrap();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal verifikasi mitra.');
    }
  };

  const handleReplyTicket = async (id: number) => {
    try {
      await megaApiFetch(`/api/finance-world/admin/tickets/${id}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({ adminReply: ticketReplyMap[id] || 'Ditindaklanjuti oleh Tim GFW.', status: 'resolved' }),
      });
      onNotify('Balasan tiket berhasil disimpan.');
      const refreshed = await megaApiFetch<typeof adminData>('/api/finance-world/admin/overview');
      setAdminData(refreshed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membalas tiket.');
    }
  };

  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-5 space-y-5 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-extrabold">GFW Administrator Center (Owner / Super Admin)</h2>
          </div>
          {adminData && (
            <div className="flex flex-wrap gap-3 text-xs font-mono">
              <span>Users: <strong>{adminData.totalRegisteredUsers}</strong></span>
              <span>Gateway API: <strong>{adminData.gatewayConfigured ? 'Active' : 'Unconfigured'}</strong></span>
              <span>AI Key: <strong>{adminData.aiConfigured ? 'Active' : 'Unconfigured'}</strong></span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Publish Financial News */}
          <form onSubmit={handlePublishNews} className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Newspaper className="w-4 h-4 text-blue-500" /> Terbitkan Berita Ekonomi Dunia
            </h3>
            <input
              value={newNewsTitle}
              onChange={(e) => setNewNewsTitle(e.target.value)}
              placeholder="Judul berita resmi..."
              required
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newNewsCat}
                onChange={(e) => setNewNewsCat(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              >
                <option value="world_economy">Ekonomi Dunia</option>
                <option value="banking">Perbankan</option>
                <option value="currencies">Mata Uang</option>
                <option value="investments">Investasi</option>
                <option value="stock_markets">Pasar Saham</option>
                <option value="fintech">Fintech</option>
              </select>
              <input
                value={newNewsSource}
                onChange={(e) => setNewNewsSource(e.target.value)}
                placeholder="Sumber Resmi"
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <input
              value={newNewsUrl}
              onChange={(e) => setNewNewsUrl(e.target.value)}
              placeholder="URL Sumber (https://...)"
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <textarea
              rows={2}
              value={newNewsSummary}
              onChange={(e) => setNewNewsSummary(e.target.value)}
              placeholder="Ringkasan berita terverifikasi..."
              required
              className={`w-full rounded-xl border px-3 py-2 ${inputClass}`}
            />
            <button type="submit" className="rounded-xl bg-blue-600 text-white px-4 py-2 font-bold cursor-pointer">
              Terbitkan Berita
            </button>
          </form>

          {/* Add / Update Country Directory */}
          <form onSubmit={handleSaveCountry} className={`rounded-xl border p-4 space-y-3 ${subBoxClass}`}>
            <h3 className="font-bold text-sm">Tambah / Perbarui Negara Keuangan Dunia</h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={newCountryCode}
                onChange={(e) => setNewCountryCode(e.target.value)}
                placeholder="Kode ISO (mis. CA)"
                required
                className={`rounded-xl border px-3 py-2 uppercase ${inputClass}`}
              />
              <input
                value={newCountryName}
                onChange={(e) => setNewCountryName(e.target.value)}
                placeholder="Nama Negara (mis. Kanada)"
                required
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={newCountryCurrency}
                onChange={(e) => setNewCountryCurrency(e.target.value)}
                placeholder="Mata Uang (mis. CAD)"
                required
                className={`rounded-xl border px-3 py-2 uppercase ${inputClass}`}
              />
              <input
                value={newCountryCentralBank}
                onChange={(e) => setNewCountryCentralBank(e.target.value)}
                placeholder="Bank Sentral (mis. Bank of Canada)"
                required
                className={`rounded-xl border px-3 py-2 ${inputClass}`}
              />
            </div>
            <button type="submit" className="rounded-xl bg-emerald-600 text-white px-4 py-2 font-bold cursor-pointer">
              Simpan Profil Negara
            </button>
            <div className="pt-2 text-[11px] opacity-75">
              Kebijakan Aktif: {settings?.complianceNotice?.slice(0, 140)}...
            </div>
          </form>
        </div>

        {/* Partner Review & Ticket Resolution */}
        {adminData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className={`rounded-xl border p-4 space-y-2.5 ${subBoxClass}`}>
              <h3 className="font-bold text-sm">Verifikasi Mitra Bank & Pembayaran ({adminData.partnerApps.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {adminData.partnerApps.map((p) => (
                  <div key={p.id} className={`rounded-lg border p-3 flex items-center justify-between gap-2 ${cardClass}`}>
                    <div>
                      <p className="font-bold">{p.name}</p>
                      <p className="opacity-75 text-[11px]">{p.countryCode} · {p.verificationStatus}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleVerifyPartner(p.id, 'verified_partner')}
                        className="rounded bg-emerald-600 text-white px-2 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3 inline mr-0.5" /> Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyPartner(p.id, 'rejected')}
                        className="rounded bg-rose-600 text-white px-2 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 inline" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`rounded-xl border p-4 space-y-2.5 ${subBoxClass}`}>
              <h3 className="font-bold text-sm">Tiket Dukungan & Pengaduan ({adminData.tickets.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {adminData.tickets.map((t) => (
                  <div key={t.id} className={`rounded-lg border p-3 space-y-1.5 ${cardClass}`}>
                    <div className="flex justify-between font-bold">
                      <span>{t.title}</span>
                      <span className="text-emerald-400 uppercase text-[10px]">{t.status}</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={ticketReplyMap[t.id] || ''}
                        onChange={(e) => setTicketReplyMap((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder="Tulis balasan resmi admin..."
                        className={`flex-1 rounded border px-2 py-1 ${inputClass}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyTicket(t.id)}
                        className="rounded bg-blue-600 text-white px-3 py-1 font-bold cursor-pointer"
                      >
                        Balas
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
