import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Music2,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { DivisionEmblem } from '../../components/BrandLogos.tsx';
import type {
  AuthPortalBootstrapPayload,
  AuthPortalSettingsItem,
  ModuleId,
} from '../../types/ecosystem.ts';
import { LoginStage3D } from './LoginStage3D.tsx';
import { GenvarRobot3D } from './GenvarRobot3D.tsx';
import { playPortalSfx } from './AuthAudioEngine.ts';
import { AdminLogoModal } from './AdminLogoModal.tsx';

interface PremiumLoginPageProps {
  onBackHome: () => void;
  onNavigateModule: (module: ModuleId) => void;
}

type LoginTab = 'google' | 'whatsapp' | 'sms' | 'facebook' | 'instagram' | 'tiktok';
type AccountModalMode = 'signin' | 'signup' | 'forgot' | 'verify';

const COUNTRY_CODES = [
  { code: '+62', label: 'ID +62 (Indonesia)' },
  { code: '+60', label: 'MY +60 (Malaysia)' },
  { code: '+65', label: 'SG +65 (Singapura)' },
  { code: '+1', label: 'US +1 (United States)' },
  { code: '+44', label: 'UK +44 (United Kingdom)' },
  { code: '+81', label: 'JP +81 (Jepang)' },
  { code: '+82', label: 'KR +82 (Korea Selatan)' },
  { code: '+91', label: 'IN +91 (India)' },
  { code: '+971', label: 'AE +971 (UAE)' },
  { code: '+61', label: 'AU +61 (Australia)' },
];

const DEFAULT_SETTINGS: AuthPortalSettingsItem = {
  id: 1,
  customLogoUrl: '',
  visualPreset: 'cyber_neon',
  particleDensity: 'high',
  glowIntensityPct: 85,
  soundDefaultEnabled: true,
  enableWhatsapp: true,
  enablePhoneSms: true,
  enableGoogle: true,
  enableFacebook: true,
  enableInstagram: true,
  enableTiktok: true,
  enableQrLogin: true,
  idleTimeoutMinutes: 120,
  otpMaxAttempts: 5,
  otpLockoutMinutes: 15,
  updatedByEmail: '',
  updatedAt: '',
};

