import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCheck2,
  Globe,
  HardDrive,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  Monitor,
  QrCode,
  RefreshCw,
  Scale,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import QRCode from 'qrcode';
import { DivisionEmblem, OFFICIAL_DIVISIONS } from '../components/BrandLogos.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { MASTER_DIRECTORY_92, WORLD_GROUPS } from '../lib/ecosystem-routes.ts';
import type { ModuleId } from '../types/ecosystem.ts';

export type CorporatePageId =
  | 'corp_about'
  | 'corp_company_profile'
  | 'corp_ecosystem'
  | 'corp_contact'
  | 'corp_help'
  | 'corp_privacy'
  | 'corp_terms'
  | 'corp_announcements'
  | 'corp_download'
  | 'asset_preservation';

interface CorporateGlobalPagesProps {
  activePage: CorporatePageId;
  onNavigate: (mod: ModuleId) => void;
  onReplayIntro?: () => void;
}

interface AssetPreservationResponse {
  company: string;
  tagline: string;
  scannedAt: string;
  preservationPolicy: string;
  srcImagesCount: number;
  aistudioAssetsCount: number;
  referencedCount: number;
  missingCount: number;
  missingRefs: Array<{ refPath: string; sourceFile: string; reason: string }>;
  officialShowcase: Array<{
    id: string;
    title: string;
    subtitle: string;
    publicUrl: string;
    diskRelPath: string;
    exists: boolean;
    sizeBytes: number;
    preservedUntouched: boolean;
  }>;
  pwaAssets: Array<{ file: string; exists: boolean; sizeBytes: number }>;
  systemReadiness: {
    database: { driver: string; sslEnabled: boolean; supabaseProjectRef: string; regionHint: string };
    hasStrongSessionSecret: boolean;
    hasGeminiKey: boolean;
    hasMapsKey: boolean;
    environmentMode: string;
    authProviders: Record<string, { configured: boolean; status: string }>;
  };
}

interface CorporateSummaryResponse {
  company: {
    name: string;
    classification: string;
    tagline: string;
    secondarySlogan: string;
    headquarters: string;
    officialEmail: string;
    registeredUsersCount: number;
    integratedModulesCount: number;
  };
  announcements: Array<{
    id: number;
    title: string;
    subtitle: string;
    slug: string;
    category: string;
    journalistName: string;
    sourceInfo: string;
    publishedAt: string;
  }>;
}

const CORP_TABS: Array<{
  id: CorporatePageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'corp_about', label: 'About PT GENVAR WORLD', icon: Building2 },
  { id: 'corp_company_profile', label: 'Company Profile', icon: Award },
  { id: 'corp_ecosystem', label: 'Our Ecosystem', icon: Globe },
  { id: 'corp_contact', label: 'Contact Center', icon: Mail },
  { id: 'corp_help', label: 'Help Center', icon: HelpCircle },
  { id: 'corp_privacy', label: 'Privacy Policy', icon: Lock },
  { id: 'corp_terms', label: 'Terms & Conditions', icon: Scale },
  { id: 'corp_announcements', label: 'Official Announcements', icon: Megaphone },
  { id: 'corp_download', label: 'App & Download (PWA)', icon: Download },
  { id: 'asset_preservation', label: 'Asset Preservation & Readiness', icon: ShieldCheck },
];

const HELP_TOPICS = [
  {
    q: 'Bagaimana cara masuk menggunakan 6 metode autentikasi PT GENVAR WORLD?',
    cat: 'Autentikasi & Login',
    a: 'Buka Portal Login (/login). Login Google/Gmail, Email & Kata Sandi, serta QR Code Login aktif secara langsung. Saluran WhatsApp Cloud OTP, SMS OTP, Facebook, Instagram, dan TikTok akan menampilkan status AKTIF jika secret server sudah terpasang, atau BELUM DIKONFIGURASI jika kunci API resmi belum disetel.',
  },
  {
    q: 'Bagaimana cara mendapatkan Lencana Verified (Biru/Emas/Hijau)?',
    cat: 'Profile Center & Badge',
    a: 'Buka GENVAR Profile Center (/profile) lalu ajukan permohonan verifikasi dengan bukti identitas/kanal resmi. Lencana hanya diaktifkan setelah disetujui oleh Owner/Admin di Admin Control Center.',
  },
  {
    q: 'Bagaimana kebijakan pelestarian gambar dan logo asli PT GENVAR WORLD?',
    cat: 'Visual & Aset',
    a: 'Seluruh logo resmi PT GENVAR WORLD, GJTV, GJ STUDIO, GENVAR AI, maskot robot 3D biru-hijau, serta gambar di src/assets/images dan public/assets/aistudio dipertahankan utuh tanpa ditimpa atau diganti placeholder.',
  },
  {
    q: 'Mengapa tampilan 3D di beberapa HP Android terasa lebih ringan?',
    cat: 'Performa Perangkat',
    a: 'Sistem dilengkapi deteksi prefers-reduced-motion, lazy-loading gambar, serta fallback visual SVG otomatis apabila WebGL tidak didukung oleh GPU perangkat.',
  },
  {
    q: 'Bagaimana jika akun saya mengalami kendala akses atau diretas?',
    cat: 'Keamanan & Pemulihan',
    a: 'Gunakan modul Keamanan Akun (/security) untuk mencabut sesi perangkat lain, mengaktifkan 2FA, atau buka modul GENVAR RECOVERY (/genvar-recovery) dan Contact Center.',
  },
];

