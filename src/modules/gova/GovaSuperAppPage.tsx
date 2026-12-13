import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Briefcase,
  Car,
  CheckCircle2,
  Compass,
  CreditCard,
  Download,
  FileText,
  Globe,
  Headphones,
  Home,
  IdCard,
  Lock,
  MapPin,
  Moon,
  Navigation,
  Package,
  Plus,
  RefreshCw,
  Scale,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Siren,
  Sparkles,
  Sun,
  Truck,
  UserCheck,
  Utensils,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  GovaBootstrapPayload,
  GovaOrderItem,
  GovaPartnerItem,
  GovaQuoteResult,
  GovaSettingsItem,
} from '../../types/ecosystem.ts';
import { GovaMapsCenter, type GovaRouteSummary } from './GovaMapsCenter.tsx';

type GovaTab =
  | 'home'
  | 'ride'
  | 'food'
  | 'send'
  | 'mart'
  | 'maps'
  | 'driver'
  | 'partner'
  | 'identity_safety'
  | 'payment'
  | 'settings'
  | 'legal'
  | 'admin';

interface GovaSuperAppPageProps {
  onBackHome: () => void;
}

const GOVA_TRANSLATIONS: Record<
  string,
  {
    subtitle: string;
    welcome: string;
    bookRide: string;
    orderFood: string;
    sendPackage: string;
    shopMart: string;
    openMaps: string;
    sosLabel: string;
    walletTitle: string;
  }
> = {
  id: {
    subtitle: 'Ekosistem Mobilitas, Pengantaran, Peta & Layanan Digital Global',
    welcome: 'Semua Pergerakan & Kebutuhan Harian dalam Satu Aplikasi Terintegrasi',
    bookRide: 'Pesan Kendaraan',
    orderFood: 'Pesan Makanan & Minuman',
    sendPackage: 'Kirim Paket & Dokumen',
    shopMart: 'Belanja Harian & Apotek',
    openMaps: 'Buka Peta & Rute Resmi',
    sosLabel: 'Darurat SOS & Keselamatan',
    walletTitle: 'Dompet & Ledger Resmi GOVA',
  },
  en: {
    subtitle: 'Global Mobility, Delivery, Official Maps & Digital Services Superapp',
    welcome: 'Every Ride, Meal, Parcel & Local Essential in One Unified Platform',
    bookRide: 'Book a Ride',
    orderFood: 'Order Food & Drinks',
    sendPackage: 'Send Parcel & Cargo',
    shopMart: 'Shop Daily Mart & Pharmacy',
    openMaps: 'Open Official Maps',
    sosLabel: 'SOS Emergency & Safety',
    walletTitle: 'GOVA Official Wallet Ledger',
  },
  zh: {
    subtitle: '全球出行、配送、官方地图与数字生活超级应用',
    welcome: '一站式满足您的出行、餐饮、快递与日常购物需求',
    bookRide: '预约出行',
    orderFood: '点餐与饮品',
    sendPackage: '寄送包裹文件',
    shopMart: '超市与持牌药房',
    openMaps: '打开官方地图',
    sosLabel: 'SOS 紧急安全中心',
    walletTitle: 'GOVA 官方钱包账本',
  },
  ja: {
    subtitle: 'グローバルモビリティ・配送・公式マップ統合スーパーアプリ',
    welcome: '移動・フード・配送・日用品をひとつのプラットフォームで',
    bookRide: '配車を予約',
    orderFood: 'フード注文',
    sendPackage: '配送・貨物依頼',
    shopMart: 'マート・認可薬局',
    openMaps: '公式マップを開く',
    sosLabel: 'SOS 緊急安全センター',
    walletTitle: 'GOVA 公式ウォレット台帳',
  },
  ko: {
    subtitle: '글로벌 모빌리티·배달·공식 지도·디지털 슈퍼앱',
    welcome: '이동, 음식, 택배, 생활 쇼핑을 하나의 플랫폼에서 이용하세요',
    bookRide: '차량 호출',
    orderFood: '음식 및 음료 주문',
    sendPackage: '소포 및 화물 배송',
    shopMart: '마트 및 인가 약국',
    openMaps: '공식 지도 열기',
    sosLabel: 'SOS 긴급 안전 센터',
    walletTitle: 'GOVA 공식 결제 원장',
  },
  ar: {
    subtitle: 'تطبيق عالمي شامل للتنقل والتوصيل والخرائط الرسمية والخدمات الرقمية',
    welcome: 'كل رحلاتك وطلبات الطعام والطرود والتسوق اليومي في منصة واحدة',
    bookRide: 'احجز رحلة',
    orderFood: 'اطلب الطعام والمشروبات',
    sendPackage: 'أرسل الطرود والمستندات',
    shopMart: 'تسوق الاحتياجات والصيدلية',
    openMaps: 'افتح الخرائط الرسمية',
    sosLabel: 'طوارئ SOS والسلامة',
    walletTitle: 'محفظة وسجل GOVA الرسمي',
  },
  ms: {
    subtitle: 'Aplikasi Super Mobiliti Global, Penghantaran, Peta Rasmi & Digital',
    welcome: 'Semua Pergerakan, Makanan, Bungkusan & Keperluan Harian dalam Satu Aplikasi',
    bookRide: 'Tempah Kenderaan',
    orderFood: 'Pesan Makanan & Minuman',
    sendPackage: 'Hantar Bungkusan & Dokumen',
    shopMart: 'Beli-belah & Farmasi Berlesen',
    openMaps: 'Buka Peta Rasmi',
    sosLabel: 'Kecemasan SOS & Keselamatan',
    walletTitle: 'Dompet & Lejar Rasmi GOVA',
  },
};

