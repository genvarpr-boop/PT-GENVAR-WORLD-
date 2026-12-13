import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  FolderArchive,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Paperclip,
  Play,
  Plus,
  Receipt,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  ToggleLeft,
  ToggleRight,
  Trash2,
  UserCheck,
  Users,
  Video,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import {
  DigitalSecurityWorkshop,
  PasswordStrengthWorkshop,
  PhotoVideoRecoveryChecker,
} from '../components/recovery/RecoveryTools.tsx';
import type {
  RecoveryArticleItem,
  RecoveryCategoryId,
  RecoveryNotificationItem,
  RecoveryPaymentItem,
  RecoveryServiceItem,
  RecoverySettingsItem,
  RecoveryTicketItem,
  RecoveryTicketMessageItem,
  RecoveryTicketStatus,
} from '../types/ecosystem.ts';

const RECOVERY_SESSION_KEY = 'genvar_recovery_session_token';

interface PlatformMeta {
  id: RecoveryCategoryId;
  code: string;
  name: string;
  headline: string;
  shortDesc: string;
  statusNote: string;
  officialUrl: string;
  officialBtnLabel: string;
  submitBtnLabel: string;
  issues: string[];
  accentBorder: string;
  accentText: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PLATFORM_CARDS: PlatformMeta[] = [
  {
    id: 'google',
    code: 'A',
    name: 'GOOGLE RECOVERY',
    headline: 'PULIHKAN AKUN GOOGLE ANDA.',
    shortDesc:
      'Lupa kata sandi Gmail, lupa alamat email, nomor pemulihan hilang, akun dinonaktifkan, atau dugaan peretasan.',
    statusNote: 'Prosedur Resmi Google',
    officialUrl: 'https://accounts.google.com/signin/recovery',
    officialBtnLabel: 'Buka Portal Pemulihan Resmi Google',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN',
    issues: [
      'Lupa kata sandi',
      'Lupa alamat email',
      'Nomor telepon tidak aktif',
      'Email pemulihan tidak bisa diakses',
      'Akun diretas',
      'Akun dinonaktifkan',
      'Tidak bisa masuk',
    ],
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    accentText: 'text-amber-400',
    icon: ShieldCheck,
  },
  {
    id: 'whatsapp',
    code: 'B',
    name: 'WHATSAPP RECOVERY',
    headline: 'PULIHKAN AKUN WHATSAPP ANDA.',
    shortDesc:
      'Nomor hilang/hangus, akun terblokir atau dibajak, lupa PIN 2-langkah, kendala SMS OTP, dan cadangan chat Drive/iCloud.',
    statusNote: 'Panduan Resmi Meta / WhatsApp',
    officialUrl: 'https://www.whatsapp.com/contact/',
    officialBtnLabel: 'Buka Dukungan Resmi WhatsApp',
    submitBtnLabel: 'PANDUAN PEMULIHAN',
    issues: [
      'Nomor hilang atau hangus',
      'Akun terblokir / dinonaktifkan',
      'Akun dibajak / diambil alih',
      'Lupa PIN verifikasi dua langkah',
      'Tidak menerima kode SMS verifikasi',
      'Gagal memulihkan cadangan chat Google Drive / iCloud',
      'Perubahan nomor telepon tidak bisa dilakukan',
    ],
    accentBorder: 'border-emerald-500/40 hover:border-emerald-400',
    accentText: 'text-emerald-400',
    icon: MessageCircle,
  },
  {
    id: 'facebook',
    code: 'C',
    name: 'FACEBOOK RECOVERY',
    headline: 'PULIHKAN AKUN FACEBOOK ANDA.',
    shortDesc:
      'Bantuan identifikasi akun Meta, email/nomor login diubah peretas, verifikasi 2FA terkendala, atau akun dikunci.',
    statusNote: 'Prosedur Resmi Meta',
    officialUrl: 'https://www.facebook.com/login/identify',
    officialBtnLabel: 'Buka Portal Identifikasi Resmi Facebook',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN FACEBOOK',
    issues: [
      'Lupa kata sandi Facebook',
      'Email atau nomor telepon login diubah pihak lain',
      'Akun terkunci sementara / pemeriksaan keamanan',
      'Kode autentikasi dua faktor (2FA) tidak bisa diakses',
      'Akun dinonaktifkan oleh sistem Meta',
    ],
    accentBorder: 'border-blue-500/40 hover:border-blue-400',
    accentText: 'text-blue-400',
    icon: Globe,
  },
  {
    id: 'instagram',
    code: 'D',
    name: 'INSTAGRAM RECOVERY',
    headline: 'PULIHKAN AKUN INSTAGRAM ANDA.',
    shortDesc:
      'Reset akses Instagram, banding akun dinonaktifkan, pengambilalihan akun kreator, serta verifikasi selfie video resmi.',
    statusNote: 'Prosedur Resmi Instagram',
    officialUrl: 'https://www.instagram.com/accounts/password/reset/',
    officialBtnLabel: 'Buka Portal Reset Resmi Instagram',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN INSTAGRAM',
    issues: [
      'Lupa kata sandi atau tautan reset tidak masuk',
      'Akun dibajak / username dan email diubah',
      'Kendala verifikasi dua faktor atau backup code hilang',
      'Akun dinonaktifkan atau ditangguhkan sementara',
      'Gagal verifikasi selfie video resmi Meta',
    ],
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    accentText: 'text-amber-300',
    icon: Camera,
  },
  {
    id: 'tiktok',
    code: 'E',
    name: 'TIKTOK RECOVERY',
    headline: 'PULIHKAN AKUN TIKTOK ANDA.',
    shortDesc:
      'Pemulihan akun TikTok nomor mati, lupa metode login sosial, pelaporan pembajakan, dan pengajuan banding resmi.',
    statusNote: 'TikTok Official Support',
    officialUrl: 'https://support.tiktok.com/',
    officialBtnLabel: 'Buka Pusat Bantuan Resmi TikTok',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN TIKTOK',
    issues: [
      'Lupa email/nomor yang tertaut ke akun TikTok',
      'Nomor telepon lama sudah hangus/tidak aktif',
      'Akun diretas atau email pemulihan diubah',
      'Akun ditangguhkan / diblokir permanen (banding resmi)',
      'Kendala login melalui pihak ketiga (Google/Apple/FB)',
    ],
    accentBorder: 'border-cyan-500/40 hover:border-cyan-400',
    accentText: 'text-cyan-300',
    icon: Video,
  },
  {
    id: 'telegram',
    code: 'F',
    name: 'TELEGRAM RECOVERY',
    headline: 'PULIHKAN AKUN TELEGRAM ANDA.',
    shortDesc:
      'Penanganan kode login terkirim ke sesi lama, kartu SIM hilang, serta lupa Cloud Password verifikasi dua langkah.',
    statusNote: 'Telegram Official Support',
    officialUrl: 'https://telegram.org/support',
    officialBtnLabel: 'Buka Dukungan Resmi Telegram',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN TELEGRAM',
    issues: [
      'Nomor SIM hilang atau hangus',
      'Kode login tidak masuk ke SMS (terkirim ke sesi lama)',
      'Lupa Cloud Password (Two-Step Verification)',
      'Akun dibatasi (Limited) atau terkena peninjauan spam',
      'Dugaan sesi perangkat asing aktif di akun',
    ],
    accentBorder: 'border-sky-500/40 hover:border-sky-400',
    accentText: 'text-sky-300',
    icon: Send,
  },
  {
    id: 'microsoft',
    code: 'G',
    name: 'MICROSOFT RECOVERY',
    headline: 'PULIHKAN AKUN MICROSOFT ANDA.',
    shortDesc:
      'Pemulihan akun Microsoft, Outlook, Hotmail, Xbox, serta panduan akurat pengisian Formulir Pemulihan ACSR resmi.',
    statusNote: 'Microsoft Account Recovery',
    officialUrl: 'https://account.live.com/password/reset',
    officialBtnLabel: 'Buka Reset Resmi Microsoft',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN MICROSOFT',
    issues: [
      'Lupa kata sandi akun Microsoft / Outlook / Hotmail',
      'Akun terkunci akibat aktivitas login tidak biasa',
      'Nomor pemulihan atau Authenticator tidak lagi tersedia',
      'Pengisian formulir pemulihan otomatis (ACSR) ditolak',
      'Akun Windows / OneDrive tidak dapat diakses',
    ],
    accentBorder: 'border-blue-500/40 hover:border-blue-400',
    accentText: 'text-blue-300',
    icon: Mail,
  },
  {
    id: 'apple',
    code: 'H',
    name: 'APPLE ID RECOVERY',
    headline: 'PULIHKAN APPLE ID ANDA.',
    shortDesc:
      'Reset sandi Apple ID via iForgot, akun Apple terkunci demi keamanan, nomor tepercaya berubah, dan iCloud locked.',
    statusNote: 'Apple iForgot Official',
    officialUrl: 'https://iforgot.apple.com/',
    officialBtnLabel: 'Buka Portal Resmi Apple iForgot',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN APPLE ID',
    issues: [
      'Lupa kata sandi Apple ID / iCloud',
      'Apple ID dinonaktifkan atau terkunci untuk keamanan',
      'Nomor telepon tepercaya sudah berubah / tidak aktif',
      'Tidak memiliki perangkat Apple lain yang sedang login',
      'Menunggu proses waktu tunggu resmi Account Recovery iForgot',
    ],
    accentBorder: 'border-slate-500/50 hover:border-amber-400',
    accentText: 'text-slate-200',
    icon: Smartphone,
  },
  {
    id: 'x',
    code: 'I',
    name: 'X / TWITTER RECOVERY',
    headline: 'PULIHKAN AKUN X / TWITTER ANDA.',
    shortDesc:
      'Lupa kata sandi handle @username, autentikasi 2FA hilang, penangguhan akun, dan pelaporan peretasan resmi ke help.x.com.',
    statusNote: 'X Official Help Center',
    officialUrl: 'https://help.x.com/',
    officialBtnLabel: 'Buka Pusat Bantuan Resmi X',
    submitBtnLabel: 'LANJUTKAN PEMULIHAN X',
    issues: [
      'Lupa kata sandi atau tidak menerima email reset X',
      'Aplikasi Authenticator / 2FA hilang saat ganti HP',
      'Akun diretas dan email terhubung diganti',
      'Akun terkunci atau ditangguhkan (Suspended)',
      'Masalah verifikasi identitas kreator',
    ],
    accentBorder: 'border-amber-500/40 hover:border-amber-300',
    accentText: 'text-amber-300',
    icon: ShieldAlert,
  },
  {
    id: 'other',
    code: 'J',
    name: 'AKUN LAINNYA',
    headline: 'PULIHKAN AKUN DIGITAL LAINNYA.',
    shortDesc:
      'Pendampingan akun marketplace, gaming, Discord, LinkedIn, email bisnis, serta alat pemulihan foto, video, dan file.',
    statusNote: 'Prosedur Resmi Lintas Platform',
    officialUrl: 'https://safety.google/',
    officialBtnLabel: 'Buka Panduan Keamanan Resmi',
    submitBtnLabel: 'AJUKAN PENDAMPINGAN AKUN',
    issues: [
      'Akun e-commerce / marketplace terkunci',
      'Akun email domain perusahaan / cPanel / Yahoo Mail',
      'Akun gaming / Discord / komunitas digital bermasalah',
      'Foto, video, atau dokumen terhapus di perangkat',
      'Indikasi tautan phishing atau akses tidak sah lainnya',
    ],
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    accentText: 'text-amber-400',
    icon: FolderArchive,
  },
];

const EXTRA_TOOL_CATEGORIES: Array<{
  id: RecoveryCategoryId;
  title: string;
}> = [
  { id: 'photo_video', title: 'Photo & Video Recovery' },
  { id: 'password', title: 'Password Hygiene & Security' },
  { id: 'email', title: 'Email Provider Recovery' },
  { id: 'file_device', title: 'File & Device Restoration' },
  { id: 'security', title: 'Digital Security Center' },
];

const ALL_CATEGORY_OPTIONS: Array<{ id: RecoveryCategoryId; label: string }> = [
  ...PLATFORM_CARDS.map((p) => ({ id: p.id, label: `${p.code}. ${p.name}` })),
  ...EXTRA_TOOL_CATEGORIES.map((e) => ({ id: e.id, label: e.title })),
];

const STATUS_BADGE_MAP: Record<
  RecoveryTicketStatus,
  { label: string; nextStep: string; style: string }
> = {
  received: {
    label: 'Permintaan dibuat',
    nextStep:
      'Tiket tercatat otomatis. Tim verifikasi akan memeriksa kronologi Anda dan menyiapkan panduan resmi sesuai platform.',
    style: 'border-amber-500/40 bg-amber-950/40 text-amber-300',
  },
  pending_review: {
    label: 'Menunggu pengguna',
    nextStep:
      'Mohon lengkapi informasi non-rahasia atau jalankan langkah verifikasi resmi yang diminta pada catatan pemeriksa.',
    style: 'border-sky-500/40 bg-sky-950/50 text-sky-300',
  },
  in_progress: {
    label: 'Panduan diberikan',
    nextStep:
      'Ikuti panduan langkah demi langkah resmi pada pesan admin dan buka portal resmi penyedia platform.',
    style: 'border-blue-500/40 bg-blue-950/50 text-blue-300',
  },
  needs_info: {
    label: 'Menunggu proses penyedia platform',
    nextStep:
      'Permintaan/banding sedang menunggu evaluasi atau masa tunggu dari penyedia resmi (Google/Meta/Apple/dll).',
    style: 'border-indigo-500/40 bg-indigo-950/50 text-indigo-300',
  },
  completed: {
    label: 'Selesai',
    nextStep:
      'Pemulihan selesai. Segera perbarui verifikasi 2 langkah dan cadangkan metode pemulihan resmi Anda.',
    style: 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  },
  unrecoverable: {
    label: 'Tidak berhasil',
    nextStep:
      'Penyedia layanan menolak pemulihan atau syarat kepemilikan resmi tidak terpenuhi. Periksa catatan pemeriksa untuk opsi lain.',
    style: 'border-rose-500/40 bg-rose-950/50 text-rose-300',
  },
};

function hasProhibitedCredentialPattern(text: string): boolean {
  const rxList = [
    /\b(?:password|kata\s*sandi|sandi\s*(?:lama|baru|aktif|saya)|passcode)\s*[:=]\s*\S{3,}/i,
    /\b(?:kode\s*otp|otp\s*code|recovery\s*code|backup\s*code|kode\s*cadangan|2fa\s*code|authenticator\s*code|pin\s*(?:wa|whatsapp|2fa)?|jawaban\s*rahasia|secret\s*answer)\s*[:=]\s*[\dA-Za-z-]{3,}/i,
  ];
  return rxList.some((rx) => rx.test(text));
}

export const GenvarRecovery: React.FC<{
  onBackHome?: () => void;
}> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, isAdmin: isGlobalAdmin, authFetch, signInWithGoogle } = useAuth();
  const catalogSectionRef = useRef<HTMLElement | null>(null);

  // Optional standalone GENVAR RECOVERY customer session token
  const [recoveryToken, setRecoveryToken] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(RECOVERY_SESSION_KEY) || '' : ''
  );
  const [recoveryUser, setRecoveryUser] = useState<{
    id: number;
    email: string;
    displayName: string;
    fullName?: string;
    phone?: string;
    role: string;
  } | null>(null);
  const [isRecoveryAdmin, setIsRecoveryAdmin] = useState(false);

  const [mainView, setMainView] = useState<'center' | 'customer' | 'admin'>('center');
  const [selectedPlatform, setSelectedPlatform] = useState<RecoveryCategoryId | null>(null);
  const [activeToolTab, setActiveToolTab] = useState<'photo_video' | 'password' | 'security'>(
    'photo_video'
  );

  // Public bootstrap state
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [settings, setSettings] = useState<RecoverySettingsItem | null>(null);
  const [services, setServices] = useState<RecoveryServiceItem[]>([]);
  const [articles, setArticles] = useState<RecoveryArticleItem[]>([]);
  const [officialPortals, setOfficialPortals] = useState<
    Array<{ id: string; provider: string; label: string; url: string }>
  >([]);

  // Auth modal / inline form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Customer workspace state
  const [tickets, setTickets] = useState<RecoveryTicketItem[]>([]);
  const [notifications, setNotifications] = useState<RecoveryNotificationItem[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketDetail, setTicketDetail] = useState<RecoveryTicketItem | null>(null);
  const [ticketMessages, setTicketMessages] = useState<RecoveryTicketMessageItem[]>([]);
  const [newMessageText, setNewMessageText] = useState('');
  const [profileFullName, setProfileFullName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');

  // Tailored Platform Form State (for dedicated pages A-J)
  const [platFullName, setPlatFullName] = useState('');
  const [platIdentifier, setPlatIdentifier] = useState(''); // Gmail / username / Apple ID / email
  const [platRecoveryEmail, setPlatRecoveryEmail] = useState('');
  const [platRecoveryPhone, setPlatRecoveryPhone] = useState('');
  const [platCountryCode, setPlatCountryCode] = useState('+62');
  const [platCountryName, setPlatCountryName] = useState('Indonesia');
  const [platDeviceType, setPlatDeviceType] = useState<'Android' | 'iPhone' | 'Desktop'>('Android');
  const [platIssueType, setPlatIssueType] = useState('');
  const [platDetails, setPlatDetails] = useState('');
  const [platConsent, setPlatConsent] = useState(false);
  const [platEvidences, setPlatEvidences] = useState<
    Array<{ fileName: string; mimeType: string; dataUrl: string; sizeBytes: number }>
  >([]);

  // Customer Dashboard general form state
  const [formCategory, setFormCategory] = useState<RecoveryCategoryId>('google');
  const [formServiceId, setFormServiceId] = useState<string>('');
  const [formSubject, setFormSubject] = useState('');
  const [formDevice, setFormDevice] = useState('');
  const [formContactEmail, setFormContactEmail] = useState('');
  const [formContactPhone, setFormContactPhone] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formConsent, setFormConsent] = useState(false);
  const [formEvidences, setFormEvidences] = useState<
    Array<{ fileName: string; mimeType: string; dataUrl: string; sizeBytes: number }>
  >([]);
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Admin Console state
  const [adminTab, setAdminTab] = useState<
    'overview' | 'tickets' | 'services' | 'articles' | 'settings' | 'customers' | 'payments' | 'logs'
  >('overview');
  const [adminOverview, setAdminOverview] = useState<{
    stats: {
      totalCustomers: number;
      totalTickets: number;
      newTickets: number;
      inProgressTickets: number;
      completedTickets: number;
      unrecoverableTickets: number;
    };
    customers: Array<{
      id: number;
      uid: string;
      email: string;
      displayName: string;
      role: string;
      createdAt: string;
    }>;
    tickets: RecoveryTicketItem[];
    services: RecoveryServiceItem[];
    articles: RecoveryArticleItem[];
    settings: RecoverySettingsItem | null;
    payments: RecoveryPaymentItem[];
    activityLogs: Array<{
      id: number;
      actorEmail: string;
      action: string;
      details: string;
      createdAt: string;
    }>;
  } | null>(null);

  const [adminStatusFilter, setAdminStatusFilter] = useState<string>('all');
  const [adminPlatformFilter, setAdminPlatformFilter] = useState<string>('all');
  const [adminSelectedTicketId, setAdminSelectedTicketId] = useState<number | null>(null);
  const [adminTicketStatusEdit, setAdminTicketStatusEdit] =
    useState<RecoveryTicketStatus>('pending_review');
  const [adminTicketNotesEdit, setAdminTicketNotesEdit] = useState('');
  const [adminOutcomeVerified, setAdminOutcomeVerified] = useState(false);
  const [adminReplyText, setAdminReplyText] = useState('');

  // Admin Settings Draft
  const [settingsDraft, setSettingsDraft] = useState<Partial<RecoverySettingsItem>>({});
  // Admin New Article Draft
  const [newArticleCat, setNewArticleCat] = useState<RecoveryCategoryId>('google');
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [newArticleSummary, setNewArticleSummary] = useState('');
  const [newArticleSteps, setNewArticleSteps] = useState('');
  const [newArticleDisclaimer, setNewArticleDisclaimer] = useState('');

  // Admin New Service Draft
  const [newSvcCat, setNewSvcCat] = useState<RecoveryCategoryId>('google');
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('0');
  const [newSvcPaid, setNewSvcPaid] = useState(false);
  const [newSvcImage, setNewSvcImage] = useState('');

  // Broadcast notification state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const recoveryFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      if (recoveryToken) {
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${recoveryToken}`);
        if (init.body && !headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        return fetch(url, { ...init, headers });
      }
      return authFetch(url, init);
    },
    [authFetch, recoveryToken]
  );

  const isAuthenticated = Boolean(recoveryToken || firebaseUser);
  const effectiveAdmin = isGlobalAdmin || isRecoveryAdmin;

  const loadBootstrap = useCallback(async () => {
    setLoadingBootstrap(true);
    try {
      const res = await fetch('/api/recovery/bootstrap');
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings || null);
        if (data.settings) setSettingsDraft(data.settings);
        setServices(data.services || []);
        setArticles(data.articles || []);
        setOfficialPortals(data.officialPortals || []);
      }
    } catch {
      setErrorMsg('Gagal memuat data GENVAR RECOVERY.');
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  const syncRecoveryProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setRecoveryUser(null);
      setIsRecoveryAdmin(false);
      return;
    }
    try {
      const res = await recoveryFetch('/api/recovery/auth/me');
      if (res.ok) {
        const data = await res.json();
        setRecoveryUser(data.user);
        setIsRecoveryAdmin(Boolean(data.isAdmin));
        setProfileFullName(data.user?.fullName || data.user?.displayName || '');
        setProfilePhone(data.user?.phone || '');
        setPlatFullName((prev) => prev || data.user?.fullName || data.user?.displayName || '');
        if (!formContactEmail && data.user?.email) {
          setFormContactEmail(data.user.email);
        }
      } else if (res.status === 401 && recoveryToken) {
        localStorage.removeItem(RECOVERY_SESSION_KEY);
        setRecoveryToken('');
      }
    } catch {
      // ignore
    }
  }, [formContactEmail, isAuthenticated, recoveryFetch, recoveryToken]);

  const loadCustomerData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [tRes, nRes] = await Promise.all([
        recoveryFetch('/api/recovery/tickets'),
        recoveryFetch('/api/recovery/notifications'),
      ]);
      if (tRes.ok) {
        const tData = await tRes.json();
        setTickets(tData.tickets || []);
      }
      if (nRes.ok) {
        const nData = await nRes.json();
        setNotifications(nData.notifications || []);
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, recoveryFetch]);

  const loadAdminOverview = useCallback(async () => {
    if (!effectiveAdmin) return;
    try {
      const res = await recoveryFetch('/api/recovery/admin/overview');
      if (res.ok) {
        const data = await res.json();
        setAdminOverview(data);
        if (data.settings) setSettingsDraft(data.settings);
      }
    } catch {
      // ignore
    }
  }, [effectiveAdmin, recoveryFetch]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    syncRecoveryProfile();
  }, [syncRecoveryProfile]);

  useEffect(() => {
    if (isAuthenticated) {
      loadCustomerData();
    }
  }, [isAuthenticated, loadCustomerData]);

  useEffect(() => {
    if (mainView === 'admin' && effectiveAdmin) {
      loadAdminOverview();
    }
  }, [mainView, effectiveAdmin, loadAdminOverview]);

  const openPlatformPage = (platId: RecoveryCategoryId) => {
    const meta = PLATFORM_CARDS.find((p) => p.id === platId) || PLATFORM_CARDS[0];
    setSelectedPlatform(platId);
    setPlatIssueType(meta.issues[0] || '');
    setErrorMsg('');
    setFeedbackMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openTicketThread = async (ticketId: number, forAdmin = false) => {
    setErrorMsg('');
    try {
      const res = await recoveryFetch(`/api/recovery/tickets/${ticketId}`);
      if (res.ok) {
        const data = await res.json();
        setTicketDetail(data.ticket);
        setTicketMessages(data.messages || []);
        if (forAdmin) {
          setAdminSelectedTicketId(ticketId);
          setAdminTicketStatusEdit(data.ticket.status);
          setAdminTicketNotesEdit(data.ticket.adminNotes || '');
          setAdminOutcomeVerified(Boolean(data.ticket.recoveryOutcomeVerified));
        } else {
          setSelectedTicketId(ticketId);
        }
      }
    } catch {
      setErrorMsg('Gagal membuka detail tiket.');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    setAuthBusy(true);
    try {
      const endpoint =
        authMode === 'register'
          ? '/api/recovery/auth/register'
          : '/api/recovery/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          fullName: authName,
          phone: authPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Autentikasi gagal.');
      } else {
        localStorage.setItem(RECOVERY_SESSION_KEY, data.token);
        setRecoveryToken(data.token);
        setRecoveryUser(data.user);
        setIsRecoveryAdmin(Boolean(data.isAdmin));
        setAuthPassword('');
        setFeedbackMsg(
          authMode === 'register'
            ? 'Akun pelanggan GENVAR RECOVERY berhasil dibuat.'
            : 'Berhasil masuk ke Dashboard Pelanggan GENVAR RECOVERY.'
        );
      }
    } catch {
      setErrorMsg('Gagal menghubungi server autentikasi.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRecoveryLogout = () => {
    localStorage.removeItem(RECOVERY_SESSION_KEY);
    setRecoveryToken('');
    setRecoveryUser(null);
    setTickets([]);
    setNotifications([]);
    setSelectedTicketId(null);
    setTicketDetail(null);
  };

  const handleEvidenceUpload = (
    files: FileList | null,
    target: 'platform' | 'dashboard'
  ) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const currentList = target === 'platform' ? platEvidences : formEvidences;
    const setTarget = target === 'platform' ? setPlatEvidences : setFormEvidences;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    Array.from(files)
      .slice(0, 3 - currentList.length)
      .forEach((file) => {
        if (!allowed.includes(file.type)) {
          setErrorMsg('Format bukti wajib PNG, JPG, WEBP, atau PDF.');
          return;
        }
        if (file.size > 2 * 1024 * 1024) {
          setErrorMsg(`File "${file.name}" melebihi batas 2 MB.`);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          setTarget((prev) => [
            ...prev.slice(0, 2),
            {
              fileName: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
              dataUrl: String(reader.result || ''),
            },
          ]);
        };
        reader.readAsDataURL(file);
      });
  };

  // Dedicated platform page submission (A - J)
  const handlePlatformFormSubmit = async (e: React.FormEvent, meta: PlatformMeta) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');

    const combinedText = `${platFullName}\n${platIdentifier}\n${platRecoveryEmail}\n${platDetails}`;
    if (hasProhibitedCredentialPattern(combinedText)) {
      setErrorMsg(
        'DITOLAK DEMI KEAMANAN: Terdeteksi pola kata sandi, PIN, OTP, atau recovery code. Jangan pernah menyertakan kredensial rahasia ke dalam formulir.'
      );
      return;
    }

    if (!isAuthenticated) {
      setFormCategory(meta.id);
      const matchSvc = services.find((s) => s.category === meta.id);
      if (matchSvc) setFormServiceId(String(matchSvc.id));
      setFormSubject(`${meta.name} — ${platIssueType || meta.issues[0]}`);
      setFormDevice(
        meta.id === 'whatsapp'
          ? `${platDeviceType} · ${platCountryName}`
          : `${meta.name} (${platDeviceType})`
      );
      setFormContactPhone(
        meta.id === 'whatsapp'
          ? `${platCountryCode}${platRecoveryPhone.replace(/^0+/, '')}`
          : platRecoveryPhone
      );
      setFormContactEmail(platRecoveryEmail || platIdentifier);
      setFormDescription(
        `Nama Pemilik: ${platFullName}\nAkun/Nomor Terkait: ${platIdentifier || `${platCountryCode}${platRecoveryPhone}`}\nJenis Kendala: ${platIssueType}\nDetail Tambahan: ${platDetails}`
      );
      setErrorMsg(
        'Silakan masuk ke akun pelanggan GENVAR RECOVERY (atau Google) terlebih dahulu agar tiket nomor otomatis Anda tersimpan aman dan terlindungi.'
      );
      setMainView('customer');
      return;
    }

    setSubmittingTicket(true);
    try {
      const matchSvc = services.find((s) => s.category === meta.id);
      const structuredPhone =
        meta.id === 'whatsapp'
          ? `${platCountryCode} ${platRecoveryPhone}`
          : platRecoveryPhone;
      const descriptionPayload = [
        `Platform: ${meta.name}`,
        `Nama Pemilik Akun: ${platFullName}`,
        meta.id === 'whatsapp'
          ? `Nomor WhatsApp: ${platCountryCode} ${platRecoveryPhone} (${platCountryName}, Perangkat: ${platDeviceType})`
          : `Identitas Akun: ${platIdentifier || '-'} (Perangkat: ${platDeviceType})`,
        platRecoveryEmail ? `Email Pemulihan Opsional: ${platRecoveryEmail}` : '',
        platRecoveryPhone && meta.id !== 'whatsapp'
          ? `Nomor Pemulihan Opsional: ${platRecoveryPhone}`
          : '',
        `Jenis Masalah: ${platIssueType}`,
        `Detail Kronologi: ${platDetails}`,
      ]
        .filter(Boolean)
        .join('\n');

      const res = await recoveryFetch('/api/recovery/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category: meta.id,
          serviceId: matchSvc?.id,
          subject: `${meta.name}: ${platIssueType}`,
          deviceOrPlatform:
            meta.id === 'whatsapp' ? `WhatsApp (${platDeviceType} - ${platCountryName})` : meta.name,
          contactEmail:
            platRecoveryEmail ||
            (platIdentifier.includes('@') ? platIdentifier : '') ||
            recoveryUser?.email ||
            dbUser?.email ||
            '',
          contactPhone: structuredPhone,
          description: descriptionPayload,
          consentConfirmed: platConsent,
          evidences: platEvidences,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mengajukan permintaan pemulihan.');
      } else {
        setFeedbackMsg(
          `Tiket ${data.ticket.ticketNumber} berhasil dibuat (Status: Permintaan dibuat). Silakan lanjutkan ke portal resmi penyedia platform bila diperlukan.`
        );
        setPlatDetails('');
        setPlatEvidences([]);
        setPlatConsent(false);
        await loadCustomerData();
        setMainView('customer');
        openTicketThread(data.ticket.id, false);
      }
    } catch {
      setErrorMsg('Gagal mengirim formulir pemulihan.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    if (hasProhibitedCredentialPattern(`${formSubject}\n${formDescription}`)) {
      setErrorMsg(
        'DITOLAK DEMI KEAMANAN: Terdeteksi pola kata sandi, PIN, OTP, atau recovery code. Hapus kredensial rahasia sebelum mengirim.'
      );
      return;
    }
    if (!isAuthenticated) {
      setErrorMsg('Silakan masuk terlebih dahulu pada Dashboard Pelanggan untuk mengirim tiket resmi.');
      setMainView('customer');
      return;
    }
    setSubmittingTicket(true);
    try {
      const res = await recoveryFetch('/api/recovery/tickets', {
        method: 'POST',
        body: JSON.stringify({
          category: formCategory,
          serviceId: formServiceId ? Number(formServiceId) : undefined,
          subject: formSubject,
          deviceOrPlatform: formDevice,
          contactEmail: formContactEmail || recoveryUser?.email || dbUser?.email || '',
          contactPhone: formContactPhone,
          description: formDescription,
          consentConfirmed: formConsent,
          evidences: formEvidences,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mengirim permintaan pemulihan.');
      } else {
        setFeedbackMsg(
          `Tiket ${data.ticket.ticketNumber} berhasil dibuat (Status: Permintaan dibuat).`
        );
        setFormSubject('');
        setFormDescription('');
        setFormDevice('');
        setFormEvidences([]);
        setFormConsent(false);
        await loadCustomerData();
        setMainView('customer');
        openTicketThread(data.ticket.id, false);
      }
    } catch {
      setErrorMsg('Gagal mengirim formulir permintaan.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSendMessage = async (ticketId: number, text: string, isAdminAction: boolean) => {
    if (!text.trim()) return;
    setErrorMsg('');
    if (hasProhibitedCredentialPattern(text)) {
      setErrorMsg('Dilarang mengirim kata sandi, OTP, atau PIN melalui pesan tiket.');
      return;
    }
    try {
      const res = await recoveryFetch(`/api/recovery/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Gagal mengirim pesan.');
      } else {
        setTicketMessages((prev) => [...prev, data.message]);
        if (isAdminAction) setAdminReplyText('');
        else setNewMessageText('');
      }
    } catch {
      setErrorMsg('Gagal mengirim pesan komunikasi.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    const res = await recoveryFetch('/api/recovery/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: profileFullName,
        phone: profilePhone,
      }),
    });
    if (res.ok) {
      setFeedbackMsg('Profil pelanggan berhasil diperbarui.');
      syncRecoveryProfile();
    } else {
      setErrorMsg('Gagal memperbarui profil.');
    }
  };

  const handleCustomerCheckout = async (ticketId: number) => {
    setErrorMsg('');
    const res = await recoveryFetch(`/api/recovery/tickets/${ticketId}/checkout`, {
      method: 'POST',
      body: JSON.stringify({
        paymentMethod: 'QRIS / Virtual Account PT GENVAR WORLD',
        confirmSubmitted: true,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedbackMsg(
        `Invoice ${data.payment.invoiceNumber} berstatus "${data.payment.paymentStatus}". Pembayaran baru tercatat lunas setelah terverifikasi.`
      );
      openTicketThread(ticketId, false);
      loadCustomerData();
    } else {
      setErrorMsg(data.error || 'Gagal memproses invoice.');
    }
  };

  const handleMarkNotifRead = async (id: number) => {
    const res = await recoveryFetch(`/api/recovery/notifications/${id}/read`, {
      method: 'PATCH',
    });
    if (res.ok) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    }
  };

  // Admin handlers
  const handleAdminUpdateTicket = async (ticketId: number) => {
    setErrorMsg('');
    setFeedbackMsg('');
    const res = await recoveryFetch(`/api/recovery/admin/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: adminTicketStatusEdit,
        adminNotes: adminTicketNotesEdit,
        recoveryOutcomeVerified: adminOutcomeVerified,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedbackMsg(`Tiket ${data.ticket.ticketNumber} diperbarui & notifikasi terkirim ke pelanggan.`);
      loadAdminOverview();
      openTicketThread(ticketId, true);
    } else {
      setErrorMsg(data.error || 'Gagal memperbarui tiket.');
    }
  };

  const handleAdminSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    const res = await recoveryFetch('/api/recovery/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settingsDraft),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings(data.settings);
      setFeedbackMsg('Pengaturan halaman, banner, dan kebijakan GENVAR RECOVERY berhasil disimpan.');
      loadAdminOverview();
    } else {
      setErrorMsg(data.error || 'Gagal menyimpan pengaturan.');
    }
  };

  const handleAdminCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await recoveryFetch('/api/recovery/admin/services', {
      method: 'POST',
      body: JSON.stringify({
        category: newSvcCat,
        title: newSvcTitle,
        description: newSvcDesc,
        isPaid: newSvcPaid,
        priceIdr: Number(newSvcPrice) || 0,
        templateImageUrl: newSvcImage,
      }),
    });
    if (res.ok) {
      setNewSvcTitle('');
      setNewSvcDesc('');
      setNewSvcPrice('0');
      setNewSvcImage('');
      setFeedbackMsg('Layanan baru berhasil ditambahkan.');
      loadBootstrap();
      loadAdminOverview();
    } else {
      const d = await res.json();
      setErrorMsg(d.error || 'Gagal menambah layanan.');
    }
  };

  const handleAdminUpdateService = async (
    svc: RecoveryServiceItem,
    patch: { isPaid?: boolean; priceIdr?: number; isEnabled?: boolean }
  ) => {
    const res = await recoveryFetch(`/api/recovery/admin/services/${svc.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        isPaid: patch.isPaid ?? svc.isPaid,
        priceIdr: patch.priceIdr ?? svc.priceIdr,
        isEnabled: patch.isEnabled ?? svc.isEnabled,
      }),
    });
    if (res.ok) {
      setFeedbackMsg(`Pengaturan layanan "${svc.title}" diperbarui.`);
      loadBootstrap();
      loadAdminOverview();
    }
  };

  const handleAdminCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await recoveryFetch('/api/recovery/admin/articles', {
      method: 'POST',
      body: JSON.stringify({
        category: newArticleCat,
        title: newArticleTitle,
        summary: newArticleSummary,
        stepsText: newArticleSteps,
        disclaimer: newArticleDisclaimer,
      }),
    });
    if (res.ok) {
      setNewArticleTitle('');
      setNewArticleSummary('');
      setNewArticleSteps('');
      setNewArticleDisclaimer('');
      setFeedbackMsg('Artikel panduan resmi baru berhasil diterbitkan.');
      loadBootstrap();
      loadAdminOverview();
    } else {
      const d = await res.json();
      setErrorMsg(d.error || 'Gagal menambahkan artikel.');
    }
  };

  const handleAdminDeleteArticle = async (id: number) => {
    const res = await recoveryFetch(`/api/recovery/admin/articles/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      loadBootstrap();
      loadAdminOverview();
    }
  };

  const handleAdminBroadcastNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await recoveryFetch('/api/recovery/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({ title: notifTitle, message: notifMessage }),
    });
    if (res.ok) {
      setNotifTitle('');
      setNotifMessage('');
      setFeedbackMsg('Notifikasi berhasil dikirim ke seluruh pengguna.');
      loadAdminOverview();
    }
  };

  const handleAdminUpdatePayment = async (
    paymentId: number,
    status: 'paid_verified' | 'refunded'
  ) => {
    const res = await recoveryFetch(`/api/recovery/admin/payments/${paymentId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        paymentStatus: status,
        refundReason:
          status === 'refunded'
            ? 'Refund disetujui oleh Administrator GENVAR RECOVERY'
            : '',
      }),
    });
    if (res.ok) {
      setFeedbackMsg(`Status pembayaran diperbarui menjadi ${status}.`);
      loadAdminOverview();
    }
  };

  const handleAdminRoleChange = async (userId: number, role: string) => {
    const res = await recoveryFetch(`/api/recovery/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedbackMsg(`Hak akses ${data.user.email} diperbarui ke ${role}.`);
      loadAdminOverview();
    } else {
      setErrorMsg(data.error || 'Gagal mengubah hak akses.');
    }
  };

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  const visiblePlatformCards = useMemo(() => {
    if (loadingBootstrap && services.length === 0) return PLATFORM_CARDS;
    return PLATFORM_CARDS.filter((p) => {
      const matching = services.filter((s) => s.category === p.id);
      // Since bootstrap only returns enabled services, if at least 1 service row exists in DB
      // for a platform when admin disables all of them, we hide disabled platforms when services loaded.
      return services.length === 0 || matching.length > 0;
    });
  }, [loadingBootstrap, services]);

  const activePlatformMeta = selectedPlatform
    ? PLATFORM_CARDS.find((p) => p.id === selectedPlatform) || null
    : null;

  const platformArticles = useMemo(() => {
    if (!selectedPlatform) return [];
    return articles.filter((a) => a.category === selectedPlatform);
  }, [articles, selectedPlatform]);

  const prefillTicketFromCategory = (cat: RecoveryCategoryId, prefillText = '') => {
    setFormCategory(cat);
    const matchingSvc = services.find((s) => s.category === cat);
    if (matchingSvc) setFormServiceId(String(matchingSvc.id));
    if (prefillText) setFormDescription(prefillText);
    setMainView('customer');
  };

  return (
    <div className="space-y-6">
      {/* Top Module Contract Header — Black, Navy Blue & Gold */}
      <div className="rounded-2xl border border-amber-500/30 bg-[#050811] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <DivisionEmblem divisionId="pt_genvar_world" size={40} />
            <DivisionEmblem
              divisionId="genvar_recovery"
              size={44}
              customUrl={settings?.customLogoUrl}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span className="font-semibold text-amber-400">PT GENVAR WORLD</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300 font-medium">PUSAT PEMULIHAN AKUN DIGITAL</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white tracking-tight truncate">
              {settings?.brandName || 'GENVAR RECOVERY'}
            </h1>
          </div>
        </div>

        {/* Segmented Workspace Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B1A33] border border-amber-500/25">
            <button
              type="button"
              onClick={() => {
                setMainView('center');
                setSelectedPlatform(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mainView === 'center'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-[#050811] font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Pusat Pemulihan (10 Platform)
            </button>
            <button
              type="button"
              onClick={() => setMainView('customer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mainView === 'customer'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-[#050811] font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>Dashboard Pelanggan</span>
              {unreadNotifCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-bold">
                  ({unreadNotifCount})
                </span>
              )}
            </button>
            {effectiveAdmin && (
              <button
                type="button"
                onClick={() => setMainView('admin')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  mainView === 'admin'
                    ? 'bg-white text-[#050811] font-bold'
                    : 'text-amber-300 hover:text-white'
                }`}
              >
                Dashboard Admin
              </button>
            )}
          </div>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Halaman Utama
            </button>
          )}
        </div>
      </div>

      {/* Feedback & Error Alerts */}
      {feedbackMsg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg('')}
            className="text-emerald-300 hover:text-white font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-rose-300 hover:text-white font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 1A: PUBLIC RECOVERY CENTER HOME (HERO + 10 CARD GRID)       */}
      {/* ================================================================ */}
      {mainView === 'center' && !activePlatformMeta && (
        <div className="space-y-8">
          {/* Official Black + Navy + Gold Hero Showcase */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="relative rounded-2xl border border-amber-500/35 bg-gradient-to-br from-[#050811] via-[#0B1A33] to-[#050811] overflow-hidden shadow-2xl"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                    <span>GENVAR RECOVERY</span>
                    <span aria-hidden="true">·</span>
                    <span>PUSAT PEMULIHAN AKUN DIGITAL</span>
                  </div>
                  <h2 className="text-3xl sm:text-5xl font-extrabold font-display text-white tracking-tight text-balance">
                    {settings?.heroHeadline || 'YOUR DIGITAL ACCOUNT, YOUR SECURITY, YOUR RECOVERY.'}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                    {settings?.heroSubtitle ||
                      'Pusat layanan panduan dan pendampingan pemulihan akun digital resmi PT GENVAR WORLD melalui prosedur sah masing-masing penyedia layanan.'}
                  </p>
                </div>

                {/* Security Policy Guardrail */}
                <div className="rounded-xl border border-amber-500/35 bg-[#050811]/90 p-4 flex items-start gap-3 text-xs text-slate-200">
                  <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-300">
                      KEBIJAKAN KEAMANAN MUTLAK PENGGUNA
                    </p>
                    <p className="leading-relaxed text-slate-300">
                      {settings?.securityNotice ||
                        'GENVAR RECOVERY tidak pernah meminta atau menyimpan kata sandi lama/baru, kode OTP, PIN WhatsApp, authenticator code, recovery code, maupun jawaban rahasia Anda.'}
                    </p>
                  </div>
                </div>

                {/* Honest Service Status & CTA */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-[#050811]/80 px-4 py-3 flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <p className="font-semibold text-white">Status Layanan</p>
                      <p className="text-[11px] text-emerald-400">Aktif · Prosedur Resmi</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#050811]/80 px-4 py-3 flex items-center gap-3">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <p className="font-semibold text-white">Pusat Bantuan 24 Jam</p>
                      <p className="text-[11px] text-slate-300">
                        Panduan Otomatis 24 Jam · Respon Admin Sesuai Antrean
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-3 text-sm font-extrabold text-[#050811] hover:opacity-95 transition-opacity cursor-pointer shadow-lg shadow-amber-500/20"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    MULAI PEMULIHAN
                  </button>
                  <button
                    type="button"
                    onClick={() => setMainView('customer')}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#0B1A33] px-5 py-3 text-sm font-semibold text-white hover:border-amber-400 transition-colors cursor-pointer"
                  >
                    Cek Status Tiket Saya
                  </button>
                </div>
              </div>

              {/* Digital Security Animation + Gold Shield Visual */}
              <div className="lg:col-span-5 relative min-h-[280px] bg-[#050811] overflow-hidden">
                <img
                  src={
                    settings?.heroBannerUrl ||
                    '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg'
                  }
                  alt="GENVAR RECOVERY Gold Digital Security Shield"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/30 to-transparent" />
                {/* Subtle animated security orbital ring */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-44 h-44 rounded-full border border-amber-400/25 animate-ping [animation-duration:4s]" />
                </div>
                <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-amber-500/30 bg-[#050811]/85 backdrop-blur-sm px-4 py-2.5 flex items-center justify-between text-xs text-slate-200">
                  <span className="font-medium text-amber-300">Enkripsi AES-256-GCM</span>
                  <span className="font-mono-tabular text-white">10 Platform Resmi</span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* 10 LARGE PLATFORM RECOVERY CARD GRID (A - J) */}
          <section ref={catalogSectionRef} className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-wider uppercase text-amber-400">
                  Katalog Pemulihan Akun Resmi (A – J)
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                  Pilih Platform Akun yang Ingin Dipulihkan
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Klik salah satu kotak untuk membuka halaman pemulihan khusus, formulir tanpa kredensial rahasia, serta tautan portal resmi penyedia.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4">
              {visiblePlatformCards.map((plat) => {
                const Icon = plat.icon;
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() => openPlatformPage(plat.id)}
                    className={`group rounded-2xl border ${plat.accentBorder} bg-gradient-to-br from-[#050811] to-[#0B1A33] p-5 sm:p-6 text-left transition-all hover:-translate-y-0.5 shadow-lg cursor-pointer flex flex-col justify-between gap-4`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-14 h-14 rounded-2xl border border-amber-500/35 bg-[#050811] flex items-center justify-center shrink-0">
                          <Icon className={`w-7 h-7 ${plat.accentText}`} />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono-tabular font-bold text-amber-400">
                              {plat.code}.
                            </span>
                            <span className="text-emerald-400 font-semibold">
                              ● {plat.statusNote}
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold font-display text-white group-hover:text-amber-300 transition-colors">
                            {plat.name}
                          </h3>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {plat.shortDesc}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        {plat.issues.length} jenis kendala terpandu
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-bold text-amber-400 group-hover:translate-x-0.5 transition-transform">
                        PULIHKAN SEKARANG
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Interactive Workshops & Data Restoration Tools (Preserved) */}
          <section className="rounded-2xl border border-slate-800 bg-[#050811] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Laboratorium Keamanan & Pemulihan Data
                </p>
                <h2 className="text-lg font-bold font-display text-white">
                  Alat Evaluasi Foto/Video, Kekuatan Kata Sandi & Keamanan Digital
                </h2>
              </div>
              <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[#0B1A33] border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveToolTab('photo_video')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer ${
                    activeToolTab === 'photo_video'
                      ? 'bg-amber-500 text-[#050811] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Foto & Video
                </button>
                <button
                  type="button"
                  onClick={() => setActiveToolTab('password')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer ${
                    activeToolTab === 'password'
                      ? 'bg-amber-500 text-[#050811] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Generator & Uji Sandi
                </button>
                <button
                  type="button"
                  onClick={() => setActiveToolTab('security')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer ${
                    activeToolTab === 'security'
                      ? 'bg-amber-500 text-[#050811] font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Audit Keamanan Digital
                </button>
              </div>
            </div>

            {activeToolTab === 'photo_video' && (
              <PhotoVideoRecoveryChecker
                onCreateTicket={(summary) => prefillTicketFromCategory('photo_video', summary)}
              />
            )}
            {activeToolTab === 'password' && <PasswordStrengthWorkshop />}
            {activeToolTab === 'security' && <DigitalSecurityWorkshop />}
          </section>

          {/* Official Provider Portals Directory */}
          <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold font-display text-white">
                  Tautan Portal Pemulihan Resmi Penyedia Layanan Global
                </h3>
                <p className="text-xs text-slate-300">
                  Selalu pastikan domain tujuan resmi sebelum memasukkan kredensial akun Anda.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {officialPortals.map((p) => (
                <a
                  key={p.id}
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#050811] px-3.5 py-2.5 text-xs text-slate-200 hover:border-amber-500/60 hover:text-white transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{p.label}</p>
                    <p className="text-[11px] text-slate-400 truncate">{p.provider}</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </a>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 1B: DEDICATED PLATFORM RECOVERY PAGE (A - J)                */}
      {/* ================================================================ */}
      {mainView === 'center' && activePlatformMeta && (
        <div className="space-y-6">
          {/* Breadcrumb & Platform Banner */}
          <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-[#050811] via-[#0B1A33] to-[#050811] p-6 space-y-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedPlatform(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                Kembali ke Katalog 10 Platform
              </button>

              <a
                href={activePlatformMeta.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#050811] hover:bg-amber-300 transition-colors"
              >
                <span>{activePlatformMeta.officialBtnLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl border border-amber-500/40 bg-[#050811] flex items-center justify-center shrink-0">
                <activePlatformMeta.icon
                  className={`w-8 h-8 ${activePlatformMeta.accentText}`}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-mono-tabular font-bold text-amber-400">
                  PLATFORM {activePlatformMeta.code} · {activePlatformMeta.statusNote}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
                  {activePlatformMeta.headline}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
                  {activePlatformMeta.shortDesc}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Tailored Platform Form */}
            <form
              onSubmit={(e) => handlePlatformFormSubmit(e, activePlatformMeta)}
              className="lg:col-span-6 rounded-2xl border border-amber-500/30 bg-[#0B1A33] p-5 sm:p-6 space-y-4 text-xs"
            >
              <div>
                <h3 className="text-base font-bold font-display text-white">
                  Formulir Pendampingan {activePlatformMeta.name}
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Isi data non-rahasia di bawah untuk mendapatkan nomor tiket pelacakan & panduan resmi.
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/40 bg-[#050811] p-3 text-[11px] text-amber-200 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  PERINGATAN KEAMANAN: Jangan pernah memasukkan kata sandi lama/baru, kode OTP, PIN WhatsApp, authenticator code, recovery code, atau jawaban rahasia di sini.
                </span>
              </div>

              {/* Google Specific Fields vs WhatsApp Specific Fields vs Other Platforms */}
              <label className="block space-y-1">
                <span className="font-semibold text-slate-200">
                  {activePlatformMeta.id === 'whatsapp'
                    ? 'Nama Pemilik Akun WhatsApp'
                    : 'Nama Lengkap Pemilik Akun'}
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={platFullName}
                  onChange={(e) => setPlatFullName(e.target.value)}
                  placeholder="Nama lengkap sesuai pemilik akun sah"
                  className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              {activePlatformMeta.id === 'google' && (
                <>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">
                      Alamat Email Gmail yang Bermasalah
                    </span>
                    <input
                      type="email"
                      required
                      value={platIdentifier}
                      onChange={(e) => setPlatIdentifier(e.target.value)}
                      placeholder="contoh@gmail.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">
                        Email Pemulihan (Opsional)
                      </span>
                      <input
                        type="email"
                        value={platRecoveryEmail}
                        onChange={(e) => setPlatRecoveryEmail(e.target.value)}
                        placeholder="email.cadangan@domain.com"
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">
                        Nomor Pemulihan (Opsional)
                      </span>
                      <input
                        type="tel"
                        value={platRecoveryPhone}
                        onChange={(e) => setPlatRecoveryPhone(e.target.value)}
                        placeholder="+62 812..."
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>
                </>
              )}

              {activePlatformMeta.id === 'whatsapp' && (
                <>
                  <div className="grid grid-cols-12 gap-3">
                    <label className="col-span-4 space-y-1">
                      <span className="font-semibold text-slate-200">Kode Negara</span>
                      <input
                        type="text"
                        required
                        value={platCountryCode}
                        onChange={(e) => setPlatCountryCode(e.target.value)}
                        placeholder="+62"
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white font-mono-tabular focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="col-span-8 space-y-1">
                      <span className="font-semibold text-slate-200">
                        Nomor WhatsApp Terdaftar
                      </span>
                      <input
                        type="tel"
                        required
                        value={platRecoveryPhone}
                        onChange={(e) => setPlatRecoveryPhone(e.target.value)}
                        placeholder="812xxxxxxxx"
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white font-mono-tabular focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">Negara</span>
                      <input
                        type="text"
                        required
                        value={platCountryName}
                        onChange={(e) => setPlatCountryName(e.target.value)}
                        placeholder="Indonesia"
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">Jenis Perangkat</span>
                      <select
                        value={platDeviceType}
                        onChange={(e) =>
                          setPlatDeviceType(e.target.value as 'Android' | 'iPhone')
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="Android">Android</option>
                        <option value="iPhone">iPhone</option>
                      </select>
                    </label>
                  </div>
                </>
              )}

              {activePlatformMeta.id !== 'google' && activePlatformMeta.id !== 'whatsapp' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">
                      Username / Email / ID Akun {activePlatformMeta.name}
                    </span>
                    <input
                      type="text"
                      required
                      value={platIdentifier}
                      onChange={(e) => setPlatIdentifier(e.target.value)}
                      placeholder="@username atau email akun"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">Perangkat Utama</span>
                    <select
                      value={platDeviceType}
                      onChange={(e) =>
                        setPlatDeviceType(
                          e.target.value as 'Android' | 'iPhone' | 'Desktop'
                        )
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    >
                      <option value="Android">Android</option>
                      <option value="iPhone">iPhone</option>
                      <option value="Desktop">Komputer / Browser</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">Email Kontak Anda</span>
                    <input
                      type="email"
                      value={platRecoveryEmail}
                      onChange={(e) => setPlatRecoveryEmail(e.target.value)}
                      placeholder="email.aktif@anda.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">Nomor Kontak (Opsional)</span>
                    <input
                      type="tel"
                      value={platRecoveryPhone}
                      onChange={(e) => setPlatRecoveryPhone(e.target.value)}
                      placeholder="+62..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-200">Jenis Masalah</span>
                <select
                  value={platIssueType}
                  onChange={(e) => setPlatIssueType(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                >
                  {activePlatformMeta.issues.map((iss) => (
                    <option key={iss} value={iss}>
                      {iss}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-200">
                  Keterangan Tambahan / Kronologi (Tanpa Password, OTP, atau PIN)
                </span>
                <textarea
                  rows={4}
                  required
                  minLength={15}
                  value={platDetails}
                  onChange={(e) => setPlatDetails(e.target.value)}
                  placeholder="Ceritakan kronologi sejak kapan akun tidak dapat diakses, pesan error yang muncul, dan apakah perangkat/SIM lama masih tersedia..."
                  className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="font-semibold text-slate-200 block">
                  Bukti Screenshot Pesan Error (PNG, JPG, WEBP, PDF · Opsional, Maks 2MB)
                </span>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2 text-xs text-slate-200 hover:border-amber-400 cursor-pointer">
                  <Paperclip className="w-3.5 h-3.5 text-amber-400" />
                  <span>Unggah Screenshot ({platEvidences.length}/3)</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => handleEvidenceUpload(e.target.files, 'platform')}
                  />
                </label>
                {platEvidences.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {platEvidences.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#050811] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate text-slate-300">
                          {ev.fileName} ({Math.round(ev.sizeBytes / 1024)} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPlatEvidences((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={platConsent}
                  onChange={(e) => setPlatConsent(e.target.checked)}
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  Saya menyatakan bahwa saya pemilik sah akun tersebut dan memahami bahwa persetujuan akhir pemulihan sepenuhnya menjadi kewenangan penyedia platform resmi ({activePlatformMeta.name}).
                </span>
              </label>

              <button
                type="submit"
                disabled={submittingTicket}
                className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3 text-xs font-extrabold text-[#050811] hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-lg"
              >
                {submittingTicket ? 'Memproses Tiket...' : activePlatformMeta.submitBtnLabel}
              </button>
            </form>

            {/* Right Column: Official Step-by-Step Guides for this Platform */}
            <div className="lg:col-span-6 space-y-4">
              {platformArticles.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300">
                  Panduan resmi {activePlatformMeta.name} dapat langsung diakses melalui tombol portal resmi penyedia di atas.
                </div>
              ) : (
                platformArticles.map((art, index) => (
                  <article
                    key={art.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-amber-400">
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span className="font-semibold">Panduan Resmi 0{index + 1}</span>
                      </div>
                      <h3 className="text-base font-bold font-display text-white">{art.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{art.summary}</p>
                    </div>

                    <ol className="space-y-2 pt-2 border-t border-slate-800">
                      {art.stepsJson.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2.5 text-xs text-slate-200">
                          <span className="font-mono-tabular font-bold text-amber-400 shrink-0">
                            {String(sIdx + 1).padStart(2, '0')}.
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>

                    {art.officialLinksJson.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-800">
                        {art.officialLinksJson.map((lnk, lIdx) => (
                          <a
                            key={lIdx}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-[#050811] px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-950/40 hover:text-white transition-colors"
                          >
                            <span>{lnk.label}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                    {art.disclaimer && (
                      <p className="text-[11px] text-slate-400 leading-relaxed">{art.disclaimer}</p>
                    )}
                  </article>
                ))
              )}

              {activePlatformMeta.id === 'other' && (
                <div className="rounded-2xl border border-slate-800 bg-[#050811] p-5 space-y-3 text-xs">
                  <p className="font-bold text-amber-400 flex items-center gap-2">
                    <Wrench className="w-4 h-4" />
                    Butuh Pemulihan Foto, Video, File, atau Sandi?
                  </p>
                  <p className="text-slate-300">
                    Gunakan laboratorium evaluasi pemulihan data dan generator kata sandi di halaman utama GENVAR RECOVERY.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedPlatform(null)}
                    className="rounded-xl border border-amber-500/40 bg-[#0B1A33] px-4 py-2 font-semibold text-amber-300 hover:text-white cursor-pointer"
                  >
                    Buka Laboratorium Pemulihan Data
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 2: CUSTOMER DASHBOARD                                       */}
      {/* ================================================================ */}
      {mainView === 'customer' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-display text-white">
                Dashboard Pemulihan Pelanggan
              </h2>
              <p className="text-xs text-slate-400">
                Pantau riwayat permintaan, nomor tiket otomatis, langkah selanjutnya, dan komunikasi resmi dengan admin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMainView('center');
                setSelectedPlatform(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-[#0B1A33] px-3.5 py-2 text-xs font-semibold text-amber-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Halaman Utama
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 rounded-2xl border border-amber-500/30 bg-[#0B1A33] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold font-display text-white">
                    {authMode === 'login'
                      ? 'Masuk Dashboard Pelanggan'
                      : 'Daftar Akun GENVAR RECOVERY'}
                  </h2>
                  <div className="inline-flex rounded-lg bg-[#050811] p-1 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-3 py-1 rounded-md cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-amber-500 text-[#050811] font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-3 py-1 rounded-md cursor-pointer ${
                        authMode === 'register'
                          ? 'bg-amber-500 text-[#050811] font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      Daftar
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
                  {authMode === 'register' && (
                    <>
                      <label className="block space-y-1">
                        <span className="text-slate-200 font-medium">Nama Lengkap</span>
                        <input
                          type="text"
                          required
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Nama sesuai pemilik akun"
                          className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-slate-200 font-medium">Nomor Telepon Kontak (Opsional)</span>
                        <input
                          type="tel"
                          value={authPhone}
                          onChange={(e) => setAuthPhone(e.target.value)}
                          placeholder="+62..."
                          className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                    </>
                  )}
                  <label className="block space-y-1">
                    <span className="text-slate-200 font-medium">Email Pelanggan</span>
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-200 font-medium">Kata Sandi Akun GENVAR RECOVERY</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Minimal 8 karakter (khusus portal GENVAR RECOVERY)"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-extrabold text-[#050811] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    {authBusy
                      ? 'Memproses...'
                      : authMode === 'login'
                      ? 'Masuk ke Dashboard Pelanggan'
                      : 'Daftar & Buka Dashboard'}
                  </button>
                </form>

                <div className="pt-4 border-t border-slate-800 space-y-2.5">
                  <p className="text-[11px] text-slate-400 text-center">
                    Atau masuk cepat menggunakan akun Google PT GENVAR WORLD Anda:
                  </p>
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#050811] py-2.5 text-xs font-semibold text-white hover:border-amber-400 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-amber-400" />
                    Masuk dengan Akun Google
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
                <h3 className="text-base font-bold font-display text-white">
                  Jaminan Privasi & Keamanan Tiket Pelanggan
                </h3>
                <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-disc list-inside">
                  <li>Setiap tiket terisolasi penuh; pelanggan lain tidak pernah bisa melihat data atau bukti Anda.</li>
                  <li>Deskripsi kronologi & kontak dienkripsi menggunakan AES-256-GCM sebelum disimpan ke PostgreSQL.</li>
                  <li>File bukti divalidasi ketat (hanya PNG, JPG, WEBP, PDF maksimal 2 MB).</li>
                  <li>Sistem menolak otomatis setiap permintaan yang mengandung kata sandi, OTP, PIN, atau recovery code.</li>
                  <li>Keputusan akhir pembukaan kunci akun sepenuhnya berada pada penyedia layanan resmi masing-masing.</li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Logged-in Customer Header */}
              <div className="rounded-2xl border border-amber-500/30 bg-[#0B1A33] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                    <UserCheck className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      {recoveryUser?.fullName || recoveryUser?.displayName || dbUser?.displayName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {recoveryUser?.email || dbUser?.email} · {tickets.length} Tiket Pemulihan
                    </p>
                  </div>
                </div>
                {recoveryToken && (
                  <button
                    type="button"
                    onClick={handleRecoveryLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar Sesi Recovery
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Submit New Request + Profile */}
                <div className="lg:col-span-5 space-y-6">
                  <form
                    onSubmit={handleCreateTicket}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs"
                  >
                    <div>
                      <h3 className="text-base font-bold font-display text-white">
                        Buat Tiket Permintaan Baru
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Nomor tiket otomatis diterbitkan setelah validasi keamanan.
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-500/40 bg-[#050811] p-3 text-[11px] text-amber-200 flex items-start gap-2">
                      <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        DILARANG memasukkan kata sandi lama/baru, PIN, kode OTP, jawaban rahasia, atau recovery code.
                      </span>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">Platform / Kategori</span>
                      <select
                        value={formCategory}
                        onChange={(e) => {
                          const cat = e.target.value as RecoveryCategoryId;
                          setFormCategory(cat);
                          const match = services.find((s) => s.category === cat);
                          setFormServiceId(match ? String(match.id) : '');
                        }}
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      >
                        {ALL_CATEGORY_OPTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">Layanan Terkait</span>
                      <select
                        value={formServiceId}
                        onChange={(e) => setFormServiceId(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">Konsultasi Umum Platform Terpilih</option>
                        {services
                          .filter((s) => s.category === formCategory)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} (
                              {settings?.paidServicesEnabled && s.isPaid && s.priceIdr > 0
                                ? `Rp ${s.priceIdr.toLocaleString('id-ID')}`
                                : 'Gratis'}
                              )
                            </option>
                          ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">Judul Masalah</span>
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={formSubject}
                        onChange={(e) => setFormSubject(e.target.value)}
                        placeholder="Contoh: Google Account — Nomor pemulihan tidak aktif"
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-200">Perangkat / Platform</span>
                        <input
                          type="text"
                          value={formDevice}
                          onChange={(e) => setFormDevice(e.target.value)}
                          placeholder="Contoh: Android 14 / Gmail"
                          className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-slate-200">No. Kontak Aktif</span>
                        <input
                          type="tel"
                          value={formContactPhone}
                          onChange={(e) => setFormContactPhone(e.target.value)}
                          placeholder="+62..."
                          className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">
                        Kronologi & Detail Kebutuhan (Tanpa Password/OTP)
                      </span>
                      <textarea
                        rows={4}
                        required
                        minLength={15}
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        placeholder="Jelaskan kronologi kejadian, sejak kapan akses terkendala, dan apakah masih memiliki akses ke perangkat atau email pemulihan..."
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="font-semibold text-slate-200 block">
                        Upload Bukti Screenshot Error (PNG, JPG, WEBP, PDF · Maks 2MB)
                      </span>
                      <label className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#050811] px-3.5 py-2 text-xs text-slate-200 hover:border-amber-400 cursor-pointer">
                        <Paperclip className="w-3.5 h-3.5 text-amber-400" />
                        <span>Pilih File Bukti ({formEvidences.length}/3)</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,application/pdf"
                          multiple
                          className="hidden"
                          onChange={(e) => handleEvidenceUpload(e.target.files, 'dashboard')}
                        />
                      </label>
                      {formEvidences.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {formEvidences.map((ev, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#050811] px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="truncate text-slate-300">
                                {ev.fileName} ({Math.round(ev.sizeBytes / 1024)} KB)
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setFormEvidences((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-rose-400 hover:text-rose-300 cursor-pointer"
                              >
                                Hapus
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <label className="flex items-start gap-2.5 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formConsent}
                        onChange={(e) => setFormConsent(e.target.checked)}
                        className="mt-0.5 accent-amber-500"
                      />
                      <span>
                        Saya menyatakan sebagai pemilik sah akun terkait dan menyetujui pemrosesan melalui prosedur resmi penyedia layanan.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={submittingTicket}
                      className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-extrabold text-[#050811] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      {submittingTicket ? 'Memproses Tiket...' : 'Kirim Permintaan Pemulihan'}
                    </button>
                  </form>

                  {/* Customer Profile Update */}
                  <form
                    onSubmit={handleSaveProfile}
                    className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs"
                  >
                    <h3 className="text-sm font-bold text-white">Profil Pelanggan</h3>
                    <label className="block space-y-1">
                      <span className="text-slate-300">Nama Lengkap</span>
                      <input
                        type="text"
                        value={profileFullName}
                        onChange={(e) => setProfileFullName(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-slate-300">Nomor Telepon</span>
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <button
                      type="submit"
                      className="rounded-xl border border-slate-700 bg-[#050811] px-4 py-2 text-xs font-semibold text-white hover:border-amber-400 cursor-pointer"
                    >
                      Simpan Profil
                    </button>
                  </form>
                </div>

                {/* Right Column: Ticket History, Communication Thread & Notifications */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Notifications */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Bell className="w-4 h-4 text-amber-400" />
                        Notifikasi Perubahan Status ({unreadNotifCount} belum dibaca)
                      </h3>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada notifikasi pembaruan.</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl border p-3 text-xs flex items-start justify-between gap-3 ${
                              n.isRead
                                ? 'border-slate-800 bg-[#050811] text-slate-300'
                                : 'border-amber-500/50 bg-amber-950/20 text-white'
                            }`}
                          >
                            <div>
                              <p className="font-semibold">{n.title}</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">{n.message}</p>
                            </div>
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkNotifRead(n.id)}
                                className="text-[11px] text-amber-400 hover:underline shrink-0 cursor-pointer"
                              >
                                Tandai Dibaca
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ticket List */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Riwayat Permintaan Pemulihan Anda ({tickets.length})
                    </h3>
                    {tickets.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        Belum ada tiket pemulihan. Pilih salah satu platform di Pusat Pemulihan atau kirim formulir di sebelah kiri.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {tickets.map((t) => {
                          const st = STATUS_BADGE_MAP[t.status] || STATUS_BADGE_MAP.received;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTicketThread(t.id, false)}
                              className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                                selectedTicketId === t.id
                                  ? 'border-amber-400 bg-[#050811]'
                                  : 'border-slate-800 bg-[#050811]/85 hover:border-slate-700'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono-tabular text-xs font-bold text-amber-400">
                                  {t.ticketNumber}
                                </span>
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${st.style}`}
                                >
                                  {st.label}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-white">{t.subject}</p>
                              <p className="text-[11px] text-slate-400">
                                Platform: <strong className="text-slate-200 uppercase">{t.category}</strong> ·{' '}
                                {new Date(t.createdAt).toLocaleString('id-ID')}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Active Ticket Thread & Next Step Guidance */}
                  {ticketDetail && selectedTicketId === ticketDetail.id && (() => {
                    const activeSt = STATUS_BADGE_MAP[ticketDetail.status] || STATUS_BADGE_MAP.received;
                    return (
                      <div className="rounded-2xl border border-amber-500/35 bg-[#0B1A33] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                          <div>
                            <p className="font-mono-tabular text-xs font-bold text-amber-400">
                              {ticketDetail.ticketNumber} · <span className="uppercase">{ticketDetail.category}</span>
                            </p>
                            <h4 className="text-base font-bold text-white">{ticketDetail.subject}</h4>
                          </div>
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${activeSt.style}`}
                          >
                            {activeSt.label}
                          </span>
                        </div>

                        {/* Next step guidance + honest provider disclaimer */}
                        <div className="rounded-xl border border-amber-500/30 bg-[#050811] p-3.5 text-xs space-y-1.5">
                          <p className="font-bold text-amber-300">Panduan Langkah Selanjutnya:</p>
                          <p className="text-slate-200 leading-relaxed">{activeSt.nextStep}</p>
                          <p className="text-[11px] text-slate-400">
                            Catatan transparansi: Pemulihan akun resmi memerlukan verifikasi langsung oleh penyedia platform terkait.
                          </p>
                        </div>

                        {ticketDetail.adminNotes && (
                          <div className="rounded-xl border border-blue-500/40 bg-[#050811] p-3 text-xs text-slate-200">
                            <strong className="text-blue-400 block mb-0.5">
                              Panduan & Catatan Resmi Administrator:
                            </strong>
                            {ticketDetail.adminNotes}
                          </div>
                        )}

                        {ticketDetail.payment && (
                          <div className="rounded-xl border border-slate-700 bg-[#050811] p-3.5 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white flex items-center gap-1.5">
                                <Receipt className="w-4 h-4 text-amber-400" />
                                Invoice {ticketDetail.payment.invoiceNumber}
                              </span>
                              <span className="font-mono-tabular font-bold text-white">
                                Rp {ticketDetail.payment.amountIdr.toLocaleString('id-ID')}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300">
                              Status Pembayaran:{' '}
                              <strong>{ticketDetail.payment.paymentStatus}</strong> · Terverifikasi:{' '}
                              {ticketDetail.payment.webhookVerified ? 'Ya' : 'Menunggu Konfirmasi'}
                            </p>
                            {ticketDetail.payment.paymentStatus === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleCustomerCheckout(ticketDetail.id)}
                                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-[#050811] hover:bg-amber-400 cursor-pointer"
                              >
                                Konfirmasi Pengajuan Pembayaran Invoice
                              </button>
                            )}
                          </div>
                        )}

                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                          {ticketMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-xl border p-3 text-xs space-y-1 ${
                                msg.senderRole === 'admin'
                                  ? 'border-amber-500/40 bg-amber-950/20 text-white'
                                  : 'border-slate-800 bg-[#050811] text-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px] text-slate-400">
                                <span className="font-semibold text-amber-300">{msg.senderName}</span>
                                <span>{new Date(msg.createdAt).toLocaleString('id-ID')}</span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                            </div>
                          ))}
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage(ticketDetail.id, newMessageText, false);
                          }}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            value={newMessageText}
                            onChange={(e) => setNewMessageText(e.target.value)}
                            placeholder="Tulis balasan aman ke administrator (jangan sertakan sandi/OTP/PIN)..."
                            className="flex-1 rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-[#050811] hover:bg-amber-400 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Kirim
                          </button>
                        </form>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* VIEW 3: ADMINISTRATOR DASHBOARD                                  */}
      {/* ================================================================ */}
      {mainView === 'admin' && (
        <div className="space-y-6">
          {!effectiveAdmin ? (
            <div className="rounded-2xl border border-amber-600/50 bg-[#0B1A33] p-8 text-center space-y-3">
              <Shield className="w-10 h-10 text-amber-400 mx-auto" />
              <h2 className="text-lg font-bold text-white">
                Akses Terbatas: Khusus Administrator GENVAR RECOVERY
              </h2>
              <p className="text-xs text-slate-300">
                Hanya pemilik dan administrator resmi PT GENVAR WORLD yang diizinkan mengakses dashboard manajemen pemulihan.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Admin Sub-Nav */}
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#0B1A33] border border-amber-500/25">
                {[
                  { id: 'overview', label: 'Statistik & Ringkasan', icon: LayoutDashboard },
                  { id: 'tickets', label: 'Manajemen Tiket', icon: FileText },
                  { id: 'services', label: 'Platform Cards & Harga', icon: Settings },
                  { id: 'articles', label: 'Artikel Panduan', icon: BookOpen },
                  { id: 'settings', label: 'Halaman & Banner', icon: ImageIcon },
                  { id: 'customers', label: 'Pelanggan & RBAC', icon: Users },
                  { id: 'payments', label: 'Pembayaran & Notifikasi', icon: CreditCard },
                  { id: 'logs', label: 'Log Aktivitas Admin', icon: HelpCircle },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAdminTab(t.id as typeof adminTab)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        adminTab === t.id
                          ? 'bg-amber-500 text-[#050811] font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Admin Overview Stats */}
              {adminTab === 'overview' && adminOverview && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {[
                    { label: 'Total Pelanggan', val: adminOverview.stats.totalCustomers },
                    { label: 'Total Permintaan', val: adminOverview.stats.totalTickets },
                    { label: 'Permintaan Aktif', val: adminOverview.stats.newTickets },
                    { label: 'Panduan / Proses', val: adminOverview.stats.inProgressTickets },
                    { label: 'Pemulihan Selesai', val: adminOverview.stats.completedTickets },
                  ].map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-amber-500/25 bg-[#0B1A33] p-4 space-y-1"
                    >
                      <p className="text-[11px] text-slate-400">{s.label}</p>
                      <p className="text-2xl font-extrabold font-mono-tabular text-amber-400">
                        {s.val}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Admin Ticket Management with Status + Platform Filters */}
              {adminTab === 'tickets' && adminOverview && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">Daftar Tiket Pemulihan</h3>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={adminPlatformFilter}
                          onChange={(e) => setAdminPlatformFilter(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-[#050811] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="all">Semua Platform</option>
                          {ALL_CATEGORY_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={adminStatusFilter}
                          onChange={(e) => setAdminStatusFilter(e.target.value)}
                          className="rounded-lg border border-slate-700 bg-[#050811] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="all">Semua Status</option>
                          {Object.entries(STATUS_BADGE_MAP).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                      {adminOverview.tickets
                        .filter(
                          (t) =>
                            (adminStatusFilter === 'all' || t.status === adminStatusFilter) &&
                            (adminPlatformFilter === 'all' || t.category === adminPlatformFilter)
                        )
                        .map((t) => {
                          const st = STATUS_BADGE_MAP[t.status] || STATUS_BADGE_MAP.received;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTicketThread(t.id, true)}
                              className={`w-full text-left rounded-xl border p-3 text-xs space-y-1 cursor-pointer ${
                                adminSelectedTicketId === t.id
                                  ? 'border-amber-400 bg-[#050811]'
                                  : 'border-slate-800 bg-[#050811]/85'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-tabular font-bold text-amber-400">
                                  {t.ticketNumber}
                                </span>
                                <span className={`rounded border px-2 py-0.5 text-[10px] ${st.style}`}>
                                  {st.label}
                                </span>
                              </div>
                              <p className="font-semibold text-white">{t.subject}</p>
                              <p className="text-[11px] text-slate-400">
                                {t.contactEmail} · Platform: {t.category.toUpperCase()}
                              </p>
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                    {!ticketDetail || adminSelectedTicketId !== ticketDetail.id ? (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        Pilih tiket di sebelah kiri untuk memeriksa detail, bukti, menulis panduan, dan memperbarui status.
                      </p>
                    ) : (
                      <div className="space-y-4 text-xs">
                        <div>
                          <p className="font-mono-tabular text-amber-400">{ticketDetail.ticketNumber}</p>
                          <h4 className="text-base font-bold text-white">{ticketDetail.subject}</h4>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Email: {ticketDetail.contactEmail} · Kontak: {ticketDetail.contactPhone || '-'} · Perangkat: {ticketDetail.deviceOrPlatform || '-'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-[#050811] p-3 text-slate-200 whitespace-pre-wrap">
                          {ticketDetail.description}
                        </div>

                        {ticketDetail.evidenceMetaJson.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="font-semibold text-white">Lampiran Bukti Pelanggan:</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {ticketDetail.evidenceMetaJson.map((ev, idx) => (
                                <a
                                  key={idx}
                                  href={ev.dataUrl}
                                  download={ev.fileName}
                                  className="rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-[11px] text-amber-300 hover:border-amber-400 truncate"
                                >
                                  Unduh {ev.fileName}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2.5 pt-2 border-t border-slate-800">
                          <label className="block space-y-1">
                            <span className="font-semibold text-white">Ubah Status Tiket</span>
                            <select
                              value={adminTicketStatusEdit}
                              onChange={(e) =>
                                setAdminTicketStatusEdit(e.target.value as RecoveryTicketStatus)
                              }
                              className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                            >
                              {Object.entries(STATUS_BADGE_MAP).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="font-semibold text-white">Catatan & Panduan Resmi Admin</span>
                            <textarea
                              rows={3}
                              value={adminTicketNotesEdit}
                              onChange={(e) => setAdminTicketNotesEdit(e.target.value)}
                              className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                            />
                          </label>
                          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={adminOutcomeVerified}
                              onChange={(e) => setAdminOutcomeVerified(e.target.checked)}
                              className="accent-amber-500"
                            />
                            <span>Verifikasi keberhasilan pemulihan secara nyata</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleAdminUpdateTicket(ticketDetail.id)}
                            className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-[#050811] hover:bg-amber-400 cursor-pointer"
                          >
                            Simpan Status & Kirim Notifikasi
                          </button>
                        </div>

                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <p className="font-semibold text-white">Balas Panduan ke Pelanggan:</p>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={adminReplyText}
                              onChange={(e) => setAdminReplyText(e.target.value)}
                              placeholder="Tulis panduan resmi atau pertanyaan klarifikasi..."
                              className="flex-1 rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleSendMessage(ticketDetail.id, adminReplyText, true)}
                              className="rounded-xl bg-white px-4 py-2 font-bold text-[#050811] cursor-pointer"
                            >
                              Kirim
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Admin Service & Platform Card Visibility Controls */}
              {adminTab === 'services' && adminOverview && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <form
                    onSubmit={handleAdminCreateService}
                    className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs"
                  >
                    <h3 className="text-sm font-bold text-white">Tambah Kategori / Paket Layanan</h3>
                    <select
                      value={newSvcCat}
                      onChange={(e) => setNewSvcCat(e.target.value as RecoveryCategoryId)}
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    >
                      {ALL_CATEGORY_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newSvcTitle}
                      onChange={(e) => setNewSvcTitle(e.target.value)}
                      placeholder="Nama Layanan"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <textarea
                      rows={2}
                      value={newSvcDesc}
                      onChange={(e) => setNewSvcDesc(e.target.value)}
                      placeholder="Deskripsi prosedur resmi..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      value={newSvcImage}
                      onChange={(e) => setNewSvcImage(e.target.value)}
                      placeholder="URL Gambar Template Layanan (opsional)"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-slate-200">
                        <input
                          type="checkbox"
                          checked={newSvcPaid}
                          onChange={(e) => setNewSvcPaid(e.target.checked)}
                          className="accent-amber-500"
                        />
                        <span>Berbayar</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newSvcPrice}
                        onChange={(e) => setNewSvcPrice(e.target.value)}
                        placeholder="Harga IDR"
                        className="flex-1 rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-amber-500 py-2 font-bold text-[#050811] cursor-pointer"
                    >
                      Tambah Layanan
                    </button>
                  </form>

                  <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5 text-xs">
                    <h3 className="text-sm font-bold text-white">
                      Aktifkan / Nonaktifkan Kartu Platform & Tarif ({adminOverview.services.length})
                    </h3>
                    {adminOverview.services.map((svc) => (
                      <div
                        key={svc.id}
                        className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-white">{svc.title}</p>
                          <p className="text-[11px] text-slate-400">
                            Platform: <strong className="text-amber-300 uppercase">{svc.category}</strong> ·{' '}
                            {svc.isPaid ? `Berbayar Rp ${svc.priceIdr.toLocaleString('id-ID')}` : 'Gratis'} ·{' '}
                            {svc.isEnabled ? 'Aktif di Katalog' : 'Dinonaktifkan'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminUpdateService(svc, { isEnabled: !svc.isEnabled })
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                              svc.isEnabled
                                ? 'border-emerald-500/50 text-emerald-300'
                                : 'border-rose-500/50 text-rose-300'
                            }`}
                          >
                            {svc.isEnabled ? (
                              <ToggleRight className="w-4 h-4" />
                            ) : (
                              <ToggleLeft className="w-4 h-4" />
                            )}
                            {svc.isEnabled ? 'Tampil' : 'Disembunyikan'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminUpdateService(svc, {
                                isPaid: !svc.isPaid,
                                priceIdr:
                                  !svc.isPaid && svc.priceIdr === 0 ? 50000 : svc.priceIdr,
                              })
                            }
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] text-white hover:border-amber-400 cursor-pointer"
                          >
                            {svc.isPaid ? 'Ubah ke Gratis' : 'Set Berbayar (Rp 50rb)'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Admin Guide Articles CRUD */}
              {adminTab === 'articles' && adminOverview && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <form
                    onSubmit={handleAdminCreateArticle}
                    className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs"
                  >
                    <h3 className="text-sm font-bold text-white">Tambah Artikel Panduan Resmi</h3>
                    <select
                      value={newArticleCat}
                      onChange={(e) => setNewArticleCat(e.target.value as RecoveryCategoryId)}
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    >
                      {ALL_CATEGORY_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newArticleTitle}
                      onChange={(e) => setNewArticleTitle(e.target.value)}
                      placeholder="Judul Artikel Panduan"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      value={newArticleSummary}
                      onChange={(e) => setNewArticleSummary(e.target.value)}
                      placeholder="Ringkasan singkat..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <textarea
                      rows={4}
                      value={newArticleSteps}
                      onChange={(e) => setNewArticleSteps(e.target.value)}
                      placeholder="Langkah-langkah resmi (1 baris per langkah)..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      value={newArticleDisclaimer}
                      onChange={(e) => setNewArticleDisclaimer(e.target.value)}
                      placeholder="Disclaimer resmi..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-amber-500 py-2 font-bold text-[#050811] cursor-pointer"
                    >
                      Terbitkan Panduan
                    </button>
                  </form>

                  <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5 text-xs">
                    <h3 className="text-sm font-bold text-white">
                      Panduan Aktif ({adminOverview.articles.length})
                    </h3>
                    {adminOverview.articles.map((art) => (
                      <div
                        key={art.id}
                        className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{art.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {art.category.toUpperCase()} · {art.stepsJson.length} langkah
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdminDeleteArticle(art.id)}
                          className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                          aria-label="Hapus artikel"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Admin Page, Banner & Template Settings */}
              {adminTab === 'settings' && (
                <form
                  onSubmit={handleAdminSaveSettings}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4 text-xs"
                >
                  <h3 className="text-base font-bold font-display text-white">
                    Pengaturan Halaman, Banner, Logo & Kebijakan GENVAR RECOVERY
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-200">Judul Hero Utama</span>
                      <input
                        type="text"
                        value={settingsDraft.heroHeadline || ''}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, heroHeadline: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-200">Email Dukungan Resmi</span>
                      <input
                        type="email"
                        value={settingsDraft.supportEmail || ''}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, supportEmail: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1 md:col-span-2">
                      <span className="font-semibold text-slate-200">Subjudul Hero</span>
                      <input
                        type="text"
                        value={settingsDraft.heroSubtitle || ''}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, heroSubtitle: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-200">URL Banner Utama</span>
                      <input
                        type="text"
                        value={settingsDraft.heroBannerUrl || ''}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, heroBannerUrl: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-slate-200">URL Logo Khusus (Opsional)</span>
                      <input
                        type="text"
                        value={settingsDraft.customLogoUrl || ''}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            customLogoUrl: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2.5 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settingsDraft.paidServicesEnabled)}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({
                          ...d,
                          paidServicesEnabled: e.target.checked,
                        }))
                      }
                      className="accent-amber-500"
                    />
                    <span>Aktifkan sistem layanan & invoice berbayar pada kategori yang bertarif</span>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-200">Pemberitahuan Keamanan</span>
                    <textarea
                      rows={2}
                      value={settingsDraft.securityNotice || ''}
                      onChange={(e) =>
                        setSettingsDraft((d) => ({ ...d, securityNotice: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                  </label>

                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 px-5 py-2.5 font-bold text-[#050811] hover:bg-amber-400 cursor-pointer"
                  >
                    Simpan Pengaturan Halaman & Banner
                  </button>
                </form>
              )}

              {/* Admin Customer & RBAC Management */}
              {adminTab === 'customers' && adminOverview && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    Manajemen Pelanggan & Hak Akses RBAC ({adminOverview.customers.length})
                  </h3>
                  <div className="space-y-2 max-h-[460px] overflow-y-auto">
                    {adminOverview.customers.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-white">{u.displayName}</p>
                          <p className="text-[11px] text-slate-400">
                            {u.email} · Role: <strong className="text-amber-300">{u.role}</strong>
                          </p>
                        </div>
                        {u.email.toLowerCase() !== 'genvarpr@gmail.com' ? (
                          <select
                            value={u.role}
                            onChange={(e) => handleAdminRoleChange(u.id, e.target.value)}
                            className="rounded-lg border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs text-white"
                          >
                            <option value="user">user (Pelanggan)</option>
                            <option value="recovery_admin">recovery_admin</option>
                            <option value="admin_gjtv">admin_gjtv</option>
                          </select>
                        ) : (
                          <span className="text-[11px] font-semibold text-emerald-400">
                            Owner Utama Terproteksi
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Admin Payments & Notification Broadcast */}
              {adminTab === 'payments' && adminOverview && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                  <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Riwayat Invoice & Pembayaran ({adminOverview.payments.length})
                    </h3>
                    {adminOverview.payments.length === 0 ? (
                      <p className="text-slate-400">Belum ada transaksi invoice berbayar.</p>
                    ) : (
                      adminOverview.payments.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-mono-tabular font-bold text-white">{p.invoiceNumber}</p>
                            <p className="text-[11px] text-slate-400">
                              Rp {p.amountIdr.toLocaleString('id-ID')} · Status: {p.paymentStatus}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdminUpdatePayment(p.id, 'paid_verified')}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Verifikasi Lunas
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminUpdatePayment(p.id, 'refunded')}
                              className="rounded-lg border border-amber-500/60 px-2.5 py-1 text-[11px] text-amber-300 cursor-pointer"
                            >
                              Refund
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={handleAdminBroadcastNotif}
                    className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-white">Kirim Notifikasi ke Pelanggan</h3>
                    <input
                      type="text"
                      required
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                      placeholder="Judul Pengumuman / Notifikasi"
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <textarea
                      rows={3}
                      required
                      value={notifMessage}
                      onChange={(e) => setNotifMessage(e.target.value)}
                      placeholder="Isi pemberitahuan resmi..."
                      className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-amber-500 py-2 font-bold text-[#050811] cursor-pointer"
                    >
                      Kirim Notifikasi Broadcast
                    </button>
                  </form>
                </div>
              )}

              {/* Admin Audit Logs */}
              {adminTab === 'logs' && adminOverview && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-2.5 text-xs">
                  <h3 className="text-sm font-bold text-white">
                    Riwayat Aktivitas Administrator GENVAR RECOVERY
                  </h3>
                  {adminOverview.activityLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono-tabular font-bold text-amber-400">{log.action}</span>
                        <span className="text-slate-300 ml-2">{log.details}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {log.actorEmail} · {new Date(log.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