function formatKb(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

interface DownloadInfoResponse {
  ok: boolean;
  officialAppUrl: string;
  officialDownloadUrl: string;
  activeOrigin: string;
  activeDownloadUrl: string;
  whatsapp: { display: string; e164: string; waLink: string };
  officialEmail: string;
  smtpConfigured: boolean;
}

const DEFAULT_OFFICIAL_APP_URL =
  'https://ais-pre-jtjf6rgvmwneh3emnpyk43-268625111878.asia-east1.run.app';

function normalizeWhatsappTarget(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '6283805786807';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return digits;
}

export const CorporateGlobalPages: React.FC<CorporateGlobalPagesProps> = ({
  activePage,
  onNavigate,
  onReplayIntro,
}) => {
  const { isOwner, isAdmin, dbUser, authFetch } = useAuth();
  const [summary, setSummary] = useState<CorporateSummaryResponse | null>(null);
  const [preservation, setPreservation] = useState<AssetPreservationResponse | null>(null);
  const [downloadInfo, setDownloadInfo] = useState<DownloadInfoResponse | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [helpSearch, setHelpSearch] = useState('');
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Download & Distribution State
  const [waRecipient, setWaRecipient] = useState('083805786807');
  const [copiedKey, setCopiedKey] = useState<'link' | 'template' | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [githubZipBusy, setGithubZipBusy] = useState(false);
  const [githubZipMsg, setGithubZipMsg] = useState<string | null>(null);
  const [githubZipErr, setGithubZipErr] = useState<string | null>(null);
  const [emailArchiveBusy, setEmailArchiveBusy] = useState(false);
  const [emailArchiveMsg, setEmailArchiveMsg] = useState<string | null>(null);

  // Contact Center State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactCategory, setContactCategory] = useState('Partnership & Corporate');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<{ ticketCode: string; message: string } | null>(null);

  const loadCorporateData = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const [sumRes, presRes, dlRes] = await Promise.all([
        fetch('/api/ecosystem/corporate-summary'),
        fetch('/api/ecosystem/asset-preservation'),
        fetch('/api/ecosystem/download-info'),
      ]);
      if (sumRes.ok) {
        setSummary(await sumRes.json());
      }
      if (presRes.ok) {
        setPreservation(await presRes.json());
      }
      if (dlRes.ok) {
        setDownloadInfo(await dlRes.json());
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  useEffect(() => {
    loadCorporateData();
  }, [loadCorporateData]);

  const officialDownloadUrl = useMemo(() => {
    if (downloadInfo?.officialDownloadUrl) return downloadInfo.officialDownloadUrl;
    return `${DEFAULT_OFFICIAL_APP_URL}/download`;
  }, [downloadInfo]);

  const activeDownloadUrl = useMemo(() => {
    if (downloadInfo?.activeDownloadUrl) return downloadInfo.activeDownloadUrl;
    if (typeof window !== 'undefined') return `${window.location.origin}/download`;
    return officialDownloadUrl;
  }, [downloadInfo, officialDownloadUrl]);

  useEffect(() => {
    if (activePage !== 'corp_download') return;
    QRCode.toDataURL(officialDownloadUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#071224', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [activePage, officialDownloadUrl]);

  const officialWaDisplay = downloadInfo?.whatsapp?.display || '083805786807';
  const officialEmailAddress = downloadInfo?.officialEmail || 'genvarpr@gmail.com';
  const normalizedTargetWa = useMemo(() => normalizeWhatsappTarget(waRecipient), [waRecipient]);

  const officialDistributionText = useMemo(
    () =>
      [
        'PT GENVAR WORLD — LINK RESMI DOWNLOAD APLIKASI & EKOSISTEM',
        'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
        '',
        `Link Download Resmi (PWA Android/iOS/Desktop): ${officialDownloadUrl}`,
        `Link Aktif Preview/Saat Ini: ${activeDownloadUrl}`,
        `WhatsApp Resmi: ${officialWaDisplay}`,
        `Email Resmi: ${officialEmailAddress}`,
        '',
        'Cara Instal Gratis:',
        '1. Buka link resmi di atas melalui Chrome/Edge (Android/Laptop) atau Safari (iPhone/iPad).',
        '2. Ketuk tombol "Pasang Aplikasi Sekarang" atau "Add to Home Screen".',
        '3. Gunakan satu akun untuk Website & Aplikasi.',
      ].join('\n'),
    [officialDownloadUrl, activeDownloadUrl, officialWaDisplay, officialEmailAddress]
  );

  const waShareHref = useMemo(
    () => `https://wa.me/${normalizedTargetWa}?text=${encodeURIComponent(officialDistributionText)}`,
    [normalizedTargetWa, officialDistributionText]
  );

  const mailtoOfficialHref = useMemo(
    () =>
      `mailto:${officialEmailAddress}?subject=${encodeURIComponent(
        '[PT GENVAR WORLD] Link Resmi Download Aplikasi & Distribusi Rilis'
      )}&body=${encodeURIComponent(officialDistributionText)}`,
    [officialEmailAddress, officialDistributionText]
  );

  const handleCopyText = async (text: string, key: 'link' | 'template') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadGithubZip = async () => {
    setGithubZipBusy(true);
    setGithubZipErr(null);
    setGithubZipMsg(null);
    try {
      const res = await authFetch('/api/ecosystem/download-github-zip');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setGithubZipErr(
          errData?.error || 'Gagal mengunduh arsip ZIP GitHub. Pastikan Anda login sebagai Owner.'
        );
        return;
      }
      const blob = await res.blob();
      const fileCount = res.headers.get('X-Export-File-Count') || '';
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'pt-genvar-world-github-release.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      setGithubZipMsg(
        `Arsip GitHub ZIP berhasil diunduh (${fileCount ? `${fileCount} berkas bersih, ` : ''}tanpa secrets/.env). Siap ekstrak & push ke GitHub.`
      );
    } catch {
      setGithubZipErr('Terjadi kendala jaringan saat membuat arsip ZIP GitHub.');
    } finally {
      setGithubZipBusy(false);
    }
  };

  const handleRecordLinkToOfficialContact = async () => {
    setEmailArchiveBusy(true);
    setEmailArchiveMsg(null);
    try {
      const res = await fetch('/api/ecosystem/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: dbUser?.displayName || 'Distribusi Link Resmi PT GENVAR WORLD',
          email: dbUser?.email || officialEmailAddress,
          category: 'Partnership & Corporate',
          subject: 'Pencatatan Link Resmi Download Aplikasi & GitHub Release',
          message: officialDistributionText,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEmailArchiveMsg(
          `Link resmi tercatat ke Contact Center (${data.ticketCode}) untuk tujuan ${officialEmailAddress}.`
        );
      } else {
        setEmailArchiveMsg(data?.error || 'Gagal mencatat link resmi.');
      }
    } catch {
      setEmailArchiveMsg('Kendala jaringan saat mencatat link resmi.');
    } finally {
      setEmailArchiveBusy(false);
    }
  };

  const filteredHelp = useMemo(() => {
    const q = helpSearch.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter(
      (t) =>
        t.q.toLowerCase().includes(q) ||
        t.a.toLowerCase().includes(q) ||
        t.cat.toLowerCase().includes(q)
    );
  }, [helpSearch]);

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    setContactBusy(true);
    try {
      const res = await fetch('/api/ecosystem/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: contactName,
          email: contactEmail,
          category: contactCategory,
          subject: contactSubject,
          message: contactMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactError(data?.error || 'Gagal mengirim pesan.');
      } else {
        setContactSuccess({ ticketCode: data.ticketCode, message: data.message });
        setContactSubject('');
        setContactMessage('');
      }
    } catch {
      setContactError('Terjadi kendala jaringan saat menghubungi Contact Center.');
    } finally {
      setContactBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Corporate Header */}
      <div className="rounded-2xl border border-blue-500/35 bg-gradient-to-br from-[#07142B] via-[#0B1A33] to-[#08242C] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <DivisionEmblem divisionId="pt_genvar_world" size={48} className="shrink-0" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-400">
                PT GENVAR WORLD · GLOBAL CORPORATE PORTAL
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white mt-0.5">
                ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 hover:bg-emerald-900/50 px-3.5 py-2 text-xs font-bold text-emerald-200 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Putar Animasi Pembuka
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224] hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Beranda
            </button>
          </div>
        </div>

        {/* Corporate Sub-Navigation */}
        <div className="mt-5 flex flex-wrap gap-2">
          {CORP_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activePage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-md'
                    : 'border border-slate-800 bg-[#071224]/90 text-slate-300 hover:border-blue-500/50 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. ABOUT PT GENVAR WORLD */}
      {activePage === 'corp_about' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Tentang Perusahaan
              </p>
              <h2 className="text-2xl font-extrabold font-display text-white">
                PT GENVAR WORLD — Global Digital Technology Ecosystem
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                PT GENVAR WORLD adalah perusahaan teknologi digital terintegrasi yang membangun satu ekosistem global untuk menyatukan media penyiaran (GJTV TELEVISIÓN HD), studio desain & produksi kreatif (GJ STUDIO), kecerdasan buatan (GENVAR AI), layanan finansial (GENVAR FINANCE WORLD), mobilitas superapp (GOVA), marketplace internasional (GENMART), layanan kesehatan terpadu (GENVAR HEALTH WORLD), serta pelestarian alam Nusantara (VAR ALAM NUSANTARA & GWN).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
                  <p className="text-xs font-bold text-blue-300">Visi Global</p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Menciptakan satu dunia digital yang aman, inklusif, inovatif, dan bermanfaat lintas sektor kehidupan manusia di seluruh dunia.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4">
                  <p className="text-xs font-bold text-emerald-300">Misi Korporasi</p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Menghadirkan infrastruktur web, AI, komunikasi, penyiaran, dan ekonomi digital yang stabil, responsif, dan menjunjung transparansi teknologi.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">Ringkasan Data Ekosistem</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Modul Terintegrasi</p>
                  <p className="text-xl font-extrabold font-mono-tabular text-white mt-0.5">
                    {summary?.company.integratedModulesCount ?? 95}+
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Pengguna Terdaftar</p>
                  <p className="text-xl font-extrabold font-mono-tabular text-emerald-400 mt-0.5">
                    {summary?.company.registeredUsersCount ?? '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Divisi Utama</p>
                  <p className="text-xl font-extrabold font-mono-tabular text-blue-400 mt-0.5">
                    {OFFICIAL_DIVISIONS.length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5">
                  <p className="text-[11px] text-slate-400">Aset Visual Terjaga</p>
                  <p className="text-xl font-extrabold font-mono-tabular text-white mt-0.5">
                    {preservation ? preservation.srcImagesCount + preservation.aistudioAssetsCount : '—'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('genvar_strategi_struktur')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 px-4 text-xs font-bold text-white cursor-pointer"
              >
                <span>Buka Strategi Struktur PT GENVAR WORLD</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. COMPANY PROFILE (Showcasing Both Official Untouched Visuals) */}
      {activePage === 'corp_company_profile' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Profil Resmi Perusahaan
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white mt-0.5">
                  PT GENVAR WORLD — Identitas & Karya Visual Resmi
                </h2>
              </div>
              <span className="rounded-lg border border-blue-500/40 bg-blue-950/60 px-3 py-1 text-xs font-mono text-blue-200">
                Jakarta, Indonesia · Global Digital Hub
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1">
                <p className="text-slate-400">Nama Entitas Resmi</p>
                <p className="font-bold text-white text-sm">PT GENVAR WORLD</p>
                <p className="text-emerald-400">ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1">
                <p className="text-slate-400">Kontak Resmi Korporasi</p>
                <p className="font-bold text-white text-sm">{summary?.company.officialEmail || 'genvarpr@gmail.com'}</p>
                <p className="text-slate-400">Media, Teknologi, Penyiaran & Ekonomi Digital</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1">
                <p className="text-slate-400">Standar Infrastruktur</p>
                <p className="font-bold text-white text-sm">PostgreSQL + TLS + RBAC + PWA</p>
                <p className="text-slate-400">Responsif Android, iPhone, Tablet & Desktop</p>
              </div>
            </div>

            {/* Both Official Untouched Visuals Preserved Full Frame */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
              {[
                {
                  id: 'mega_2026',
                  title: 'Ekosistem Mega PT GENVAR WORLD 2026',
                  url: '/assets/aistudio/Ekosistem_Mega_Genvar_World_2026_6fbe26ed.png',
                },
                {
                  id: 'panorama',
                  title: 'Panorama Kreativitas Tanpa Batas PT GENVAR WORLD',
                  url: '/assets/aistudio/Panorama_Genvar_World__Kreativitas_Tanpa_Batas__1__c2ffb91d.png',
                },
              ].map((art) => (
                <div
                  key={art.id}
                  className="rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/9] bg-[#040915] flex items-center justify-center p-2">
                    {brokenImages[art.id] ? (
                      <div className="text-center p-4 space-y-1">
                        <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
                        <p className="text-xs font-bold text-amber-300">Gambar Resmi Tidak Ditemukan</p>
                        <p className="text-[11px] font-mono text-slate-400 break-all">{art.url}</p>
                      </div>
                    ) : (
                      <img
                        src={art.url}
                        alt={art.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [art.id]: true }))}
                        className="w-full h-full object-contain rounded-lg"
                      />
                    )}
                  </div>
                  <div className="p-3.5 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{art.title}</span>
                    <span className="text-[10px] font-mono text-emerald-400 shrink-0">ORIGINAL PRESERVED</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6">
            <h3 className="text-base font-bold text-white mb-4">
              Divisi Resmi PT GENVAR WORLD ({OFFICIAL_DIVISIONS.length} Divisi)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {OFFICIAL_DIVISIONS.map((div) => (
                <div
                  key={div.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#071224] p-3"
                >
                  <DivisionEmblem divisionId={div.id} size={38} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{div.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{div.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. OUR ECOSYSTEM */}
      {activePage === 'corp_ecosystem' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6">
            <h2 className="text-xl font-extrabold font-display text-white">
              Arsitektur Ekosistem PT GENVAR WORLD (10 Dunia · {MASTER_DIRECTORY_92.length} Modul Aktif)
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Seluruh modul terhubung pada satu navigasi, autentikasi terpusat, serta basis data terpadu. Klik modul mana pun untuk langsung masuk ke ruang kerjanya.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WORLD_GROUPS.map((wg) => {
              const items = MASTER_DIRECTORY_92.filter((m) => m.worldCode === wg.code);
              return (
                <div
                  key={wg.code}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <h3 className="text-sm font-bold text-emerald-300">{wg.title}</h3>
                    <span className="text-[11px] font-mono text-slate-400">{items.length} modul</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {items.map((item) => (
                      <button
                        key={item.moduleId}
                        type="button"
                        onClick={() => onNavigate(item.moduleId)}
                        className="rounded-xl border border-slate-800 bg-[#071224] hover:border-blue-500/70 p-2.5 text-left transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-bold text-white truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. CONTACT CENTER */}
      {activePage === 'corp_contact' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Hubungi Kami Secara Resmi
              </p>
              <h2 className="text-xl font-extrabold font-display text-white mt-0.5">
                Contact Center PT GENVAR WORLD
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Kirimkan pertanyaan kemitraan, dukungan akun, masukan ekosistem, atau korespondensi resmi perusahaan.
              </p>
            </div>

            {contactError && (
              <div className="rounded-xl border border-rose-700/70 bg-rose-950/50 p-3 text-xs text-rose-200">
                {contactError}
              </div>
            )}
            {contactSuccess && (
              <div className="rounded-xl border border-emerald-600/70 bg-emerald-950/50 p-3.5 text-xs text-emerald-200 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Terkirim ({contactSuccess.ticketCode})
                </p>
                <p>{contactSuccess.message}</p>
              </div>
            )}

            <form onSubmit={handleSubmitContact} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Nama Lengkap</label>
                  <input
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Email Kontak</label>
                  <input
                    required
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="email@domain.com"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Kategori</label>
                  <select
                    value={contactCategory}
                    onChange={(e) => setContactCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  >
                    <option value="Partnership & Corporate">Kemitraan & Korporasi</option>
                    <option value="Technical Support">Bantuan Teknis & Akun</option>
                    <option value="Media & GJTV Press">Redaksi & Media GJTV</option>
                    <option value="Security & Privacy Report">Laporan Keamanan & Privasi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">Subjek</label>
                  <input
                    required
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    placeholder="Ringkasan topik pesan"
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Isi Pesan</label>
                <textarea
                  required
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Tuliskan pesan atau detail kebutuhan Anda secara lengkap..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={contactBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {contactBusy ? 'Mengirim...' : 'Kirim ke Contact Center'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-3">
              <h3 className="text-sm font-bold text-white">Saluran Resmi PT GENVAR WORLD</h3>
              <div className="space-y-2.5 text-xs text-slate-300">
                <a
                  href={`mailto:${officialEmailAddress}`}
                  className="block rounded-xl border border-slate-800 hover:border-emerald-500/60 bg-[#071224] p-3 transition-colors"
                >
                  <p className="text-[11px] text-slate-400">Email Resmi Pusat</p>
                  <p className="font-bold text-emerald-300 mt-0.5">{officialEmailAddress}</p>
                </a>
                <a
                  href={`https://wa.me/${normalizeWhatsappTarget(officialWaDisplay)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl border border-slate-800 hover:border-emerald-500/60 bg-[#071224] p-3 transition-colors"
                >
                  <p className="text-[11px] text-slate-400">WhatsApp Resmi PT GENVAR WORLD</p>
                  <p className="font-bold text-emerald-300 mt-0.5">
                    +{normalizeWhatsappTarget(officialWaDisplay)} ({officialWaDisplay})
                  </p>
                </a>
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                  <p className="text-[11px] text-slate-400">Kantor Pusat</p>
                  <p className="font-semibold text-white mt-0.5">Jakarta, Indonesia — PT GENVAR WORLD Hub</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('genvar_recovery')}
                  className="rounded-xl border border-blue-500/40 bg-blue-950/40 hover:bg-blue-900/50 py-2.5 px-3 text-xs font-bold text-blue-200 cursor-pointer"
                >
                  Buka GENVAR Recovery
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('genvar_emergency')}
                  className="rounded-xl border border-rose-500/40 bg-rose-950/40 hover:bg-rose-900/50 py-2.5 px-3 text-xs font-bold text-rose-200 cursor-pointer"
                >
                  Layanan Darurat 112
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. HELP CENTER */}
      {activePage === 'corp_help' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold font-display text-white">
                Help Center — Pusat Bantuan Pengguna
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Panduan penggunaan ekosistem, login, verifikasi profil, keamanan akun, dan performa perangkat.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={helpSearch}
                onChange={(e) => setHelpSearch(e.target.value)}
                placeholder="Cari panduan bantuan..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredHelp.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  {item.cat}
                </p>
                <h3 className="text-sm font-bold text-white">{item.q}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. PRIVACY POLICY */}
      {activePage === 'corp_privacy' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <h2 className="text-xl font-extrabold font-display text-white">
            Privacy Policy — Kebijakan Privasi PT GENVAR WORLD
          </h2>
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              1. <strong>Pengumpulan Data Minim & Transparan:</strong> Kami hanya memproses data akun (nama, email, profil publik yang Anda atur, serta catatan sesi login) untuk menyediakan akses terautentikasi di seluruh ekosistem PT GENVAR WORLD.
            </p>
            <p>
              2. <strong>Keamanan Rahasia & Kredensial:</strong> Seluruh API key server, token enkripsi, dan rahasia OAuth disimpan secara eksklusif di server (`process.env`) dan tidak pernah dikirimkan ke browser pengguna.
            </p>
            <p>
              3. <strong>Kontrol Privasi Pengguna:</strong> Anda dapat mengatur visibilitas email, kota, nomor kontak, status aktivitas, pencabutan sesi perangkat aktif, maupun mengajukan permintaan pemulihan atau penghapusan akun melalui Security Center (/security) dan Profile Center (/profile).
            </p>
            <p>
              4. <strong>Data Kesehatan & Keluarga Privat:</strong> Catatan privat pada modul Keluarga, Museum Privat, Bisnis Privat, maupun GENVAR Health World dilindungi isolasi pemilik akun dan kontrol akses berbasis peran (RBAC).
            </p>
          </div>
        </div>
      )}

      {/* 7. TERMS & CONDITIONS */}
      {activePage === 'corp_terms' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <h2 className="text-xl font-extrabold font-display text-white">
            Terms & Conditions — Syarat & Ketentuan PT GENVAR WORLD
          </h2>
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              1. <strong>Identitas & Kekayaan Intelektual:</strong> Seluruh merek dagang PT GENVAR WORLD, GJTV TELEVISIÓN HD, GJ STUDIO, GENVAR AI, GOVA, GFW, GENMART, VAR ALAM NUSANTARA, maskot 3D GENVA & NARA, dan karya resmi merupakan aset yang dilindungi.
            </p>
            <p>
              2. <strong>Kepatuhan Pengguna:</strong> Pengguna wajib menggunakan layanan secara sah, tidak menyalahgunakan fitur OTP/komunikasi, tidak mengunggah konten ilegal/berbahaya, dan tidak berupaya melewati kontrol akses RBAC.
            </p>
            <p>
              3. <strong>Transparansi Integrasi Eksternal:</strong> Integrasi pihak ketiga (WhatsApp Cloud API, SMS Gateway, OAuth sosial media, Google Maps, dan payment gateway) hanya berjalan apabila konfigurasi resmi aktif pada server. Fitur yang belum terkonfigurasi tidak pernah disimulasikan sebagai transaksi nyata.
            </p>
            <p>
              4. <strong>Penafian Edukasi Medis & Finansial:</strong> Informasi kesehatan dan simulasi investasi/keuangan di ekosistem bersifat informatif dan tidak menggantikan nasihat dokter atau penasihat keuangan berlisensi resmi.
            </p>
          </div>
        </div>
      )}

      {/* 8. OFFICIAL ANNOUNCEMENTS */}
      {activePage === 'corp_announcements' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold font-display text-white">
                Official Announcements — Pengumuman Resmi PT GENVAR WORLD
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Informasi rilis resmi ekosistem, pembaruan teknologi, dan siaran pers redaksi GJTV News.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <span>Buka Portal GJTV News</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(summary?.announcements || []).map((ann) => (
              <div
                key={ann.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-emerald-400 uppercase">{ann.category}</span>
                  <span className="font-mono text-slate-400">
                    {new Date(ann.publishedAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{ann.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{ann.subtitle}</p>
                <p className="text-[11px] text-slate-400 pt-1">
                  Redaksi: {ann.journalistName} · {ann.sourceInfo}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8B. UNIFIED WEBSITE + PWA APP DOWNLOAD CENTER */}
      {activePage === 'corp_download' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-blue-500/35 bg-gradient-to-br from-[#0B1A33] via-[#0F2447] to-[#071224] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Website + Aplikasi Resmi PT GENVAR WORLD
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                Instal Aplikasi PT GENVAR WORLD & GJTV HD (Satu Akun & Database)
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Website dan Aplikasi menggunakan <strong>satu sistem login, satu profil, satu notifikasi, dan satu database PostgreSQL bersama</strong>. Pasang langsung sebagai Aplikasi Mandiri (Progressive Web App) tanpa perlu registrasi ulang.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {isInstalled ? (
                <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-950/60 px-4 py-2.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Terpasang dalam Mode Aplikasi
                </span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 px-5 py-3 text-xs font-bold text-white cursor-pointer shadow-lg"
                >
                  <Download className="w-4 h-4" />
                  Pasang Aplikasi Sekarang (Gratis)
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-950/50 px-4 py-2.5 text-xs font-semibold text-sky-200">
                  <Smartphone className="w-4 h-4 text-sky-400" />
                  Ikuti Panduan Pemasangan Perangkat di Bawah
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Smartphone className="w-4 h-4" />
                Android (Chrome / Edge / Samsung)
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-slate-300 leading-relaxed">
                <li>Buka website resmi PT GENVAR WORLD di Chrome atau Edge.</li>
                <li>Ketuk tombol <strong>Install App</strong> di header atas, atau buka menu titik tiga <strong>⋮</strong>.</li>
                <li>Pilih <strong>Install app / Tambahkan ke Layar Utama</strong> untuk membuka ikon aplikasi penuh.</li>
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
              <div className="flex items-center gap-2 text-blue-400 font-bold">
                <Share2 className="w-4 h-4" />
                iPhone & iPad (Safari iOS)
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-slate-300 leading-relaxed">
                <li>Buka website resmi PT GENVAR WORLD melalui peramban <strong>Safari</strong>.</li>
                <li>Ketuk ikon <strong>Share</strong> di bilah bawah Safari.</li>
                <li>Pilih <strong>Add to Home Screen</strong> lalu ketuk <strong>Add</strong>.</li>
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2">
              <div className="flex items-center gap-2 text-sky-400 font-bold">
                <Monitor className="w-4 h-4" />
                Laptop / Desktop (Windows, Mac, Linux)
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-slate-300 leading-relaxed">
                <li>Klik ikon <strong>Install</strong> di ujung kanan address bar Chrome / Edge.</li>
                <li>Aplikasi GJTV TELEVISIÓN HD berjalan di jendela desktop tersendiri.</li>
                <li>Seluruh login, riwayat, modul, dan notifikasi sinkron langsung ke cloud.</li>
              </ol>
            </div>
          </div>

          {/* Official Download Link, QR, WhatsApp 083805786807, Email genvarpr@gmail.com & GitHub ZIP */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Link Resmi + QR Code + WhatsApp + Email */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Distribusi Link Resmi &amp; Bagikan Langsung
                  </p>
                  <h3 className="text-base font-extrabold text-white mt-0.5">
                    Link Download Aplikasi, WhatsApp ({officialWaDisplay}) &amp; Email Resmi
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(officialDownloadUrl, 'link')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-950/60 hover:bg-blue-900/60 px-3 py-1.5 text-xs font-bold text-blue-200 cursor-pointer"
                >
                  {copiedKey === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'link' ? 'Link Disalin!' : 'Salin Link Resmi'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1">
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>URL Download Resmi Publik</span>
                    </p>
                    <p className="font-mono text-[11px] text-emerald-300 break-all select-all">
                      {officialDownloadUrl}
                    </p>
                  </div>

                  {activeDownloadUrl !== officialDownloadUrl && (
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 space-y-1">
                      <p className="text-[11px] text-slate-400">URL Runtime Saat Ini</p>
                      <p className="font-mono text-[11px] text-sky-300 break-all select-all">
                        {activeDownloadUrl}
                      </p>
                    </div>
                  )}

                  {/* WhatsApp Input & Button */}
                  <div className="rounded-xl border border-emerald-700/40 bg-[#071224] p-3 space-y-2">
                    <label className="block text-[11px] font-bold text-emerald-300">
                      Kirim Link Resmi ke WhatsApp (Default: {officialWaDisplay})
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={waRecipient}
                        onChange={(e) => setWaRecipient(e.target.value)}
                        placeholder="083805786807"
                        className="flex-1 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs font-mono text-white"
                      />
                      <a
                        href={waShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Kirim via WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Real Scannable QR Code */}
                <div className="sm:col-span-4 rounded-xl border border-slate-800 bg-[#071224] p-3 flex flex-col items-center text-center space-y-2">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Code Download Aplikasi PT GENVAR WORLD"
                      className="w-32 h-32 rounded-lg bg-white p-1.5"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-lg bg-[#0B1A33] flex items-center justify-center">
                      <QrCode className="w-8 h-8 text-slate-500" />
                    </div>
                  )}
                  <p className="text-[11px] font-semibold text-slate-300">
                    Pindai QR untuk Download di HP
                  </p>
                </div>
              </div>

              {/* Email Official Route to genvarpr@gmail.com */}
              <div className="rounded-xl border border-blue-600/35 bg-[#071224] p-3.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-blue-400" />
                    Masukkan / Kirim Link Resmi ke {officialEmailAddress}
                  </span>
                  <span className="text-[10px] font-mono text-amber-300">
                    {downloadInfo?.smtpConfigured ? 'SMTP RELAY AKTIF' : 'MAILTO + CONTACT DB'}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Kirim langsung pesan berisi Link Resmi Download Aplikasi, WhatsApp ({officialWaDisplay}), dan panduan pemasangan ke email resmi{' '}
                  <strong className="text-emerald-300">{officialEmailAddress}</strong> atau catat ke database Contact Center.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={mailtoOfficialHref}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Buka Email ke {officialEmailAddress}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleRecordLinkToOfficialContact}
                    disabled={emailArchiveBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/50 bg-emerald-950/50 hover:bg-emerald-900/50 px-3.5 py-2 text-xs font-bold text-emerald-200 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{emailArchiveBusy ? 'Mencatat...' : 'Catat Link ke Contact Center DB'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyText(officialDistributionText, 'template')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1A33] hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    {copiedKey === 'template' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'template' ? 'Template Disalin' : 'Salin Teks Rilis'}</span>
                  </button>
                </div>
                {emailArchiveMsg && (
                  <p className="text-[11px] font-semibold text-emerald-300">{emailArchiveMsg}</p>
                )}
              </div>
            </div>

            {/* GitHub Source Code (.ZIP) & Public Official Release Kit (.ZIP) */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 flex flex-col justify-between text-xs">
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    Arsip Unduhan (.ZIP) &amp; GitHub Release
                  </p>
                  <h3 className="text-base font-extrabold text-white mt-0.5">
                    Unduh Paket Rilis Resmi &amp; GitHub ZIP
                  </h3>
                </div>

                {/* Owner-only GitHub Source Code ZIP */}
                <div className="rounded-xl border border-blue-500/40 bg-[#071224] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <FileArchive className="w-4 h-4 text-blue-400" />
                      GitHub Project Archive (.ZIP)
                    </span>
                    <span className="text-[10px] font-mono text-blue-300">OWNER ONLY</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Mengekspor seluruh kode sumber PT GENVAR WORLD siap unggah ke repositori GitHub (otomatis mengecualikan <code className="text-emerald-300">.env</code>, kunci rahasia, <code className="text-emerald-300">node_modules</code>, dan <code className="text-emerald-300">dist/</code>).
                  </p>
                  {isOwner || isAdmin ? (
                    <button
                      type="button"
                      onClick={handleDownloadGithubZip}
                      disabled={githubZipBusy}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 disabled:opacity-60 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {githubZipBusy
                          ? 'Menyiapkan Arsip ZIP GitHub...'
                          : 'Download GitHub Project (.ZIP)'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('auth_portal')}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/50 bg-blue-950/60 hover:bg-blue-900/60 px-4 py-2.5 text-xs font-bold text-blue-200 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Login Owner ({officialEmailAddress}) untuk Unduh GitHub ZIP</span>
                    </button>
                  )}
                  {githubZipMsg && <p className="text-[11px] font-semibold text-emerald-300">{githubZipMsg}</p>}
                  {githubZipErr && <p className="text-[11px] font-semibold text-rose-300">{githubZipErr}</p>}
                </div>

                {/* Public Release Kit ZIP */}
                <div className="rounded-xl border border-emerald-700/40 bg-[#071224] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Download className="w-4 h-4 text-emerald-400" />
                      Paket Link &amp; Ikon Resmi (.ZIP)
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">PUBLIK GRATIS</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Berisi kartu peluncur HTML link resmi, panduan instalasi Android/iOS/Desktop, dan ikon PWA resmi PT GENVAR WORLD (bebas kode rahasia server).
                  </p>
                  <a
                    href="/api/ecosystem/download-release-kit"
                    download="pt-genvar-world-official-release-kit.zip"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/60 px-4 py-2.5 text-xs font-bold text-emerald-200"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Paket Link Resmi (.ZIP)</span>
                  </a>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 border-t border-slate-800 pt-3">
                Catatan keamanan: Arsip GitHub ZIP hanya dapat diunduh akun Owner/Admin dan tidak pernah menyertakan rahasia environment server.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Status Paket Aplikasi &amp; Sinkronisasi Lintas Perangkat
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-700/40 bg-[#071224] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">Aplikasi Web Mandiri (PWA Android/iOS/Desktop)</span>
                  <span className="text-[10px] font-extrabold text-emerald-400">CONNECTED / READY</span>
                </div>
                <p className="text-slate-300">
                  Manifest, ikon 192px/512px/maskable, Apple Touch Icon, dan Service Worker offline aktif langsung tanpa unduhan APK berbahaya.
                </p>
              </div>
              <div className="rounded-xl border border-amber-700/40 bg-[#071224] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">Paket Native Android (.APK / .AAB Signed)</span>
                  <span className="text-[10px] font-extrabold text-amber-300">NOT CONFIGURED</span>
                </div>
                <p className="text-slate-300">
                  File biner .apk tertandatangani belum dibangun dalam rilis web ini agar bebas dari APK palsu/tidak resmi. Gunakan instalasi PWA resmi atau GitHub ZIP di atas.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. IMAGE ASSET PRESERVATION & READINESS MONITOR */}
      {activePage === 'asset_preservation' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Image Asset Preservation System & Audit Readiness
              </p>
              <h2 className="text-xl font-extrabold font-display text-white mt-0.5">
                Verifikasi Integritas Aset Visual & Kesiapan Sistem
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Memeriksa keberadaan fisik seluruh gambar di disk dan melaporkan kekurangan secara jujur tanpa placeholder.
              </p>
            </div>
            <button
              type="button"
              onClick={loadCorporateData}
              disabled={loadingAudit}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-950/60 hover:bg-blue-900/60 px-4 py-2 text-xs font-bold text-blue-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
              <span>Audit Ulang Sekarang</span>
            </button>
          </div>

          {preservation && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <ImageIcon className="w-4 h-4 text-blue-400" />
                    <span>Aset src/assets/images</span>
                  </div>
                  <p className="text-2xl font-extrabold font-mono-tabular text-white mt-1">
                    {preservation.srcImagesCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>Aset public/assets/aistudio</span>
                  </div>
                  <p className="text-2xl font-extrabold font-mono-tabular text-white mt-1">
                    {preservation.aistudioAssetsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <FileCheck2 className="w-4 h-4 text-sky-400" />
                    <span>Referensi Gambar Aktif</span>
                  </div>
                  <p className="text-2xl font-extrabold font-mono-tabular text-white mt-1">
                    {preservation.referencedCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <HardDrive className="w-4 h-4 text-emerald-400" />
                    <span>Aset Hilang / Rusak</span>
                  </div>
                  <p
                    className={`text-2xl font-extrabold font-mono-tabular mt-1 ${
                      preservation.missingCount === 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {preservation.missingCount}
                  </p>
                </div>
              </div>

              {preservation.missingRefs.length > 0 && (
                <div className="rounded-2xl border border-rose-700/70 bg-rose-950/40 p-4 space-y-2">
                  <p className="text-xs font-bold text-rose-300">
                    Peringatan Aset Hilang (Tidak Diganti Placeholder):
                  </p>
                  {preservation.missingRefs.map((m) => (
                    <p key={`${m.sourceFile}:${m.refPath}`} className="text-xs font-mono text-rose-200">
                      {m.refPath} — di {m.sourceFile} ({m.reason})
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    Verifikasi 2 Visual Utama PT GENVAR WORLD (Utuh)
                  </h3>
                  {preservation.officialShowcase.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{item.title}</p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">{item.diskRelPath}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-[11px] font-bold ${
                            item.preservedUntouched ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {item.preservedUntouched ? 'UTUH' : 'HILANG'}
                        </span>
                        <p className="text-[10px] font-mono text-slate-400">{formatKb(item.sizeBytes)}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    Status Kejujuran Autentikasi & Infrastruktur
                  </h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {Object.entries(preservation.systemReadiness.authProviders).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-xl border border-slate-800 bg-[#071224] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-white uppercase">{k}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            v.configured ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {v.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Database: <strong className="text-white">{preservation.systemReadiness.database.driver}</strong> ({preservation.systemReadiness.database.regionHint})
                    </span>
                    <span className="font-mono text-emerald-300">
                      Mode: {preservation.systemReadiness.environmentMode}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
