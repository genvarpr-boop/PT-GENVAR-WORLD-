import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Bot,
  Calculator,
  CalendarCheck,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  Lock,
  MapPin,
  MessageSquare,
  Plane,
  Plus,
  QrCode,
  Shield,
  ShoppingCart,
  Trash2,
  Unlock,
  Video,
} from 'lucide-react';
import type { MegaCloudFileItem, MegaModuleRecordItem, ModuleId } from '../../types/ecosystem.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { formatBytes, formatIdr, megaApiFetch } from './mega-types.ts';
import { GenvarSpace3D } from './GenvarSpace3D.tsx';
import { SUPER_EXTRA_SLUGS, SuperDomainToolsExtra } from './SuperDomainToolsExtra.tsx';

interface DomainToolsProps {
  moduleSlug: string;
  records: MegaModuleRecordItem[];
  onRefresh: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
  aiConfigured?: boolean;
}

export const MegaModuleDomainTools: React.FC<DomainToolsProps> = ({
  moduleSlug,
  records,
  onRefresh,
  onNavigateEcosystem,
  aiConfigured = false,
}) => {
  const { firebaseUser, dbUser } = useAuth();
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Shared quick-action states
  const [cart, setCart] = useState<Array<{ id: number; title: string; price: number; qty: number }>>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Education Exam & Certificate
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [examScore, setExamScore] = useState<number | null>(null);

  // Hospital Private Appointment
  const [apptDoctor, setApptDoctor] = useState('dr. Andi Pratama (Dokter Umum)');
  const [apptDate, setApptDate] = useState('2026-12-05');
  const [apptNote, setApptNote] = useState('');

  // Banking Personal Ledger (Starts strictly at 0)
  const [ledgerType, setLedgerType] = useState<'income' | 'expense'>('income');
  const [ledgerTitle, setLedgerTitle] = useState('');
  const [ledgerAmount, setLedgerAmount] = useState('');

  // Property KPR Calculator
  const [propPrice, setPropPrice] = useState(850000000);
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [interestRatePct, setInterestRatePct] = useState(6.75);
  const [tenorYears, setTenorYears] = useState(15);

  // Agriculture Fertilizer & CCTV URL
  const [landAreaHa, setLandAreaHa] = useState(1.5);
  const [dosageKgHa, setDosageKgHa] = useState(250);
  const [cctvTitle, setCctvTitle] = useState('');
  const [cctvUrl, setCctvUrl] = useState('');
  const [activeStreamUrl, setActiveStreamUrl] = useState('');

  // Cloud Drive State
  const [cloudFiles, setCloudFiles] = useState<MegaCloudFileItem[]>([]);
  const [cloudQuota, setCloudQuota] = useState({ usedBytes: 0, maxBytes: 500 * 1024 * 1024 });
  const [cloudFolder, setCloudFolder] = useState('My Drive');
  const [cloudUrlInput, setCloudUrlInput] = useState('');
  const [cloudNameInput, setCloudNameInput] = useState('');
  const [cloudPrivate, setCloudPrivate] = useState(true);

  // AI Assistant State
  const [aiTask, setAiTask] = useState<'chat' | 'writer' | 'ideas' | 'translator' | 'document_analyzer' | 'productivity'>('chat');
  const [aiLang, setAiLang] = useState('Indonesia');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiDocText, setAiDocText] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Security State
  const [secData, setSecData] = useState<{
    account?: { email: string; displayName: string; role: string; verifiedProvider: string };
    currentSession?: { userAgent: string; protocol: string; ipHint: string; checkedAt: string };
    auditLogs?: Array<{ id: number; action: string; module: string; details: string; createdAt: string }>;
  } | null>(null);

  // Social / Jobs / Auto / Event form states
  const [genericTitle, setGenericTitle] = useState('');
  const [genericSubtitle, setGenericSubtitle] = useState('');
  const [genericBody, setGenericBody] = useState('');

  const createPrivateRecord = async (payload: Record<string, unknown>, successText: string) => {
    setErrorMsg('');
    setNotice('');
    if (!firebaseUser) {
      setErrorMsg('Silakan masuk dengan Google terlebih dahulu untuk menyimpan data Anda.');
      return;
    }
    try {
      await megaApiFetch('/api/mega/records', {
        method: 'POST',
        body: JSON.stringify({ moduleSlug, ...payload }),
      });
      setNotice(successText);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    }
  };

  // Load Cloud files if module is genvar_cloud
  const loadCloud = async () => {
    if (!firebaseUser) return;
    try {
      const data = await megaApiFetch<{
        files: MegaCloudFileItem[];
        quota: { usedBytes: number; maxBytes: number };
      }>(`/api/mega/cloud?folderName=${encodeURIComponent(cloudFolder)}`);
      setCloudFiles(data.files || []);
      setCloudQuota(data.quota);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (moduleSlug === 'genvar_cloud' && firebaseUser) {
      loadCloud();
    }
  }, [moduleSlug, firebaseUser, cloudFolder]);

  // Load Security audit if module is genvar_security
  useEffect(() => {
    if (moduleSlug === 'genvar_security' && firebaseUser) {
      megaApiFetch('/api/mega/security')
        .then((d) => setSecData(d as typeof secData))
        .catch(() => {});
    }
  }, [moduleSlug, firebaseUser]);

  const feedbackBanner = (
    <>
      {errorMsg && (
        <div className="rounded-xl border border-rose-700 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </>
  );

  // 1. GENVAR SPACE (3D Interactive Virtual World)
  if (moduleSlug === 'genvar_space') {
    return (
      <div className="space-y-4">
        {feedbackBanner}
        <GenvarSpace3D />
      </div>
    );
  }

  // 2. GENVAR EDUCATION (Quiz + SVG Certificate)
  if (moduleSlug === 'genvar_education') {
    const questions = [
      {
        q: 'Prinsip utama jurnalisme dan produksi konten di PT GENVAR WORLD adalah?',
        opts: ['Verifikasi fakta & sumber akurat', 'Mengunggah tanpa penyuntingan', 'Mengabaikan hak cipta'],
        ans: 0,
      },
      {
        q: 'Mengapa desain basis data relasional (PostgreSQL) menggunakan FOREIGN KEY & validasi server?',
        opts: ['Menghindari ketidakkonsistenan data & menjaga keamanan', 'Memperlambat peramban', 'Menghapus antarmuka pengguna'],
        ans: 0,
      },
      {
        q: 'Standar penyimpanan rahasia API Key yang benar pada aplikasi web adalah?',
        opts: ['Disimpan di env server-side & tidak diekspos ke client bundle', 'Ditulis di HTML publik', 'Dibagikan di kolom komentar'],
        ans: 0,
      },
    ];

    const submitExam = () => {
      let correct = 0;
      questions.forEach((item, idx) => {
        if (quizAnswers[idx] === item.ans) correct++;
      });
      const pct = Math.round((correct / questions.length) * 100);
      setExamScore(pct);
      if (firebaseUser) {
        createPrivateRecord(
          {
            recordKind: 'exam_result',
            category: 'Ujian & Sertifikat',
            title: `Sertifikat Evaluasi — Nilai ${pct}%`,
            subtitle: pct >= 70 ? 'LULUS SERTIFIKASI' : 'PERLU MENGULANG',
            description: `Evaluasi Kompetensi Digital GENVAR EDUCATION oleh ${dbUser?.displayName || 'Siswa'}.`,
            amountValue: pct,
            isPrivate: true,
          },
          `Nilai ujian (${pct}%) tersimpan di riwayat akademik Anda.`
        );
      }
    };

    const downloadCertificate = () => {
      const studentName = (dbUser?.displayName || 'Peserta GENVAR EDUCATION').replace(/[<>&]/g, '');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="620" viewBox="0 0 960 620">
        <rect width="960" height="620" fill="#071224"/>
        <rect x="24" y="24" width="912" height="572" rx="18" fill="#0B1A33" stroke="#1D4ED8" stroke-width="4"/>
        <rect x="40" y="40" width="880" height="540" rx="12" fill="none" stroke="#059669" stroke-width="1.5"/>
        <text x="480" y="110" text-anchor="middle" fill="#38BDF8" font-family="sans-serif" font-size="20" font-weight="bold">PT GENVAR WORLD — GENVAR EDUCATION</text>
        <text x="480" y="165" text-anchor="middle" fill="#FFFFFF" font-family="serif" font-size="40" font-weight="bold">SERTIFIKAT KELULUSAN</text>
        <text x="480" y="230" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="18">Diberikan secara resmi kepada:</text>
        <text x="480" y="295" text-anchor="middle" fill="#34D399" font-family="serif" font-size="34" font-weight="bold">${studentName}</text>
        <text x="480" y="360" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="18">Telah menyelesaikan Ujian Kompetensi Ekosistem Digital dengan nilai ${examScore ?? 100}%</text>
        <text x="480" y="510" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="14">ID: GEN-EDU-${Date.now().toString(36).toUpperCase()} · Verified Digital Certificate</text>
      </svg>`;
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Sertifikat-GENVAR-EDUCATION.svg`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-blue-400" />
              Portal Ujian Kompetensi & Sertifikat Resmi
            </h3>
            {examScore !== null && examScore >= 65 && (
              <button
                onClick={downloadCertificate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Unduh Sertifikat SVG ({examScore}%)
              </button>
            )}
          </div>

          <div className="space-y-4">
            {questions.map((item, idx) => (
              <div key={idx} className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                <p className="text-xs font-semibold text-white">
                  {idx + 1}. {item.q}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {item.opts.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      onClick={() => setQuizAnswers((p) => ({ ...p, [idx]: oIdx }))}
                      className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        quizAnswers[idx] === oIdx
                          ? 'border-blue-500 bg-blue-950/60 text-white font-semibold'
                          : 'border-slate-800 bg-[#0B1A33] text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={submitExam}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            Kirim Jawaban & Hitung Nilai
          </button>
        </div>
      </div>
    );
  }

  // 3. GENVAR HOSPITAL (Private Appointments & Health Notice)
  if (moduleSlug === 'genvar_hospital') {
    const myAppts = records.filter((r) => r.recordKind === 'clinic_appt');
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
          <HeartPulse className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>Pemberitahuan Kesehatan:</strong> GENVAR HOSPITAL adalah direktori informasi kesehatan & penjadwalan konsultasi privat. Untuk kondisi gawat darurat medis, segera hubungi <strong>112 / 119</strong> atau menuju IGD rumah sakit terdekat.
          </span>
        </div>
        {feedbackBanner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              Buat Janji Konsultasi Privat (Hanya Terlihat oleh Anda)
            </h3>
            <input
              type="text"
              value={apptDoctor}
              onChange={(e) => setApptDoctor(e.target.value)}
              placeholder="Nama Dokter / Poli"
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              type="date"
              value={apptDate}
              onChange={(e) => setApptDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <textarea
              value={apptNote}
              onChange={(e) => setApptNote(e.target.value)}
              rows={2}
              placeholder="Keluhan atau catatan konsultasi pribadi..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <button
              onClick={() =>
                createPrivateRecord(
                  {
                    recordKind: 'clinic_appt',
                    category: 'Rekam Janji Privat',
                    title: apptDoctor,
                    subtitle: `Jadwal Konsultasi: ${apptDate}`,
                    description: apptNote || 'Konsultasi kesehatan terproteksi privasi',
                    isPrivate: true,
                  },
                  'Janji konsultasi privat berhasil disimpan (terproteksi kepemilikan).'
                )
              }
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Simpan Janji Privat
            </button>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Rekam Janji Konsultasi Anda ({myAppts.length})</h3>
            {myAppts.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada janji konsultasi privat tersimpan.</p>
            ) : (
              myAppts.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs">
                  <p className="font-bold text-emerald-300">{a.title}</p>
                  <p className="text-slate-400">{a.subtitle}</p>
                  <p className="text-slate-300 mt-1">{a.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 4. GENVAR BANKING (Strict ZERO fake balance + honest non-bank disclosure + personal cash ledger)
  if (moduleSlug === 'genvar_banking') {
    const ledger = records.filter((r) => r.recordKind === 'ledger');
    const totalIn = ledger.filter((l) => l.category === 'Pemasukan').reduce((s, l) => s + (l.amountValue || 0), 0);
    const totalOut = ledger.filter((l) => l.category === 'Pengeluaran').reduce((s, l) => s + (l.amountValue || 0), 0);
    const netBalance = totalIn - totalOut;

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-500/60 bg-blue-950/60 p-4 text-xs text-blue-100 leading-relaxed">
          <strong>PENGUNGKAPAN RESMI PT GENVAR WORLD:</strong> PT GENVAR WORLD bukan bank berizin dan tidak menghimpun atau menyimpan dana nasabah. Seluruh angka pemasukan, pengeluaran, dan selisih kas di bawah ini dimulai dari <strong>Rp 0</strong> dan murni berasal dari catatan pribadi yang Anda masukkan sendiri.
        </div>
        {feedbackBanner}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Total Pemasukan Tercatat</p>
            <p className="text-xl font-extrabold font-mono-tabular text-emerald-400 mt-1">{formatIdr(totalIn)}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Total Pengeluaran Tercatat</p>
            <p className="text-xl font-extrabold font-mono-tabular text-rose-400 mt-1">{formatIdr(totalOut)}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
            <p className="text-[11px] text-slate-400">Selisih Buku Kas Pribadi</p>
            <p className="text-xl font-extrabold font-mono-tabular text-white mt-1">{formatIdr(netBalance)}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Catat Arus Kas Pribadi (Privat per Pengguna)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={ledgerType}
              onChange={(e) => setLedgerType(e.target.value as 'income' | 'expense')}
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            >
              <option value="income">Pemasukan (+)</option>
              <option value="expense">Pengeluaran (-)</option>
            </select>
            <input
              type="text"
              value={ledgerTitle}
              onChange={(e) => setLedgerTitle(e.target.value)}
              placeholder="Keterangan (mis. Gaji, Belanja)"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              value={ledgerAmount}
              onChange={(e) => setLedgerAmount(e.target.value)}
              placeholder="Nominal IDR"
              className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
            />
            <button
              onClick={() => {
                if (!ledgerTitle.trim() || Number(ledgerAmount) <= 0) {
                  setErrorMsg('Isi keterangan dan nominal lebih dari 0.');
                  return;
                }
                createPrivateRecord(
                  {
                    recordKind: 'ledger',
                    category: ledgerType === 'income' ? 'Pemasukan' : 'Pengeluaran',
                    title: ledgerTitle.trim(),
                    subtitle: new Date().toISOString().slice(0, 10),
                    amountValue: Math.round(Number(ledgerAmount)),
                    isPrivate: true,
                  },
                  'Catatan arus kas pribadi tersimpan.'
                );
                setLedgerTitle('');
                setLedgerAmount('');
              }}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Simpan Catatan
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. GENVAR PROPERTY (KPR Calculator)
  if (moduleSlug === 'genvar_property') {
    const dpAmount = (propPrice * downPaymentPct) / 100;
    const loanAmount = Math.max(0, propPrice - dpAmount);
    const monthlyRate = interestRatePct / 100 / 12;
    const months = tenorYears * 12;
    const monthlyInstallment =
      monthlyRate > 0 && months > 0
        ? (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, months)) /
          (Math.pow(1 + monthlyRate, months) - 1)
        : months > 0
        ? loanAmount / months
        : 0;

    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-400" />
            Kalkulator Simulasi Cicilan KPR Properti
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="text-xs text-slate-300 space-y-1">
              <span>Harga Properti (IDR)</span>
              <input
                type="number"
                value={propPrice}
                onChange={(e) => setPropPrice(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Uang Muka / DP (%)</span>
              <input
                type="number"
                value={downPaymentPct}
                onChange={(e) => setDownPaymentPct(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Bunga Tahunan (%)</span>
              <input
                type="number"
                step="0.25"
                value={interestRatePct}
                onChange={(e) => setInterestRatePct(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>Tenor (Tahun)</span>
              <input
                type="number"
                value={tenorYears}
                onChange={(e) => setTenorYears(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-[11px] text-slate-400">Uang Muka ({downPaymentPct}%)</p>
              <p className="text-base font-bold font-mono-tabular text-white">{formatIdr(dpAmount)}</p>
            </div>
            <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
              <p className="text-[11px] text-slate-400">Pokok Pinjaman KPR</p>
              <p className="text-base font-bold font-mono-tabular text-blue-300">{formatIdr(loanAmount)}</p>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3">
              <p className="text-[11px] text-emerald-300">Estimasi Cicilan / Bulan</p>
              <p className="text-base font-extrabold font-mono-tabular text-white">{formatIdr(monthlyInstallment)}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. GENVAR AGRICULTURE (Fertilizer Calc + SSRF-Validated Official CCTV Stream)
  if (moduleSlug === 'genvar_agriculture') {
    const totalPupukKg = Math.round(landAreaHa * dosageKgHa);
    const cctvList = records.filter((r) => r.recordKind === 'cctv_stream');

    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400" />
              Kalkulator Kebutuhan Pupuk & Panen Lahan
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-300 space-y-1">
                <span>Luas Lahan (Hektare)</span>
                <input
                  type="number"
                  step="0.1"
                  value={landAreaHa}
                  onChange={(e) => setLandAreaHa(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
                />
              </label>
              <label className="text-xs text-slate-300 space-y-1">
                <span>Dosis Pupuk (Kg/Ha)</span>
                <input
                  type="number"
                  value={dosageKgHa}
                  onChange={(e) => setDosageKgHa(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white font-mono-tabular"
                />
              </label>
            </div>
            <div className="rounded-xl bg-emerald-950/40 border border-emerald-700/60 p-3 flex items-center justify-between">
              <span className="text-xs text-emerald-200">Total Kebutuhan Pupuk:</span>
              <span className="text-base font-extrabold font-mono-tabular text-white">{totalPupukKg} Kg</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-blue-400" />
              Integrasi Stream CCTV Lahan Resmi (Tanpa Simulasi Palsu)
            </h3>
            <p className="text-[11px] text-slate-400">
              Hubungkan URL stream video resmi (https:// MP4/WebM/HLS) milik kebun Anda sendiri. URL jaringan lokal diblokir otomatis demi keamanan SSRF.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={cctvTitle}
                onChange={(e) => setCctvTitle(e.target.value)}
                placeholder="Nama Kamera Kebun"
                className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              />
              <input
                type="url"
                value={cctvUrl}
                onChange={(e) => setCctvUrl(e.target.value)}
                placeholder="https://stream-kebun-resmi.example/feed.mp4"
                className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              />
              <button
                onClick={() => {
                  if (!cctvTitle.trim() || !cctvUrl.trim()) return;
                  createPrivateRecord(
                    {
                      recordKind: 'cctv_stream',
                      category: 'Stream CCTV Resmi',
                      title: cctvTitle.trim(),
                      videoUrl: cctvUrl.trim(),
                      isPrivate: true,
                    },
                    'Konfigurasi stream CCTV resmi tersimpan.'
                  );
                  setActiveStreamUrl(cctvUrl.trim());
                  setCctvTitle('');
                  setCctvUrl('');
                }}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Hubungkan
              </button>
            </div>
            {cctvList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {cctvList.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => setActiveStreamUrl(cam.videoUrl)}
                    className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1 text-[11px] text-blue-300 hover:border-blue-500 cursor-pointer"
                  >
                    {cam.title}
                  </button>
                ))}
              </div>
            )}
            {activeStreamUrl && (
              <video
                src={activeStreamUrl}
                controls
                className="w-full h-40 rounded-xl bg-black border border-slate-800"
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // 7. GENVAR CLOUD (Real Files Upload, Folders, Quota Bar, Download, Privacy Toggle)
  if (moduleSlug === 'genvar_cloud') {
    const usedPct = Math.min(100, Math.round((cloudQuota.usedBytes / cloudQuota.maxBytes) * 100));

    const handleLocalFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !firebaseUser) return;
      if (file.size > 4 * 1024 * 1024) {
        setErrorMsg('Ukuran file maksimal 4 MB per unggahan langsung.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const kind = file.type.startsWith('image/')
            ? 'photo'
            : file.type.startsWith('video/')
            ? 'video'
            : file.type.startsWith('audio/')
            ? 'audio'
            : 'document';
          await megaApiFetch('/api/mega/cloud', {
            method: 'POST',
            body: JSON.stringify({
              folderName: cloudFolder,
              fileName: file.name,
              fileKind: kind,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              dataOrUrl: String(reader.result || ''),
              isPrivate: cloudPrivate,
            }),
          });
          setNotice(`File "${file.name}" berhasil disimpan ke GENVAR CLOUD.`);
          loadCloud();
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal unggah ke Cloud.');
        }
      };
      reader.readAsDataURL(file);
    };

    const deleteCloudFile = async (id: number) => {
      try {
        await megaApiFetch(`/api/mega/cloud/${id}`, { method: 'DELETE' });
        loadCloud();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus file.');
      }
    };

    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-blue-400" />
                GENVAR CLOUD DRIVE (Penyimpanan Nyata & Kuota)
              </h3>
              <p className="text-xs text-slate-400">
                Terpakai {formatBytes(cloudQuota.usedBytes)} dari {formatBytes(cloudQuota.maxBytes)} ({usedPct}%)
              </p>
            </div>
            <div className="w-full sm:w-64 h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${usedPct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['My Drive', 'Foto & Galeri', 'Video & Media', 'Dokumen Kerja'].map((f) => (
              <button
                key={f}
                onClick={() => setCloudFolder(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  cloudFolder === f ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300 border border-slate-800'
                }`}
              >
                {f}
              </button>
            ))}
            <button
              onClick={() => setCloudPrivate((p) => !p)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              {cloudPrivate ? <Lock className="w-3.5 h-3.5 text-emerald-400" /> : <Unlock className="w-3.5 h-3.5 text-blue-400" />}
              {cloudPrivate ? 'Mode Privat' : 'Tautan Terbagi'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-dashed border-slate-700 bg-[#071224]">
            <label className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              <CloudUpload className="w-4 h-4" />
              Pilih Foto / Video / Dokumen dari Perangkat
              <input type="file" onChange={handleLocalFilePick} className="hidden" />
            </label>
            <input
              type="text"
              value={cloudNameInput}
              onChange={(e) => setCloudNameInput(e.target.value)}
              placeholder="Nama file tautan..."
              className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
            />
            <input
              type="url"
              value={cloudUrlInput}
              onChange={(e) => setCloudUrlInput(e.target.value)}
              placeholder="atau URL https://..."
              className="flex-1 rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
            />
            <button
              onClick={async () => {
                if (!firebaseUser || !cloudNameInput.trim() || !cloudUrlInput.trim()) return;
                try {
                  await megaApiFetch('/api/mega/cloud', {
                    method: 'POST',
                    body: JSON.stringify({
                      folderName: cloudFolder,
                      fileName: cloudNameInput.trim(),
                      fileKind: 'document',
                      sizeBytes: 1024,
                      dataOrUrl: cloudUrlInput.trim(),
                      isPrivate: cloudPrivate,
                    }),
                  });
                  setCloudNameInput('');
                  setCloudUrlInput('');
                  loadCloud();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan tautan.');
                }
              }}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Simpan URL
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cloudFiles.length === 0 ? (
              <p className="text-xs text-slate-400 col-span-full">
                {firebaseUser ? 'Folder ini masih kosong. Unggah foto, video, atau dokumen.' : 'Masuk dengan Google untuk mengakses brankas GENVAR CLOUD pribadi Anda.'}
              </p>
            ) : (
              cloudFiles.map((f) => (
                <div key={f.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-col justify-between gap-2">
                  {f.fileKind === 'photo' && f.dataOrUrl && (
                    <img src={f.dataOrUrl} alt={f.fileName} className="w-full h-28 object-cover rounded-lg" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-white truncate">{f.fileName}</p>
                    <p className="text-[11px] text-slate-400 font-mono-tabular">
                      {f.folderName} · {formatBytes(f.sizeBytes)} · {f.isPrivate ? 'Privat' : 'Terbagi'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <a
                      href={f.dataOrUrl}
                      download={f.fileName}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300"
                    >
                      <Download className="w-3.5 h-3.5" /> Unduh
                    </a>
                    <button onClick={() => deleteCloudFile(f.id)} className="text-rose-400 hover:text-rose-300 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // 8. GENVAR AI ASSISTANT (Real Server-Side @google/genai gemini-4-hydrogen)
  if (moduleSlug === 'genvar_ai_center') {
    const runAi = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!firebaseUser || !aiPrompt.trim()) return;
      setAiBusy(true);
      setErrorMsg('');
      try {
        const res = await megaApiFetch<{ text: string; modelUsed: string }>('/api/mega/ai', {
          method: 'POST',
          body: JSON.stringify({
            task: aiTask,
            targetLanguage: aiLang,
            prompt: aiPrompt.trim(),
            documentText: aiDocText.trim(),
          }),
        });
        setAiReply(res.text);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Permintaan AI gagal.');
      } finally {
        setAiBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {!aiConfigured && (
          <div className="rounded-xl border border-amber-700 bg-amber-950/50 p-3.5 text-xs text-amber-100">
            Status Layanan AI Server: <strong>GEMINI_API_KEY belum terdeteksi di Secrets server.</strong> Anda tetap dapat menulis draf manual di bawah, atau hubungi pemilik platform untuk menambahkan GEMINI_API_KEY di environment server.
          </div>
        )}
        {feedbackBanner}
        <form onSubmit={runAi} className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-blue-400" />
              GENVAR AI ASSISTANT (@google/genai · Server-Side)
            </h3>
            <div className="flex items-center gap-2">
              <select
                value={aiTask}
                onChange={(e) => setAiTask(e.target.value as typeof aiTask)}
                className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
              >
                <option value="chat">AI Chat</option>
                <option value="writer">Penulis Naskah & Artikel</option>
                <option value="ideas">Generator Ide Kreatif</option>
                <option value="translator">Penerjemah Multibahasa</option>
                <option value="document_analyzer">Analisis Dokumen</option>
                <option value="productivity">Asisten Produktivitas & Kerja</option>
              </select>
              {aiTask === 'translator' && (
                <input
                  type="text"
                  value={aiLang}
                  onChange={(e) => setAiLang(e.target.value)}
                  placeholder="Bahasa Tujuan"
                  className="w-32 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                />
              )}
            </div>
          </div>

          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={3}
            placeholder="Tulis instruksi atau pertanyaan Anda untuk GENVAR AI ASSISTANT..."
            className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
          />

          {aiTask === 'document_analyzer' && (
            <textarea
              value={aiDocText}
              onChange={(e) => setAiDocText(e.target.value)}
              rows={3}
              placeholder="Tempelkan isi dokumen yang ingin dianalisis di sini..."
              className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
            />
          )}

          <button
            type="submit"
            disabled={aiBusy || !firebaseUser}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {aiBusy ? 'Memproses di Server...' : 'Kirim ke GENVAR AI'}
          </button>

          {aiReply && (
            <div className="rounded-xl border border-emerald-700/60 bg-[#071224] p-4 text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
              {aiReply}
            </div>
          )}
        </form>
      </div>
    );
  }

  // 9. GENVAR SECURITY
  if (moduleSlug === 'genvar_security') {
    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-400" />
              Status Verifikasi & Perangkat Aktif
            </h3>
            {secData?.account ? (
              <div className="space-y-2 text-xs text-slate-300">
                <p><strong>Email:</strong> {secData.account.email}</p>
                <p><strong>Role RBAC:</strong> {secData.account.role}</p>
                <p><strong>Autentikasi:</strong> {secData.account.verifiedProvider}</p>
                <p className="text-slate-400 break-all"><strong>Perangkat Sesi Ini:</strong> {secData.currentSession?.userAgent}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Masuk dengan Google untuk memeriksa status keamanan akun Anda secara real-time.</p>
            )}
            {onNavigateEcosystem && (
              <button
                onClick={() => onNavigateEcosystem('genvar_recovery')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Buka GENVAR RECOVERY CENTER
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white">Riwayat Aktivitas Keamanan Terbaru</h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {(secData?.auditLogs || []).map((l) => (
                <div key={l.id} className="rounded-lg bg-[#071224] border border-slate-800 px-3 py-2 text-[11px] flex justify-between gap-2">
                  <span className="text-slate-200 font-semibold">{l.action} · {l.module}</span>
                  <span className="text-slate-400 font-mono-tabular">{new Date(l.createdAt).toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 10. GENVAR GOVERNMENT INFO (Strict Non-Government Educational Notice + Checklist)
  if (moduleSlug === 'genvar_gov_info') {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-500/60 bg-blue-950/60 p-4 text-xs text-blue-100 leading-relaxed">
          <strong>PEMBERITAHUAN RESMI:</strong> GENVAR GOVERNMENT INFO adalah direktori panduan edukasi masyarakat yang dikelola secara independen oleh <strong>PT GENVAR WORLD</strong>. Modul ini BUKAN situs atau perwakilan resmi instansi pemerintah dan tidak menerbitkan dokumen kependudukan/negara.
        </div>
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            Daftar Cek Persiapan Layanan Publik & Tautan Portal Resmi
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <a href="https://www.indonesia.go.id" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between hover:border-blue-500">
              <span className="text-white font-semibold">Portal Informasi Nasional Indonesia</span>
              <ExternalLink className="w-4 h-4 text-blue-400" />
            </a>
            <a href="https://www.lapor.go.id" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between hover:border-blue-500">
              <span className="text-white font-semibold">SP4N LAPOR! Pengaduan Publik Resmi</span>
              <ExternalLink className="w-4 h-4 text-blue-400" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 11. COMMERCE & ORDER FLOWS (FOOD, MARKETPLACE, LIVE EVENT QR TICKET, TRAVEL COORDINATES)
  if (['genvar_food', 'genvar_marketplace', 'genvar_live_event', 'genvar_travel'].includes(moduleSlug)) {
    const catalogItems = records.filter((r) => r.recordKind === 'catalog');
    const myOrders = records.filter((r) => ['order', 'booking'].includes(r.recordKind));
    const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);

    const generateQrTicket = async (title: string) => {
      try {
        const data = await QRCode.toDataURL(`PT-GENVAR-WORLD:${moduleSlug}:${title}:${Date.now()}`);
        setQrDataUrl(data);
      } catch {
        // Ignore
      }
    };

    return (
      <div className="space-y-4">
        {feedbackBanner}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              {moduleSlug === 'genvar_travel' ? <Plane className="w-4 h-4 text-blue-400" /> : <ShoppingCart className="w-4 h-4 text-emerald-400" />}
              {moduleSlug === 'genvar_travel'
                ? 'Pemesanan Destinasi, Hotel & Rencana Perjalanan'
                : moduleSlug === 'genvar_live_event'
                ? 'Reservasi Tiket Digital & Kode QR Acara'
                : 'Keranjang Belanja & Pemesanan Mitra'}
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {catalogItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono-tabular">
                      {item.amountValue > 0 ? formatIdr(item.amountValue) : 'Gratis / Informasi'}
                      {item.latitude && item.longitude ? ` · Koordinat: ${item.latitude}, ${item.longitude}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {moduleSlug === 'genvar_live_event' && (
                      <button
                        onClick={() => generateQrTicket(item.title)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-blue-300 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" /> Tiket QR
                      </button>
                    )}
                    <button
                      onClick={() =>
                        setCart((prev) => {
                          const found = prev.find((p) => p.id === item.id);
                          if (found) return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + 1 } : p));
                          return [...prev, { id: item.id, title: item.title, price: item.amountValue || 0, qty: 1 }];
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Pilih
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Ringkasan Pesanan ({cart.length} Item)
            </h4>
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400">Pilih item di samping untuk membuat pesanan / reservasi nyata.</p>
            ) : (
              <div className="space-y-2">
                {cart.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs text-slate-200 border-b border-slate-800 pb-1.5">
                    <span className="truncate flex-1">{c.title} ×{c.qty}</span>
                    <span className="font-mono-tabular">{formatIdr(c.price * c.qty)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-xs font-extrabold text-white pt-1">
                  <span>Total Tagihan</span>
                  <span className="font-mono-tabular text-emerald-400">{formatIdr(cartTotal)}</span>
                </div>
                <button
                  onClick={() => {
                    const summary = cart.map((c) => `${c.title} (x${c.qty})`).join(', ');
                    createPrivateRecord(
                      {
                        recordKind: moduleSlug === 'genvar_travel' || moduleSlug === 'genvar_live_event' ? 'booking' : 'order',
                        category: 'Pesanan Saya',
                        title: `Pesanan: ${cart[0].title}${cart.length > 1 ? ` +${cart.length - 1} lain` : ''}`,
                        subtitle: 'Status: Konfirmasi Manual / COD Mitra Resmi PT GENVAR WORLD',
                        description: summary,
                        amountValue: cartTotal,
                        isPrivate: true,
                      },
                      'Pesanan berhasil dicatat di database dengan status konfirmasi resmi/COD.'
                    );
                    setCart([]);
                  }}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Konfirmasi Pesanan (COD / Mitra Resmi)
                </button>
              </div>
            )}

            {qrDataUrl && (
              <div className="pt-2 border-t border-slate-800 flex items-center gap-3">
                <img src={qrDataUrl} alt="QR Tiket Event" className="w-20 h-20 rounded-lg bg-white p-1" />
                <div className="text-[11px] text-slate-300">
                  <p className="font-bold text-white">QR Code Undangan / Tiket Digital</p>
                  <p>Siap dipindai pada pintu masuk acara.</p>
                </div>
              </div>
            )}

            {myOrders.length > 0 && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-400">Riwayat Pesanan Privat Anda ({myOrders.length})</p>
                {myOrders.slice(0, 3).map((o) => (
                  <div key={o.id} className="text-[11px] text-slate-200 bg-[#071224] rounded-lg px-2.5 py-1.5 flex justify-between">
                    <span className="truncate">{o.title}</span>
                    <span className="font-mono-tabular text-emerald-400">{formatIdr(o.amountValue)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 11B. SUPER ECOSYSTEM 28 MODULES SPECIALIZED TOOLS
  if (SUPER_EXTRA_SLUGS.has(moduleSlug)) {
    return (
      <SuperDomainToolsExtra
        moduleSlug={moduleSlug}
        records={records}
        onRefresh={onRefresh}
        onNavigateEcosystem={onNavigateEcosystem}
        aiConfigured={aiConfigured}
      />
    );
  }

  // 12. JOBS / AUTOMOTIVE / ANIMALS / TECH / SPORTS / SOCIAL / CUSTOM MODULES
  const isSocial = moduleSlug === 'genvar_social';
  const isJobs = moduleSlug === 'genvar_jobs';

  return (
    <div className="space-y-4">
      {feedbackBanner}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          {isSocial ? <MessageSquare className="w-4 h-4 text-blue-400" /> : <CalendarCheck className="w-4 h-4 text-emerald-400" />}
          {isJobs
            ? 'Pembuat CV & Lamaran Kerja Privat'
            : isSocial
            ? 'Kirim Postingan Komunitas atau Pesan Privat'
            : moduleSlug === 'genvar_automotive'
            ? 'Catat Jadwal Servis & Perawatan Kendaraan'
            : `Aksi Cepat ${moduleSlug.replace(/_/g, ' ').toUpperCase()}`}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={genericTitle}
            onChange={(e) => setGenericTitle(e.target.value)}
            placeholder={
              isJobs
                ? 'Nama Lengkap & Posisi Dilamar'
                : isSocial
                ? 'Judul Topik / Pesan'
                : 'Judul Catatan / Entri'
            }
            className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
          <input
            type="text"
            value={genericSubtitle}
            onChange={(e) => setGenericSubtitle(e.target.value)}
            placeholder={isJobs ? 'Ringkasan Keahlian / Portofolio' : 'Subjudul / Kategori / Tanggal'}
            className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
          />
        </div>
        <textarea
          value={genericBody}
          onChange={(e) => setGenericBody(e.target.value)}
          rows={2}
          placeholder="Isi detail lengkap..."
          className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
        />
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              if (!genericTitle.trim()) return;
              createPrivateRecord(
                {
                  recordKind: isJobs ? 'cv_app' : isSocial ? 'social_post' : 'activity_entry',
                  category: isJobs ? 'CV & Portofolio Privat' : isSocial ? 'Feed Komunitas' : 'Umum',
                  title: genericTitle.trim(),
                  subtitle: genericSubtitle.trim(),
                  description: genericBody.trim(),
                  isPrivate: isJobs,
                },
                'Berhasil disimpan ke database PT GENVAR WORLD.'
              );
              setGenericTitle('');
              setGenericSubtitle('');
              setGenericBody('');
            }}
            className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {isJobs ? 'Simpan CV Privat' : isSocial ? 'Terbitkan ke Komunitas' : 'Simpan Data'}
          </button>
          {isSocial && (
            <button
              onClick={() => {
                if (!genericTitle.trim()) return;
                createPrivateRecord(
                  {
                    recordKind: 'social_dm',
                    category: 'Pesan Privat',
                    title: `[DM Privat] ${genericTitle.trim()}`,
                    subtitle: genericSubtitle.trim() || 'Pesan langsung terenkripsi kepemilikan',
                    description: genericBody.trim(),
                    isPrivate: true,
                  },
                  'Pesan privat tersimpan aman.'
                );
                setGenericTitle('');
                setGenericSubtitle('');
                setGenericBody('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Kirim sebagai Pesan Privat
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
