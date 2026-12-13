import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  CheckCircle2,
  Copy,
  Globe,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Phone,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Webhook,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import type {
  ConnectApiLogItem,
  ConnectCountryItem,
  ConnectInventoryItem,
  ConnectNotificationItem,
  ConnectOrderItem,
  ConnectOtpRecordItem,
  ConnectPaymentItem,
  ConnectProviderPublic,
  ConnectServiceItem,
  ConnectSettingsItem,
  DatabaseTargetInfo,
  DbUser,
  Language,
  NomerinCountryDto,
  NomerinOfferDto,
  NomerinServiceDto,
  NomerinWebhookEventItem,
} from '../types/ecosystem.ts';

interface GenvarConnectProps {
  language: Language;
  onBackHome: () => void;
}

const CONNECT_TOKEN_KEY = 'genvar_connect_session_token';

const ORDER_STATUS_LABELS: Record<string, { id: string; en: string; color: string }> = {
  awaiting_payment: { id: 'Menunggu Aktivasi', en: 'Pending Activation', color: 'text-amber-300' },
  payment_confirmed: { id: 'Terkonfirmasi', en: 'Confirmed', color: 'text-cyan-300' },
  processing: { id: 'Sedang Diproses Provider', en: 'Processing', color: 'text-blue-300' },
  waiting_otp: { id: 'Menunggu SMS OTP', en: 'Waiting for OTP', color: 'text-amber-300' },
  success: { id: 'OTP Diterima (Sukses)', en: 'OTP Received (Success)', color: 'text-emerald-400' },
  active: { id: 'Aktif Gratis', en: 'Active (Free)', color: 'text-emerald-400' },
  completed: { id: 'Selesai', en: 'Completed', color: 'text-slate-300' },
  expired: { id: 'Kedaluwarsa', en: 'Expired', color: 'text-slate-400' },
  cancelled: { id: 'Dilepas / Dibatalkan', en: 'Released / Cancelled', color: 'text-red-400' },
  refunded: { id: 'Refunded (Saldo Kembali)', en: 'Refunded', color: 'text-purple-300' },
  failed: { id: 'Gagal', en: 'Failed', color: 'text-red-400' },
};

function buildFormattedNationalDigits(dialCode: string): string {
  const randomDigits = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += Math.floor(Math.random() * 10).toString();
    }
    return out;
  };
  if (dialCode === '+62') return `812${randomDigits(8)}`;
  if (dialCode === '+60') return `12${randomDigits(7)}`;
  if (dialCode === '+65') return `81${randomDigits(6)}`;
  if (dialCode === '+1') return `415${randomDigits(7)}`;
  if (dialCode === '+44') return `7700${randomDigits(6)}`;
  if (dialCode === '+81') return `90${randomDigits(8)}`;
  if (dialCode === '+82') return `10${randomDigits(8)}`;
  return `8${randomDigits(8)}`;
}