export const Gova3DEmblem: React.FC<{ size?: number }> = ({ size = 46 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0 drop-shadow-lg">
    <defs>
      <linearGradient id="gova3dBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1D4ED8" />
        <stop offset="55%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#10B981" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="url(#gova3dBg)" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
    <path
      d="M44 23C40.6 18.8 35.8 16.5 30.2 16.5C21 16.5 13.5 24 13.5 33.2C13.5 42.4 21 49.8 30.2 49.8C37.5 49.8 43.8 45.2 46 38.6H31.5V32.4H51.5C51.8 33.8 52 35.1 52 36.4"
      stroke="#FFFFFF"
      strokeWidth="4.8"
      strokeLinecap="round"
    />
    <circle cx="47" cy="18" r="5" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.8" />
    <path d="M18 52H46" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const GovaSuperAppPage: React.FC<GovaSuperAppPageProps> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, authFetch, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<GovaTab>('home');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<GovaBootstrapPayload | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Global UI preferences
  const [langCode, setLangCode] = useState('id');
  const [countryCode, setCountryCode] = useState('ID');
  const [isLightTheme, setIsLightTheme] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Ride & Send booking state
  const [pickupAddress, setPickupAddress] = useState('Monas, Jakarta Pusat');
  const [dropoffAddress, setDropoffAddress] = useState('Stasiun Gambir, Jakarta');
  const [distanceKm, setDistanceKm] = useState(4.5);
  const [selectedRideMode, setSelectedRideMode] = useState('ojek_motor');
  const [selectedSendMode, setSelectedSendMode] = useState('kurir_instan');
  const [sendItemDesc, setSendItemDesc] = useState('Dokumen penting / paket aman');
  const [sendSchedule, setSendSchedule] = useState('');
  const [promoCode, setPromoCode] = useState('GOVAHEMAT');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wallet' | 'bank_transfer' | 'qris'>('cash');
  const [quote, setQuote] = useState<GovaQuoteResult | null>(null);

  // Food & Mart Cart
  const [foodFilter, setFoodFilter] = useState('Semua');
  const [martFilter, setMartFilter] = useState('Semua');
  const [cart, setCart] = useState<Array<{ itemId: number; partnerId: number; name: string; priceIdr: number; qty: number; vertical: string }>>([]);

  // Driver form
  const [drvCategory, setDrvCategory] = useState('ojek_motor');
  const [drvBrand, setDrvBrand] = useState('');
  const [drvModel, setDrvModel] = useState('');
  const [drvPlate, setDrvPlate] = useState('');
  const [drvSim, setDrvSim] = useState('');
  const [drvExpiry, setDrvExpiry] = useState('2029-12-31');
  const [drvPhotoUrl, setDrvPhotoUrl] = useState('');

  // Partner form
  const [ptrName, setPtrName] = useState('');
  const [ptrType, setPtrType] = useState('Restoran');
  const [ptrVertical, setPtrVertical] = useState('food');
  const [ptrCity, setPtrCity] = useState('Jakarta');
  const [ptrAddress, setPtrAddress] = useState('');
  const [ptrLicense, setPtrLicense] = useState('');
  const [catPartnerId, setCatPartnerId] = useState<number>(0);
  const [catName, setCatName] = useState('');
  const [catPrice, setCatPrice] = useState(25000);
  const [catDesc, setCatDesc] = useState('');

  // Identity & Safety
  const [idFullName, setIdFullName] = useState('');
  const [idPhone, setIdPhone] = useState('');
  const [idType, setIdType] = useState('KTP');
  const [idNumber, setIdNumber] = useState('');
  const [idAddress, setIdAddress] = useState('');
  const [idDocRef, setIdDocRef] = useState('');
  const [idEmergencyName, setIdEmergencyName] = useState('');
  const [idEmergencyPhone, setIdEmergencyPhone] = useState('');
  const [hideContact, setHideContact] = useState(true);
  const [sosType, setSosType] = useState('sos_emergency');
  const [sosDesc, setSosDesc] = useState('');
  const [shareLookupToken, setShareLookupToken] = useState('');
  const [sharedTripResult, setSharedTripResult] = useState<Record<string, unknown> | null>(null);

  // Payment intent
  const [payAmount, setPayAmount] = useState(50000);
  const [payTxType, setPayTxType] = useState<'deposit' | 'bill'>('deposit');
  const [payMethod, setPayMethod] = useState<'qris' | 'bank_transfer' | 'wallet'>('qris');
  const [payDesc, setPayDesc] = useState('Isi Saldo Resmi GOVA');

  // Legal complaint
  const [legalComplaint, setLegalComplaint] = useState('');

  // Admin state
  const [adminOverview, setAdminOverview] = useState<{
    identities: NonNullable<GovaBootstrapPayload['userData']>['identity'][];
    drivers: NonNullable<GovaBootstrapPayload['userData']>['driverProfile'][];
    partners: GovaPartnerItem[];
    orders: GovaOrderItem[];
    incidents: NonNullable<GovaBootstrapPayload['userData']>['safetyIncidents'];
    usersCount: number;
  } | null>(null);
  const [adminFareSettings, setAdminFareSettings] = useState<Partial<GovaSettingsItem>>({});
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoTitle, setNewPromoTitle] = useState('');
  const [newPromoPercent, setNewPromoPercent] = useState(15);
  const [refundUserId, setRefundUserId] = useState(0);
  const [refundOrderId, setRefundOrderId] = useState(0);
  const [refundAmount, setRefundAmount] = useState(15000);
  const [refundReason, setRefundReason] = useState('Penyesuaian layanan GOVA');

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
  };

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await authFetch('/api/gova/bootstrap');
      const json = (await res.json()) as GovaBootstrapPayload;
      if (res.ok) {
        setData(json);
        if (json.userData?.userSettings) {
          setLangCode(json.userData.userSettings.languageCode || 'id');
          setCountryCode(json.userData.userSettings.countryCode || 'ID');
          setIsLightTheme(json.userData.userSettings.themeMode === 'light');
          setLargeText(Boolean(json.userData.userSettings.accessibilityLargeText));
          setLocationConsent(Boolean(json.userData.userSettings.locationConsent));
        }
        if (json.userData?.identity) {
          setIdFullName(json.userData.identity.fullName);
          setIdPhone(json.userData.identity.phone);
          setIdType(json.userData.identity.idType);
          setHideContact(json.userData.identity.privacyHideContact);
          setIdEmergencyName(json.userData.identity.emergencyContactName);
          setIdEmergencyPhone(json.userData.identity.emergencyContactPhone);
        } else if (dbUser) {
          setIdFullName(dbUser.displayName);
        }
        if (json.partners?.length && !catPartnerId) {
          setCatPartnerId(json.partners[0].id);
        }
        if (json.settings) {
          setAdminFareSettings(json.settings);
        }
      }
    } catch {
      notify('err', 'Gagal memuat layanan GOVA.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, dbUser, catPartnerId]);

  useEffect(() => {
    fetchBootstrap();
  }, [firebaseUser?.uid]);

  // Live /ws/gova WebSocket synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/gova`);
    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'subscribe',
          channel: 'gova:global',
          userId: dbUser?.id || null,
        })
      );
    };
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (
          msg.type === 'gova:order:created' ||
          msg.type === 'gova:order:updated' ||
          msg.type === 'gova:driver:status' ||
          msg.type === 'gova:safety:alert'
        ) {
          fetchBootstrap();
        }
      } catch {
        // ignore non-json
      }
    };
    ws.onclose = () => setWsConnected(false);
    ws.onerror = () => setWsConnected(false);
    return () => ws.close();
  }, [dbUser?.id]);

  const activeRegion = useMemo(() => {
    return (
      data?.regions.find((r) => r.countryCode === countryCode) ||
      data?.regions[0] || {
        countryCode: 'ID',
        countryName: 'Indonesia',
        currencyCode: 'IDR',
        currencySymbol: 'Rp',
        exchangeRateFromIdr: 1,
        languageCode: 'id',
        languageName: 'Bahasa Indonesia',
        timezone: 'Asia/Jakarta',
      }
    );
  }, [data?.regions, countryCode]);

  const formatMoney = useCallback(
    (amountIdr: number) => {
      const rate = activeRegion.exchangeRateFromIdr || 1;
      if (activeRegion.currencyCode === 'IDR') {
        return `Rp ${Math.round(amountIdr).toLocaleString('id-ID')}`;
      }
      const converted = amountIdr * rate;
      const formatted = converted >= 100 ? Math.round(converted).toLocaleString('en-US') : converted.toFixed(2);
      return `${activeRegion.currencySymbol} ${formatted} (${activeRegion.currencyCode}) · Rp ${Math.round(amountIdr).toLocaleString('id-ID')}`;
    },
    [activeRegion]
  );

  const t = GOVA_TRANSLATIONS[langCode] || GOVA_TRANSLATIONS.id;

  const calculateServerQuote = async (
    serviceType: 'ride' | 'food' | 'send' | 'mart',
    subService: string,
    itemsSubtotalIdr = 0
  ) => {
    try {
      const res = await authFetch('/api/gova/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType,
          subService,
          distanceKm,
          itemsSubtotalIdr,
          promoCode,
        }),
      });
      const json = await res.json();
      if (res.ok && json.quote) {
        setQuote(json.quote);
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    if (activeTab === 'ride') {
      calculateServerQuote('ride', selectedRideMode);
    } else if (activeTab === 'send') {
      calculateServerQuote('send', selectedSendMode);
    }
  }, [activeTab, selectedRideMode, selectedSendMode, distanceKm, promoCode]);

  const requireSignedIn = () => {
    if (!firebaseUser) {
      signInWithGoogle();
      return false;
    }
    return true;
  };

  const handleBookService = async (
    serviceType: 'ride' | 'food' | 'send' | 'mart',
    subService: string,
    orderItems: Array<{ itemId?: number; name: string; qty: number; priceIdr: number }> = [],
    partnerId?: number,
    packageMeta: Record<string, unknown> = {}
  ) => {
    if (!requireSignedIn()) return;
    try {
      const res = await authFetch('/api/gova/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType,
          subService,
          partnerId,
          pickupAddress,
          dropoffAddress,
          distanceKm,
          promoCode,
          paymentMethod,
          items: orderItems,
          packageMeta,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('err', json.error || 'Gagal membuat pesanan GOVA.');
        return;
      }
      if (serviceType === 'food' || serviceType === 'mart') {
        setCart((prev) => prev.filter((c) => c.vertical !== serviceType));
      }
      notify('ok', `Pesanan ${json.order.orderCode} berhasil dibuat!`);
      await fetchBootstrap();
    } catch {
      notify('err', 'Kesalahan jaringan saat membuat pesanan.');
    }
  };

  const handleOrderAction = async (
    orderId: number,
    action: 'cancel' | 'accept' | 'arriving' | 'in_progress' | 'complete' | 'reject' | 'rate',
    ratingScore = 5
  ) => {
    if (!requireSignedIn()) return;
    try {
      const res = await authFetch(`/api/gova/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ratingScore }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify('err', json.error || 'Gagal memperbarui status pesanan.');
        return;
      }
      notify('ok', `Status pesanan ${json.order.orderCode} diperbarui (${json.order.orderStatus}).`);
      await fetchBootstrap();
    } catch {
      notify('err', 'Kesalahan memperbarui pesanan.');
    }
  };

  const handleSaveDeviceLocation = async (lat: number, lng: number, role: 'customer' | 'driver' = 'customer') => {
    if (!firebaseUser) return;
    await authFetch('/api/gova/location', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, role }),
    });
    await fetchBootstrap();
  };

  const handleSavePreferences = async (next: Record<string, unknown>) => {
    if (!firebaseUser) return;
    await authFetch('/api/gova/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => {});
  };

  const handleRouteComputed = (summary: GovaRouteSummary) => {
    setPickupAddress(summary.originText);
    setDropoffAddress(summary.destinationText);
    setDistanceKm(summary.distanceKm);
    notify(
      'ok',
      `Rute Maps resmi disinkronkan: ${summary.distanceKm} km (${summary.etaMinutes} menit).`
    );
  };

  const handleDriverRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedIn()) return;
    const res = await authFetch('/api/gova/driver/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicleCategory: drvCategory,
        vehicleBrand: drvBrand,
        vehicleModel: drvModel,
        plateNumber: drvPlate,
        licenseNumber: drvSim,
        licenseExpiry: drvExpiry,
        vehiclePhotoUrl: drvPhotoUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok) return notify('err', json.error || 'Gagal mendaftar driver.');
    setDrvSim('');
    notify('ok', `Profil driver ${json.driverProfile.driverCode} tersimpan (Status: ${json.driverProfile.verificationStatus}).`);
    await fetchBootstrap();
  };

  const handleToggleDriverOnline = async (nextOnline: boolean) => {
    if (!requireSignedIn()) return;
    const pushStatus = async (lat?: number, lng?: number) => {
      const res = await authFetch('/api/gova/driver/status', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOnline: nextOnline, lat, lng }),
      });
      const json = await res.json();
      if (res.ok) {
        notify('ok', `Status Driver sekarang: ${nextOnline ? 'ONLINE' : 'OFFLINE'}`);
        await fetchBootstrap();
      } else {
        notify('err', json.error || 'Gagal ubah status driver.');
      }
    };

    if (nextOnline && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => pushStatus(pos.coords.latitude, pos.coords.longitude),
        () => pushStatus(),
        { timeout: 6000 }
      );
    } else {
      await pushStatus();
    }
  };

  const handlePartnerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedIn()) return;
    const res = await authFetch('/api/gova/partner/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: ptrName,
        partnerType: ptrType,
        serviceVertical: ptrVertical,
        city: ptrCity,
        address: ptrAddress,
        licenseNumber: ptrLicense,
      }),
    });
    const json = await res.json();
    if (!res.ok) return notify('err', json.error || 'Gagal mendaftar mitra.');
    setPtrName('');
    setPtrAddress('');
    setPtrLicense('');
    notify('ok', `Mitra ${json.partner.businessName} berhasil terdaftar!`);
    await fetchBootstrap();
  };

  const handleAddPartnerCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedIn()) return;
    const res = await authFetch('/api/gova/partner/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partnerId: catPartnerId,
        serviceVertical: ptrVertical === 'mart' ? 'mart' : 'food',
        category: ptrType,
        name: catName,
        description: catDesc,
        priceIdr: catPrice,
      }),
    });
    const json = await res.json();
    if (!res.ok) return notify('err', json.error || 'Gagal menambah produk katalog.');
    setCatName('');
    setCatDesc('');
    notify('ok', `Produk "${json.item.name}" ditambahkan ke katalog GOVA.`);
    await fetchBootstrap();
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedIn()) return;
    const res = await authFetch('/api/gova/identity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: idFullName,
        phone: idPhone,
        idType,
        idNumber,
        homeAddress: idAddress,
        documentRef: idDocRef,
        privacyHideContact: hideContact,
        emergencyContactName: idEmergencyName,
        emergencyContactPhone: idEmergencyPhone,
      }),
    });
    const json = await res.json();
    if (!res.ok) return notify('err', json.error || 'Gagal menyimpan identitas.');
    setIdNumber('');
    setIdAddress('');
    setIdDocRef('');
    notify('ok', 'Identitas GOVA disimpan dengan enkripsi AES-256-GCM & masking privasi.');
    await fetchBootstrap();
  };

  const handleSubmitSafety = async (
    incidentType: string,
    description: string,
    severity = 'high'
  ) => {
    if (!requireSignedIn()) return;
    const sendPayload = async (lat?: number, lng?: number) => {
      const res = await authFetch('/api/gova/safety/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidentType, severity, lat, lng, description }),
      });
      const json = await res.json();
      if (!res.ok) return notify('err', json.error || 'Gagal mengirim laporan.');
      setSosDesc('');
      setLegalComplaint('');
      notify('ok', `Tiket Keselamatan/Pengaduan #${json.incident.id} berhasil tercatat.`);
      await fetchBootstrap();
    };
    if (incidentType === 'sos_emergency' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => sendPayload(pos.coords.latitude, pos.coords.longitude),
        () => sendPayload(),
        { timeout: 6000 }
      );
    } else {
      await sendPayload();
    }
  };

  const handleCreatePaymentIntent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedIn()) return;
    const res = await authFetch('/api/gova/payments/intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        txType: payTxType,
        method: payMethod,
        amount: payAmount,
        description: payDesc,
      }),
    });
    const json = await res.json();
    if (!res.ok) return notify('err', json.error || 'Gagal memproses transaksi.');
    notify('ok', json.notice || `Transaksi ${json.transaction.txCode} dibuat.`);
    await fetchBootstrap();
  };

  const loadAdminOverview = async () => {
    if (!isOwner && !isAdmin) return;
    const res = await authFetch('/api/gova/admin/overview');
    if (res.ok) {
      setAdminOverview(await res.json());
    }
  };

  useEffect(() => {
    if (activeTab === 'admin' && (isOwner || isAdmin)) {
      loadAdminOverview();
    }
  }, [activeTab, isOwner, isAdmin]);

  const handleDownloadBackup = async () => {
    const res = await authFetch('/api/gova/admin/backup');
    if (!res.ok) return notify('err', 'Gagal mengunduh snapshot backup GOVA.');
    const blob = new Blob([JSON.stringify(await res.json(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gova-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shellBg = isLightTheme
    ? 'bg-slate-50 text-slate-900'
    : 'bg-[#050C1B] text-slate-100';
  const cardCls = isLightTheme
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#0B1A33] border-slate-800 text-slate-100';
  const subCardCls = isLightTheme
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-[#071224] border-slate-800 text-slate-100';
  const inputCls = isLightTheme
    ? 'bg-white border-slate-300 text-slate-900'
    : 'bg-[#071224] border-slate-700 text-white';

  const unreadNotifCount = (data?.userData?.notifications || []).filter((n) => !n.isRead).length;
  const foodCart = cart.filter((c) => c.vertical === 'food');
  const martCart = cart.filter((c) => c.vertical === 'mart');
  const myOwnedPartners = (data?.partners || []).filter(
    (p) => p.ownerUserId === dbUser?.id || isOwner || isAdmin
  );

  const TABS: Array<{ id: GovaTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'GOVA Home', icon: Home },
    { id: 'ride', label: 'GOVA Ride', icon: Car },
    { id: 'food', label: 'GOVA Food', icon: Utensils },
    { id: 'send', label: 'GOVA Send', icon: Package },
    { id: 'mart', label: 'GOVA Mart', icon: ShoppingBag },
    { id: 'maps', label: 'GOVA Maps', icon: Compass },
    { id: 'driver', label: 'GOVA Driver', icon: Navigation },
    { id: 'partner', label: 'GOVA Partner', icon: Briefcase },
    { id: 'identity_safety', label: 'Identity & Safety', icon: Shield },
    { id: 'payment', label: 'GOVA Payment', icon: Wallet },
    { id: 'settings', label: 'Global & Settings', icon: Settings },
    { id: 'legal', label: 'Legal Center', icon: Scale },
    ...(isOwner || isAdmin
      ? [{ id: 'admin' as const, label: 'Admin Center', icon: Lock }]
      : []),
  ];

  return (
    <div
      className={`rounded-3xl border border-slate-800/80 p-4 sm:p-6 space-y-6 transition-colors ${shellBg} ${
        largeText ? 'text-base' : 'text-sm'
      }`}
      dir={langCode === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* GOVA Standalone Brand Header */}
      <header
        className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${cardCls}`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            onClick={onBackHome}
            className="rounded-xl border border-slate-700/70 p-2 hover:bg-blue-600/20 cursor-pointer shrink-0"
            title="Kembali ke Dashboard PT GENVAR WORLD"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Gova3DEmblem size={48} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight">
                GOVA
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
                POWERED BY PT GENVAR WORLD
              </span>
            </div>
            <p className="text-xs font-semibold text-blue-500 tracking-wide">
              ONE APP. ALL MOVEMENT. ONE WORLD.
            </p>
            <p className="text-xs text-slate-400 truncate">{t.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={langCode}
            onChange={(e) => {
              setLangCode(e.target.value);
              handleSavePreferences({ languageCode: e.target.value });
            }}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${inputCls}`}
            aria-label="Pilih Bahasa GOVA"
          >
            <option value="id">ID — Indonesia</option>
            <option value="en">EN — English</option>
            <option value="zh">ZH — 中文</option>
            <option value="ja">JA — 日本語</option>
            <option value="ko">KO — 한국어</option>
            <option value="ar">AR — العربية</option>
            <option value="ms">MS — Melayu</option>
          </select>

          <select
            value={countryCode}
            onChange={(e) => {
              const next = data?.regions.find((r) => r.countryCode === e.target.value);
              setCountryCode(e.target.value);
              if (next) {
                handleSavePreferences({
                  countryCode: next.countryCode,
                  currencyCode: next.currencyCode,
                  timezone: next.timezone,
                });
              }
            }}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${inputCls}`}
            aria-label="Pilih Negara & Mata Uang"
          >
            {(data?.regions || []).map((r) => (
              <option key={r.countryCode} value={r.countryCode}>
                {r.countryCode} ({r.currencyCode})
              </option>
            ))}
          </select>

          <button
            onClick={() => {
              const next = !isLightTheme;
              setIsLightTheme(next);
              handleSavePreferences({ themeMode: next ? 'light' : 'dark' });
            }}
            className="rounded-xl border border-slate-700/70 p-2 hover:bg-blue-600/20 cursor-pointer"
            title="Mode Terang / Gelap"
          >
            {isLightTheme ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setNotifOpen((v) => !v);
                if (!notifOpen && unreadNotifCount > 0) {
                  handleSavePreferences({ markNotificationsRead: true });
                }
              }}
              className="rounded-xl border border-slate-700/70 p-2 hover:bg-blue-600/20 cursor-pointer relative"
              title="Notifikasi Langsung GOVA"
            >
              <Bell className="w-4 h-4 text-blue-400" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-red-600 text-white text-[9px] font-bold px-1.5 tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div
                className={`absolute right-0 mt-2 w-80 rounded-2xl border p-4 shadow-2xl z-40 space-y-2 ${cardCls}`}
              >
                <p className="text-xs font-bold">Notifikasi Langsung GOVA</p>
                <div className="max-h-56 overflow-y-auto space-y-2">
                  {(data?.userData?.notifications || []).length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada notifikasi baru.</p>
                  ) : (
                    (data?.userData?.notifications || []).slice(0, 8).map((n) => (
                      <div key={n.id} className={`rounded-xl border p-2.5 text-xs ${subCardCls}`}>
                        <p className="font-bold">{n.title}</p>
                        <p className="text-slate-400 mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => setActiveTab('identity_safety')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 px-3 py-2 text-xs font-extrabold text-white cursor-pointer"
          >
            <Siren className="w-3.5 h-3.5" />
            SOS
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-600 border-blue-500 text-white shadow'
                  : `${cardCls} hover:border-blue-500/60`
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'border-emerald-600/60 bg-emerald-950/40 text-emerald-300'
              : 'border-red-600/60 bg-red-950/40 text-red-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="font-bold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {loading && (
        <div className={`rounded-2xl border p-8 text-center text-xs text-slate-400 ${cardCls}`}>
          Memuat ekosistem GOVA...
        </div>
      )}

      {/* 1. GOVA HOME */}
      {!loading && activeTab === 'home' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`lg:col-span-7 rounded-2xl border p-6 flex flex-col justify-between gap-5 ${cardCls}`}
            >
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                  GOVA SUPERAPP · {activeRegion.countryName} ({activeRegion.timezone})
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display leading-tight">
                  {t.welcome}
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Didukung peta dan perutean resmi Google Maps Platform, enkripsi identitas AES-256, WebSocket real-time ({wsConnected ? 'Terhubung' : 'Siaga'}), dan kontrol keselamatan SOS 24 jam.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  onClick={() => setActiveTab('ride')}
                  className="rounded-xl border border-blue-600/50 bg-blue-600/15 hover:bg-blue-600/25 p-3 text-left cursor-pointer"
                >
                  <Car className="w-5 h-5 text-blue-500 mb-1.5" />
                  <p className="text-xs font-bold">{t.bookRide}</p>
                  <p className="text-[11px] text-slate-400">11 Mode</p>
                </button>
                <button
                  onClick={() => setActiveTab('food')}
                  className="rounded-xl border border-emerald-600/50 bg-emerald-600/15 hover:bg-emerald-600/25 p-3 text-left cursor-pointer"
                >
                  <Utensils className="w-5 h-5 text-emerald-500 mb-1.5" />
                  <p className="text-xs font-bold">{t.orderFood}</p>
                  <p className="text-[11px] text-slate-400">Resto & UMKM</p>
                </button>
                <button
                  onClick={() => setActiveTab('send')}
                  className="rounded-xl border border-red-500/50 bg-red-600/15 hover:bg-red-600/25 p-3 text-left cursor-pointer"
                >
                  <Package className="w-5 h-5 text-red-500 mb-1.5" />
                  <p className="text-xs font-bold">{t.sendPackage}</p>
                  <p className="text-[11px] text-slate-400">Instan & Kargo</p>
                </button>
                <button
                  onClick={() => setActiveTab('mart')}
                  className="rounded-xl border border-sky-500/50 bg-sky-600/15 hover:bg-sky-600/25 p-3 text-left cursor-pointer"
                >
                  <ShoppingBag className="w-5 h-5 text-sky-400 mb-1.5" />
                  <p className="text-xs font-bold">{t.shopMart}</p>
                  <p className="text-[11px] text-slate-400">Mart & Apotek</p>
                </button>
              </div>
            </motion.div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-800 overflow-hidden relative min-h-[240px]">
              <img
                src="/src/assets/images/gova_hero_mobility_1795781668500.jpg"
                alt="GOVA Urban Mobility Ecosystem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050C1B] via-[#050C1B]/30 to-transparent p-5 flex flex-col justify-end">
                <p className="text-xs font-bold text-emerald-400">GOVA REAL-TIME DISPATCH</p>
                <p className="text-sm font-extrabold text-white">
                  {data?.onlineDriversPublic.length || 0} Driver Aktif · {(data?.partners || []).length} Mitra Terverifikasi
                </p>
              </div>
            </div>
          </div>

          {/* Quick Interactive Map + Promo & Wallet Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8">
              <GovaMapsCenter
                isLightTheme={isLightTheme}
                locationConsent={locationConsent}
                onUpdateConsent={(c) => {
                  setLocationConsent(c);
                  handleSavePreferences({ locationConsent: c });
                }}
                onlineDrivers={data?.onlineDriversPublic || []}
                locationHistory={data?.userData?.locationHistory || []}
                onSaveDeviceLocation={(lat, lng) => handleSaveDeviceLocation(lat, lng, 'customer')}
                onRouteComputed={handleRouteComputed}
                compact
              />
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className={`rounded-2xl border p-4 space-y-2 ${cardCls}`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-400">{t.walletTitle}</p>
                  <Wallet className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-extrabold font-display tabular-nums">
                  {formatMoney(data?.userData?.walletBalanceIdr ?? 0)}
                </p>
                <p className="text-[11px] text-slate-400">
                  Saldo hanya dihitung dari transaksi & pengisian saldo terverifikasi server (Rp 0 untuk akun baru).
                </p>
                <button
                  onClick={() => setActiveTab('payment')}
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Kelola Pembayaran & Voucher
                </button>
              </div>

              <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  Promo & Diskon Aktif
                </p>
                {(data?.promos || []).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setPromoCode(p.code);
                      notify('ok', `Kode promo ${p.code} diterapkan!`);
                    }}
                    className={`w-full text-left rounded-xl border p-2.5 text-xs hover:border-emerald-500 cursor-pointer ${subCardCls}`}
                  >
                    <p className="font-extrabold text-emerald-500 font-mono">{p.code}</p>
                    <p className="text-slate-400 text-[11px] mt-0.5">{p.title}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Trip & Order History */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display">Riwayat Perjalanan & Pesanan Saya</h3>
              <button
                onClick={fetchBootstrap}
                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Segarkan
              </button>
            </div>
            {(data?.userData?.orders || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                {firebaseUser
                  ? 'Belum ada riwayat pesanan. Mulai pesan melalui GOVA Ride, Food, Send, atau Mart.'
                  : 'Masuk dengan akun Anda untuk melihat riwayat perjalanan & pesanan secara privat.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(data?.userData?.orders || []).map((o) => (
                  <div key={o.id} className={`rounded-xl border p-3.5 space-y-2 text-xs ${subCardCls}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold font-mono text-blue-400">{o.orderCode}</span>
                      <span className="font-bold uppercase text-emerald-400">{o.orderStatus}</span>
                    </div>
                    <p className="font-semibold">
                      {o.serviceType.toUpperCase()} · {o.subService}
                    </p>
                    <p className="text-slate-400 truncate">
                      {o.pickupAddress} → {o.dropoffAddress}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-bold tabular-nums">{formatMoney(o.finalFare)}</span>
                      <div className="flex items-center gap-2">
                        {o.shareToken && (
                          <button
                            onClick={() => {
                              setShareLookupToken(o.shareToken);
                              setActiveTab('identity_safety');
                            }}
                            className="text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Share2 className="w-3 h-3" />
                            Bagikan
                          </button>
                        )}
                        {o.orderStatus === 'requested' && (
                          <button
                            onClick={() => handleOrderAction(o.id, 'cancel')}
                            className="text-red-400 hover:underline cursor-pointer"
                          >
                            Batalkan
                          </button>
                        )}
                        {o.orderStatus === 'completed' && !o.ratingScore && (
                          <button
                            onClick={() => handleOrderAction(o.id, 'rate', 5)}
                            className="text-amber-400 hover:underline cursor-pointer"
                          >
                            Beri 5★
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. GOVA RIDE (All 11 Transportation Modes) */}
      {!loading && activeTab === 'ride' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${cardCls}`}>
            <div>
              <h2 className="text-lg font-extrabold font-display">
                GOVA RIDE — 11 Mode Transportasi Lengkap
              </h2>
              <p className="text-xs text-slate-400">
                Pilih layanan sesuai kebutuhan perjalanan harian, keluarga, mobil listrik EV, sekolah, kantor, atau wisata.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(data?.rideModes || []).map((mode) => (
                <button
                  key={mode.key}
                  onClick={() => setSelectedRideMode(mode.key)}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selectedRideMode === mode.key
                      ? 'border-blue-500 bg-blue-600/20'
                      : `${subCardCls} hover:border-blue-500/50`
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold">{mode.label}</p>
                    <span className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                      {mode.capacity} Kursi
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Tarif min. {formatMoney(mode.minFareIdr)} {mode.isElectric ? '· Zero Emission EV' : ''}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-5 rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h3 className="text-sm font-bold font-display">Konfigurasi Perjalanan & Tarif</h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Lokasi Jemput</label>
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Tujuan Perjalanan</label>
                <input
                  value={dropoffAddress}
                  onChange={(e) => setDropoffAddress(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-400 block mb-1">Jarak (km)</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(Math.max(0.5, Number(e.target.value) || 1))}
                    className={`w-full rounded-xl border px-3 py-2 tabular-nums ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Kode Promo</label>
                  <input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="GOVAHEMAT"
                    className={`w-full rounded-xl border px-3 py-2 uppercase ${inputCls}`}
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Metode Pembayaran</label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as 'cash' | 'wallet' | 'bank_transfer' | 'qris')
                  }
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                >
                  <option value="cash">Tunai di Tujuan (Cash)</option>
                  <option value="wallet">GOVA Wallet (Saldo Ledger Terverifikasi)</option>
                  <option value="qris">QRIS (Gateway Pembayaran)</option>
                  <option value="bank_transfer">Transfer Bank (Gateway Pembayaran)</option>
                </select>
              </div>
            </div>

            {quote && (
              <div className={`rounded-xl border p-3.5 space-y-1 text-xs ${subCardCls}`}>
                <div className="flex justify-between">
                  <span className="text-slate-400">Estimasi Waktu / Jarak</span>
                  <span className="font-bold tabular-nums">
                    {quote.etaMinutes} menit · {quote.distanceKm} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tarif Awal</span>
                  <span className="tabular-nums">{formatMoney(quote.estimatedFare)}</span>
                </div>
                {quote.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Diskon ({quote.appliedPromoCode})</span>
                    <span className="tabular-nums">- {formatMoney(quote.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-slate-800">
                  <span>Total Estimasi</span>
                  <span className="text-emerald-400 tabular-nums">{formatMoney(quote.finalFare)}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                onClick={() => handleBookService('ride', selectedRideMode)}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                Pesan GOVA Ride Sekarang
              </button>
              <button
                onClick={() => setActiveTab('maps')}
                className="w-full rounded-xl border border-slate-700 py-2 text-xs font-semibold hover:border-blue-500 cursor-pointer"
              >
                Hitung Jarak Akurat via GOVA Maps
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. GOVA FOOD */}
      {!loading && activeTab === 'food' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-4">
            <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
              <div>
                <h2 className="text-lg font-extrabold font-display">GOVA FOOD — Kuliner & UMKM</h2>
                <p className="text-xs text-slate-400">Restoran, Warung, Kafe, dan Mitra UMKM Terverifikasi.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Semua', 'Restoran', 'Warung', 'Kafe'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFoodFilter(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                      foodFilter === cat
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(data?.catalogItems || [])
                .filter(
                  (item) =>
                    item.serviceVertical === 'food' &&
                    (foodFilter === 'Semua' || item.category === foodFilter)
                )
                .map((item) => (
                  <div key={item.id} className={`rounded-2xl border overflow-hidden flex flex-col ${cardCls}`}>
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold text-emerald-500 uppercase">{item.category}</p>
                        <h4 className="text-sm font-bold mt-0.5">{item.name}</h4>
                        <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold tabular-nums">
                          {formatMoney(item.priceIdr)}
                        </span>
                        <button
                          onClick={() =>
                            setCart((prev) => {
                              const idx = prev.findIndex((c) => c.itemId === item.id);
                              if (idx >= 0) {
                                return prev.map((c, i) =>
                                  i === idx ? { ...c, qty: c.qty + 1 } : c
                                );
                              }
                              return [
                                ...prev,
                                {
                                  itemId: item.id,
                                  partnerId: item.partnerId,
                                  name: item.name,
                                  priceIdr: item.priceIdr,
                                  qty: 1,
                                  vertical: 'food',
                                },
                              ];
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className={`lg:col-span-4 rounded-2xl border p-5 space-y-4 h-fit ${cardCls}`}>
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-bold">Keranjang GOVA Food</h3>
            </div>
            {foodCart.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada makanan atau minuman di keranjang.</p>
            ) : (
              <div className="space-y-2.5">
                {foodCart.map((c) => (
                  <div key={c.itemId} className={`rounded-xl border p-2.5 text-xs flex justify-between items-center ${subCardCls}`}>
                    <div>
                      <p className="font-bold">{c.name}</p>
                      <p className="text-slate-400 tabular-nums">
                        {c.qty} × {formatMoney(c.priceIdr)}
                      </p>
                    </div>
                    <button
                      onClick={() => setCart((prev) => prev.filter((x) => x.itemId !== c.itemId))}
                      className="text-red-400 text-[11px] hover:underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
                <div className="text-xs space-y-2 pt-2 border-t border-slate-800">
                  <input
                    value={dropoffAddress}
                    onChange={(e) => setDropoffAddress(e.target.value)}
                    placeholder="Alamat Pengantaran"
                    className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                  <p className="font-extrabold flex justify-between">
                    <span>Subtotal Item:</span>
                    <span className="tabular-nums text-emerald-400">
                      {formatMoney(foodCart.reduce((acc, c) => acc + c.priceIdr * c.qty, 0))}
                    </span>
                  </p>
                  <button
                    onClick={() =>
                      handleBookService(
                        'food',
                        'pengantaran_makanan',
                        foodCart.map((c) => ({
                          itemId: c.itemId,
                          name: c.name,
                          qty: c.qty,
                          priceIdr: c.priceIdr,
                        })),
                        foodCart[0]?.partnerId
                      )
                    }
                    className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                  >
                    Checkout & Lacak Pesanan
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. GOVA SEND */}
      {!loading && activeTab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h2 className="text-lg font-extrabold font-display">
              GOVA SEND — Kurir Instan, Dokumen & Kargo Antarkota
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(data?.sendModes || []).map((mode) => (
                <button
                  key={mode.key}
                  onClick={() => setSelectedSendMode(mode.key)}
                  className={`rounded-xl border p-3 text-left cursor-pointer ${
                    selectedSendMode === mode.key
                      ? 'border-red-500 bg-red-600/15'
                      : `${subCardCls} hover:border-red-500/50`
                  }`}
                >
                  <p className="text-xs font-extrabold">{mode.label}</p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Mulai {formatMoney(mode.minFareIdr)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <h3 className="text-sm font-bold font-display">Detail Pengiriman Paket</h3>
            <input
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Alamat Pengirim"
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <input
              value={dropoffAddress}
              onChange={(e) => setDropoffAddress(e.target.value)}
              placeholder="Alamat Penerima"
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={sendItemDesc}
                onChange={(e) => setSendItemDesc(e.target.value)}
                placeholder="Isi Paket / Dokumen"
                className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <input
                type="datetime-local"
                value={sendSchedule}
                onChange={(e) => setSendSchedule(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
              />
            </div>
            {quote && (
              <div className={`rounded-xl border p-3 flex justify-between font-bold ${subCardCls}`}>
                <span>Estimasi Ongkir ({quote.distanceKm} km):</span>
                <span className="text-emerald-400 tabular-nums">{formatMoney(quote.finalFare)}</span>
              </div>
            )}
            <button
              onClick={() =>
                handleBookService('send', selectedSendMode, [], undefined, {
                  packageDescription: sendItemDesc,
                  scheduledAt: sendSchedule,
                })
              }
              className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-xs font-extrabold text-white cursor-pointer"
            >
              Kirim Paket & Aktifkan Pelacakan Live
            </button>
          </div>
        </div>
      )}

      {/* 5. GOVA MART */}
      {!loading && activeTab === 'mart' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-4">
            <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
              <div>
                <h2 className="text-lg font-extrabold font-display">
                  GOVA MART — Kebutuhan Rumah, Elektronik & Apotek Berizin
                </h2>
                <p className="text-xs text-slate-400">
                  Supermarket, Minimarket, Toko Elektronik, Apotek Berizin resmi, Pakaian & Toko Lokal.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Semua', 'Supermarket', 'Minimarket', 'Apotek Berizin', 'Toko Elektronik', 'Toko Pakaian'].map(
                  (cat) => (
                    <button
                      key={cat}
                      onClick={() => setMartFilter(cat)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                        martFilter === cat
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'border-slate-700 hover:border-blue-500'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(data?.catalogItems || [])
                .filter(
                  (item) =>
                    item.serviceVertical === 'mart' &&
                    (martFilter === 'Semua' || item.category === martFilter)
                )
                .map((item) => (
                  <div key={item.id} className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
                    <p className="text-[11px] font-bold text-blue-400 uppercase">{item.category}</p>
                    <h4 className="text-sm font-bold">{item.name}</h4>
                    <p className="text-xs text-slate-400">{item.description}</p>
                    {item.requiresLicenseNote && (
                      <p className="text-[11px] text-amber-400 bg-amber-950/30 border border-amber-800/50 rounded-lg px-2.5 py-1.5">
                        {item.requiresLicenseNote}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatMoney(item.priceIdr)}
                      </span>
                      <button
                        onClick={() =>
                          setCart((prev) => {
                            const idx = prev.findIndex((c) => c.itemId === item.id);
                            if (idx >= 0) {
                              return prev.map((c, i) =>
                                i === idx ? { ...c, qty: c.qty + 1 } : c
                              );
                            }
                            return [
                              ...prev,
                              {
                                itemId: item.id,
                                partnerId: item.partnerId,
                                name: item.name,
                                priceIdr: item.priceIdr,
                                qty: 1,
                                vertical: 'mart',
                              },
                            ];
                          })
                        }
                        className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        + Keranjang
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          <div className={`lg:col-span-4 rounded-2xl border p-5 space-y-4 h-fit ${cardCls}`}>
            <h3 className="text-sm font-bold">Keranjang GOVA Mart</h3>
            {martCart.length === 0 ? (
              <p className="text-xs text-slate-400">Keranjang belanja masih kosong.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {martCart.map((c) => (
                  <div key={c.itemId} className={`rounded-xl border p-2.5 flex justify-between ${subCardCls}`}>
                    <span>
                      {c.qty}× {c.name}
                    </span>
                    <span className="font-bold tabular-nums">{formatMoney(c.priceIdr * c.qty)}</span>
                  </div>
                ))}
                <button
                  onClick={() =>
                    handleBookService(
                      'mart',
                      'belanja_harian',
                      martCart.map((c) => ({
                        itemId: c.itemId,
                        name: c.name,
                        qty: c.qty,
                        priceIdr: c.priceIdr,
                      })),
                      martCart[0]?.partnerId
                    )
                  }
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-extrabold text-white cursor-pointer"
                >
                  Pesan Belanja Sekarang
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. GOVA MAPS */}
      {!loading && activeTab === 'maps' && (
        <GovaMapsCenter
          isLightTheme={isLightTheme}
          locationConsent={locationConsent}
          onUpdateConsent={(c) => {
            setLocationConsent(c);
            handleSavePreferences({ locationConsent: c });
          }}
          onlineDrivers={data?.onlineDriversPublic || []}
          locationHistory={data?.userData?.locationHistory || []}
          onSaveDeviceLocation={(lat, lng) => handleSaveDeviceLocation(lat, lng, 'customer')}
          onRouteComputed={handleRouteComputed}
        />
      )}

      {/* 7. GOVA DRIVER */}
      {!loading && activeTab === 'driver' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <div className={`rounded-2xl border p-5 space-y-4 ${cardCls}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold font-display">GOVA DRIVER CENTER</h2>
                  <p className="text-xs text-slate-400">
                    Pendaftaran mitra pengemudi, verifikasi SIM & kendaraan, kontrol Online/Offline & penghasilan.
                  </p>
                </div>
                {data?.userData?.driverProfile && (
                  <button
                    onClick={() => handleToggleDriverOnline(!data.userData?.driverProfile?.isOnline)}
                    className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white cursor-pointer ${
                      data.userData.driverProfile.isOnline
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-slate-700 hover:bg-slate-600'
                    }`}
                  >
                    {data.userData.driverProfile.isOnline ? 'STATUS: ONLINE' : 'STATUS: OFFLINE'}
                  </button>
                )}
              </div>

              {data?.userData?.driverProfile && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className={`rounded-xl border p-3 ${subCardCls}`}>
                    <p className="text-slate-400">Kode Driver</p>
                    <p className="font-extrabold mt-0.5">{data.userData.driverProfile.driverCode}</p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subCardCls}`}>
                    <p className="text-slate-400">Verifikasi</p>
                    <p className="font-extrabold text-amber-400 uppercase mt-0.5">
                      {data.userData.driverProfile.verificationStatus}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subCardCls}`}>
                    <p className="text-slate-400">Trip / Rating</p>
                    <p className="font-extrabold tabular-nums mt-0.5">
                      {data.userData.driverProfile.totalTrips} · {data.userData.driverProfile.ratingAvg}★
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3 ${subCardCls}`}>
                    <p className="text-slate-400">Pendapatan</p>
                    <p className="font-extrabold text-emerald-400 tabular-nums mt-0.5">
                      {formatMoney(data.userData.driverProfile.earningsIdr)}
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleDriverRegister} className="space-y-3 text-xs">
                <p className="font-bold">Daftar / Perbarui Data Kendaraan & SIM</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={drvCategory}
                    onChange={(e) => setDrvCategory(e.target.value)}
                    className={`rounded-xl border px-3 py-2 ${inputCls}`}
                  >
                    {(data?.rideModes || []).map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={drvBrand}
                    onChange={(e) => setDrvBrand(e.target.value)}
                    placeholder="Merek Kendaraan (mis. Honda / Hyundai)"
                    required
                    className={`rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                  <input
                    value={drvModel}
                    onChange={(e) => setDrvModel(e.target.value)}
                    placeholder="Model (mis. PCX / Ioniq 5)"
                    required
                    className={`rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                  <input
                    value={drvPlate}
                    onChange={(e) => setDrvPlate(e.target.value)}
                    placeholder="Pelat Nomor (mis. B 1234 GVA)"
                    required
                    className={`rounded-xl border px-3 py-2 uppercase ${inputCls}`}
                  />
                  <input
                    value={drvSim}
                    onChange={(e) => setDrvSim(e.target.value)}
                    placeholder="Nomor SIM (dienkripsi AES-256)"
                    required
                    className={`rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                  <input
                    type="date"
                    value={drvExpiry}
                    onChange={(e) => setDrvExpiry(e.target.value)}
                    className={`rounded-xl border px-3 py-2 ${inputCls}`}
                  />
                </div>
                <input
                  value={drvPhotoUrl}
                  onChange={(e) => setDrvPhotoUrl(e.target.value)}
                  placeholder="URL Foto Kendaraan Resmi (opsional)"
                  className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-extrabold text-white cursor-pointer"
                >
                  Simpan & Ajukan Verifikasi Driver
                </button>
              </form>
            </div>
          </div>

          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Antrean Order Driver & Pengantaran</h3>
              <img
                src="/src/assets/images/gova_driver_fleet_1795781668990.jpg"
                alt="Armada Driver GOVA"
                referrerPolicy="no-referrer"
                className="w-16 h-10 rounded-lg object-cover border border-slate-700"
              />
            </div>
            {(data?.userData?.driverDispatchQueue || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                Daftar sebagai mitra driver untuk melihat & mengambil order masuk secara real-time.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {(data?.userData?.driverDispatchQueue || []).map((ord) => (
                  <div key={ord.id} className={`rounded-xl border p-3 text-xs space-y-2 ${subCardCls}`}>
                    <div className="flex justify-between font-bold">
                      <span>
                        {ord.orderCode} ({ord.serviceType.toUpperCase()} · {ord.subService})
                      </span>
                      <span className="text-emerald-400 tabular-nums">{formatMoney(ord.finalFare)}</span>
                    </div>
                    <p className="text-slate-400">
                      {ord.pickupAddress} → {ord.dropoffAddress} ({ord.distanceKm} km)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ord.orderStatus === 'requested' && (
                        <button
                          onClick={() => handleOrderAction(ord.id, 'accept')}
                          className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
                        >
                          Terima Order
                        </button>
                      )}
                      {ord.orderStatus === 'accepted' && (
                        <>
                          <button
                            onClick={() => handleOrderAction(ord.id, 'arriving')}
                            className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white cursor-pointer"
                          >
                            Menuju Penjemputan
                          </button>
                          <button
                            onClick={() => handleOrderAction(ord.id, 'reject')}
                            className="rounded-lg border border-red-500/60 px-3 py-1 text-red-400 cursor-pointer"
                          >
                            Lepas Order
                          </button>
                        </>
                      )}
                      {ord.orderStatus === 'arriving' && (
                        <button
                          onClick={() => handleOrderAction(ord.id, 'in_progress')}
                          className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white cursor-pointer"
                        >
                          Mulai Perjalanan
                        </button>
                      )}
                      {ord.orderStatus === 'in_progress' && (
                        <button
                          onClick={() => handleOrderAction(ord.id, 'complete')}
                          className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
                        >
                          Selesaikan & Catat Pendapatan
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. GOVA PARTNER */}
      {!loading && activeTab === 'partner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handlePartnerRegister} className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <h2 className="text-lg font-extrabold font-display">GOVA PARTNER — Pendaftaran Mitra Bisnis</h2>
            <p className="text-slate-400">
              Terbuka untuk Perusahaan Transportasi, Pemilik Armada, Rental Kendaraan, Restoran, Toko, UMKM & Perusahaan Logistik.
            </p>
            <input
              value={ptrName}
              onChange={(e) => setPtrName(e.target.value)}
              placeholder="Nama Usaha / Perusahaan"
              required
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={ptrType}
                onChange={(e) => setPtrType(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              >
                <option value="Restoran">Restoran</option>
                <option value="Warung & UMKM">Warung & UMKM</option>
                <option value="Supermarket / Toko">Supermarket / Toko</option>
                <option value="Apotek Berizin">Apotek Berizin</option>
                <option value="Perusahaan Transportasi">Perusahaan Transportasi</option>
                <option value="Pemilik Armada & Rental">Pemilik Armada & Rental</option>
                <option value="Perusahaan Logistik">Perusahaan Logistik</option>
              </select>
              <select
                value={ptrVertical}
                onChange={(e) => setPtrVertical(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              >
                <option value="food">Layanan Food</option>
                <option value="mart">Layanan Mart</option>
                <option value="ride">Layanan Ride / Rental</option>
                <option value="send">Layanan Send / Logistik</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={ptrCity}
                onChange={(e) => setPtrCity(e.target.value)}
                placeholder="Kota Operasional"
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <input
                value={ptrLicense}
                onChange={(e) => setPtrLicense(e.target.value)}
                placeholder="Nomor Izin / NIB / SIA"
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
            </div>
            <input
              value={ptrAddress}
              onChange={(e) => setPtrAddress(e.target.value)}
              placeholder="Alamat Lengkap Usaha"
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Daftarkan Mitra Bisnis ke GOVA
            </button>
          </form>

          <form onSubmit={handleAddPartnerCatalog} className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <h3 className="text-sm font-bold font-display">Tambah Menu / Produk Katalog Mitra</h3>
            <select
              value={catPartnerId}
              onChange={(e) => setCatPartnerId(Number(e.target.value))}
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            >
              {myOwnedPartners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.businessName} ({p.partnerType})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Nama Produk / Menu"
                required
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <input
                type="number"
                min={1000}
                value={catPrice}
                onChange={(e) => setCatPrice(Number(e.target.value) || 1000)}
                placeholder="Harga (IDR)"
                required
                className={`rounded-xl border px-3 py-2 tabular-nums ${inputCls}`}
              />
            </div>
            <textarea
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Deskripsi singkat produk..."
              rows={3}
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Tambahkan ke Katalog Publik GOVA
            </button>
          </form>
        </div>
      )}

      {/* 9. GOVA IDENTITY & SAFETY */}
      {!loading && activeTab === 'identity_safety' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveIdentity} className={`lg:col-span-6 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold font-display flex items-center gap-2">
                <IdCard className="w-4 h-4 text-blue-500" />
                GOVA IDENTITY (Privasi & Enkripsi KTP/SIM)
              </h2>
              {data?.userData?.identity && (
                <span className="font-bold text-emerald-400 uppercase">
                  {data.userData.identity.verificationStatus}
                </span>
              )}
            </div>
            <p className="text-slate-400">
              Nomor KTP/SIM, alamat rumah, dan referensi dokumen dienkripsi di server. Pengguna lain tidak pernah dapat melihat data sensitif Anda.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={idFullName}
                onChange={(e) => setIdFullName(e.target.value)}
                placeholder="Nama Lengkap Sesuai Identitas"
                required
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <input
                value={idPhone}
                onChange={(e) => setIdPhone(e.target.value)}
                placeholder="Nomor Telepon Aktif"
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              >
                <option value="KTP">KTP</option>
                <option value="SIM">SIM</option>
                <option value="PASPOR">Paspor</option>
              </select>
              <input
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder={
                  data?.userData?.identity?.idNumberMasked
                    ? `Tersimpan: ${data.userData.identity.idNumberMasked} (isi untuk ganti)`
                    : 'Nomor KTP / SIM / Paspor'
                }
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
            </div>
            <input
              value={idAddress}
              onChange={(e) => setIdAddress(e.target.value)}
              placeholder={
                data?.userData?.identity?.hasHomeAddress
                  ? 'Alamat rumah terenkripsi sudah tersimpan (isi jika ingin perbarui)'
                  : 'Alamat Rumah Lengkap (dienkripsi privat)'
              }
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <input
              value={idDocRef}
              onChange={(e) => setIdDocRef(e.target.value)}
              placeholder="Referensi Dokumen Verifikasi Resmi (opsional)"
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={idEmergencyName}
                onChange={(e) => setIdEmergencyName(e.target.value)}
                placeholder="Nama Kontak Darurat"
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
              <input
                value={idEmergencyPhone}
                onChange={(e) => setIdEmergencyPhone(e.target.value)}
                placeholder="Telepon Kontak Darurat"
                className={`rounded-xl border px-3 py-2 ${inputCls}`}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hideContact}
                onChange={(e) => setHideContact(e.target.checked)}
              />
              <span>Sembunyikan nomor telepon asli dari mitra/pengguna lain</span>
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Simpan Identitas Terenkripsi
            </button>
          </form>

          <div className={`lg:col-span-6 rounded-2xl border p-5 space-y-4 text-xs ${cardCls}`}>
            <h2 className="text-base font-extrabold font-display flex items-center gap-2 text-red-500">
              <Siren className="w-4 h-4" />
              {t.sosLabel}
            </h2>
            <p className="text-slate-400">
              Tombol darurat SOS menyertakan koordinat GPS asli perangkat (jika diizinkan) ke tim keamanan GOVA. Layanan darurat nasional RI: 112 / 110 / 118.
            </p>
            <select
              value={sosType}
              onChange={(e) => setSosType(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            >
              <option value="sos_emergency">Tombol Darurat SOS Perjalanan</option>
              <option value="incident_report">Laporan Insiden / Kecelakaan</option>
              <option value="driver_report">Laporan Perilaku Driver</option>
              <option value="customer_report">Laporan Pelanggan</option>
            </select>
            <textarea
              value={sosDesc}
              onChange={(e) => setSosDesc(e.target.value)}
              rows={3}
              placeholder="Jelaskan kondisi darurat atau detail laporan keselamatan..."
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <button
              onClick={() =>
                handleSubmitSafety(
                  sosType,
                  sosDesc || 'Permintaan bantuan keselamatan darurat GOVA SOS',
                  sosType === 'sos_emergency' ? 'critical' : 'high'
                )
              }
              className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Kirim Peringatan SOS / Laporan Resmi
            </button>

            <div className={`rounded-xl border p-3.5 space-y-2 ${subCardCls}`}>
              <p className="font-bold">Bagikan & Lacak Status Perjalanan Bersama</p>
              <div className="flex gap-2">
                <input
                  value={shareLookupToken}
                  onChange={(e) => setShareLookupToken(e.target.value)}
                  placeholder="Masukkan Token Share Perjalanan"
                  className={`flex-1 rounded-xl border px-3 py-1.5 ${inputCls}`}
                />
                <button
                  onClick={async () => {
                    if (!shareLookupToken.trim()) return;
                    const res = await fetch(
                      `/api/gova/orders/share/${encodeURIComponent(shareLookupToken.trim())}`
                    );
                    const json = await res.json();
                    if (res.ok) setSharedTripResult(json.sharedTrip);
                    else notify('err', json.error || 'Token tidak ditemukan.');
                  }}
                  className="rounded-xl bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                >
                  Lacak
                </button>
              </div>
              {sharedTripResult && (
                <p className="text-emerald-400">
                  Order {String(sharedTripResult.orderCode)} · Status:{' '}
                  <strong>{String(sharedTripResult.orderStatus).toUpperCase()}</strong> ·{' '}
                  {String(sharedTripResult.pickupArea)} → {String(sharedTripResult.dropoffArea)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 10. GOVA PAYMENT */}
      {!loading && activeTab === 'payment' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreatePaymentIntent} className={`lg:col-span-5 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <h2 className="text-base font-extrabold font-display flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-500" />
              {t.walletTitle}
            </h2>
            <div className={`rounded-xl border p-4 ${subCardCls}`}>
              <p className="text-slate-400">Saldo Terverifikasi Saat Ini</p>
              <p className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-1">
                {formatMoney(data?.userData?.walletBalanceIdr ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Status Gateway Server:{' '}
                {data?.gatewayConfigured
                  ? 'Terkonfigurasi (Menunggu verifikasi webhook)'
                  : 'Mode Ledger & Tunai (Gateway eksternal belum disetel)'}
              </p>
            </div>
            <select
              value={payTxType}
              onChange={(e) => setPayTxType(e.target.value as 'deposit' | 'bill')}
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            >
              <option value="deposit">Isi Saldo (Top Up Resmi)</option>
              <option value="bill">Pembayaran Tagihan</option>
            </select>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as 'qris' | 'bank_transfer' | 'wallet')}
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            >
              <option value="qris">QRIS Resmi</option>
              <option value="bank_transfer">Transfer Bank</option>
              <option value="wallet">Potong Saldo GOVA Wallet</option>
            </select>
            <input
              type="number"
              min={1000}
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value) || 1000)}
              className={`w-full rounded-xl border px-3 py-2 tabular-nums ${inputCls}`}
            />
            <input
              value={payDesc}
              onChange={(e) => setPayDesc(e.target.value)}
              placeholder="Keterangan transaksi"
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Buat Intent Pembayaran / Tagihan
            </button>
          </form>

          <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-3 text-xs ${cardCls}`}>
            <h3 className="text-sm font-bold font-display">Laporan Transaksi Ledger GOVA</h3>
            {(data?.userData?.transactions || []).length === 0 ? (
              <p className="text-slate-400">Belum ada riwayat transaksi keuangan GOVA.</p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {(data?.userData?.transactions || []).map((tx) => (
                  <div key={tx.id} className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${subCardCls}`}>
                    <div>
                      <p className="font-bold">
                        {tx.txCode} · {tx.description}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {tx.txType.toUpperCase()} · {tx.method.toUpperCase()} · Status:{' '}
                        <span className="font-bold text-amber-400">{tx.status}</span>
                      </p>
                    </div>
                    <span className="font-extrabold tabular-nums">{formatMoney(tx.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 11. GOVA GLOBAL & SETTINGS */}
      {!loading && activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className={`rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h2 className="text-base font-extrabold font-display flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-500" />
              GOVA GLOBAL — Multi-Bahasa, Negara & Mata Uang
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(data?.regions || []).map((r) => (
                <button
                  key={r.countryCode}
                  onClick={() => {
                    setCountryCode(r.countryCode);
                    setLangCode(r.languageCode);
                    handleSavePreferences({
                      countryCode: r.countryCode,
                      currencyCode: r.currencyCode,
                      languageCode: r.languageCode,
                      timezone: r.timezone,
                    });
                    notify('ok', `Wilayah & bahasa diubah ke ${r.countryName} (${r.languageName}).`);
                  }}
                  className={`rounded-xl border p-3 text-left cursor-pointer ${
                    countryCode === r.countryCode
                      ? 'border-blue-500 bg-blue-600/20'
                      : `${subCardCls} hover:border-blue-500/50`
                  }`}
                >
                  <p className="font-extrabold">
                    {r.countryName} ({r.countryCode})
                  </p>
                  <p className="text-slate-400 mt-0.5">
                    {r.currencyCode} ({r.currencySymbol}) · {r.languageName}
                  </p>
                  <p className="text-[11px] text-emerald-400 mt-0.5">{r.timezone}</p>
                </button>
              ))}
            </div>
          </div>

          <div className={`rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h2 className="text-base font-extrabold font-display">
              Pengaturan Tema, Privasi, Lokasi & Aksesibilitas
            </h2>
            <label className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer ${subCardCls}`}>
              <span>Mode Tampilan Terang (Light Mode)</span>
              <input
                type="checkbox"
                checked={isLightTheme}
                onChange={(e) => {
                  setIsLightTheme(e.target.checked);
                  handleSavePreferences({ themeMode: e.target.checked ? 'light' : 'dark' });
                }}
              />
            </label>
            <label className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer ${subCardCls}`}>
              <span>Teks Besar Aksesibilitas</span>
              <input
                type="checkbox"
                checked={largeText}
                onChange={(e) => {
                  setLargeText(e.target.checked);
                  handleSavePreferences({ accessibilityLargeText: e.target.checked });
                }}
              />
            </label>
            <label className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer ${subCardCls}`}>
              <span>Izin Lokasi GPS Perangkat (Dapat Dicabut Kapan Saja)</span>
              <input
                type="checkbox"
                checked={locationConsent}
                onChange={(e) => {
                  setLocationConsent(e.target.checked);
                  handleSavePreferences({ locationConsent: e.target.checked });
                }}
              />
            </label>
          </div>
        </div>
      )}

      {/* 12. GOVA LEGAL CENTER */}
      {!loading && activeTab === 'legal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h2 className="text-base font-extrabold font-display flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-500" />
              GOVA LEGAL CENTER — PT GENVAR WORLD
            </h2>
            <div className={`rounded-xl border p-3.5 space-y-1.5 ${subCardCls}`}>
              <p className="font-bold">1. Syarat Penggunaan & Ketentuan Driver / Mitra</p>
              <p className="text-slate-400">
                Pengguna, Driver, dan Mitra Bisnis wajib menggunakan identitas sah, mematuhi standar keselamatan jalan raya, serta menjaga etika layanan di ekosistem PT GENVAR WORLD.
              </p>
            </div>
            <div className={`rounded-xl border p-3.5 space-y-1.5 ${subCardCls}`}>
              <p className="font-bold">2. Kebijakan Privasi & Integrasi Google Maps Platform</p>
              <p className="text-slate-400">
                Data identitas sensitif (KTP/SIM/alamat) dienkripsi AES-256-GCM. Modul GOVA Maps menggunakan Google Maps Platform; penggunaan fitur peta dan lokasi tunduk pada{' '}
                <a
                  href="https://maps.google.com/help/terms_maps/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 underline"
                >
                  Google Maps End User Additional Terms
                </a>{' '}
                dan{' '}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 underline"
                >
                  Google Privacy Policy
                </a>
                .
              </p>
            </div>
            <div className={`rounded-xl border p-3.5 space-y-1.5 ${subCardCls}`}>
              <p className="font-bold">3. Perizinan Operasional, Pembayaran & Perlindungan Konsumen</p>
              <p className="text-slate-400">
                Produk farmasi hanya dilayani oleh Apotek Berizin SIA/SIPA. Saldo dompet dicatat secara transparan di ledger server dan pengembalian dana diproses resmi oleh Admin Keuangan GOVA.
              </p>
            </div>
          </div>

          <div className={`lg:col-span-5 rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Headphones className="w-4 h-4 text-emerald-500" />
              Pengaduan Resmi & Perlindungan Konsumen
            </h3>
            <textarea
              value={legalComplaint}
              onChange={(e) => setLegalComplaint(e.target.value)}
              rows={5}
              placeholder="Sampaikan keluhan layanan, sengketa transaksi, atau permintaan perlindungan konsumen..."
              className={`w-full rounded-xl border px-3 py-2 ${inputCls}`}
            />
            <button
              onClick={() => handleSubmitSafety('consumer_complaint', legalComplaint, 'medium')}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-extrabold text-white cursor-pointer"
            >
              Kirim Pengaduan Konsumen Resmi
            </button>
          </div>
        </div>
      )}

      {/* 13. GOVA ADMIN CONTROL CENTER */}
      {!loading && activeTab === 'admin' && (isOwner || isAdmin) && (
        <div className="space-y-5 text-xs">
          <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-3 ${cardCls}`}>
            <div>
              <h2 className="text-lg font-extrabold font-display">GOVA ADMIN CONTROL CENTER</h2>
              <p className="text-slate-400">
                Kelola tarif, wilayah operasional, verifikasi identitas & driver, promo, refund & ekspor backup JSON.
              </p>
            </div>
            <button
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh Backup JSON GOVA
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
              <p className="font-bold">Pengaturan Tarif Dasar (IDR)</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={adminFareSettings.baseFareRideIdr || 10000}
                  onChange={(e) =>
                    setAdminFareSettings((s) => ({ ...s, baseFareRideIdr: Number(e.target.value) }))
                  }
                  className={`rounded-xl border px-2.5 py-1.5 tabular-nums ${inputCls}`}
                  placeholder="Base Ride"
                />
                <input
                  type="number"
                  value={adminFareSettings.perKmRideIdr || 3500}
                  onChange={(e) =>
                    setAdminFareSettings((s) => ({ ...s, perKmRideIdr: Number(e.target.value) }))
                  }
                  className={`rounded-xl border px-2.5 py-1.5 tabular-nums ${inputCls}`}
                  placeholder="Per Km Ride"
                />
              </div>
              <button
                onClick={async () => {
                  const res = await authFetch('/api/gova/admin/settings', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(adminFareSettings),
                  });
                  if (res.ok) notify('ok', 'Tarif GOVA berhasil diperbarui.');
                }}
                className="w-full rounded-xl bg-blue-600 py-2 font-bold text-white cursor-pointer"
              >
                Simpan Tarif Global
              </button>
            </div>

            <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
              <p className="font-bold">Buat Kode Promo Baru</p>
              <input
                value={newPromoCode}
                onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                placeholder="Kode Promo (mis. GOVA2027)"
                className={`w-full rounded-xl border px-2.5 py-1.5 uppercase ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newPromoTitle}
                  onChange={(e) => setNewPromoTitle(e.target.value)}
                  placeholder="Judul Promo"
                  className={`rounded-xl border px-2.5 py-1.5 ${inputCls}`}
                />
                <input
                  type="number"
                  value={newPromoPercent}
                  onChange={(e) => setNewPromoPercent(Number(e.target.value))}
                  placeholder="%"
                  className={`rounded-xl border px-2.5 py-1.5 tabular-nums ${inputCls}`}
                />
              </div>
              <button
                onClick={async () => {
                  const res = await authFetch('/api/gova/admin/promos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      code: newPromoCode,
                      title: newPromoTitle,
                      discountPercent: newPromoPercent,
                    }),
                  });
                  if (res.ok) {
                    setNewPromoCode('');
                    setNewPromoTitle('');
                    notify('ok', 'Promo baru ditambahkan.');
                    fetchBootstrap();
                  }
                }}
                className="w-full rounded-xl bg-emerald-600 py-2 font-bold text-white cursor-pointer"
              >
                Terbitkan Promo
              </button>
            </div>

            <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
              <p className="font-bold">Proses Refund Resmi ke Wallet</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={refundUserId || ''}
                  onChange={(e) => setRefundUserId(Number(e.target.value))}
                  placeholder="User ID"
                  className={`rounded-xl border px-2 py-1.5 ${inputCls}`}
                />
                <input
                  type="number"
                  value={refundOrderId || ''}
                  onChange={(e) => setRefundOrderId(Number(e.target.value))}
                  placeholder="Order ID"
                  className={`rounded-xl border px-2 py-1.5 ${inputCls}`}
                />
                <input
                  type="number"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(Number(e.target.value))}
                  placeholder="Nominal"
                  className={`rounded-xl border px-2 py-1.5 ${inputCls}`}
                />
              </div>
              <input
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Alasan Refund"
                className={`w-full rounded-xl border px-2.5 py-1.5 ${inputCls}`}
              />
              <button
                onClick={async () => {
                  const res = await authFetch('/api/gova/admin/refunds', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      userId: refundUserId,
                      orderId: refundOrderId || undefined,
                      amount: refundAmount,
                      reason: refundReason,
                    }),
                  });
                  const json = await res.json();
                  if (res.ok) notify('ok', `Refund ${json.refundTransaction.txCode} diproses.`);
                  else notify('err', json.error || 'Gagal memproses refund.');
                }}
                className="w-full rounded-xl bg-amber-600 py-2 font-bold text-white cursor-pointer"
              >
                Kirim Refund Resmi
              </button>
            </div>
          </div>

          {adminOverview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
                <p className="font-bold flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-blue-400" />
                  Verifikasi Driver ({adminOverview.drivers.length}) & Identitas ({adminOverview.identities.length})
                </p>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {adminOverview.drivers.map(
                    (d) =>
                      d && (
                        <div key={d.id} className={`rounded-xl border p-2.5 flex justify-between items-center ${subCardCls}`}>
                          <span>
                            {d.driverCode} · {d.vehicleBrand} {d.vehicleModel} ({d.plateNumber}) —{' '}
                            <strong>{d.verificationStatus}</strong>
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={async () => {
                                await authFetch(`/api/gova/admin/drivers/${d.id}`, {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ verificationStatus: 'verified' }),
                                });
                                loadAdminOverview();
                              }}
                              className="rounded-lg bg-emerald-600 px-2 py-1 text-white font-bold cursor-pointer"
                            >
                              Verifikasi
                            </button>
                            <button
                              onClick={async () => {
                                await authFetch(`/api/gova/admin/drivers/${d.id}`, {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ verificationStatus: 'suspended' }),
                                });
                                loadAdminOverview();
                              }}
                              className="rounded-lg bg-red-600 px-2 py-1 text-white font-bold cursor-pointer"
                            >
                              Suspend
                            </button>
                          </div>
                        </div>
                      )
                  )}
                </div>
              </div>

              <div className={`rounded-2xl border p-4 space-y-2.5 ${cardCls}`}>
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-400" />
                  Insiden Keselamatan & Pengaduan ({adminOverview.incidents.length})
                </p>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {adminOverview.incidents.map((inc) => (
                    <div key={inc.id} className={`rounded-xl border p-2.5 flex justify-between items-center gap-2 ${subCardCls}`}>
                      <div className="min-w-0">
                        <p className="font-bold">
                          #{inc.id} {inc.incidentType} ({inc.severity}) · {inc.status}
                        </p>
                        <p className="text-slate-400 truncate">{inc.description}</p>
                      </div>
                      <button
                        onClick={async () => {
                          await authFetch(`/api/gova/admin/incidents/${inc.id}`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'resolved', adminNotes: 'Ditangani Admin GOVA' }),
                          });
                          loadAdminOverview();
                        }}
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-white font-bold shrink-0 cursor-pointer"
                      >
                        Tandai Selesai
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