export const PremiumLoginPage: React.FC<PremiumLoginPageProps> = ({
  onBackHome,
  onNavigateModule,
}) => {
  const {
    firebaseUser,
    isAuthenticated,
    dbUser,
    isOwner,
    isAdmin,
    authError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    resendVerification,
    completePortalLogin,
    logout,
  } = useAuth();
  const {
    activeConfig,
    authPortalLogoUrl,
    setAuthPortalLogoUrl,
  } = useSiteConfig();

  const [bootstrap, setBootstrap] = useState<AuthPortalBootstrapPayload | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<LoginTab>('google');
  const [rememberSession, setRememberSession] = useState(true);
  const [showLogoModal, setShowLogoModal] = useState(false);

  // Account Modal (Create Account, Forgot Password, Verify Account, Email Sign In)
  const [accountModal, setAccountModal] = useState<AccountModalMode | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');

  // Legal Modals (Terms & Privacy)
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  // OTP State (WhatsApp / Phone SMS)
  const [countryCode, setCountryCode] = useState('+62');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpChallengeUid, setOtpChallengeUid] = useState('');
  const [otpMaskedTarget, setOtpMaskedTarget] = useState('');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [otpRemainingSec, setOtpRemainingSec] = useState(0);
  const [otpResendCooldown, setOtpResendCooldown] = useState(0);

  // Action feedback & Loading Animation
  const [actionBusy, setActionBusy] = useState(false);
  const [redirectingOverlay, setRedirectingOverlay] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  // QR Session State
  const [qrData, setQrData] = useState<{
    qrToken: string;
    qrPayloadUrl: string;
    qrDataUrl: string;
    expiresAt: string;
  } | null>(null);
  const [qrStatus, setQrStatus] = useState<'waiting' | 'scanned' | 'verified' | 'claimed' | 'expired'>('waiting');
  const [qrSecondsLeft, setQrSecondsLeft] = useState(120);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const prevQrStatusRef = useRef<string>('waiting');
  const didOpenSoundRef = useRef(false);

  const settings = bootstrap?.settings || DEFAULT_SETTINGS;
  const configured = bootstrap?.configuredProviders || {
    whatsapp: false,
    sms: false,
    google: true,
    facebook: false,
    instagram: false,
    tiktok: false,
    qr: true,
  };

  const effectiveLogoUrl =
    settings.customLogoUrl ||
    authPortalLogoUrl ||
    activeConfig.customSiteLogoUrl ||
    '';

  const navigateAfterLogin = useCallback(() => {
    setRedirectingOverlay(true);
    window.setTimeout(() => {
      onNavigateModule('user_dashboard');
    }, 650);
  }, [onNavigateModule]);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/auth-portal/bootstrap');
      if (res.ok) {
        const data = (await res.json()) as AuthPortalBootstrapPayload;
        setBootstrap(data);
        setSoundEnabled(data.settings.soundDefaultEnabled);
        if (data.settings.customLogoUrl) {
          setAuthPortalLogoUrl(data.settings.customLogoUrl);
        }
      }
    } catch {
      // keep safe defaults
    }
  }, [setAuthPortalLogoUrl]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const triggerOnce = () => {
      if (!didOpenSoundRef.current && soundEnabled) {
        didOpenSoundRef.current = true;
        playPortalSfx('page_open', true);
      }
      window.removeEventListener('pointerdown', triggerOnce);
    };
    window.addEventListener('pointerdown', triggerOnce, { once: true });
    return () => window.removeEventListener('pointerdown', triggerOnce);
  }, [soundEnabled]);

  const refreshQrSession = useCallback(async () => {
    if (!settings.enableQrLogin || isAuthenticated) return;
    setQrBusy(true);
    try {
      const res = await fetch('/api/auth-portal/qr/create', { method: 'POST' });
      if (res.ok) {
        const d = await res.json();
        setQrData({
          qrToken: d.qrToken,
          qrPayloadUrl: d.qrPayloadUrl,
          qrDataUrl: d.qrDataUrl,
          expiresAt: d.expiresAt,
        });
        setQrStatus('waiting');
        prevQrStatusRef.current = 'waiting';
        setQrSecondsLeft(d.ttlSeconds || 120);
      }
    } catch {
      // transient network
    } finally {
      setQrBusy(false);
    }
  }, [settings.enableQrLogin, isAuthenticated]);

  useEffect(() => {
    if (bootstrap && settings.enableQrLogin && !isAuthenticated) {
      refreshQrSession();
    }
  }, [bootstrap, settings.enableQrLogin, isAuthenticated, refreshQrSession]);

  useEffect(() => {
    if (!qrData || isAuthenticated || !settings.enableQrLogin) return;
    const timer = window.setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil((new Date(qrData.expiresAt).getTime() - Date.now()) / 1000)
      );
      setQrSecondsLeft(left);
      if (left === 0 && qrStatus !== 'verified' && qrStatus !== 'claimed') {
        setQrStatus('expired');
        refreshQrSession();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qrData, qrStatus, isAuthenticated, settings.enableQrLogin, refreshQrSession]);

  useEffect(() => {
    if (!qrData?.qrToken || isAuthenticated || !settings.enableQrLogin) return;
    if (qrStatus === 'claimed' || qrStatus === 'expired') return;

    const poller = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/auth-portal/qr/status/${encodeURIComponent(qrData.qrToken)}`);
        if (!res.ok) return;
        const d = await res.json();
        const nextStatus = d.status as typeof qrStatus;
        if (nextStatus === 'scanned' && prevQrStatusRef.current === 'waiting') {
          playPortalSfx('qr_scan', soundEnabled);
        }
        prevQrStatusRef.current = nextStatus;
        setQrStatus(nextStatus);

        if (nextStatus === 'verified') {
          const claimRes = await fetch(`/api/auth-portal/qr/claim/${encodeURIComponent(qrData.qrToken)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rememberSession }),
          });
          if (claimRes.ok) {
            const claimData = await claimRes.json();
            setQrStatus('claimed');
            playPortalSfx('login_success', soundEnabled);
            await completePortalLogin(claimData.sessionToken, claimData.user);
            navigateAfterLogin();
          }
        }
      } catch {
        // silent retry
      }
    }, 2000);

    return () => window.clearInterval(poller);
  }, [
    qrData,
    qrStatus,
    isAuthenticated,
    settings.enableQrLogin,
    soundEnabled,
    rememberSession,
    completePortalLogin,
    navigateAfterLogin,
  ]);

  useEffect(() => {
    if (otpRemainingSec <= 0 && otpResendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setOtpRemainingSec((v) => Math.max(0, v - 1));
      setOtpResendCooldown((v) => Math.max(0, v - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpRemainingSec, otpResendCooldown]);

  useEffect(() => {
    const handler = async (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const msg = ev.data as {
        type?: string;
        provider?: string;
        sessionToken?: string;
        user?: unknown;
        error?: string;
      };
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'PGW_OAUTH_SUCCESS' && msg.sessionToken) {
        playPortalSfx('login_success', soundEnabled);
        await completePortalLogin(msg.sessionToken, (msg.user as never) || null);
        setActionMsg(`Login ${String(msg.provider || '').toUpperCase()} berhasil! Membuka User Dashboard...`);
        navigateAfterLogin();
      } else if (msg.type === 'PGW_OAUTH_ERROR') {
        setActionErr(msg.error || 'Otorisasi OAuth gagal atau dibatalkan.');
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [completePortalLogin, navigateAfterLogin, soundEnabled]);

  const handleTabSelect = (tab: LoginTab) => {
    playPortalSfx('click', soundEnabled);
    setActiveTab(tab);
    setActionErr(null);
    setActionMsg(null);
    setOtpChallengeUid('');
    setOtpCodeInput('');
  };

  const handleGoogleLogin = async () => {
    playPortalSfx('click', soundEnabled);
    setActionErr(null);
    setActionBusy(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        playPortalSfx('login_success', soundEnabled);
        setActionMsg('Login Google berhasil! Membuka User Dashboard 3D...');
        navigateAfterLogin();
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendOtp = async (method: 'whatsapp' | 'sms', e: React.FormEvent) => {
    e.preventDefault();
    playPortalSfx('click', soundEnabled);
    setActionErr(null);
    setActionMsg(null);
    setActionBusy(true);
    try {
      const res = await fetch('/api/auth-portal/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          countryCode,
          phoneNumber: phoneInput,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setActionErr(d?.error || 'Gagal mengirim OTP.');
        return;
      }
      playPortalSfx('notify', soundEnabled);
      setOtpChallengeUid(d.challengeUid);
      setOtpMaskedTarget(d.maskedTarget);
      setOtpRemainingSec(d.expiresInSec || 300);
      setOtpResendCooldown(45);
      setActionMsg(`Kode OTP 6 digit telah dikirim ke ${d.maskedTarget}.`);
    } catch {
      setActionErr('Gagal menghubungi layanan OTP server.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    playPortalSfx('click', soundEnabled);
    setActionErr(null);
    setActionBusy(true);
    try {
      const res = await fetch('/api/auth-portal/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeUid: otpChallengeUid,
          otpCode: otpCodeInput,
          rememberSession,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setActionErr(d?.error || 'Kode OTP salah atau kedaluwarsa.');
        return;
      }
      playPortalSfx('login_success', soundEnabled);
      await completePortalLogin(d.sessionToken, d.user);
      setActionMsg('Verifikasi berhasil! Membuka User Dashboard PT GENVAR WORLD...');
      navigateAfterLogin();
    } catch {
      setActionErr('Gagal memverifikasi OTP.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleOAuthPopup = async (provider: 'facebook' | 'instagram' | 'tiktok') => {
    playPortalSfx('click', soundEnabled);
    setActionErr(null);
    setActionMsg(null);
    setActionBusy(true);
    try {
      const res = await fetch(`/api/auth-portal/oauth/${provider}/url`);
      const d = await res.json();
      if (!res.ok || !d?.authUrl) {
        setActionErr(d?.error || `OAuth ${provider.toUpperCase()} belum dikonfigurasi.`);
        return;
      }
      const w = 520;
      const h = 680;
      const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
      const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
      const popup = window.open(
        d.authUrl,
        `pgw_oauth_${provider}`,
        `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,status=no`
      );
      if (!popup) {
        setActionErr('Popup otorisasi diblokir browser. Izinkan jendela popup untuk melanjutkan.');
      }
    } catch {
      setActionErr(`Gagal memulai OAuth ${provider.toUpperCase()}.`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAccountModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModal) return;
    playPortalSfx('click', soundEnabled);
    setActionErr(null);
    setActionMsg(null);
    setActionBusy(true);
    try {
      if (accountModal === 'signin') {
        const ok = await signInWithEmail(emailInput, passwordInput);
        if (ok) {
          playPortalSfx('login_success', soundEnabled);
          setAccountModal(null);
          navigateAfterLogin();
        }
      } else if (accountModal === 'signup') {
        const ok = await signUpWithEmail(emailInput, passwordInput, fullNameInput);
        if (ok) {
          playPortalSfx('login_success', soundEnabled);
          setActionMsg('Akun terdaftar & email verifikasi dikirim. Membuka User Dashboard...');
          setAccountModal(null);
          navigateAfterLogin();
        }
      } else if (accountModal === 'forgot') {
        const ok = await resetPassword(emailInput);
        if (ok) {
          playPortalSfx('notify', soundEnabled);
          setActionMsg(`Tautan pemulihan kata sandi telah dikirim ke ${emailInput}.`);
          setAccountModal(null);
        }
      } else if (accountModal === 'verify') {
        if (!firebaseUser) {
          setActionErr('Masuk dengan akun email Anda terlebih dahulu untuk mengirim ulang verifikasi.');
        } else {
          const ok = await resendVerification();
          if (ok) {
            playPortalSfx('notify', soundEnabled);
            setActionMsg('Email verifikasi akun telah dikirim ulang ke kotak masuk Anda.');
            setAccountModal(null);
          }
        }
      }
    } finally {
      setActionBusy(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const methodTabs = useMemo(
    () => [
      {
        id: 'google' as LoginTab,
        label: 'Google',
        icon: Mail,
        enabled: settings.enableGoogle,
        configured: configured.google,
      },
      {
        id: 'whatsapp' as LoginTab,
        label: 'WhatsApp',
        icon: MessageCircle,
        enabled: settings.enableWhatsapp,
        configured: configured.whatsapp,
      },
      {
        id: 'sms' as LoginTab,
        label: 'No. HP',
        icon: Phone,
        enabled: settings.enablePhoneSms,
        configured: configured.sms,
      },
      {
        id: 'facebook' as LoginTab,
        label: 'Facebook',
        icon: Globe,
        enabled: settings.enableFacebook,
        configured: configured.facebook,
      },
      {
        id: 'instagram' as LoginTab,
        label: 'Instagram',
        icon: Camera,
        enabled: settings.enableInstagram,
        configured: configured.instagram,
      },
      {
        id: 'tiktok' as LoginTab,
        label: 'TikTok',
        icon: Music2,
        enabled: settings.enableTiktok,
        configured: configured.tiktok,
      },
    ],
    [settings, configured]
  );

  return (
    <div className="relative min-h-screen w-full text-slate-100 flex flex-col bg-[#040712]">
      <LoginStage3D
        visualPreset={settings.visualPreset}
        particleDensity={settings.particleDensity}
        glowIntensityPct={settings.glowIntensityPct}
      />

      {/* Fullscreen Transition Loading Overlay */}
      {redirectingOverlay && (
        <div className="fixed inset-0 z-50 bg-[#040712]/96 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="w-16 h-16 rounded-2xl border border-emerald-400/60 bg-[#071127] flex items-center justify-center shadow-[0_0_32px_rgba(16,185,129,0.45)]">
            <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">
              PT GENVAR WORLD · SECURE GATEWAY
            </p>
            <h2 className="text-xl font-extrabold text-white">
              Menyiapkan User Dashboard & Profile Center...
            </h2>
          </div>
        </div>
      )}

      {/* Foreground Content */}
      <div className="relative z-10 flex-1 flex flex-col max-w-6xl mx-auto w-full px-4 py-4 sm:py-6 gap-5">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              playPortalSfx('click', soundEnabled);
              onBackHome();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#070E20]/95 hover:border-emerald-400/60 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>Kembali ke Ekosistem</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {(isOwner || isAdmin) && (
              <button
                type="button"
                onClick={() => {
                  playPortalSfx('click', soundEnabled);
                  onNavigateModule('admin_auth');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-950/70 hover:bg-emerald-900/70 px-3.5 py-2 min-h-[40px] text-xs font-bold text-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>Admin Control Center</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playPortalSfx('page_open', true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 min-h-[40px] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                soundEnabled
                  ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/60'
                  : 'border-slate-700 bg-[#070E20]/95 text-slate-400 hover:text-white'
              }`}
              title="Aktifkan / Matikan Efek Suara Digital"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>SOUND ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  <span>SOUND OFF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Top-Center PT GENVAR WORLD Brand + Admin '+' Logo Control */}
        <div className="flex flex-col items-center text-center gap-3 pt-1">
          <div className="relative inline-flex items-center justify-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-emerald-400/55 bg-[#070E20]/95 p-2 flex items-center justify-center shadow-[0_0_40px_rgba(37,99,235,0.45)]">
              <DivisionEmblem
                divisionId="pt_genvar_world"
                size={68}
                customUrl={effectiveLogoUrl || undefined}
              />
            </div>

            {(isOwner || isAdmin) && (
              <button
                type="button"
                onClick={() => {
                  playPortalSfx('click', soundEnabled);
                  setShowLogoModal(true);
                }}
                title="Ganti / Tambah Logo PT GENVAR WORLD (Khusus Admin)"
                aria-label="Ganti Logo Admin"
                className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl border border-emerald-300/70 bg-gradient-to-br from-blue-600 to-emerald-500 text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-1 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-emerald-400">
              PT GENVAR WORLD · GENVAR AUTHENTICATION CENTER
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-white">
              ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Portal autentikasi futuristik resmi terenkripsi dengan 6 metode masuk dan QR otomatis.
            </p>
          </div>
        </div>

        {/* Main Responsive Authentication Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch my-auto pb-2">
          {/* Left 7 Columns: 6 Login Methods OR Active Session View */}
          <div className="lg:col-span-7 rounded-2xl border border-blue-500/40 bg-[#060C1D]/94 p-5 sm:p-6 shadow-2xl flex flex-col justify-between gap-5">
            {isAuthenticated && dbUser ? (
              <div className="space-y-5 my-auto">
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Sesi Resmi Terverifikasi</span>
                  </div>
                  <span className="rounded-md border border-blue-500/40 bg-blue-950/60 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-300 whitespace-nowrap">
                    {dbUser.role}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-[#040712] p-4">
                  {dbUser.photoUrl ? (
                    <img
                      src={dbUser.photoUrl}
                      alt={dbUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-2xl object-cover border border-emerald-400/60"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-xl font-extrabold text-white">
                      {(dbUser.displayName || 'G').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="text-lg font-extrabold text-white truncate">
                      {dbUser.displayName}
                    </h2>
                    <p className="text-xs text-slate-300 truncate">{dbUser.email}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400 font-mono-tabular">
                      <span className="inline-flex items-center gap-1 text-blue-300">
                        <Clock className="w-3.5 h-3.5" />
                        Login Terakhir:{' '}
                        {dbUser.lastLoginAt
                          ? new Date(dbUser.lastLoginAt).toLocaleString('id-ID')
                          : 'Sesi Aktif Saat Ini'}
                      </span>
                      {dbUser.lastLoginMethod && (
                        <span className="text-emerald-300 uppercase">
                          Via {dbUser.lastLoginMethod}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playPortalSfx('click', soundEnabled);
                      onNavigateModule('user_dashboard');
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 py-3 px-4 min-h-[44px] text-xs font-extrabold text-white cursor-pointer whitespace-nowrap"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>User Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playPortalSfx('click', soundEnabled);
                      onNavigateModule('profile_center');
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/50 hover:bg-emerald-900/50 py-3 px-4 min-h-[44px] text-xs font-bold text-emerald-100 cursor-pointer whitespace-nowrap"
                  >
                    <User className="w-4 h-4 text-emerald-300" />
                    <span>Profile Center</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      playPortalSfx('click', soundEnabled);
                      await logout();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-700/60 bg-rose-950/40 hover:bg-rose-900/50 py-3 px-4 min-h-[44px] text-xs font-bold text-rose-200 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar (Logout)</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-emerald-400" />
                      <span>Pilih Metode Login Resmi (6 Kanal)</span>
                    </h2>
                    <span className="text-[11px] font-mono-tabular text-slate-400">
                      TLS · HMAC · RBAC
                    </span>
                  </div>

                  {/* 6 Method Grid Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {methodTabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleTabSelect(tab.id)}
                          className={`relative flex items-center gap-2 rounded-xl border px-3 py-2.5 min-h-[44px] text-left text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'border-emerald-400 bg-gradient-to-r from-blue-600/40 to-emerald-500/25 text-white shadow-[0_0_18px_rgba(16,185,129,0.28)]'
                              : 'border-slate-800 bg-[#040712]/95 text-slate-300 hover:border-blue-500/50 hover:text-white'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-300' : 'text-blue-400'}`} />
                          <span className="truncate">{tab.label}</span>
                          {!tab.enabled ? (
                            <span className="ml-auto text-[9px] text-rose-400 uppercase">OFF</span>
                          ) : !tab.configured ? (
                            <span className="ml-auto text-[9px] text-amber-300 uppercase">SETUP</span>
                          ) : (
                            <span className="ml-auto text-[9px] text-emerald-400 uppercase">SIAP</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Error & Status Notices */}
                {(actionErr || authError) && (
                  <div className="rounded-xl border border-rose-700/80 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{actionErr || authError}</span>
                  </div>
                )}
                {actionMsg && (
                  <div className="rounded-xl border border-emerald-700/80 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{actionMsg}</span>
                  </div>
                )}

                {/* Active Method Workspace */}
                <div className="rounded-xl border border-slate-800 bg-[#040712]/95 p-4 sm:p-5 space-y-4">
                  {/* 1. GOOGLE LOGIN */}
                  {activeTab === 'google' && (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-white">
                            Google / Gmail Official OAuth
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Autentikasi resmi Google tanpa menyimpan kata sandi pada server kami.
                          </p>
                        </div>
                        <span className="rounded-md border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-300 whitespace-nowrap shrink-0">
                          TERVERIFIKASI AKTIF
                        </span>
                      </div>

                      {!settings.enableGoogle ? (
                        <div className="rounded-xl border border-rose-700/60 bg-rose-950/40 p-3 text-xs text-rose-200">
                          Metode Google Login sedang dinonaktifkan oleh Administrator.
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleGoogleLogin}
                          className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 disabled:opacity-60 py-3.5 px-5 min-h-[46px] text-xs sm:text-sm font-extrabold text-white shadow-[0_0_24px_rgba(37,99,235,0.45)] transition-all cursor-pointer"
                        >
                          <Mail className="w-4 h-4" />
                          <span>{actionBusy ? 'Membuka Jendela Google...' : 'Masuk dengan Google / Gmail'}</span>
                        </button>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                        <button
                          type="button"
                          onClick={() => setAccountModal('signin')}
                          className="text-blue-300 hover:text-blue-200 font-semibold cursor-pointer"
                        >
                          Masuk Email & Kata Sandi →
                        </button>
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setAccountModal('signup')}
                            className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-semibold cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Create Account</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAccountModal('forgot')}
                            className="text-slate-300 hover:text-white font-semibold cursor-pointer"
                          >
                            Forgot Password
                          </button>
                          <button
                            type="button"
                            onClick={() => setAccountModal('verify')}
                            className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer"
                          >
                            Verify Account
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2 & 3. WHATSAPP OR PHONE SMS OTP */}
                  {(activeTab === 'whatsapp' || activeTab === 'sms') && (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-white">
                            {activeTab === 'whatsapp'
                              ? 'WhatsApp Business Cloud API OTP'
                              : 'Verifikasi Nomor Telepon (SMS OTP Resmi)'}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {activeTab === 'whatsapp'
                              ? 'Kode OTP 6 digit acak aman dikirim langsung melalui WhatsApp Business API.'
                              : 'Kode OTP 6 digit berbatas waktu dikirim melalui gateway SMS resmi.'}
                          </p>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${
                            (activeTab === 'whatsapp' ? configured.whatsapp : configured.sms)
                              ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                              : 'border-amber-500/50 bg-amber-950/60 text-amber-200'
                          }`}
                        >
                          {(activeTab === 'whatsapp' ? configured.whatsapp : configured.sms)
                            ? 'API TERHUBUNG'
                            : 'BELUM DIKONFIGURASI'}
                        </span>
                      </div>

                      {!(activeTab === 'whatsapp' ? settings.enableWhatsapp : settings.enablePhoneSms) ? (
                        <div className="rounded-xl border border-rose-700/60 bg-rose-950/40 p-3 text-xs text-rose-200">
                          Metode ini sedang dinonaktifkan oleh Administrator.
                        </div>
                      ) : !(activeTab === 'whatsapp' ? configured.whatsapp : configured.sms) ? (
                        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 space-y-2 text-xs text-amber-100">
                          <p className="font-bold text-amber-300">
                            Status: BELUM DIKONFIGURASI (Keamanan Nyata — Tidak Menggunakan OTP Palsu)
                          </p>
                          <p className="text-slate-300 leading-relaxed">
                            {activeTab === 'whatsapp'
                              ? 'Setel environment secrets server WHATSAPP_CLOUD_ACCESS_TOKEN dan WHATSAPP_PHONE_NUMBER_ID dari Meta WhatsApp Cloud API agar pengiriman OTP berjalan nyata.'
                              : 'Setel environment secrets server TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, dan TWILIO_FROM_NUMBER agar pengiriman SMS OTP berjalan nyata.'}
                          </p>
                        </div>
                      ) : null}

                      {!otpChallengeUid ? (
                        <form onSubmit={(e) => handleSendOtp(activeTab, e)} className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <select
                              value={countryCode}
                              onChange={(e) => setCountryCode(e.target.value)}
                              className="sm:col-span-5 rounded-xl border border-slate-700 bg-[#070E20] px-3 py-2.5 min-h-[42px] text-xs text-white"
                            >
                              {COUNTRY_CODES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="tel"
                              required
                              value={phoneInput}
                              onChange={(e) => setPhoneInput(e.target.value)}
                              placeholder="81234567890"
                              className="sm:col-span-7 rounded-xl border border-slate-700 bg-[#070E20] px-3.5 py-2.5 min-h-[42px] text-xs text-white font-mono-tabular focus:border-emerald-400 outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={
                              actionBusy ||
                              !(activeTab === 'whatsapp' ? settings.enableWhatsapp : settings.enablePhoneSms) ||
                              !(activeTab === 'whatsapp' ? configured.whatsapp : configured.sms)
                            }
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 disabled:opacity-45 py-3 px-4 min-h-[44px] text-xs font-extrabold text-white cursor-pointer"
                          >
                            {activeTab === 'whatsapp' ? (
                              <MessageCircle className="w-4 h-4" />
                            ) : (
                              <Phone className="w-4 h-4" />
                            )}
                            <span>
                              {actionBusy
                                ? 'Mengirim Kode OTP...'
                                : activeTab === 'whatsapp'
                                ? 'Kirim Kode OTP WhatsApp'
                                : 'Kirim Kode OTP SMS'}
                            </span>
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={handleVerifyOtp} className="space-y-3">
                          <div className="flex items-center justify-between text-xs text-slate-300">
                            <span>
                              Masukkan 6 digit OTP untuk <strong className="text-emerald-300">{otpMaskedTarget}</strong>
                            </span>
                            <span className="font-mono-tabular text-amber-300">
                              Berlaku {formatTimer(otpRemainingSec)}
                            </span>
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            required
                            value={otpCodeInput}
                            onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="••••••"
                            className="w-full rounded-xl border border-emerald-500/50 bg-[#070E20] px-4 py-3 text-center text-lg font-mono tracking-[0.45em] text-white outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={actionBusy || otpCodeInput.length !== 6}
                              className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 hover:opacity-95 disabled:opacity-50 py-2.5 min-h-[44px] text-xs font-extrabold text-white cursor-pointer"
                            >
                              {actionBusy ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                            </button>
                            <button
                              type="button"
                              disabled={otpResendCooldown > 0 || actionBusy}
                              onClick={(e) => handleSendOtp(activeTab, e)}
                              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-slate-200 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {otpResendCooldown > 0 ? `Ulang (${otpResendCooldown}s)` : 'Kirim Ulang'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* 4, 5, 6. FACEBOOK, INSTAGRAM, TIKTOK OFFICIAL OAUTH */}
                  {(activeTab === 'facebook' || activeTab === 'instagram' || activeTab === 'tiktok') && (
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-white capitalize">
                            {activeTab === 'facebook'
                              ? 'Facebook Login (Meta Official OAuth)'
                              : activeTab === 'instagram'
                              ? 'Instagram Login (Meta Official OAuth)'
                              : 'TikTok Login (Official Login Kit OAuth v2 PKCE)'}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Otorisasi langsung via portal resmi {activeTab.toUpperCase()} — kami tidak pernah meminta atau menyimpan kata sandi akun sosial Anda.
                          </p>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${
                            configured[activeTab]
                              ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                              : 'border-amber-500/50 bg-amber-950/60 text-amber-200'
                          }`}
                        >
                          {configured[activeTab] ? 'OAUTH TERHUBUNG' : 'BELUM DIKONFIGURASI'}
                        </span>
                      </div>

                      {!(
                        activeTab === 'facebook'
                          ? settings.enableFacebook
                          : activeTab === 'instagram'
                          ? settings.enableInstagram
                          : settings.enableTiktok
                      ) ? (
                        <div className="rounded-xl border border-rose-700/60 bg-rose-950/40 p-3 text-xs text-rose-200">
                          Metode login {activeTab.toUpperCase()} sedang dinonaktifkan oleh Administrator.
                        </div>
                      ) : !configured[activeTab] ? (
                        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 space-y-2 text-xs text-amber-100">
                          <p className="font-bold text-amber-300">
                            Status: BELUM DIKONFIGURASI
                          </p>
                          <p className="text-slate-300 leading-relaxed">
                            {activeTab === 'facebook'
                              ? 'Setel FACEBOOK_APP_ID dan FACEBOOK_APP_SECRET pada Secrets server.'
                              : activeTab === 'instagram'
                              ? 'Setel INSTAGRAM_CLIENT_ID dan INSTAGRAM_CLIENT_SECRET pada Secrets server.'
                              : 'Setel TIKTOK_CLIENT_KEY dan TIKTOK_CLIENT_SECRET pada Secrets server.'}
                          </p>
                          {bootstrap?.callbackUrls[activeTab] && (
                            <p className="text-[11px] font-mono text-emerald-300 break-all bg-[#070E20] rounded-lg px-2.5 py-1.5 border border-slate-800">
                              Redirect URI: {bootstrap.callbackUrls[activeTab]}
                            </p>
                          )}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        disabled={
                          actionBusy ||
                          !configured[activeTab] ||
                          !(
                            activeTab === 'facebook'
                              ? settings.enableFacebook
                              : activeTab === 'instagram'
                              ? settings.enableInstagram
                              : settings.enableTiktok
                          )
                        }
                        onClick={() => handleOAuthPopup(activeTab)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 disabled:opacity-45 py-3 px-4 min-h-[44px] text-xs font-extrabold text-white cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>
                          {actionBusy
                            ? `Menghubungkan ${activeTab.toUpperCase()}...`
                            : `Lanjutkan via ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Official OAuth`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Remember Session & Legal Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800/80">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberSession}
                      onChange={(e) => setRememberSession(e.target.checked)}
                      className="w-4 h-4 accent-emerald-400 cursor-pointer"
                    />
                    <span className="font-semibold">Remember Session (Sesi Diperpanjang)</span>
                  </label>

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="hover:text-emerald-300 underline cursor-pointer"
                    >
                      Terms & Conditions
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="hover:text-emerald-300 underline cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </div>
                </div>

                {/* Security Assurance Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    Token sesi ditandatangani HMAC di memori aman (anti-XSS storage).
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                    Rate Limiting & Brute-Force Lockout Aktif
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Right 5 Columns: 3D GENVAR Robot Guard + Automatic QR Code Login */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Compact 3D Mascot Showcase Card */}
            <div className="rounded-2xl border border-emerald-500/40 bg-[#060C1D]/94 p-4 flex items-center gap-4 shadow-xl">
              <div className="w-28 h-28 shrink-0 rounded-xl border border-blue-500/40 bg-[#040712] overflow-hidden">
                <GenvarRobot3D className="w-full h-full" label="GENVAR Guard" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  GENVAR SECURITY SENTINEL 3D
                </p>
                <h3 className="text-sm font-extrabold text-white">
                  Maskot Robot Biru & Hijau Resmi
                </h3>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Pelindung akses terenkripsi untuk Profile Center, Dashboard 3D, dan seluruh layanan PT GENVAR WORLD.
                </p>
              </div>
            </div>

            {/* QR Code Login Card */}
            <div className="flex-1 rounded-2xl border border-blue-500/35 bg-[#060C1D]/94 p-5 sm:p-6 shadow-2xl flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5" />
                    LOGIN CEPAT ANTAR PERANGKAT
                  </p>
                  <h2 className="text-base font-extrabold text-white mt-0.5">
                    QR Code Login Otomatis
                  </h2>
                </div>
                {settings.enableQrLogin && !isAuthenticated && (
                  <span className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2.5 py-1 text-xs font-mono font-bold text-emerald-300 tabular-nums shrink-0">
                    {formatTimer(qrSecondsLeft)}
                  </span>
                )}
              </div>

              {!settings.enableQrLogin ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-slate-800 bg-[#040712] p-6">
                  <QrCode className="w-10 h-10 text-slate-600" />
                  <p className="text-xs font-semibold text-slate-400">
                    Fitur QR Code Login sedang dinonaktifkan oleh Administrator.
                  </p>
                </div>
              ) : isAuthenticated ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 rounded-xl border border-emerald-700/40 bg-[#040712] p-6">
                  <UserCheck className="w-10 h-10 text-emerald-400" />
                  <p className="text-xs font-bold text-white">Anda Sudah Masuk</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Gunakan perangkat ini untuk memindai atau mengotorisasi kode QR pada perangkat lain melalui tautan <code className="text-emerald-300">/qr-authorize</code>.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateModule('qr_authorize')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2.5 min-h-[42px] text-xs font-bold text-white cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Buka Scanner / Otorisasi QR</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col items-center justify-center rounded-xl border border-blue-500/30 bg-[#040712] p-4 gap-3">
                    {qrData?.qrDataUrl ? (
                      <div className="relative p-2.5 rounded-2xl border border-emerald-400/50 bg-[#040712] shadow-[0_0_28px_rgba(16,185,129,0.24)]">
                        <img
                          src={qrData.qrDataUrl}
                          alt="QR Code Login PT GENVAR WORLD"
                          className={`w-40 h-40 sm:w-44 sm:h-44 rounded-lg ${
                            qrStatus === 'expired' ? 'opacity-25' : ''
                          }`}
                        />
                      </div>
                    ) : (
                      <div className="w-44 h-44 rounded-xl border border-slate-800 bg-slate-900/50 flex items-center justify-center text-xs text-slate-400">
                        Membuat Kode QR...
                      </div>
                    )}

                    <div className="w-full rounded-lg border border-slate-800 bg-[#070E20] px-3 py-2 text-center text-xs font-semibold">
                      {qrStatus === 'waiting' && (
                        <span className="text-emerald-300">
                          Menunggu pemindaian kamera HP atau browser terlogin...
                        </span>
                      )}
                      {qrStatus === 'scanned' && (
                        <span className="text-amber-300">
                          QR Terpindai! Menunggu konfirmasi di perangkat asal...
                        </span>
                      )}
                      {qrStatus === 'verified' && (
                        <span className="text-emerald-300">
                          Terverifikasi! Menyiapkan sesi aman Anda...
                        </span>
                      )}
                      {qrStatus === 'expired' && (
                        <span className="text-rose-300">
                          Kedaluwarsa — Memperbarui QR otomatis...
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={qrBusy}
                        onClick={() => {
                          playPortalSfx('click', soundEnabled);
                          refreshQrSession();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#040712] hover:border-emerald-400/60 py-2.5 px-3 min-h-[42px] text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${qrBusy ? 'animate-spin' : ''}`} />
                        <span>Perbarui QR</span>
                      </button>

                      {qrData?.qrPayloadUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(qrData.qrPayloadUrl);
                            setQrCopied(true);
                            playPortalSfx('click', soundEnabled);
                            setTimeout(() => setQrCopied(false), 1800);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#040712] hover:border-blue-400/60 py-2.5 px-3 min-h-[42px] text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                        >
                          <Copy className="w-3.5 h-3.5 text-blue-400" />
                          <span>{qrCopied ? 'Tersalin' : 'Salin Link'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Email / Create Account / Forgot Password / Verify Account Modal */}
      {accountModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-[#070E20] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">
                {accountModal === 'signin'
                  ? 'Masuk dengan Email'
                  : accountModal === 'signup'
                  ? 'Buat Akun Baru PT GENVAR WORLD'
                  : accountModal === 'forgot'
                  ? 'Pemulihan Kata Sandi (Forgot Password)'
                  : 'Verifikasi Ulang Akun'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'signin', label: 'Masuk' },
                  { id: 'signup', label: 'Daftar' },
                  { id: 'forgot', label: 'Lupa Sandi' },
                  { id: 'verify', label: 'Verifikasi' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAccountModal(m.id)}
                  className={`rounded-lg py-2 text-[11px] font-bold cursor-pointer ${
                    accountModal === m.id
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                      : 'border border-slate-800 bg-[#040712] text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAccountModalSubmit} className="space-y-3">
              {accountModal === 'signup' && (
                <input
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white"
                />
              )}

              {accountModal !== 'verify' && (
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Alamat Email Aktif"
                  className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white"
                />
              )}

              {(accountModal === 'signin' || accountModal === 'signup') && (
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Kata Sandi (minimal 6 karakter)"
                  className="w-full rounded-xl border border-slate-700 bg-[#040712] px-3.5 py-2.5 text-xs text-white"
                />
              )}

              {accountModal === 'verify' && (
                <p className="text-xs text-slate-300 leading-relaxed rounded-xl border border-slate-800 bg-[#040712] p-3">
                  Klik tombol di bawah untuk mengirim ulang tautan verifikasi email resmi ke akun Firebase Anda yang sedang login.
                </p>
              )}

              <button
                type="submit"
                disabled={actionBusy}
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 py-3 text-xs font-extrabold text-white cursor-pointer"
              >
                {actionBusy
                  ? 'Memproses...'
                  : accountModal === 'signin'
                  ? 'Masuk ke Dashboard'
                  : accountModal === 'signup'
                  ? 'Daftarkan Akun Baru'
                  : accountModal === 'forgot'
                  ? 'Kirim Tautan Reset Password'
                  : 'Kirim Ulang Email Verifikasi'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Terms & Conditions / Privacy Policy Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-blue-500/40 bg-[#070E20] p-6 space-y-4 max-h-[82vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-extrabold text-white">
                  {legalModal === 'terms'
                    ? 'Terms & Conditions — PT GENVAR WORLD'
                    : 'Privacy Policy — PT GENVAR WORLD'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-300 space-y-2.5 leading-relaxed">
              {legalModal === 'terms' ? (
                <>
                  <p>
                    1. Seluruh akun di ekosistem PT GENVAR WORLD dilindungi autentikasi terenkripsi dan aturan akses berbasis peran (RBAC).
                  </p>
                  <p>
                    2. Lencana resmi (Blue Verified, Gold Premium, Green Official, Creator, Business, Admin) hanya diberikan setelah peninjauan Administrator.
                  </p>
                  <p>
                    3. Aktivitas penyalahgunaan, spam, atau penipuan akan tercatat pada audit keamanan dan dapat dikenakan penangguhan sesi.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. PT GENVAR WORLD menyimpan data profil, banner, dan log keamanan pada basis data terproteksi serta tidak pernah menyimpan kata sandi akun sosial OAuth Anda.
                  </p>
                  <p>
                    2. Token sesi custom disimpan di memori aman aplikasi dan dapat dicabut kapan saja melalui Pusat Keamanan Akun (Logout All Devices).
                  </p>
                  <p>
                    3. Informasi kota asal hanya ditampilkan di profil publik apabila Anda mengaktifkan izin visibilitas secara eksplisit.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              Mengerti & Tutup
            </button>
          </div>
        </div>
      )}

      {/* Admin '+' Logo Upload / Preview / Replace / Delete Modal */}
      {showLogoModal && (isOwner || isAdmin) && (
        <AdminLogoModal
          currentLogoUrl={effectiveLogoUrl}
          soundEnabled={soundEnabled}
          onClose={() => setShowLogoModal(false)}
          onUpdated={(nextUrl) => {
            setBootstrap((prev) =>
              prev
                ? {
                    ...prev,
                    settings: { ...prev.settings, customLogoUrl: nextUrl },
                  }
                : prev
            );
          }}
        />
      )}
    </div>
  );
};