export const GenvarConnect: React.FC<GenvarConnectProps> = ({
  language,
  onBackHome,
}) => {
  const {
    firebaseUser,
    dbUser: firebaseDbUser,
    isOwner: firebaseIsOwner,
    isAdmin: firebaseIsAdmin,
    authFetch: firebaseAuthFetch,
    signInWithGoogle,
  } = useAuth();

  // Optional native GENVAR CONNECT email/password session token (alongside Firebase Auth)
  const [connectToken, setConnectToken] = useState<string>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(CONNECT_TOKEN_KEY) || '' : ''
  );
  const [connectUser, setConnectUser] = useState<{
    id: number;
    email: string;
    displayName: string;
    role: string;
  } | null>(null);
  const [connectIsAdmin, setConnectIsAdmin] = useState(false);

  const isAuthenticated = Boolean(firebaseUser || connectUser);
  const effectiveUser = connectUser || firebaseDbUser;
  const effectiveIsAdmin = firebaseIsOwner || firebaseIsAdmin || connectIsAdmin;

  // Unified fetch helper using either native GENVAR CONNECT token or Firebase token
  const connectFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      if (connectToken && !firebaseUser) {
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${connectToken}`);
        if (init.body && !headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        return fetch(url, { ...init, headers });
      }
      return firebaseAuthFetch(url, init);
    },
    [connectToken, firebaseUser, firebaseAuthFetch]
  );

  // Navigation tabs inside GENVAR CONNECT (Default: Gratis Seumur Hidup)
  const [tab, setTab] = useState<'nomerin_live' | 'marketplace' | 'custom_nokos' | 'customer' | 'admin'>(
    'marketplace'
  );
  const [customerOrderFilter, setCustomerOrderFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [adminOrderFilter, setAdminOrderFilter] = useState<'all' | 'free' | 'paid'>('all');

  // Catalog state (195 countries + services)
  const [countries, setCountries] = useState<ConnectCountryItem[]>([]);
  const [services, setServices] = useState<ConnectServiceItem[]>([]);
  const [providers, setProviders] = useState<ConnectProviderPublic[]>([]);
  const [settings, setSettings] = useState<ConnectSettingsItem | null>(null);
  const [totalAvailableStock, setTotalAvailableStock] = useState(0);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Storefront Selection
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedCountryId, setSelectedCountryId] = useState<number>(0);
  const [selectedServiceId, setSelectedServiceId] = useState<number>(0);
  const [orderType, setOrderType] = useState<'purchase' | 'rental'>('purchase');
  const [rentalDays, setRentalDays] = useState<number>(30);
  const [availableInventory, setAvailableInventory] = useState<ConnectInventoryItem[]>([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);

  // + Buat Nokos Sendiri Builder State
  const [customCountrySearch, setCustomCountrySearch] = useState('');
  const [customCountryId, setCustomCountryId] = useState<number>(0);
  const [customServiceId, setCustomServiceId] = useState<number>(0);
  const [customNationalDigits, setCustomNationalDigits] = useState('');
  const [digitsEditedManually, setDigitsEditedManually] = useState(false);
  const [customMode, setCustomMode] = useState<'byo_sim_voip' | 'custom_pattern'>('custom_pattern');
  const [autoTriggerSandboxTest, setAutoTriggerSandboxTest] = useState(true);
  const [creatingNokos, setCreatingNokos] = useState(false);
  const [nokosNotice, setNokosNotice] = useState<string | null>(null);
  const [smsPasteMap, setSmsPasteMap] = useState<Record<number, string>>({});
  const [testingOrderId, setTestingOrderId] = useState<number | null>(null);

  // Auto-OTP Polling & Webhook Info
  const [autoOtpPolling, setAutoOtpPolling] = useState(true);
  const [otpWebhookInfo, setOtpWebhookInfo] = useState<{
    webhookUrl: string;
    webhookToken: string;
    samplePayload: Record<string, string>;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Customer Auth Forms (Register / Login / Forgot / Reset)
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(
    'login'
  );
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Customer Dashboard Data
  const [myOrders, setMyOrders] = useState<ConnectOrderItem[]>([]);
  const [myNotifications, setMyNotifications] = useState<ConnectNotificationItem[]>([]);
  const [codeCheckMsg, setCodeCheckMsg] = useState<Record<number, string>>({});

  // Admin Console Data
  const [adminOverview, setAdminOverview] = useState<{
    stats: {
      customers: number;
      countries: number;
      servicesEnabled: number;
      availableInventory: number;
      totalOrders: number;
      freeOrdersCount?: number;
      paidOrdersCount?: number;
      verifiedRevenueIdr: number;
      pendingConfirmationIdr?: number;
      refundedTotalIdr?: number;
    };
    users?: Array<Pick<DbUser, 'id' | 'uid' | 'email' | 'displayName' | 'role' | 'creatorTier' | 'createdAt'>>;
    countries: ConnectCountryItem[];
    services: ConnectServiceItem[];
    providers: ConnectProviderPublic[];
    inventory: ConnectInventoryItem[];
    orders: ConnectOrderItem[];
    payments: ConnectPaymentItem[];
    settings: ConnectSettingsItem | null;
    apiLogs?: ConnectApiLogItem[];
    otpRecords?: ConnectOtpRecordItem[];
    databaseInfo?: DatabaseTargetInfo;
  } | null>(null);

  // Admin Forms
  const [newInvNumber, setNewInvNumber] = useState('');
  const [newInvCountryId, setNewInvCountryId] = useState(1);
  const [newInvServiceId, setNewInvServiceId] = useState(1);
  const [newInvSourceType, setNewInvSourceType] = useState<'admin_verified' | 'sandbox_test'>(
    'admin_verified'
  );
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryIso, setNewCountryIso] = useState('');
  const [newCountryFlag, setNewCountryFlag] = useState('🌐');
  const [newCountryDial, setNewCountryDial] = useState('+971');
  const [providerBaseUrl, setProviderBaseUrl] = useState('');
  const [providerEnvVar, setProviderEnvVar] = useState('CONNECT_PROVIDER_API_KEY');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  // Admin Nomerin Webhook Logs & Connection Test State
  const [nomerinLogsData, setNomerinLogsData] = useState<{
    webhookUrl: string;
    webhookAliasUrl?: string;
    isProductionDomain?: boolean;
    hasWebhookSecret: boolean;
    events: NomerinWebhookEventItem[];
    stats: {
      total: number;
      processed: number;
      rejectedSignature: number;
      orderNumber: number;
      orderOtp: number;
      orderRefunded: number;
      orderFailed: number;
      webhookTest: number;
    };
  } | null>(null);
  const [nomerinEventFilter, setNomerinEventFilter] = useState<string>('all');
  const [nomerinTesting, setNomerinTesting] = useState(false);
  const [nomerinTestResult, setNomerinTestResult] = useState<{
    ok: boolean;
    secretConfigured: boolean;
    endpointActive: boolean;
    httpStatus?: number;
    duplicateCheckPassed?: boolean;
    message: string;
  } | null>(null);
  const [expandedNomerinEventId, setExpandedNomerinEventId] = useState<number | null>(null);

  // Nomerin Official Reseller REST API State (Live Catalog, Offers, Checkout & Admin Balance)
  const [nmConfigured, setNmConfigured] = useState<boolean>(true);
  const [nmServices, setNmServices] = useState<NomerinServiceDto[]>([]);
  const [nmSelectedServiceId, setNmSelectedServiceId] = useState<number>(0);
  const [nmCountries, setNmCountries] = useState<NomerinCountryDto[]>([]);
  const [nmCountryQuery, setNmCountryQuery] = useState('');
  const [nmSelectedCountryId, setNmSelectedCountryId] = useState<number>(0);
  const [nmOffers, setNmOffers] = useState<NomerinOfferDto[]>([]);
  const [nmSelectedOffer, setNmSelectedOffer] = useState<NomerinOfferDto | null>(null);
  const [nmLoadingServices, setNmLoadingServices] = useState(false);
  const [nmLoadingCountries, setNmLoadingCountries] = useState(false);
  const [nmLoadingOffers, setNmLoadingOffers] = useState(false);
  const [nmConfirmChecked, setNmConfirmChecked] = useState(false);
  const [nmOrdering, setNmOrdering] = useState(false);
  const [nmNotice, setNmNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [nmAdminStatus, setNmAdminStatus] = useState<{
    configured: boolean;
    hasApiKey: boolean;
    hasWebhookSecret: boolean;
    baseUrl: string;
    balance: { balance: number; currency: string } | null;
    balanceError: string | null;
    servicesCount: number;
  } | null>(null);
  const [nmSyncingCatalog, setNmSyncingCatalog] = useState(false);

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  // Sync native connect token profile if present
  useEffect(() => {
    if (!connectToken || firebaseUser) {
      setConnectUser(null);
      setConnectIsAdmin(false);
      return;
    }
    fetch('/api/connect/auth/me', {
      headers: { Authorization: `Bearer ${connectToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setConnectUser(d.user);
          setConnectIsAdmin(Boolean(d.isOwner || d.isAdmin));
        } else {
          localStorage.removeItem(CONNECT_TOKEN_KEY);
          setConnectToken('');
        }
      })
      .catch(() => {});
  }, [connectToken, firebaseUser]);

  const loadBootstrap = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const res = await fetch('/api/connect/bootstrap');
      if (res.ok) {
        const d = await res.json();
        const loadedCountries: ConnectCountryItem[] = d.countries || [];
        const loadedServices: ConnectServiceItem[] = d.services || [];
        setCountries(loadedCountries);
        setServices(loadedServices);
        setProviders(d.providers || []);
        setSettings(d.settings || null);
        setTotalAvailableStock(d.totalAvailableStock || 0);
        if (!selectedCountryId && loadedCountries.length) {
          setSelectedCountryId(loadedCountries[0].id);
        }
        if (!customCountryId && loadedCountries.length) {
          setCustomCountryId(loadedCountries[0].id);
        }
        if (!selectedServiceId && loadedServices.length) {
          const wa = loadedServices.find((s) => s.slug === 'whatsapp');
          setSelectedServiceId(wa ? wa.id : loadedServices[0].id);
        }
        if (!customServiceId && loadedServices.length) {
          const wa = loadedServices.find((s) => s.slug === 'whatsapp');
          setCustomServiceId(wa ? wa.id : loadedServices[0].id);
        }
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [selectedCountryId, selectedServiceId, customCountryId, customServiceId]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const loadStockForSelection = useCallback(async () => {
    if (!selectedCountryId || !selectedServiceId) return;
    setLoadingStock(true);
    try {
      const res = await fetch(
        `/api/connect/inventory?countryId=${selectedCountryId}&serviceId=${selectedServiceId}`
      );
      if (res.ok) {
        const d = await res.json();
        setAvailableInventory(d.items || []);
      }
    } finally {
      setLoadingStock(false);
    }
  }, [selectedCountryId, selectedServiceId]);

  useEffect(() => {
    loadStockForSelection();
  }, [loadStockForSelection]);

  const loadCustomerDashboard = useCallback(async () => {
    if (!isAuthenticated) return;
    const res = await connectFetch('/api/connect/me/dashboard');
    if (res.ok) {
      const d = await res.json();
      setMyOrders(d.orders || []);
      setMyNotifications(d.notifications || []);
    }
  }, [isAuthenticated, connectFetch]);

  const loadWebhookInfo = useCallback(async () => {
    if (!isAuthenticated) {
      setOtpWebhookInfo(null);
      return;
    }
    const res = await connectFetch('/api/connect/me/otp-webhook-info');
    if (res.ok) {
      const d = await res.json();
      setOtpWebhookInfo(d);
    }
  }, [isAuthenticated, connectFetch]);

  useEffect(() => {
    if (isAuthenticated) {
      loadCustomerDashboard();
      loadWebhookInfo();
    }
  }, [isAuthenticated, loadCustomerDashboard, loadWebhookInfo]);

  // Automatic 2.5-second OTP polling + 5-second Nomerin /v1/orders/{id} sync when orders are waiting
  useEffect(() => {
    if (!isAuthenticated || !autoOtpPolling) return;
    if (tab !== 'custom_nokos' && tab !== 'customer') return;
    let tick = 0;
    const timer = window.setInterval(async () => {
      tick++;
      if (tab === 'customer' && tick % 2 === 0) {
        const pendingNomerin = myOrders.filter(
          (o) =>
            o.providerCode === 'nomerin' &&
            o.providerOrderId &&
            (o.orderStatus === 'processing' || o.orderStatus === 'waiting_otp')
        );
        for (const ord of pendingNomerin.slice(0, 3)) {
          await connectFetch(`/api/connect/orders/${ord.id}/check-code`, {
            method: 'POST',
          }).catch(() => {});
        }
      }
      loadCustomerDashboard();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, autoOtpPolling, tab, myOrders, connectFetch, loadCustomerDashboard]);

  // Nomerin Live Services / Countries / Offers Loaders
  const loadNomerinServices = useCallback(async () => {
    setNmLoadingServices(true);
    setNmNotice(null);
    try {
      const res = await fetch('/api/connect/nomerin/services');
      const d = await res.json();
      setNmConfigured(Boolean(d.configured));
      if (res.ok && Array.isArray(d.services)) {
        setNmServices(d.services);
        if (!nmSelectedServiceId && d.services.length > 0) {
          const wa = d.services.find((s: NomerinServiceDto) => s.code?.toLowerCase() === 'whatsapp');
          setNmSelectedServiceId(wa ? wa.id : d.services[0].id);
        }
      } else {
        setNmServices([]);
        if (d.error) setNmNotice({ type: 'err', text: d.error });
      }
    } catch {
      setNmNotice({ type: 'err', text: 'Gagal terhubung ke endpoint layanan Nomerin.' });
    } finally {
      setNmLoadingServices(false);
    }
  }, [nmSelectedServiceId]);

  const loadNomerinCountries = useCallback(async (serviceId: number) => {
    if (!serviceId) return;
    setNmLoadingCountries(true);
    setNmCountries([]);
    setNmSelectedCountryId(0);
    setNmOffers([]);
    setNmSelectedOffer(null);
    try {
      const res = await fetch(`/api/connect/nomerin/countries?serviceId=${serviceId}`);
      const d = await res.json();
      if (res.ok && Array.isArray(d.countries)) {
        setNmCountries(d.countries);
        if (d.countries.length > 0) {
          const idCountry = d.countries.find(
            (c: NomerinCountryDto) =>
              c.code === '62' || c.code?.toUpperCase() === 'ID' || c.name?.toLowerCase() === 'indonesia'
          );
          setNmSelectedCountryId(idCountry ? idCountry.id : d.countries[0].id);
        }
      } else if (d.error) {
        setNmNotice({ type: 'err', text: d.error });
      }
    } catch {
      setNmNotice({ type: 'err', text: 'Gagal memuat daftar negara Nomerin.' });
    } finally {
      setNmLoadingCountries(false);
    }
  }, []);

  const loadNomerinOffers = useCallback(async (serviceId: number, countryId: number) => {
    if (!serviceId || !countryId) return;
    setNmLoadingOffers(true);
    setNmOffers([]);
    setNmSelectedOffer(null);
    setNmConfirmChecked(false);
    try {
      const res = await fetch(
        `/api/connect/nomerin/offers?serviceId=${serviceId}&countryId=${countryId}`
      );
      const d = await res.json();
      if (res.ok && Array.isArray(d.offers)) {
        setNmOffers(d.offers);
        if (d.offers.length > 0) {
          setNmSelectedOffer(d.offers[0]);
        }
      } else if (d.error) {
        setNmNotice({ type: 'err', text: d.error });
      }
    } catch {
      setNmNotice({ type: 'err', text: 'Gagal memuat penawaran harga Nomerin.' });
    } finally {
      setNmLoadingOffers(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'nomerin_live' && nmServices.length === 0) {
      loadNomerinServices();
    }
  }, [tab, nmServices.length, loadNomerinServices]);

  useEffect(() => {
    if (tab === 'nomerin_live' && nmSelectedServiceId > 0) {
      loadNomerinCountries(nmSelectedServiceId);
    }
  }, [tab, nmSelectedServiceId, loadNomerinCountries]);

  useEffect(() => {
    if (tab === 'nomerin_live' && nmSelectedServiceId > 0 && nmSelectedCountryId > 0) {
      loadNomerinOffers(nmSelectedServiceId, nmSelectedCountryId);
    }
  }, [tab, nmSelectedServiceId, nmSelectedCountryId, loadNomerinOffers]);

  const loadAdminOverview = useCallback(async () => {
    if (!effectiveIsAdmin) return;
    const [overviewRes, nomerinRes, nmStatusRes] = await Promise.all([
      connectFetch('/api/connect/admin/overview'),
      connectFetch('/api/connect/admin/nomerin/logs'),
      connectFetch('/api/connect/admin/nomerin/status'),
    ]);
    if (overviewRes.ok) {
      const d = await overviewRes.json();
      setAdminOverview(d);
      if (d.providers?.[0]) {
        setProviderBaseUrl(d.providers[0].apiBaseUrl || '');
        setProviderEnvVar(d.providers[0].apiKeyEnvVar || 'CONNECT_PROVIDER_API_KEY');
      }
    }
    if (nomerinRes.ok) {
      const n = await nomerinRes.json();
      setNomerinLogsData(n);
    }
    if (nmStatusRes.ok) {
      const s = await nmStatusRes.json();
      setNmAdminStatus(s);
    }
  }, [effectiveIsAdmin, connectFetch]);

  const handleSyncNomerinCatalog = async () => {
    setNmSyncingCatalog(true);
    setAdminMsg(null);
    try {
      const res = await connectFetch('/api/connect/admin/nomerin/sync-catalog', {
        method: 'POST',
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Sinkronisasi gagal.');
      setAdminMsg(
        `Sinkronisasi Nomerin berhasil! ${d.totalServices} layanan & ${d.syncedCountriesCount} negara disinkronkan ke database.${
          d.balance
            ? ` Saldo aktif: ${d.balance.currency} ${Number(d.balance.balance).toLocaleString('id-ID')}.`
            : ''
        }`
      );
      await Promise.all([loadAdminOverview(), loadBootstrap()]);
    } catch (err: unknown) {
      setAdminMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan katalog Nomerin.');
    } finally {
      setNmSyncingCatalog(false);
    }
  };

  const handlePlaceNomerinOrder = async () => {
    if (!isAuthenticated) {
      setNmNotice({
        type: 'err',
        text: 'Silakan masuk akun terlebih dahulu (Google 1-Klik atau Email) untuk memesan nomor.',
      });
      setTab('customer');
      return;
    }
    if (!nmSelectedServiceId || !nmSelectedCountryId || !nmSelectedOffer) {
      setNmNotice({ type: 'err', text: 'Pilih layanan, negara, dan penawaran harga terlebih dahulu.' });
      return;
    }
    if (!nmConfirmChecked) {
      setNmNotice({
        type: 'err',
        text: 'Centang kotak konfirmasi pembelian pesanan Nomerin terlebih dahulu.',
      });
      return;
    }

    setNmOrdering(true);
    setNmNotice(null);
    const idemKey = `GC-NMR-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    try {
      const res = await connectFetch('/api/connect/nomerin/orders', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: nmSelectedServiceId,
          countryId: nmSelectedCountryId,
          price: nmSelectedOffer.price,
          offerLabel: nmSelectedOffer.label || '',
          confirmRealPurchase: true,
          idempotencyKey: idemKey,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error || 'Pesanan Nomerin gagal dibuat.');
      }

      setNmConfirmChecked(false);
      setNmNotice({
        type: 'ok',
        text: `Pesanan Nomerin #${d.order?.providerOrderId || '-'} berhasil dibuat (${d.order?.fullNumber || 'Menunggu nomor'}). Silakan pantau status & OTP pada dashboard Anda.`,
      });
      await loadCustomerDashboard();
      setTab('customer');
    } catch (err: unknown) {
      setNmNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat pesanan Nomerin.',
      });
    } finally {
      setNmOrdering(false);
    }
  };

  const handleTestNomerinConnection = async () => {
    setNomerinTesting(true);
    setNomerinTestResult(null);
    try {
      const res = await connectFetch('/api/connect/admin/nomerin/test-connection', {
        method: 'POST',
      });
      const d = await res.json();
      setNomerinTestResult(d);
      await loadAdminOverview();
    } catch (err: unknown) {
      setNomerinTestResult({
        ok: false,
        secretConfigured: Boolean(nomerinLogsData?.hasWebhookSecret),
        endpointActive: false,
        message: err instanceof Error ? err.message : 'Gagal menguji koneksi webhook Nomerin.',
      });
    } finally {
      setNomerinTesting(false);
    }
  };

  useEffect(() => {
    if (tab === 'admin' && effectiveIsAdmin) {
      loadAdminOverview();
    }
  }, [tab, effectiveIsAdmin, loadAdminOverview]);

  // Filtered countries for Marketplace
  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return countries.filter((c) => {
      if (!c.isAvailable) return false;
      if (!q) return true;
      return (
        c.nameId.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.dialCode.toLowerCase().includes(q) ||
        c.flagEmoji.includes(q) ||
        c.isoCode.toLowerCase().includes(q)
      );
    });
  }, [countries, countrySearch]);

  // Filtered countries for + Buat Nokos Sendiri
  const filteredCustomCountries = useMemo(() => {
    const q = customCountrySearch.trim().toLowerCase();
    return countries.filter((c) => {
      if (!c.isAvailable) return false;
      if (!q) return true;
      return (
        c.nameId.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.dialCode.toLowerCase().includes(q) ||
        c.flagEmoji.includes(q) ||
        c.isoCode.toLowerCase().includes(q)
      );
    });
  }, [countries, customCountrySearch]);

  const activeCountry = useMemo(
    () => countries.find((c) => c.id === selectedCountryId) || countries[0] || null,
    [countries, selectedCountryId]
  );

  const customCountry = useMemo(
    () => countries.find((c) => c.id === customCountryId) || countries[0] || null,
    [countries, customCountryId]
  );

  // Auto-fill clean national digits whenever country changes (unless user typed custom SIM digits)
  useEffect(() => {
    if (customCountry && !digitsEditedManually) {
      setCustomNationalDigits(buildFormattedNationalDigits(customCountry.dialCode));
    }
  }, [customCountry, digitsEditedManually]);

  const enabledServices = useMemo(
    () => services.filter((s) => s.isEnabled),
    [services]
  );

  const curatedFreeServices = useMemo(
    () => enabledServices.filter((s) => s.category !== 'Nomerin Live Service'),
    [enabledServices]
  );

  const activeService = useMemo(
    () =>
      enabledServices.find((s) => s.id === selectedServiceId) ||
      curatedFreeServices[0] ||
      enabledServices[0] ||
      null,
    [enabledServices, curatedFreeServices, selectedServiceId]
  );

  const primaryProvider = providers[0] || null;
  const providerConnected = Boolean(primaryProvider?.hasServerKey);

  // Native Email/Password Auth Handlers
  const handleCustomerAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      if (authMode === 'register') {
        const res = await fetch('/api/connect/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: authEmail,
            password: authPassword,
            displayName: authName,
          }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Registrasi gagal.');
        localStorage.setItem(CONNECT_TOKEN_KEY, d.token);
        setConnectToken(d.token);
        setConnectUser(d.user);
        setConnectIsAdmin(Boolean(d.isOwner || d.isAdmin));
        setAuthMessage('Akun berhasil dibuat dan masuk secara otomatis.');
      } else if (authMode === 'login') {
        const res = await fetch('/api/connect/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Login gagal.');
        localStorage.setItem(CONNECT_TOKEN_KEY, d.token);
        setConnectToken(d.token);
        setConnectUser(d.user);
        setConnectIsAdmin(Boolean(d.isOwner || d.isAdmin));
        setAuthMessage('Berhasil masuk ke GENVAR CONNECT.');
      } else if (authMode === 'forgot') {
        const res = await fetch('/api/connect/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: authEmail }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Gagal memproses.');
        setAuthMessage(
          d.devResetToken
            ? `${d.message} Token Reset: ${d.devResetToken}`
            : d.message
        );
        if (d.devResetToken) {
          setResetTokenInput(d.devResetToken);
          setAuthMode('reset');
        }
      } else if (authMode === 'reset') {
        const res = await fetch('/api/connect/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: authEmail,
            resetToken: resetTokenInput,
            newPassword: authPassword,
          }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Reset password gagal.');
        setAuthMessage(d.message);
        setAuthMode('login');
      }
    } catch (err: unknown) {
      setAuthMessage(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConnectLogout = () => {
    localStorage.removeItem(CONNECT_TOKEN_KEY);
    setConnectToken('');
    setConnectUser(null);
    setConnectIsAdmin(false);
    setMyOrders([]);
    setMyNotifications([]);
    setOtpWebhookInfo(null);
  };

  // Claim available virtual number 100% FREE (Rp 0)
  const handleClaimFreeNumber = async (inv: ConnectInventoryItem) => {
    if (!isAuthenticated) {
      setStoreNotice(
        'Silakan masuk atau daftar akun gratis terlebih dahulu untuk mengaktifkan nomor.'
      );
      setTab('customer');
      return;
    }
    setCheckoutBusy(true);
    setStoreNotice(null);
    try {
      const res = await connectFetch('/api/connect/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: inv.id,
          orderType,
          durationDays: orderType === 'rental' ? rentalDays : 0,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error || 'Aktivasi nomor gagal.');
      }
      setStoreNotice(
        `Nomor ${d.order.fullNumber} (${d.order.referenceCode}) berhasil diaktifkan 100% GRATIS (Rp 0). Kode OTP otomatis akan muncul saat SMS masuk via Webhook/API.`
      );
      await Promise.all([
        loadBootstrap(),
        loadStockForSelection(),
        loadCustomerDashboard(),
      ]);
      setTab('customer');
    } catch (err: unknown) {
      setStoreNotice(err instanceof Error ? err.message : 'Gagal mengaktifkan nomor.');
    } finally {
      setCheckoutBusy(false);
    }
  };

  // Helper: Send real inbound webhook SMS payload (for quick SMS paste or clearly labeled Sandbox Test)
  const pushWebhookOtpPayload = useCallback(
    async (
      phoneNumber: string,
      sender: string,
      smsMessage: string,
      overrideWebhookInfo?: { webhookUrl: string; webhookToken: string; samplePayload: Record<string, string> } | null
    ) => {
      let info = overrideWebhookInfo || otpWebhookInfo;
      if (!info) {
        const res = await connectFetch('/api/connect/me/otp-webhook-info');
        if (res.ok) {
          info = await res.json();
          setOtpWebhookInfo(info);
        }
      }
      if (!info?.webhookToken) {
        throw new Error('Token webhook OTP belum tersedia. Pastikan Anda sudah masuk.');
      }
      const whRes = await fetch('/api/connect/webhook/otp-inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: info.webhookToken,
          phoneNumber,
          sender,
          message: smsMessage,
        }),
      });
      const whData = await whRes.json();
      if (!whRes.ok) {
        throw new Error(whData.error || 'Gagal memproses SMS OTP.');
      }
      return whData as { extractedOtp: string; fullNumber: string };
    },
    [otpWebhookInfo, connectFetch]
  );

  const handleSandboxTestWebhookOtp = async (order: ConnectOrderItem) => {
    setTestingOrderId(order.id);
    setNokosNotice(null);
    try {
      const partA = String(Math.floor(100 + Math.random() * 900));
      const partB = String(Math.floor(100 + Math.random() * 900));
      const result = await pushWebhookOtpPayload(
        order.fullNumber,
        'GENVAR Sandbox',
        `[SANDBOX TEST] Kode uji webhook lokal untuk ${order.serviceName}: ${partA}-${partB}`
      );
      setNokosNotice(
        `Tes Sandbox Webhook berhasil! Kode uji lokal ${result.extractedOtp} langsung tampil untuk ${order.fullNumber} (catatan: OTP WhatsApp asli tetap membutuhkan SIM fisik / API VoIP).`
      );
      await loadCustomerDashboard();
    } catch (err: unknown) {
      setNokosNotice(err instanceof Error ? err.message : 'Gagal menjalankan tes webhook.');
    } finally {
      setTestingOrderId(null);
    }
  };

  const handleExtractPastedSms = async (order: ConnectOrderItem) => {
    const rawSms = (smsPasteMap[order.id] || '').trim();
    if (!rawSms) return;
    setTestingOrderId(order.id);
    setNokosNotice(null);
    try {
      const result = await pushWebhookOtpPayload(order.fullNumber, 'SMS Manual', rawSms);
      setSmsPasteMap((prev) => ({ ...prev, [order.id]: '' }));
      setNokosNotice(
        `Kode OTP ${result.extractedOtp} berhasil diekstrak dari SMS dan disimpan pada ${order.fullNumber}.`
      );
      await loadCustomerDashboard();
    } catch (err: unknown) {
      setNokosNotice(err instanceof Error ? err.message : 'Gagal mengekstrak kode OTP dari SMS.');
    } finally {
      setTestingOrderId(null);
    }
  };

  // + Buat Nokos Sendiri handler (100% FREE, Instant Code Display)
  const handleCreateCustomNokos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setNokosNotice(
        'Klik "Masuk dengan Google" atau Daftar Gratis di bawah agar Nokos & Kode OTP Anda langsung muncul.'
      );
      return;
    }
    setCreatingNokos(true);
    setNokosNotice(null);
    try {
      const res = await connectFetch('/api/connect/nokos/create', {
        method: 'POST',
        body: JSON.stringify({
          countryId: customCountryId,
          serviceId: customServiceId,
          nationalNumber: customNationalDigits,
          mode: customMode,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error || 'Gagal membuat nokos mandiri.');
      }
      if (d.webhookInfo) {
        setOtpWebhookInfo(d.webhookInfo);
      }

      if (customMode === 'custom_pattern' && autoTriggerSandboxTest && d.webhookInfo) {
        const p1 = String(Math.floor(100 + Math.random() * 900));
        const p2 = String(Math.floor(100 + Math.random() * 900));
        const wh = await pushWebhookOtpPayload(
          d.order.fullNumber,
          'GENVAR Sandbox',
          `[SANDBOX TEST] Kode uji webhook lokal ${d.order.serviceName}: ${p1}-${p2}`,
          d.webhookInfo
        );
        setNokosNotice(
          `Nokos ${d.order.fullNumber} aktif GRATIS & Kode Uji Sandbox (${wh.extractedOtp}) langsung muncul di panel kanan! (Untuk OTP WhatsApp asli, hubungkan SIM/VoIP ke Webhook Anda).`
        );
      } else {
        setNokosNotice(
          `Nokos ${d.order.fullNumber} (${d.order.serviceName}) berhasil dibuat 100% GRATIS! Nomor & Token Webhook langsung aktif di sebelah kanan.`
        );
      }

      // Prepare next fresh digits automatically for quick batch creation
      setDigitsEditedManually(false);
      if (customCountry) {
        setCustomNationalDigits(buildFormattedNationalDigits(customCountry.dialCode));
      }
      await Promise.all([loadCustomerDashboard(), loadBootstrap()]);
    } catch (err: unknown) {
      setNokosNotice(err instanceof Error ? err.message : 'Gagal membuat nokos.');
    } finally {
      setCreatingNokos(false);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    const res = await connectFetch(`/api/connect/orders/${orderId}/cancel`, {
      method: 'POST',
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setCodeCheckMsg((prev) => ({
        ...prev,
        [orderId]: d.error || 'Gagal membatalkan pesanan.',
      }));
      return;
    }
    setCodeCheckMsg((prev) => ({
      ...prev,
      [orderId]: 'Pesanan berhasil dibatalkan dan status diperbarui.',
    }));
    await Promise.all([loadCustomerDashboard(), loadStockForSelection(), loadBootstrap()]);
  };

  const handleCheckActivationCode = async (orderId: number) => {
    const res = await connectFetch(`/api/connect/orders/${orderId}/check-code`, {
      method: 'POST',
    });
    const d = await res.json().catch(() => ({}));
    setCodeCheckMsg((prev) => ({
      ...prev,
      [orderId]: d.message || d.error || 'Status OTP diperiksa.',
    }));
    await loadCustomerDashboard();
  };

  // Admin Handlers
  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminMsg(null);
    const res = await connectFetch('/api/connect/admin/inventory', {
      method: 'POST',
      body: JSON.stringify({
        countryId: newInvCountryId,
        serviceId: newInvServiceId,
        nationalNumber: newInvNumber,
        sourceType: newInvSourceType,
        transactionType: 'both',
        priceIdr: 0,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAdminMsg(d.error || 'Gagal menambah nomor.');
      return;
    }
    setNewInvNumber('');
    setAdminMsg(`Nomor ${d.item.fullNumber} ditambahkan ke stok gratis (${d.item.sourceType}).`);
    await Promise.all([loadAdminOverview(), loadBootstrap(), loadStockForSelection()]);
  };

  const handleAddCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await connectFetch('/api/connect/admin/countries', {
      method: 'POST',
      body: JSON.stringify({
        isoCode: newCountryIso,
        nameId: newCountryName,
        nameEn: newCountryName,
        flagEmoji: newCountryFlag,
        dialCode: newCountryDial,
        basePriceIdr: 0,
      }),
    });
    if (res.ok) {
      setNewCountryName('');
      setNewCountryIso('');
      await Promise.all([loadAdminOverview(), loadBootstrap()]);
    }
  };

  const handleToggleService = async (svc: ConnectServiceItem) => {
    await connectFetch(`/api/connect/admin/services/${svc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isEnabled: !svc.isEnabled }),
    });
    await Promise.all([loadAdminOverview(), loadBootstrap()]);
  };

  const handleSyncProvider = async (providerId: number) => {
    await connectFetch(`/api/connect/admin/providers/${providerId}`, {
      method: 'PUT',
      body: JSON.stringify({
        apiBaseUrl: providerBaseUrl,
        apiKeyEnvVar: providerEnvVar,
      }),
    });
    const res = await connectFetch(`/api/connect/admin/providers/${providerId}/sync`, {
      method: 'POST',
    });
    const d = await res.json();
    setAdminMsg(d.message || 'Sinkronisasi penyedia selesai.');
    await Promise.all([loadAdminOverview(), loadBootstrap()]);
  };

  const handleUploadCustomLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await connectFetch('/api/connect/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({ logoDataUrl: reader.result }),
        });
        setAdminMsg('Logo resmi GENVAR CONNECT berhasil diperbarui.');
        await Promise.all([loadBootstrap(), loadAdminOverview()]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateUserRole = async (userId: number, role: string) => {
    const res = await connectFetch(`/api/connect/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAdminMsg(d.error || 'Gagal memperbarui hak akses pengguna.');
      return;
    }
    setAdminMsg(`Hak akses pengguna #${userId} diperbarui menjadi ${role}.`);
    await loadAdminOverview();
  };

  const openCreateNokosForActiveCountry = () => {
    if (activeCountry) setCustomCountryId(activeCountry.id);
    if (activeService) setCustomServiceId(activeService.id);
    setTab('custom_nokos');
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title={
          language === 'id'
            ? 'GENVAR CONNECT — 195 Negara Gratis, Nokos Sendiri & OTP Otomatis'
            : 'GENVAR CONNECT — 195 Free Countries, Custom Nokos & Auto OTP'
        }
        subtitle={
          settings?.tagline ||
          'Connect the World, Beyond Boundaries — 100% Gratis (Rp 0) untuk Seluruh Pengguna PT GENVAR WORLD.'
        }
        stepsId={[
          'Pilih negara dari 195 negara dunia & layanan tujuan (WhatsApp, WhatsApp Business, Telegram, dll) — seluruhnya 100% GRATIS (Rp 0).',
          'Klik tombol "+ Buat Nokos Sendiri" untuk membuat nomor virtual / mendaftarkan nomor SIM & VoIP pribadi Anda tanpa biaya apa pun.',
          'Aktifkan "Kode OTP Otomatis" via Webhook SMS Forwarder pribadi Anda atau hubungkan API penyedia berlisensi agar kode OTP masuk otomatis.',
        ]}
        stepsEn={[
          'Select any of 195 countries & services (WhatsApp, WhatsApp Business, Telegram, etc.) — 100% FREE (Rp 0).',
          'Click "+ Buat Nokos Sendiri" to build a custom formatted number or register your own BYO SIM/VoIP number at zero cost.',
          'Receive automatic OTP codes via your personal inbound SMS Webhook forwarder or a connected licensed provider API.',
        ]}
        onCreateClick={() => setTab('custom_nokos')}
        createLabel={language === 'id' ? 'Buat Nokos Sendiri' : 'Create Custom Nokos'}
      />

      {/* Hero Banner: Royal Blue + Turquoise + Emerald Free Badge */}
      <section className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#071224] via-[#0B2244] to-[#083344] p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            {settings?.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt="GENVAR CONNECT Logo"
                className="w-16 h-16 rounded-2xl object-contain bg-white/10 p-1.5 border border-cyan-400/40 shrink-0"
              />
            ) : (
              <DivisionEmblem divisionId="genvar_connect" size={64} className="shrink-0" />
            )}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-cyan-300">
                <span>PT GENVAR WORLD</span>
                <span>·</span>
                <span className="text-emerald-300">100% GRATIS (RP 0)</span>
                <span>·</span>
                <span>{countries.length || 195} NEGARA DUNIA</span>
                <span>·</span>
                <span>AUTO-OTP WEBHOOK</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-white tracking-tight">
                {settings?.siteName || 'GENVAR CONNECT'}
              </h1>
              <p className="text-sm text-cyan-100/90 max-w-2xl">
                {settings?.tagline || 'Connect the World, Beyond Boundaries — 100% Gratis.'} Layanan nomor virtual internasional gratis tanpa biaya, dilengkapi fitur <strong>+ Buat Nokos Sendiri</strong> di 195 negara dan penerima <strong>Kode OTP Otomatis</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-[#071224]/80 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {language === 'id' ? 'Beranda Utama' : 'Back Home'}
            </button>
            <button
              onClick={openCreateNokosForActiveCountry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-[#071224] hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Nokos Sendiri (Gratis)
            </button>
            <button
              onClick={() => setTab('customer')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 px-4 py-2.5 text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              {isAuthenticated ? `Nomor & OTP (${myOrders.length})` : 'Daftar / Masuk Gratis'}
            </button>
          </div>
        </div>

        {/* Explicit Separation Banner: Lifetime Free vs Paid Nomerin Reseller */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-100">
            <p className="font-extrabold text-emerald-300 uppercase tracking-wide">
              1. GENVAR CONNECT — GRATIS SEUMUR HIDUP (Rp 0)
            </p>
            <p className="mt-1 text-slate-200 leading-relaxed">
              Direktori <strong>195 Negara Gratis</strong> &amp; fitur <strong>+ Buat Nokos Sendiri</strong> dengan Webhook SMS Forwarder pribadi — <strong>100% gratis selamanya tanpa biaya</strong>.
            </p>
          </div>
          <div className="rounded-xl border border-cyan-500/40 bg-[#071224]/80 px-4 py-3 text-xs text-slate-200">
            <p className="font-extrabold text-cyan-300 uppercase tracking-wide">
              2. NOKOS BERBAYAR RESMI — API NOMERIN (TERPISAH)
            </p>
            <p className="mt-1 leading-relaxed">
              Jalur terpisah untuk pemesanan nomor sekali pakai via <strong>Nomerin Reseller REST API</strong> (harga sesuai penawaran saldo provider) — Status API:{' '}
              <span className={providerConnected ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {providerConnected ? 'Key Terdeteksi di Server' : 'Menunggu API Key'}
              </span>.
            </p>
          </div>
        </div>
      </section>

      {/* Two-Track Sub-navigation Tabs */}
      <div className="space-y-2.5 border-b border-slate-800 pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 px-2">
            Gratis Seumur Hidup:
          </span>
          <button
            onClick={() => setTab('marketplace')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'marketplace'
                ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#071224] font-bold'
                : 'border border-emerald-800/60 bg-[#0B1A33] text-emerald-200 hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Direktori {countries.length || 195} Negara (Gratis)
          </button>
          <button
            onClick={() => setTab('custom_nokos')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'custom_nokos'
                ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#071224] font-bold'
                : 'border border-emerald-800/60 bg-[#0B1A33] text-emerald-200 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            + Buat Nokos Sendiri &amp; Auto-OTP (Gratis)
          </button>

          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 px-2 md:ml-2">
            Berbayar Resmi:
          </span>
          <button
            onClick={() => setTab('nomerin_live')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'nomerin_live'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                : 'border border-cyan-800/70 bg-[#0B1A33] text-cyan-200 hover:bg-slate-800'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            Order Nomerin Berbayar (Live API)
          </button>

          <button
            onClick={() => setTab('customer')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'customer'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Nomor Aktif &amp; OTP ({myOrders.length})
          </button>

          {effectiveIsAdmin && (
            <button
              onClick={() => setTab('admin')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'admin'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Admin GENVAR CONNECT
            </button>
          )}
        </div>
      </div>

      {storeNotice && (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/50 px-4 py-3 text-xs text-emerald-100">
          {storeNotice}
        </div>
      )}

      {/* ==================== TAB 0: NOMERIN RESELLER LIVE API CHECKOUT ==================== */}
      {tab === 'nomerin_live' && (
        <div className="space-y-6">
          {nmNotice && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs ${
                nmNotice.type === 'ok'
                  ? 'border-emerald-700 bg-emerald-950/60 text-emerald-100'
                  : 'border-amber-700 bg-amber-950/60 text-amber-100'
              }`}
            >
              {nmNotice.text}
            </div>
          )}

          {!nmConfigured && (
            <div className="rounded-2xl border border-amber-600/50 bg-amber-950/40 p-5 text-xs text-amber-100 space-y-2">
              <p className="font-bold text-amber-300">
                API Key Nomerin Belum Dikonfigurasi di Server
              </p>
              <p>
                Tambahkan <code>NOMERIN_API_KEY</code> (atau <code>CONNECT_PROVIDER_API_KEY</code>) pada Secrets server untuk memuat katalog layanan, negara, harga penawaran, dan melakukan pemesanan resmi dari Nomerin. Sementara itu Anda tetap bisa memakai tab <strong>+ Buat Nokos Sendiri</strong> atau <strong>Direktori 195 Negara Gratis</strong>.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Step 1 & 2: Live Services & Countries from Nomerin */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold font-display text-white">
                    1. Pilih Layanan &amp; Negara (Live Nomerin)
                  </h3>
                  <p className="text-[11px] text-cyan-300">
                    Data diambil real-time dari Nomerin Reseller API (/v1/services &amp; /v1/countries)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadNomerinServices}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-[11px] text-cyan-300 hover:bg-slate-900 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${nmLoadingServices ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>

              {/* Step 1: Service Select */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200">
                  Layanan Aplikasi ({nmServices.length})
                </label>
                {nmLoadingServices ? (
                  <p className="text-xs text-slate-400 py-2">Memuat daftar layanan Nomerin...</p>
                ) : (
                  <select
                    value={nmSelectedServiceId}
                    onChange={(e) => setNmSelectedServiceId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
                  >
                    {nmServices.length === 0 && <option value={0}>Belum ada layanan termuat</option>}
                    {nmServices.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code}) — {s.countries} Negara Tersedia
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Step 2: Country Search & List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    2. Pilih Negara ({nmCountries.length})
                  </label>
                  <span className="text-[11px] text-slate-400">Kisaran Harga (IDR)</span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={nmCountryQuery}
                    onChange={(e) => setNmCountryQuery(e.target.value)}
                    placeholder="Cari negara (Indonesia, Malaysia, USA, +62)..."
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-8 pr-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1">
                  {nmLoadingCountries ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      Memuat negara tersedia dari Nomerin...
                    </p>
                  ) : nmCountries.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      Pilih layanan untuk menampilkan negara &amp; harga aktif dari Nomerin.
                    </p>
                  ) : (
                    nmCountries
                      .filter((c) => {
                        const q = nmCountryQuery.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          c.name.toLowerCase().includes(q) ||
                          c.code.toLowerCase().includes(q)
                        );
                      })
                      .map((c) => {
                        const active = nmSelectedCountryId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setNmSelectedCountryId(c.id)}
                            className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-cyan-400 bg-blue-950/70'
                                : 'border-slate-800 bg-[#071224] hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="text-xl shrink-0">{c.flagEmoji || '🌐'}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">
                                  {c.name} ({c.code})
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {c.offers} penawaran{' '}
                                  {c.low_stock && (
                                    <span className="text-amber-300 font-semibold">· Stok Menipis</span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-mono-tabular font-bold text-cyan-300 shrink-0">
                              Rp {Number(c.min_price).toLocaleString('id-ID')}
                              {c.max_price > c.min_price
                                ? ` – ${Number(c.max_price).toLocaleString('id-ID')}`
                                : ''}
                            </span>
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            </div>

            {/* Step 3 & 4: Live Offers & Explicit Confirmation Checkout */}
            <div className="lg:col-span-6 rounded-2xl border border-cyan-500/30 bg-[#0B1A33] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
                    Checkout Resmi Nomerin (/v1/offers &amp; /v1/orders)
                  </p>
                  <h3 className="text-lg font-bold font-display text-white">
                    3. Pilih Penawaran &amp; Konfirmasi Pesanan
                  </h3>
                </div>
                {nmSelectedServiceId > 0 && nmSelectedCountryId > 0 && (
                  <button
                    type="button"
                    onClick={() => loadNomerinOffers(nmSelectedServiceId, nmSelectedCountryId)}
                    className="text-xs text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${nmLoadingOffers ? 'animate-spin' : ''}`} />
                    Cek Harga
                  </button>
                )}
              </div>

              {nmLoadingOffers ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Mengambil penawaran harga &amp; tingkat keberhasilan dari Nomerin...
                </p>
              ) : nmOffers.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-6 text-center text-xs text-slate-400">
                  Pilih layanan dan negara di sebelah kiri untuk melihat penawaran harga live dari Nomerin.
                </div>
              ) : (
                <div className="space-y-3">
                  {nmOffers.map((offer, idx) => {
                    const selected =
                      nmSelectedOffer?.price === offer.price &&
                      (nmSelectedOffer?.label || '') === (offer.label || '');
                    const displayLabel = offer.label || `Paket Nomerin #${idx + 1}`;
                    return (
                      <button
                        key={`${displayLabel}-${offer.price}-${idx}`}
                        type="button"
                        onClick={() => setNmSelectedOffer(offer)}
                        className={`w-full rounded-xl border p-4 flex items-center justify-between text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-cyan-400 bg-cyan-950/50'
                            : 'border-slate-800 bg-[#071224] hover:border-slate-600'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">{displayLabel}</span>
                            {offer.low_stock && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                Stok Terbatas
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-emerald-300 font-semibold">
                            {typeof offer.success_rate === 'number'
                              ? `Success Rate: ${offer.success_rate}%`
                              : 'Penawaran Aktif Resmi Nomerin'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-extrabold font-mono-tabular text-cyan-300">
                            Rp {Number(offer.price).toLocaleString('id-ID')}
                          </p>
                          <p className="text-[10px] text-slate-400">Sekali Pakai (OTP)</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {nmSelectedOffer && (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Ringkasan Harga Penawaran:</span>
                    <span className="text-base font-extrabold font-mono-tabular text-white">
                      Rp {Number(nmSelectedOffer.price).toLocaleString('id-ID')}
                      {nmSelectedOffer.label ? ` (${nmSelectedOffer.label})` : ''}
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={nmConfirmChecked}
                      onChange={(e) => setNmConfirmChecked(e.target.checked)}
                      className="mt-0.5 rounded border-slate-600 bg-[#0B1A33]"
                    />
                    <span>
                      Saya mengonfirmasi pesanan nomor virtual melalui API resmi Nomerin sebesar{' '}
                      <strong className="text-white">
                        Rp {Number(nmSelectedOffer.price).toLocaleString('id-ID')}
                      </strong>{' '}
                      (menggunakan saldo reseller terverifikasi).
                    </span>
                  </label>

                  {!isAuthenticated ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={signInWithGoogle}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        Masuk Google untuk Pesan
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('customer')}
                        className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-cyan-300 cursor-pointer"
                      >
                        Login / Daftar Email
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={nmOrdering || !nmConfirmChecked}
                      onClick={handlePlaceNomerinOrder}
                      className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-3 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      {nmOrdering
                        ? 'Membuat Pesanan di Nomerin...'
                        : `Konfirmasi & Pesan Nomor Nomerin (Rp ${Number(
                            nmSelectedOffer.price
                          ).toLocaleString('id-ID')})`}
                    </button>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-[#071224]/70 p-3.5 text-[11px] text-slate-400 leading-relaxed">
                <strong className="text-slate-200">Aturan Resmi Nomerin:</strong> Nomor dan OTP diterima real-time via Webhook &amp; Polling API. Jika OTP belum masuk, pembatalan &amp; refund saldo penuh tersedia minimal <strong>2 menit</strong> setelah nomor keluar.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: DIREKTORI 195 NEGARA & STOK GRATIS ==================== */}
      {tab === 'marketplace' && (
        <div className="space-y-6">
          {/* Primary Service Cards: A. WhatsApp & B. WhatsApp Business */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enabledServices
              .filter((s) => s.slug === 'whatsapp' || s.slug === 'whatsapp_business')
              .map((svc, idx) => {
                const isSelected = activeService?.id === svc.id;
                const isBiz = svc.slug === 'whatsapp_business';
                return (
                  <button
                    key={svc.id}
                    onClick={() => setSelectedServiceId(svc.id)}
                    className={`text-left rounded-2xl p-6 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400 bg-gradient-to-br from-blue-950 via-[#0B1A33] to-cyan-950 shadow-lg shadow-cyan-950/40'
                        : 'border-slate-800 bg-[#0B1A33] hover:border-blue-500/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${
                            isBiz ? 'bg-cyan-600' : 'bg-blue-600'
                          }`}
                        >
                          {isBiz ? (
                            <Building2 className="w-6 h-6" />
                          ) : (
                            <MessageSquare className="w-6 h-6" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-[11px] font-mono-tabular uppercase text-cyan-300">
                              {idx === 0 ? 'LAYANAN UTAMA A' : 'LAYANAN UTAMA B'}
                            </p>
                            <span className="rounded-md bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              GRATIS · Rp 0
                            </span>
                          </div>
                          <h2 className="text-xl font-extrabold font-display text-white">
                            {svc.name}
                          </h2>
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                      {svc.description}
                    </p>
                    <p className="text-[11px] text-cyan-300/90 mt-2">
                      {svc.compatibilityNotice}
                    </p>
                  </button>
                );
              })}
          </div>

          {/* All Enabled Platform Services */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Layanan Utama Gratis ({curatedFreeServices.length}) — 100% Gratis · {enabledServices.length} Total Tersinkron
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setTab('nomerin_live')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60 cursor-pointer"
                >
                  <Server className="w-3.5 h-3.5" />
                  Order Nomerin ({enabledServices.length} Layanan)
                </button>
                <button
                  onClick={openCreateNokosForActiveCountry}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Buat Nokos Sendiri
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {curatedFreeServices.map((svc) => (
                <button
                  key={svc.id}
                  onClick={() => setSelectedServiceId(svc.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    activeService?.id === svc.id
                      ? 'bg-cyan-500 text-[#071224]'
                      : 'border border-slate-700 bg-[#071224] text-slate-200 hover:border-cyan-500/60'
                  }`}
                >
                  {svc.name} · Gratis
                </button>
              ))}
            </div>
          </div>

          {/* Country Directory (195 Countries) + Free Claim / Create Custom */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold font-display text-white">
                  1. Pilih dari {countries.length || 195} Negara Dunia
                </h3>
                <span className="text-xs font-mono-tabular text-emerald-300 font-semibold">
                  {filteredCountries.length} Negara · Rp 0
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Cari nama negara, kode (+62, +1, +81), atau ISO..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-9 pr-3 py-2 text-xs text-white"
                />
              </div>

              {loadingCatalog ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Memuat 195 negara dunia...
                </p>
              ) : (
                <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
                  {filteredCountries.map((c) => {
                    const active = activeCountry?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCountryId(c.id)}
                        className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-cyan-400 bg-blue-950/70'
                            : 'border-slate-800 bg-[#071224] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl shrink-0">{c.flagEmoji}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {language === 'id' ? c.nameId : c.nameEn}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-cyan-300">
                              {c.dialCode} · <span className="text-emerald-400 font-bold">GRATIS (Rp 0)</span>
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                          Stok: {c.availableCount || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Panel: Selected Country Free Activation & Custom Nokos CTA */}
            <div className="lg:col-span-7 space-y-5">
              {activeCountry && activeService && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{activeCountry.flagEmoji}</span>
                      <div>
                        <p className="text-xs text-cyan-300 font-semibold">
                          {activeService.name} · Kode Negara {activeCountry.dialCode} ({activeCountry.isoCode})
                        </p>
                        <h3 className="text-xl font-bold font-display text-white">
                          {language === 'id' ? activeCountry.nameId : activeCountry.nameEn}
                        </h3>
                      </div>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-slate-400">Biaya Layanan</p>
                      <p className="text-lg font-extrabold font-mono-tabular text-emerald-400">
                        GRATIS · Rp 0
                      </p>
                    </div>
                  </div>

                  {/* Free Mode Selection (No Payment Wall) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1.5">
                        2. Mode Penggunaan Nomor (Gratis)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setOrderType('purchase')}
                          className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                            orderType === 'purchase'
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-700 bg-[#071224] text-slate-300'
                          }`}
                        >
                          Milik Permanen
                        </button>
                        <button
                          onClick={() => setOrderType('rental')}
                          className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                            orderType === 'rental'
                              ? 'bg-cyan-600 text-white'
                              : 'border border-slate-700 bg-[#071224] text-slate-300'
                          }`}
                        >
                          Sesi Berjangka
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1.5">
                        {orderType === 'rental' ? 'Durasi Sesi (Gratis)' : 'Akses & OTP Otomatis'}
                      </label>
                      {orderType === 'rental' ? (
                        <select
                          value={rentalDays}
                          onChange={(e) => setRentalDays(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
                        >
                          {activeService.supportedDurationsDays
                            .split(',')
                            .map((d) => Number(d.trim()))
                            .filter((d) => d > 0)
                            .map((d) => (
                              <option key={d} value={d}>
                                {d} Hari — GRATIS (Rp 0)
                              </option>
                            ))}
                        </select>
                      ) : (
                        <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between">
                          <span>Langsung Aktif (Tanpa Bayar)</span>
                          <span className="font-bold">Rp 0</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Available Pool Inventory OR Direct + Buat Nokos Sendiri */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        3. Nomor Tersedia ({availableInventory.length}) atau Buat Nokos Sendiri
                      </h4>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={loadStockForSelection}
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Periksa Stok
                        </button>
                        <button
                          onClick={openCreateNokosForActiveCountry}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Buat Nokos Sendiri
                        </button>
                      </div>
                    </div>

                    {loadingStock ? (
                      <p className="text-xs text-slate-400 py-4">Memeriksa stok server...</p>
                    ) : availableInventory.length === 0 ? (
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-5 text-center space-y-3">
                        <p className="text-sm font-semibold text-white">
                          Belum Ada Stok Pool Otomatis untuk {activeCountry.nameId} ({activeCountry.dialCode})
                        </p>
                        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                          Anda bisa langsung membuat nomor virtual/nokos Anda sendiri untuk negara <strong>{activeCountry.nameId}</strong> secara GRATIS (total stok admin saat ini: {totalAvailableStock}).
                        </p>
                        <button
                          onClick={openCreateNokosForActiveCountry}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-xs font-bold text-[#071224] hover:opacity-95 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          + Buat Nokos {activeCountry.nameId} Sekarang (Gratis)
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {availableInventory.map((inv) => (
                          <div
                            key={inv.id}
                            className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-lg font-bold font-mono-tabular text-white">
                                {inv.fullNumber}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Sumber:{' '}
                                <span className="text-cyan-300">
                                  {inv.sourceType === 'sandbox_test'
                                    ? 'Sandbox Test Pool'
                                    : inv.sourceType === 'admin_verified'
                                    ? 'Admin Verified Pool'
                                    : 'Provider Sync'}
                                </span>{' '}
                                · Aktivasi instan tanpa biaya
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <p className="text-sm font-bold font-mono-tabular text-emerald-400">
                                  GRATIS · Rp 0
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {orderType === 'rental' ? `${rentalDays} hari` : 'Aktif Langsung'}
                                </p>
                              </div>
                              <button
                                disabled={checkoutBusy}
                                onClick={() => handleClaimFreeNumber(inv)}
                                className="rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 text-xs font-bold text-[#071224] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                              >
                                {checkoutBusy ? 'Mengaktifkan...' : 'Aktifkan Gratis'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Compatibility & Anti-Abuse Notice */}
                  <div className="rounded-xl border border-slate-800 bg-[#071224]/70 p-3.5 text-[11px] text-slate-400 leading-relaxed">
                    <strong className="text-slate-200">Ketentuan Penggunaan Sah:</strong>{' '}
                    {settings?.whatsappDisclaimer ||
                      'Kompatibilitas WhatsApp dan WhatsApp Business bergantung pada penyedia nomor resmi / SIM Anda serta kebijakan Meta/WhatsApp. Dilarang digunakan untuk mencegat OTP orang lain atau mengambil alih akun pihak lain.'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: + BUAT NOKOS SENDIRI & KODE OTP OTOMATIS ==================== */}
      {tab === 'custom_nokos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Builder Form */}
          <form
            onSubmit={handleCreateCustomNokos}
            className="lg:col-span-5 rounded-2xl border border-cyan-500/30 bg-[#0B1A33] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-display text-white">
                    + Buat Nokos Sendiri
                  </h3>
                  <p className="text-[11px] text-emerald-300 font-semibold">
                    100% GRATIS (Rp 0) · 195 Negara Dunia
                  </p>
                </div>
              </div>
            </div>

            {!isAuthenticated && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-950/40 p-3.5 text-xs text-amber-100 space-y-2.5">
                <p>
                  Masuk akun gratis dulu (1 klik) agar Nokos & Kode OTP Anda langsung tersimpan dan muncul otomatis.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Masuk 1-Klik Google
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('customer')}
                    className="rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-[#071224] cursor-pointer"
                  >
                    Login / Daftar Email
                  </button>
                </div>
              </div>
            )}

            {/* Country Search & Select (All 195 Countries) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-200">
                1. Pilih Negara ({countries.length || 195} Negara)
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={customCountrySearch}
                  onChange={(e) => setCustomCountrySearch(e.target.value)}
                  placeholder="Filter negara (contoh: Indonesia, +62, Jepang, +1)..."
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] pl-8 pr-3 py-2 text-xs text-white"
                />
              </div>
              <select
                value={customCountryId}
                onChange={(e) => {
                  setDigitsEditedManually(false);
                  setCustomCountryId(Number(e.target.value));
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
              >
                {filteredCustomCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flagEmoji} {language === 'id' ? c.nameId : c.nameEn} ({c.dialCode}) — GRATIS
                  </option>
                ))}
              </select>
            </div>

            {/* Target App Service */}
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                2. Layanan Aplikasi Tujuan
              </label>
              <select
                value={customServiceId}
                onChange={(e) => setCustomServiceId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs text-white"
              >
                <optgroup label="Layanan Utama (Rp 0 Gratis)">
                  {curatedFreeServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Rp 0 Gratis)
                    </option>
                  ))}
                </optgroup>
                {enabledServices.some((s) => s.category === 'Nomerin Live Service') && (
                  <optgroup label="Layanan Nomerin Tersinkron">
                    {enabledServices
                      .filter((s) => s.category === 'Nomerin Live Service')
                      .slice(0, 80)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (Rp 0 Gratis)
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </div>

            {/* Source Type */}
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                3. Mode Pembuatan Nokos & OTP
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setCustomMode('custom_pattern')}
                  className={`text-left rounded-xl border p-3 text-xs transition-colors cursor-pointer ${
                    customMode === 'custom_pattern'
                      ? 'border-cyan-400 bg-cyan-950/50 text-white'
                      : 'border-slate-800 bg-[#071224] text-slate-300'
                  }`}
                >
                  <p className="font-bold">Buat Cepat + Kode Uji Webhook Langsung Muncul</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Nomor otomatis disusun & kode uji Sandbox langsung muncul di layar untuk pengujian cepat.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomMode('byo_sim_voip')}
                  className={`text-left rounded-xl border p-3 text-xs transition-colors cursor-pointer ${
                    customMode === 'byo_sim_voip'
                      ? 'border-cyan-400 bg-cyan-950/50 text-white'
                      : 'border-slate-800 bg-[#071224] text-slate-300'
                  }`}
                >
                  <p className="font-bold">Nomor SIM / VoIP Pribadi (OTP WhatsApp Nyata)</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Masukkan nomor SIM Anda & terima SMS OTP nyata otomatis via Webhook SMS Forwarder.
                  </p>
                </button>
              </div>
              {customMode === 'custom_pattern' && (
                <label className="mt-2 flex items-center gap-2 text-[11px] text-emerald-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoTriggerSandboxTest}
                    onChange={(e) => setAutoTriggerSandboxTest(e.target.checked)}
                    className="rounded border-slate-600 bg-[#071224]"
                  />
                  Langsung tampilkan kode uji Sandbox Webhook saat nomor dibuat
                </label>
              )}
            </div>

            {/* Digits Input + Format Helper */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-200">
                  4. Digit Nomor Nasional (Terisi Otomatis / Edit Bebas)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDigitsEditedManually(false);
                    setCustomNationalDigits(
                      buildFormattedNationalDigits(customCountry?.dialCode || '+62')
                    );
                  }}
                  className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  Acak Digit Baru
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2.5 text-xs font-mono-tabular text-cyan-300 font-bold shrink-0">
                  {customCountry?.dialCode || '+62'}
                </span>
                <input
                  required
                  value={customNationalDigits}
                  onChange={(e) => {
                    setDigitsEditedManually(true);
                    setCustomNationalDigits(e.target.value.replace(/[^0-9]/g, '').slice(0, 15));
                  }}
                  placeholder="Contoh: 81234567890"
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2.5 text-sm text-white font-mono-tabular"
                />
              </div>
              <p className="text-[11px] text-slate-400 font-mono-tabular">
                Nomor Lengkap:{' '}
                <span className="text-white font-bold">
                  {customCountry?.dialCode || '+62'}
                  {customNationalDigits || '•••••••••'}
                </span>
              </p>
            </div>

            {nokosNotice && (
              <div className="rounded-xl border border-emerald-700 bg-emerald-950/60 px-3 py-2.5 text-xs text-emerald-100">
                {nokosNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingNokos}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-xs font-extrabold text-[#071224] hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {creatingNokos ? 'Memproses...' : '+ Buat Nokos & Munculkan Kode Sekarang (Gratis)'}
            </button>
          </form>

          {/* Live Auto-OTP Feed & Webhook Setup Panel */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Radio
                    className={`w-4 h-4 ${
                      autoOtpPolling ? 'text-emerald-400 animate-pulse' : 'text-slate-400'
                    }`}
                  />
                  <h3 className="text-base font-bold font-display text-white">
                    Kode OTP Otomatis (Muncul Instan)
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAutoOtpPolling((v) => !v)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                      autoOtpPolling
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-700 bg-[#071224] text-slate-300'
                    }`}
                  >
                    {autoOtpPolling ? 'Auto-OTP: AKTIF (2.5s)' : 'Auto-OTP: Jeda'}
                  </button>
                  {isAuthenticated && (
                    <button
                      onClick={loadCustomerDashboard}
                      className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-[11px] text-cyan-300 hover:bg-slate-900 cursor-pointer"
                    >
                      Refresh
                    </button>
                  )}
                </div>
              </div>

              {!isAuthenticated ? (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-5 text-center space-y-3">
                  <p className="text-xs text-slate-300">
                    Masuk ke akun GENVAR CONNECT Anda untuk melihat Nokos aktif dan Kode OTP Otomatis secara instan.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      onClick={signInWithGoogle}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      Masuk 1-Klik Google
                    </button>
                    <button
                      onClick={() => setTab('customer')}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-[#071224] cursor-pointer"
                    >
                      Masuk / Daftar Email
                    </button>
                  </div>
                </div>
              ) : myOrders.filter((o) => o.orderStatus === 'active').length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#071224] p-5 text-center text-xs text-slate-400">
                  Belum ada Nokos aktif. Langsung klik tombol hijau <strong>&quot;+ Buat Nokos &amp; Munculkan Kode Sekarang&quot;</strong> di sebelah kiri!
                </div>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {myOrders
                    .filter((o) => o.orderStatus === 'active')
                    .map((o) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-mono-tabular text-cyan-300">
                              {o.referenceCode} · {o.countryName} ({o.dialCode}) · {o.serviceName}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-lg font-bold font-mono-tabular text-white">
                                {o.fullNumber}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleCopyText(`num-${o.id}`, o.fullNumber)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-cyan-300 hover:bg-slate-800 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                {copiedKey === `num-${o.id}` ? 'Tersalin' : 'Salin Nomor'}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {o.lastActivationCode ? (
                              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/70 bg-emerald-950/70 px-3.5 py-2">
                                <div>
                                  <p className="text-[10px] text-emerald-300 uppercase font-bold">
                                    KODE OTP AKTIF
                                  </p>
                                  <p className="text-lg font-extrabold font-mono-tabular text-white tracking-widest">
                                    {o.lastActivationCode}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyText(`otp-${o.id}`, o.lastActivationCode)
                                  }
                                  className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-extrabold text-[#071224] cursor-pointer"
                                >
                                  {copiedKey === `otp-${o.id}` ? 'Disalin!' : 'Salin Kode'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={testingOrderId === o.id}
                                onClick={() => handleSandboxTestWebhookOtp(o)}
                                className="rounded-xl bg-cyan-500/20 border border-cyan-400/50 px-3 py-2 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 cursor-pointer"
                              >
                                {testingOrderId === o.id
                                  ? 'Memproses...'
                                  : 'Uji Munculkan Kode (Sandbox)'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Quick Paste SMS Text -> Auto Extract OTP */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800/80">
                          <input
                            value={smsPasteMap[o.id] || ''}
                            onChange={(e) =>
                              setSmsPasteMap((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            placeholder="Tempel isi SMS masuk di sini untuk ekstrak OTP otomatis (contoh: Kode WhatsApp 482-910)..."
                            className="flex-1 rounded-lg border border-slate-800 bg-[#0B1A33] px-3 py-1.5 text-[11px] text-white"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={testingOrderId === o.id || !(smsPasteMap[o.id] || '').trim()}
                              onClick={() => handleExtractPastedSms(o)}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40 cursor-pointer"
                            >
                              Ekstrak Kode
                            </button>
                            <button
                              type="button"
                              disabled={testingOrderId === o.id}
                              onClick={() => handleSandboxTestWebhookOtp(o)}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                              title="Tes pipeline Webhook OTP Sandbox"
                            >
                              Tes Sandbox
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Real Inbound SMS Webhook Setup Guide */}
            {isAuthenticated && otpWebhookInfo && (
              <div className="rounded-2xl border border-cyan-500/30 bg-[#0B1A33] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Webhook className="w-4 h-4 text-cyan-400" />
                  <h4 className="text-sm font-bold text-white">
                    Hubungkan Webhook OTP Otomatis (SMS Forwarder / Gateway VoIP)
                  </h4>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Kirim POST JSON dari aplikasi <strong>SMS Forwarder</strong> di HP Anda atau webhook penyedia VoIP resmi (Twilio / Vonage / Telnyx) ke endpoint pribadi ini — sistem akan otomatis mengekstrak kode OTP 4–8 digit dan menampilkannya di atas:
                </p>

                <div className="space-y-2 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 uppercase">Webhook URL</p>
                      <p className="font-mono-tabular text-cyan-300 truncate">
                        {otpWebhookInfo.webhookUrl}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText('wh-url', otpWebhookInfo.webhookUrl)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-white shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'wh-url' ? 'Disalin' : 'Salin'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 uppercase">Token Pribadi Anda</p>
                      <p className="font-mono-tabular text-emerald-300 truncate">
                        {otpWebhookInfo.webhookToken}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText('wh-tok', otpWebhookInfo.webhookToken)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-white shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'wh-tok' ? 'Disalin' : 'Salin'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-[10px] text-slate-400 uppercase">Format JSON Body</p>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            'wh-json',
                            JSON.stringify(otpWebhookInfo.samplePayload, null, 2)
                          )
                        }
                        className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        {copiedKey === 'wh-json' ? 'Disalin!' : 'Salin JSON'}
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono-tabular text-slate-200 overflow-x-auto">
                      {JSON.stringify(otpWebhookInfo.samplePayload, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: CUSTOMER AUTH & DASHBOARD ==================== */}
      {tab === 'customer' && (
        <div className="space-y-6">
          {!isAuthenticated ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCustomerAuthSubmit}
                className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold font-display text-white">
                    {authMode === 'register'
                      ? 'Daftar Akun Gratis GENVAR CONNECT'
                      : authMode === 'forgot'
                      ? 'Lupa Kata Sandi'
                      : authMode === 'reset'
                      ? 'Atur Ulang Kata Sandi'
                      : 'Masuk Akun GENVAR CONNECT'}
                  </h3>
                  <div className="flex gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                        authMode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                        authMode === 'register' ? 'bg-cyan-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Daftar
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('forgot')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                        authMode === 'forgot' || authMode === 'reset'
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400'
                      }`}
                    >
                      Lupa Sandi
                    </button>
                  </div>
                </div>

                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Nama Lengkap</label>
                    <input
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Nama lengkap atau perusahaan..."
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Email *</label>
                  <input
                    required
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                  />
                </div>

                {authMode === 'reset' && (
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Token Reset</label>
                    <input
                      required
                      value={resetTokenInput}
                      onChange={(e) => setResetTokenInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white font-mono-tabular"
                    />
                  </div>
                )}

                {authMode !== 'forgot' && (
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      {authMode === 'reset'
                        ? 'Kata Sandi Baru (min. 8 karakter)'
                        : 'Kata Sandi (min. 8 karakter)'}
                    </label>
                    <input
                      required
                      type="password"
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-sm text-white"
                    />
                  </div>
                )}

                {authMessage && (
                  <p className="text-xs text-cyan-200 bg-cyan-950/60 border border-cyan-800 rounded-lg px-3 py-2 break-all">
                    {authMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  {authMode === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  {authBusy
                    ? 'Memproses...'
                    : authMode === 'register'
                    ? 'Buat Akun Gratis'
                    : authMode === 'forgot'
                    ? 'Kirim Permintaan Reset'
                    : authMode === 'reset'
                    ? 'Simpan Kata Sandi Baru'
                    : 'Masuk Akun'}
                </button>
              </form>

              <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <h3 className="text-base font-bold font-display text-white">
                    Atau Masuk dengan Akun Google PT GENVAR WORLD
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Gunakan Google Sign-In untuk langsung memakai + Buat Nokos Sendiri, Direktori 195 Negara, dan Kode OTP Otomatis secara 100% gratis.
                  </p>
                  <button
                    onClick={signInWithGoogle}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Masuk dengan Google
                  </button>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-1.5 text-xs text-slate-300">
                  <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Privasi Akun & Token Webhook Pribadi
                  </p>
                  <p>
                    Setiap pengguna memiliki token Webhook OTP pribadi. Nomor dan kode aktivasi Anda hanya tampil pada akun Anda sendiri.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Customer Profile Summary */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-emerald-400 font-semibold">
                    AKUN AKTIF GRATIS (RP 0) · {effectiveUser?.email}
                  </p>
                  <h3 className="text-lg font-bold font-display text-white">
                    {effectiveUser?.displayName}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setTab('custom_nokos')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 text-xs font-bold text-[#071224] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Buat Nokos Sendiri
                  </button>
                  <button
                    onClick={() => setAutoOtpPolling((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                      autoOtpPolling
                        ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                        : 'border border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {autoOtpPolling ? 'Auto-OTP 2.5s Aktif' : 'Auto-OTP Dijeda'}
                  </button>
                  {connectUser && (
                    <button
                      onClick={handleConnectLogout}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Keluar Connect
                    </button>
                  )}
                </div>
              </div>

              {/* Orders & Auto-OTP History */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold font-display text-white">
                      Daftar Nokos, Nomor Aktif &amp; Kode OTP ({myOrders.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[
                        { id: 'all', label: `Semua (${myOrders.length})` },
                        {
                          id: 'free',
                          label: `Gratis Seumur Hidup (${myOrders.filter((o) => o.amountIdr === 0).length})`,
                        },
                        {
                          id: 'paid',
                          label: `Berbayar Nomerin (${myOrders.filter((o) => o.amountIdr > 0).length})`,
                        },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setCustomerOrderFilter(f.id as 'all' | 'free' | 'paid')}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            customerOrderFilter === f.id
                              ? 'bg-cyan-500 text-[#071224]'
                              : 'border border-slate-800 bg-[#071224] text-slate-300'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={loadCustomerDashboard}
                    className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Muat Ulang
                  </button>
                </div>

                {myOrders.filter((o) =>
                  customerOrderFilter === 'free'
                    ? o.amountIdr === 0
                    : customerOrderFilter === 'paid'
                    ? o.amountIdr > 0
                    : true
                ).length === 0 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    Belum ada nomor pada kategori ini. Pilih tab &quot;Direktori 195 Negara (Gratis)&quot;, &quot;+ Buat Nokos Sendiri&quot;, atau &quot;Order Nomerin Berbayar&quot;.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myOrders
                      .filter((o) =>
                        customerOrderFilter === 'free'
                          ? o.amountIdr === 0
                          : customerOrderFilter === 'paid'
                          ? o.amountIdr > 0
                          : true
                      )
                      .map((o) => {
                      const st = ORDER_STATUS_LABELS[o.orderStatus] || {
                        id: o.orderStatus,
                        en: o.orderStatus,
                        color: 'text-slate-300',
                      };
                      const payStatus = o.payment?.paymentStatus || '';
                      return (
                        <div
                          key={o.id}
                          className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3"
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    o.amountIdr > 0
                                      ? 'bg-blue-500/20 text-cyan-300 border border-cyan-500/40'
                                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  }`}
                                >
                                  {o.amountIdr > 0 ? 'Berbayar Nomerin' : 'Gratis Seumur Hidup'}
                                </span>
                                <p className="text-[11px] font-mono-tabular text-cyan-300">
                                  {o.referenceCode} · {o.countryName} ({o.dialCode})
                                </p>
                              </div>
                              <p className="text-lg font-bold font-mono-tabular text-white mt-0.5">
                                {o.fullNumber}{' '}
                                <span className="text-xs font-sans font-semibold text-blue-300">
                                  ({o.serviceName})
                                </span>
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              {o.lastActivationCode && (
                                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-950/60 px-3 py-1.5">
                                  <span className="text-xs text-emerald-300 font-semibold">
                                    OTP:
                                  </span>
                                  <span className="text-base font-extrabold font-mono-tabular text-white tracking-wider">
                                    {o.lastActivationCode}
                                  </span>
                                  <button
                                    onClick={() =>
                                      handleCopyText(`cust-otp-${o.id}`, o.lastActivationCode)
                                    }
                                    className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                                  >
                                    {copiedKey === `cust-otp-${o.id}` ? 'OK' : 'Salin'}
                                  </button>
                                </div>
                              )}
                              <div className="text-left md:text-right">
                                <p className="text-sm font-bold font-mono-tabular text-emerald-400">
                                  {o.amountIdr > 0
                                    ? `Rp ${o.amountIdr.toLocaleString('id-ID')}`
                                    : 'GRATIS · Rp 0'}
                                </p>
                                <p className={`text-xs font-semibold ${st.color}`}>
                                  {language === 'id' ? st.id : st.en}
                                </p>
                                {o.amountIdr > 0 && payStatus && (
                                  <p className="text-[10px] font-semibold text-slate-400">
                                    Pembayaran:{' '}
                                    {payStatus === 'paid_verified'
                                      ? 'Terkonfirmasi Selesai'
                                      : payStatus === 'refunded'
                                      ? 'Refunded ke Saldo'
                                      : payStatus === 'failed'
                                      ? 'Gagal'
                                      : 'Ditahan / Menunggu OTP'}
                                  </p>
                                )}
                                {o.providerOrderId && (
                                  <p className="text-[10px] font-mono-tabular text-slate-400">
                                    Nomerin #{o.providerOrderId}
                                    {o.offerLabel ? ` · ${o.offerLabel}` : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {o.otpCodesJson && o.otpCodesJson.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="text-slate-400">Semua OTP Diterima:</span>
                              {o.otpCodesJson.map((code, idx) => (
                                <span
                                  key={`${o.id}-otp-${idx}`}
                                  className="rounded bg-emerald-950 border border-emerald-700/60 px-2 py-0.5 font-mono-tabular font-bold text-emerald-300"
                                >
                                  {code}
                                </span>
                              ))}
                            </div>
                          )}

                          {o.failureReason && (
                            <p className="text-xs text-red-300 bg-red-950/40 border border-red-800/50 rounded-lg px-3 py-1.5">
                              Keterangan Provider: {o.failureReason}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
                            <div className="text-slate-400 space-y-0.5">
                              <div>
                                Status OTP:{' '}
                                <span
                                  className={
                                    o.activationCodeStatus === 'otp_received'
                                      ? 'text-emerald-400 font-semibold'
                                      : o.activationCodeStatus === 'refunded'
                                      ? 'text-purple-300 font-semibold'
                                      : o.activationCodeStatus === 'failed'
                                      ? 'text-red-400 font-semibold'
                                      : 'text-amber-300'
                                  }
                                >
                                  {o.activationCodeStatus === 'otp_received'
                                    ? 'OTP Diterima Otomatis'
                                    : o.activationCodeStatus === 'refunded'
                                    ? 'Dibatalkan & Refunded'
                                    : o.activationCodeStatus === 'failed'
                                    ? 'Gagal oleh Provider'
                                    : o.providerCode === 'nomerin'
                                    ? 'Menunggu SMS OTP dari Nomerin'
                                    : 'Siap Menerima SMS Webhook / API'}
                                </span>
                              </div>
                              {o.providerCode === 'nomerin' &&
                                o.cancelAvailableAt &&
                                o.orderStatus === 'waiting_otp' && (
                                  <p className="text-[11px] text-slate-400">
                                    Pembatalan &amp; refund tersedia mulai:{' '}
                                    <span className="font-mono-tabular text-cyan-300">
                                      {new Date(o.cancelAvailableAt).toLocaleTimeString('id-ID')}
                                    </span>
                                  </p>
                                )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {['active', 'processing', 'waiting_otp'].includes(o.orderStatus) && (
                                <>
                                  <button
                                    onClick={() => handleCheckActivationCode(o.id)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    {o.providerCode === 'nomerin'
                                      ? 'Sinkron Status & OTP Nomerin'
                                      : 'Periksa OTP Otomatis'}
                                  </button>
                                  <button
                                    onClick={() => handleCancelOrder(o.id)}
                                    className="rounded-lg border border-red-800/70 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/60 cursor-pointer"
                                  >
                                    {o.providerCode === 'nomerin'
                                      ? 'Batalkan & Refund Nomerin'
                                      : 'Lepas Nomor'}
                                  </button>
                                </>
                              )}
                              {o.orderStatus === 'awaiting_payment' && (
                                <button
                                  onClick={() => handleCancelOrder(o.id)}
                                  className="rounded-lg border border-red-800/70 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/60 cursor-pointer"
                                >
                                  Batalkan
                                </button>
                              )}
                            </div>
                          </div>

                          {codeCheckMsg[o.id] && (
                            <p className="text-xs text-cyan-200 bg-cyan-950/50 border border-cyan-800/60 rounded-lg px-3 py-2">
                              {codeCheckMsg[o.id]}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Customer Notifications & Help */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-cyan-400" />
                    Log Aktivitas & OTP Masuk ({myNotifications.length})
                  </h4>
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {myNotifications.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs"
                      >
                        <p className="font-semibold text-white">{n.title}</p>
                        <p className="text-slate-400 mt-0.5">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-blue-400" />
                    Pusat Bantuan & Kebijakan Penggunaan Sah
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Dukungan resmi: <span className="text-cyan-300">{settings?.supportEmail}</span>
                    <br />
                    GENVAR CONNECT menyediakan seluruh fitur 195 negara, + Buat Nokos Sendiri, dan Webhook OTP Otomatis 100% gratis (Rp 0). Dilarang menyalahgunakan platform untuk penyadapan OTP pihak lain.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: ADMIN DASHBOARD ==================== */}
      {tab === 'admin' && effectiveIsAdmin && adminOverview && (
        <div className="space-y-6">
          {adminMsg && (
            <div className="rounded-xl border border-cyan-700 bg-cyan-950/60 px-4 py-3 text-xs text-cyan-100">
              {adminMsg}
            </div>
          )}

          {/* Admin KPI Stats: Separated Free vs Paid & Payment Confirmation */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {[
              { label: 'Pelanggan', val: adminOverview.stats.customers },
              {
                label: 'Order Gratis (Rp 0)',
                val: adminOverview.stats.freeOrdersCount ?? adminOverview.orders.filter((o) => o.amountIdr === 0).length,
              },
              {
                label: 'Order Berbayar Nomerin',
                val: adminOverview.stats.paidOrdersCount ?? adminOverview.orders.filter((o) => o.amountIdr > 0).length,
              },
              {
                label: 'Terkonfirmasi Selesai',
                val: `Rp ${(adminOverview.stats.verifiedRevenueIdr || 0).toLocaleString('id-ID')}`,
              },
              {
                label: 'Menunggu Konfirmasi',
                val: `Rp ${(adminOverview.stats.pendingConfirmationIdr || 0).toLocaleString('id-ID')}`,
              },
              {
                label: 'Total Refund',
                val: `Rp ${(adminOverview.stats.refundedTotalIdr || 0).toLocaleString('id-ID')}`,
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4"
              >
                <p className="text-[11px] text-slate-400">{s.label}</p>
                <p className="text-lg font-bold font-mono-tabular text-white mt-1">
                  {s.val}
                </p>
              </div>
            ))}
          </div>

          {/* Add Verified Number Inventory + Provider API Integration */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleAddInventory}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-white">
                Kelola Stok Nomor Gratis (Terverifikasi / Sandbox)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newInvCountryId}
                  onChange={(e) => setNewInvCountryId(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {adminOverview.countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.flagEmoji} {c.nameId} ({c.dialCode})
                    </option>
                  ))}
                </select>
                <select
                  value={newInvServiceId}
                  onChange={(e) => setNewInvServiceId(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {adminOverview.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={newInvNumber}
                  onChange={(e) => setNewInvNumber(e.target.value)}
                  placeholder="Digit nomor (tanpa kode)"
                  className="col-span-2 rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
                />
                <div className="rounded-lg border border-emerald-700/50 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300 font-bold flex items-center justify-center">
                  Rp 0 (Gratis)
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <select
                  value={newInvSourceType}
                  onChange={(e) =>
                    setNewInvSourceType(
                      e.target.value as 'admin_verified' | 'sandbox_test'
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="admin_verified">Stok Pool Resmi Terverifikasi</option>
                  <option value="sandbox_test">Sandbox Test Pool (QA Only)</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 cursor-pointer"
                >
                  + Tambah Stok Gratis
                </button>
              </div>
            </form>

            {/* Provider API Configuration & Live Nomerin Balance */}
            {adminOverview.providers.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-cyan-400" />
                    Nomerin Reseller REST API ({p.code})
                  </h3>
                  <span
                    className={`text-xs font-semibold uppercase ${
                      nmAdminStatus?.balance ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {nmAdminStatus?.balance
                      ? 'TERHUBUNG'
                      : p.hasServerKey
                      ? 'KEY TERDETEKSI'
                      : p.connectionStatus}
                  </span>
                </div>

                {/* Live Balance Box */}
                <div className="rounded-xl border border-cyan-500/30 bg-[#071224] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">
                      Saldo Akun Nomerin Live (GET /v1/balance)
                    </p>
                    <p className="text-lg font-extrabold font-mono-tabular text-emerald-400 mt-0.5">
                      {nmAdminStatus?.balance
                        ? `${nmAdminStatus.balance.currency} ${Number(
                            nmAdminStatus.balance.balance
                          ).toLocaleString('id-ID')}`
                        : p.providerBalanceIdr
                        ? `${p.providerCurrency || 'IDR'} ${Number(
                            p.providerBalanceIdr
                          ).toLocaleString('id-ID')}`
                        : 'Belum terbaca'}
                    </p>
                    {nmAdminStatus?.balanceError && (
                      <p className="text-[11px] text-amber-300 mt-0.5">
                        {nmAdminStatus.balanceError}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-[11px] text-slate-300">
                    <p>Layanan Live: {nmAdminStatus?.servicesCount ?? 0}</p>
                    <p className="text-[10px] text-slate-400 font-mono-tabular">
                      {nmAdminStatus?.baseUrl || 'https://api.nomerin.id'}
                    </p>
                  </div>
                </div>

                <input
                  value={providerBaseUrl}
                  onChange={(e) => setProviderBaseUrl(e.target.value)}
                  placeholder="https://api.nomerin.id"
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  value={providerEnvVar}
                  onChange={(e) => setProviderEnvVar(e.target.value)}
                  placeholder="Nama Env Var Backend (NOMERIN_API_KEY / CONNECT_PROVIDER_API_KEY)"
                  className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white font-mono-tabular"
                />
                {p.lastError && (
                  <p className="text-[11px] text-amber-300">{p.lastError}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    API Key disimpan aman di server Secrets, tidak di browser.
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={nmSyncingCatalog}
                      onClick={handleSyncNomerinCatalog}
                      className="rounded-xl border border-cyan-500/50 bg-cyan-950/60 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60 disabled:opacity-50 cursor-pointer"
                    >
                      {nmSyncingCatalog ? 'Menyinkronkan...' : 'Sinkron Katalog ke DB'}
                    </button>
                    <button
                      onClick={() => handleSyncProvider(p.id)}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                    >
                      Uji &amp; Cek Saldo API
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Official Nomerin Webhook Integration & Log Console */}
          <div className="rounded-2xl border border-cyan-500/40 bg-[#0B1A33] p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Webhook className="w-5 h-5 text-cyan-400" />
                  <h3 className="text-base font-bold font-display text-white">
                    Integrasi Resmi Webhook Nomerin (HMAC-SHA256)
                  </h3>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      nomerinLogsData?.hasWebhookSecret
                        ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {nomerinLogsData?.hasWebhookSecret
                      ? 'NOMERIN_WEBHOOK_SECRET AKTIF'
                      : 'SECRET BELUM DIATUR'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Menerima event resmi <code>order.number</code>, <code>order.otp</code>,{' '}
                  <code>order.refunded</code>, <code>order.failed</code>, dan{' '}
                  <code>webhook.test</code> dengan verifikasi header{' '}
                  <code>X-Nomerin-Signature</code> &amp; pencegahan duplikat otomatis.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={loadAdminOverview}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#071224] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Muat Ulang Log
                </button>
                <button
                  type="button"
                  disabled={nomerinTesting}
                  onClick={handleTestNomerinConnection}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  {nomerinTesting ? 'Menguji Koneksi...' : 'Uji Koneksi Webhook Nomerin'}
                </button>
              </div>
            </div>

            {/* HTTPS Endpoint Copy Box */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">
                      URL Endpoint Webhook Nomerin (/webhook/nomerin &amp; /api/connect/webhook/nomerin)
                    </p>
                    <p className="text-xs sm:text-sm font-mono-tabular text-cyan-300 truncate mt-0.5">
                      {nomerinLogsData?.webhookUrl ||
                        (typeof window !== 'undefined'
                          ? `${window.location.origin}/webhook/nomerin`
                          : '/webhook/nomerin')}
                    </p>
                    {nomerinLogsData?.webhookAliasUrl && (
                      <p className="text-[10px] font-mono-tabular text-slate-400 truncate mt-0.5">
                        Alias: {nomerinLogsData.webhookAliasUrl}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        'nomerin-url',
                        nomerinLogsData?.webhookUrl ||
                          (typeof window !== 'undefined'
                            ? `${window.location.origin}/webhook/nomerin`
                            : '/webhook/nomerin')
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white shrink-0 hover:bg-cyan-500 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'nomerin-url' ? 'Tersalin!' : 'Salin URL'}
                  </button>
                </div>
                {nomerinLogsData && !nomerinLogsData.isProductionDomain && (
                  <p className="text-[11px] text-amber-300 bg-amber-950/50 border border-amber-700/50 rounded-lg px-2.5 py-1.5">
                    Peringatan Lingkungan Development/Preview: Jangan daftarkan URL <code>localhost</code>, <code>ais-dev</code>, atau <code>ais-pre</code> ini sebagai webhook produksi di dashboard Nomerin. Gunakan domain HTTPS produksi permanen setelah deployment.
                  </p>
                )}
              </div>

              <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#071224] p-3.5 text-[11px] text-slate-300">
                <p className="font-bold text-white">Keamanan Env Variable</p>
                <p className="text-slate-400 mt-0.5">
                  Secret disimpan di <code>NOMERIN_WEBHOOK_SECRET</code> (Server-side Secrets), tidak pernah dikirim ke browser.
                </p>
              </div>
            </div>

            {/* Connection Test Result Banner */}
            {nomerinTestResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${
                  nomerinTestResult.ok
                    ? 'border-emerald-600/60 bg-emerald-950/50 text-emerald-100'
                    : 'border-amber-600/60 bg-amber-950/50 text-amber-100'
                }`}
              >
                {nomerinTestResult.ok ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-bold">
                    {nomerinTestResult.ok
                      ? `Tes Koneksi Berhasil (HTTP ${nomerinTestResult.httpStatus || 200})`
                      : `Hasil Pemeriksaan Koneksi (HTTP ${nomerinTestResult.httpStatus || '-'})`}
                  </p>
                  <p>{nomerinTestResult.message}</p>
                  {nomerinTestResult.ok && (
                    <p className="text-[11px] text-emerald-300">
                      Verifikasi HMAC-SHA256: Lulus · Idempotency / Anti-Duplikat:{' '}
                      {nomerinTestResult.duplicateCheckPassed ? 'Lulus' : 'Diperiksa'}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Webhook Event Filter & Stats */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `Semua (${nomerinLogsData?.stats.total || 0})` },
                  { id: 'order.number', label: `Nomor Keluar (${nomerinLogsData?.stats.orderNumber || 0})` },
                  { id: 'order.otp', label: `SMS Masuk (${nomerinLogsData?.stats.orderOtp || 0})` },
                  { id: 'order.refunded', label: `Refund (${nomerinLogsData?.stats.orderRefunded || 0})` },
                  { id: 'order.failed', label: `Gagal (${nomerinLogsData?.stats.orderFailed || 0})` },
                  { id: 'webhook.test', label: `Test (${nomerinLogsData?.stats.webhookTest || 0})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNomerinEventFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      nomerinEventFilter === f.id
                        ? 'bg-cyan-500 text-[#071224]'
                        : 'border border-slate-800 bg-[#071224] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400">
                Ditolak Signature: {nomerinLogsData?.stats.rejectedSignature || 0}
              </span>
            </div>

            {/* Webhook Logs Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#071224]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Waktu</th>
                    <th className="py-2.5 px-3">Event & Delivery</th>
                    <th className="py-2.5 px-3">Order Nomerin & Nomor</th>
                    <th className="py-2.5 px-3">OTP / Alasan</th>
                    <th className="py-2.5 px-3">HMAC & Status</th>
                    <th className="py-2.5 px-3">Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {!nomerinLogsData ||
                  nomerinLogsData.events.filter(
                    (ev) => nomerinEventFilter === 'all' || ev.eventType === nomerinEventFilter
                  ).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Belum ada log Webhook Nomerin yang tercatat untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    nomerinLogsData.events
                      .filter(
                        (ev) => nomerinEventFilter === 'all' || ev.eventType === nomerinEventFilter
                      )
                      .map((ev) => (
                        <React.Fragment key={ev.id}>
                          <tr className="hover:bg-slate-900/50">
                            <td className="py-2.5 px-3 font-mono-tabular text-[11px] text-slate-300 whitespace-nowrap">
                              {new Date(ev.receivedAt).toLocaleString('id-ID')}
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-mono-tabular font-bold text-cyan-300">
                                {ev.eventType}
                              </p>
                              <p className="text-[10px] font-mono-tabular text-slate-400 truncate max-w-[140px]">
                                {ev.deliveryId || '-'}
                              </p>
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-mono-tabular text-white font-semibold">
                                {ev.phoneNumber || (ev.eventType === 'webhook.test' ? 'Test Ping' : '-')}
                              </p>
                              <p className="text-[10px] font-mono-tabular text-slate-400">
                                ID: {ev.nomerinOrderId || '-'} · {ev.orderStatus || '-'}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 font-mono-tabular">
                              {ev.otpCode ? (
                                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300 font-bold">
                                  {ev.otpCode}
                                </span>
                              ) : ev.failureReason ? (
                                <span className="text-[11px] text-red-300">{ev.failureReason}</span>
                              ) : (
                                <span className="text-slate-500">-</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                                  ev.signatureVerified
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-red-500/20 text-red-300'
                                }`}
                              >
                                {ev.signatureVerified ? 'HMAC Valid' : 'Ditolak (401)'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedNomerinEventId((prev) =>
                                    prev === ev.id ? null : ev.id
                                  )
                                }
                                className="text-[11px] text-cyan-300 hover:text-cyan-200 underline cursor-pointer"
                              >
                                {expandedNomerinEventId === ev.id ? 'Tutup' : 'JSON'}
                              </button>
                            </td>
                          </tr>
                          {expandedNomerinEventId === ev.id && (
                            <tr>
                              <td colSpan={6} className="bg-[#050D1A] px-4 py-3">
                                <pre className="text-[11px] font-mono-tabular text-slate-200 overflow-x-auto">
                                  {JSON.stringify(ev.payloadJson, null, 2)}
                                </pre>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Nokos & Orders Table (Separated Free vs Paid) */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Daftar Aktivasi Nokos &amp; Order Nomerin ({adminOverview.orders.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `Semua (${adminOverview.orders.length})` },
                  {
                    id: 'free',
                    label: `Gratis Rp 0 (${adminOverview.orders.filter((o) => o.amountIdr === 0).length})`,
                  },
                  {
                    id: 'paid',
                    label: `Berbayar Nomerin (${adminOverview.orders.filter((o) => o.amountIdr > 0).length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAdminOrderFilter(f.id as 'all' | 'free' | 'paid')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      adminOrderFilter === f.id
                        ? 'bg-cyan-500 text-[#071224]'
                        : 'border border-slate-800 bg-[#071224] text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Jalur</th>
                    <th className="py-2 pr-3">Ref &amp; Nomor</th>
                    <th className="py-2 pr-3">Layanan</th>
                    <th className="py-2 pr-3">Biaya</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">OTP Terakhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {adminOverview.orders
                    .filter((o) =>
                      adminOrderFilter === 'free'
                        ? o.amountIdr === 0
                        : adminOrderFilter === 'paid'
                        ? o.amountIdr > 0
                        : true
                    )
                    .map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            o.amountIdr > 0
                              ? 'bg-blue-500/20 text-cyan-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {o.amountIdr > 0 ? 'NOMERIN' : 'GRATIS'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-mono-tabular text-cyan-300">
                          {o.referenceCode}
                          {o.providerOrderId ? ` · #${o.providerOrderId}` : ''}
                        </p>
                        <p className="font-mono-tabular text-white font-semibold">
                          {o.fullNumber}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {o.serviceName} ({o.countryName})
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular text-emerald-400 font-bold">
                        {o.amountIdr > 0
                          ? `Rp ${o.amountIdr.toLocaleString('id-ID')}`
                          : 'GRATIS (Rp 0)'}
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-300">{o.orderStatus}</td>
                      <td className="py-2.5 font-mono-tabular text-cyan-200">
                        {o.lastActivationCode || o.failureReason || o.activationCodeStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Admin Payment & Settlement Audit Table */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Riwayat Pembayaran, Refund &amp; Konfirmasi Webhook ({adminOverview.payments.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Invoice &amp; Ref</th>
                    <th className="py-2 pr-3">Gateway</th>
                    <th className="py-2 pr-3">Nominal</th>
                    <th className="py-2 pr-3">Status Pembayaran</th>
                    <th className="py-2">Webhook Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {adminOverview.payments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        Belum ada catatan pembayaran.
                      </td>
                    </tr>
                  ) : (
                    adminOverview.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3 font-mono-tabular">
                          <p className="text-cyan-300">{p.invoiceNumber}</p>
                          <p className="text-[10px] text-slate-400">{p.paymentRef || '-'}</p>
                        </td>
                        <td className="py-2 pr-3 text-slate-300">{p.gatewayProvider}</td>
                        <td className="py-2 pr-3 font-mono-tabular text-white font-bold">
                          {p.amountIdr > 0 ? `Rp ${p.amountIdr.toLocaleString('id-ID')}` : 'Rp 0 (Gratis)'}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                              p.paymentStatus === 'paid_verified'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : p.paymentStatus === 'refunded'
                                ? 'bg-purple-500/20 text-purple-300'
                                : p.paymentStatus === 'failed'
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {p.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2">
                          <span className={p.webhookVerified ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                            {p.webhookVerified ? 'Terverifikasi Webhook' : 'Belum Webhook'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Services Toggle, Countries Add, & Custom Logo */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Aktif / Nonaktifkan Layanan</h3>
              <div className="space-y-2">
                {adminOverview.services.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#071224] px-3 py-2 text-xs"
                  >
                    <span className="text-white font-medium">{s.name}</span>
                    <button
                      onClick={() => handleToggleService(s)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        s.isEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {s.isEnabled ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddCountry}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-white">Tambah Negara Baru (Gratis)</h3>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={newCountryIso}
                  onChange={(e) => setNewCountryIso(e.target.value)}
                  placeholder="ISO (XX)"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white"
                />
                <input
                  required
                  value={newCountryFlag}
                  onChange={(e) => setNewCountryFlag(e.target.value)}
                  placeholder="🌐"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white"
                />
                <input
                  required
                  value={newCountryDial}
                  onChange={(e) => setNewCountryDial(e.target.value)}
                  placeholder="+971"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-2 text-xs text-white font-mono-tabular"
                />
              </div>
              <input
                required
                value={newCountryName}
                onChange={(e) => setNewCountryName(e.target.value)}
                placeholder="Nama Negara"
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                + Simpan Negara (Gratis)
              </button>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Pengaturan & Ganti Logo GENVAR CONNECT
              </h3>
              <label className="block rounded-xl border border-dashed border-cyan-600/60 bg-[#071224] p-4 text-center text-xs text-cyan-300 cursor-pointer hover:bg-slate-900">
                Klik untuk Unggah Logo Baru (PNG/SVG)
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCustomLogo}
                  className="hidden"
                />
              </label>
              <div className="space-y-2 max-h-40 overflow-y-auto pt-2">
                {adminOverview.inventory.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between text-[11px] border border-slate-800 rounded-lg px-2.5 py-1.5"
                  >
                    <span className="font-mono-tabular text-white">{inv.fullNumber}</span>
                    <span className="text-slate-400">{inv.stockStatus}</span>
                    <button
                      onClick={async () => {
                        await connectFetch(`/api/connect/admin/inventory/${inv.id}`, {
                          method: 'DELETE',
                        });
                        await Promise.all([loadAdminOverview(), loadBootstrap()]);
                      }}
                      className="text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Admin Database Status, Customer RBAC, OTP Records & Outbound Nomerin API Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Manajemen Pelanggan &amp; Hak Akses RBAC ({adminOverview.users?.length || 0})
                </h3>
                {adminOverview.databaseInfo && (
                  <span className="rounded-md border border-cyan-700/50 bg-cyan-950/50 px-2 py-0.5 text-[10px] font-mono-tabular text-cyan-300">
                    DB: {adminOverview.databaseInfo.driver}{' '}
                    {adminOverview.databaseInfo.sslEnabled ? '(TLS)' : '(Local)'}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Pengguna</th>
                      <th className="py-2 pr-3">Role Saat Ini</th>
                      <th className="py-2">Ubah Akses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {(adminOverview.users || []).slice(0, 25).map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 pr-3">
                          <p className="font-semibold text-white">{u.displayName}</p>
                          <p className="text-[10px] text-slate-400 font-mono-tabular">{u.email}</p>
                        </td>
                        <td className="py-2 pr-3 font-mono-tabular text-cyan-300">{u.role}</td>
                        <td className="py-2">
                          <select
                            value={u.role}
                            onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                            className="rounded border border-slate-700 bg-[#071224] px-2 py-1 text-[11px] text-white"
                          >
                            <option value="user">user</option>
                            <option value="admin_gjtv">admin_gjtv</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Log API Nomerin &amp; Rekam OTP Masuk ({adminOverview.apiLogs?.length || 0} API ·{' '}
                {adminOverview.otpRecords?.length || 0} OTP)
              </h3>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {(!adminOverview.apiLogs || adminOverview.apiLogs.length === 0) ? (
                  <p className="text-xs text-slate-400">Belum ada panggilan API Nomerin tercatat.</p>
                ) : (
                  adminOverview.apiLogs.slice(0, 20).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#071224] px-3 py-1.5 text-[11px] font-mono-tabular"
                    >
                      <span className={log.ok ? 'text-emerald-300' : 'text-red-300'}>
                        {log.method} {log.endpoint} ({log.httpStatus || 'ERR'})
                      </span>
                      <span className="text-slate-400">
                        {log.durationMs}ms · try {log.attemptCount}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-slate-800 pt-2 space-y-1.5 max-h-32 overflow-y-auto">
                <p className="text-[11px] font-bold text-cyan-300">Rekam OTP Terverifikasi</p>
                {(!adminOverview.otpRecords || adminOverview.otpRecords.length === 0) ? (
                  <p className="text-xs text-slate-400">Belum ada OTP masuk tercatat.</p>
                ) : (
                  adminOverview.otpRecords.slice(0, 15).map((otp) => (
                    <div
                      key={otp.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#071224] px-3 py-1.5 text-[11px] font-mono-tabular"
                    >
                      <span className="text-white">
                        {otp.phoneNumber} ({otp.source})
                      </span>
                      <span className="font-bold text-emerald-300">{otp.otpCode}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
