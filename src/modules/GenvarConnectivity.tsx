import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  Globe,
  Headphones,
  Home,
  Layers,
  Lock,
  Phone,
  PlugZap,
  Radio,
  Router,
  Search,
  Server,
  ShieldCheck,
  ShoppingCart,
  Signal,
  Smartphone,
  Sparkles,
  Store,
  UserCheck,
  Warehouse,
  Wifi,
  Wrench,
  X,
  Zap,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { megaApiFetch } from '../components/mega/mega-types.ts';
import { ConnectivityWifiConsole } from '../components/connectivity/ConnectivityWifiConsole.tsx';
import {
  ConnectivityAdminConsole,
  ConnectivityCustomerDashboard,
  ConnectivityUnlimitedTiersView,
} from '../components/connectivity/ConnectivityCustomerAndAdmin.tsx';
import type {
  ConnectivityCategory,
  ConnectivityComplaintItem,
  ConnectivityOrderItem,
  ConnectivityProductItem,
  ConnectivityProviderItem,
  ConnectivitySubscriptionItem,
  ConnectivityWifiRouterItem,
} from '../types/ecosystem.ts';

type WorkspaceTab = 'storefront' | 'wifi' | 'unlimited' | 'customer' | 'admin';

const SPACE_SOLUTIONS: Array<{
  key: 'Rumah' | 'Kantor' | 'Toko' | 'Gudang' | 'Sekolah' | 'Perusahaan';
  label: string;
  headline: string;
  description: string;
  recommendedCategory: ConnectivityCategory;
  imageUrl: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'Rumah',
    label: 'Rumah',
    headline: 'Koneksi Fiber WiFi & Listrik Stabil untuk Keluarga Modern',
    description:
      'Nikmati internet rumah 50 Mbps tanpa putus, kontrol nama WiFi (SSID) & password langsung dari dashboard, plus isi token PLN prabayar kapan saja.',
    recommendedCategory: 'wifi_install',
    imageUrl: '/src/assets/images/expansion_building_hero_1795590394956.jpg',
    icon: Home,
  },
  {
    key: 'Kantor',
    label: 'Kantor',
    headline: 'Bandwidth Simetris & IP Statis untuk Produktivitas Tim Kantor',
    description:
      'Mendukung video conference HD, cloud ERP, hingga 30+ perangkat serentak dengan prioritas routing jam kerja dan pelunasan listrik pascabayar bulanan.',
    recommendedCategory: 'wifi_install',
    imageUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
    icon: Building2,
  },
  {
    key: 'Toko',
    label: 'Toko',
    headline: 'WiFi Kasir & Listrik UMKM Anti-Downtime Sepanjang Jam Buka',
    description:
      'Pisahkan WiFi kasir POS dengan WiFi tamu secara aman, pantau sisa kuota & tagihan toko, dan kelola isi ulang pulsa operasional usaha.',
    recommendedCategory: 'pulsa',
    imageUrl: '/src/assets/images/expansion_genloker_hero_1795590395875.jpg',
    icon: Store,
  },
  {
    key: 'Gudang',
    label: 'Gudang',
    headline: 'Jaringan Mesh Jarak Jauh untuk Gudang, Logistik & CCTV Cloud',
    description:
      'Cakupan WiFi Dual-Band luas untuk scanner inventaris, kamera pemantau, dan sistem kelistrikan daya besar 500rb–1jt.',
    recommendedCategory: 'unlimited_contract',
    imageUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
    icon: Warehouse,
  },
  {
    key: 'Sekolah',
    label: 'Sekolah',
    headline: 'Infrastruktur Internet Kampus & Ruang Belajar Digital Aman',
    description:
      'Kapasitas tinggi untuk laboratorium komputer dan ujian daring dengan FUP transparan, autentikasi WPA3, serta batas perangkat terkendali.',
    recommendedCategory: 'data_kuota',
    imageUrl: '/src/assets/images/gjtv_cinema_set_1794926041182.jpg',
    icon: GraduationCap,
  },
  {
    key: 'Perusahaan',
    label: 'Perusahaan',
    headline: 'Dedicated Enterprise 300 Mbps–1 Gbps SLA 99.9% & Listrik Korporat',
    description:
      'Kontrak korporat resmi PT GENVAR WORLD dengan Dual-WAN failover, monitoring NOC, dan tagihan listrik gedung terpusat.',
    recommendedCategory: 'unlimited_contract',
    imageUrl: '/src/assets/images/genvar_global_world_hero_1795027386192.jpg',
    icon: Server,
  },
];

const SOLUTION_SHOWCASE_CARDS: Array<{
  title: string;
  subtitle: string;
  category: ConnectivityCategory;
  icon: React.ComponentType<{ className?: string }>;
  spec: string;
}> = [
  {
    title: 'GENVAR Internet',
    subtitle: 'Harian, Mingguan, Bulanan & Tahunan dengan FUP jelas',
    category: 'internet',
    icon: Globe,
    spec: 'Up to 100 Mbps',
  },
  {
    title: 'GENVAR Pulsa',
    subtitle: 'Multi-operator lengkap (Telkomsel, Indosat, XL, Tri, Smartfren)',
    category: 'pulsa',
    icon: Smartphone,
    spec: 'Rp 25rb – 200rb+',
  },
  {
    title: 'Data Kuota',
    subtitle: 'Kuota Reguler, Nasional, Lokal & Unlimited Nonstop FUP',
    category: 'data_kuota',
    icon: Radio,
    spec: 'Nasional & Lokal',
  },
  {
    title: 'Pemasangan WiFi',
    subtitle: 'Router Fiber WiFi 6 + Atur SSID, Password & Sinyal sendiri',
    category: 'wifi_install',
    icon: Router,
    spec: '50 – 300 Mbps',
  },
  {
    title: 'Listrik PLN',
    subtitle: 'Token Listrik Prabayar 20rb–500rb & Tagihan Pascabayar',
    category: 'listrik',
    icon: Zap,
    spec: 'Token & Tagihan',
  },
  {
    title: 'Unlimited SLA',
    subtitle: '5 Tier Kontrak Jangka Panjang: Basic hingga Enterprise 1 Gbps',
    category: 'unlimited_contract',
    icon: Layers,
    spec: 'SLA hingga 99.9%',
  },
];

const REAL_SPACE_CASES = [
  {
    title: 'Hunian & Perumahan',
    location: 'Fiber WiFi 50 Mbps + Token Listrik PLN',
    image: '/src/assets/images/expansion_building_hero_1795590394956.jpg',
    category: 'wifi_install' as ConnectivityCategory,
  },
  {
    title: 'Toko Ritel & UMKM',
    location: 'WiFi Kasir 100 Mbps + Isi Pulsa & Kuota',
    image: '/src/assets/images/expansion_genloker_hero_1795590395875.jpg',
    category: 'pulsa' as ConnectivityCategory,
  },
  {
    title: 'Studio & Ruang Kantor',
    location: 'Dedicated Business SLA + Listrik Pascabayar',
    image: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
    category: 'listrik' as ConnectivityCategory,
  },
  {
    title: 'Pusat Operasi & Gudang',
    location: 'Enterprise Connectivity 1 Gbps + Multi-Router',
    image: '/src/assets/images/expansion_control_center_1795590396906.jpg',
    category: 'unlimited_contract' as ConnectivityCategory,
  },
];

function formatIdr(n: number) {
  return `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
}

export const GenvarConnectivity: React.FC = () => {
  const { firebaseUser, signInWithGoogle, isAdmin: ctxIsAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('storefront');
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<ConnectivityProductItem[]>([]);
  const [providers, setProviders] = useState<ConnectivityProviderItem[]>([]);
  const [gatewayHealth, setGatewayHealth] = useState<{
    paymentGatewayConnected: boolean;
    paymentStatusLabel: string;
    ppobStatusLabel: string;
    plnStatusLabel: string;
    ispStatusLabel: string;
  }>({
    paymentGatewayConnected: false,
    paymentStatusLabel: 'BELUM TERHUBUNG',
    ppobStatusLabel: 'BELUM TERHUBUNG',
    plnStatusLabel: 'BELUM TERHUBUNG',
    ispStatusLabel: 'BELUM TERHUBUNG',
  });
  const [orders, setOrders] = useState<ConnectivityOrderItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<ConnectivitySubscriptionItem[]>([]);
  const [wifiRouters, setWifiRouters] = useState<ConnectivityWifiRouterItem[]>([]);
  const [complaints, setComplaints] = useState<ConnectivityComplaintItem[]>([]);
  const [isAdmin, setIsAdmin] = useState(ctxIsAdmin);

  // Storefront interactive filters
  const [selectedCategory, setSelectedCategory] = useState<'all' | ConnectivityCategory>('all');
  const [selectedRegion, setSelectedRegion] = useState<'all' | 'nasional' | 'lokal'>('all');
  const [selectedOperator, setSelectedOperator] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSpace, setActiveSpace] = useState<(typeof SPACE_SOLUTIONS)[number]['key']>('Rumah');

  // Checkout Modal State
  const [checkoutProduct, setCheckoutProduct] = useState<ConnectivityProductItem | null>(null);
  const [targetNumber, setTargetNumber] = useState('');
  const [customBillAmountIdr, setCustomBillAmountIdr] = useState(250000);
  const [paymentMethod, setPaymentMethod] = useState<'QRIS' | 'Virtual Account' | 'Transfer Bank' | 'E-Wallet'>('QRIS');
  const [quantity, setQuantity] = useState(1);
  const [wifiSetupSsid, setWifiSetupSsid] = useState('');
  const [wifiSetupPass, setWifiSetupPass] = useState('');
  const [wifiSetupAddress, setWifiSetupAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [idempotencySeed, setIdempotencySeed] = useState('');

  // Notification Toast
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' | 'info' } | null>(null);
  const catalogRef = useRef<HTMLDivElement>(null);

  const notify = useCallback((msg: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const data = await megaApiFetch<{
        products?: ConnectivityProductItem[];
        providers?: ConnectivityProviderItem[];
        gatewayHealth?: typeof gatewayHealth;
        isAdmin?: boolean;
        userState?: {
          orders?: ConnectivityOrderItem[];
          subscriptions?: ConnectivitySubscriptionItem[];
          wifiRouters?: ConnectivityWifiRouterItem[];
          complaints?: ConnectivityComplaintItem[];
        } | null;
      }>('/api/connectivity/bootstrap');
      setProducts(data.products || []);
      setProviders(data.providers || []);
      if (data.gatewayHealth) setGatewayHealth(data.gatewayHealth);
      setIsAdmin(Boolean(data.isAdmin || ctxIsAdmin));
      if (data.userState) {
        setOrders(data.userState.orders || []);
        setSubscriptions(data.userState.subscriptions || []);
        setWifiRouters(data.userState.wifiRouters || []);
        setComplaints(data.userState.complaints || []);
      } else {
        setOrders([]);
        setSubscriptions([]);
        setWifiRouters([]);
        setComplaints([]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat GENVAR CONNECTIVITY.', 'error');
    } finally {
      setLoading(false);
    }
  }, [ctxIsAdmin, notify]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap, firebaseUser?.uid]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedRegion !== 'all' && p.regionScope !== selectedRegion) return false;
      if (
        selectedOperator !== 'all' &&
        !p.operatorName.toLowerCase().includes(selectedOperator.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.operatorName} ${p.quotaLabel} ${p.fupPolicy} ${p.regionDetail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedCategory, selectedRegion, selectedOperator, searchQuery]);

  const currentSpaceData = useMemo(
    () => SPACE_SOLUTIONS.find((s) => s.key === activeSpace) || SPACE_SOLUTIONS[0],
    [activeSpace]
  );

  const openCheckout = (product: ConnectivityProductItem) => {
    setCheckoutProduct(product);
    setQuantity(1);
    setIdempotencySeed(`idem-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    if (product.category === 'wifi_install' || product.category === 'unlimited_contract') {
      setWifiSetupSsid((prev) => prev || `GENVAR_${activeSpace.toUpperCase()}`);
    }
  };

  const scrollToCatalogWithFilter = (cat: 'all' | ConnectivityCategory, op = 'all') => {
    setActiveTab('storefront');
    setSelectedCategory(cat);
    setSelectedOperator(op);
    setTimeout(() => {
      catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutProduct) return;
    if (!firebaseUser) {
      signInWithGoogle();
      return;
    }
    setSubmittingOrder(true);
    try {
      const res = await megaApiFetch<{
        duplicate?: boolean;
        order?: ConnectivityOrderItem;
        providerConnected?: boolean;
      }>('/api/connectivity/orders', {
        method: 'POST',
        body: JSON.stringify({
          productId: checkoutProduct.id,
          targetNumber,
          quantity,
          paymentMethod,
          idempotencyKey: idempotencySeed,
          notes: orderNotes,
          wifiSsid: wifiSetupSsid,
          wifiPassword: wifiSetupPass,
          wifiSpaceType: activeSpace,
          installationAddress: wifiSetupAddress || targetNumber,
          customBillAmountIdr:
            checkoutProduct.slug === 'pln-pascabayar-bill' ? customBillAmountIdr : undefined,
        }),
      });
      await loadBootstrap();
      setCheckoutProduct(null);
      setTargetNumber('');
      setOrderNotes('');
      setActiveTab('customer');
      notify(
        res?.duplicate
          ? 'Transaksi terproteksi anti-duplikasi: pesanan sebelumnya dibuka.'
          : `Pesanan ${res?.order?.orderCode} dibuat (${res?.providerConnected ? 'Siap diproses provider' : 'Provider belum terhubung — menunggu aktivasi'}).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memproses pesanan.', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const activePrimaryRouter = wifiRouters[0] || null;
  const pendingOrdersCount = orders.filter((o) => o.paymentStatus === 'pending').length;

  return (
    <div className="rounded-2xl overflow-hidden bg-[#F8FAFC] text-slate-900 border border-slate-200 shadow-2xl">
      {/* Toast Notification Banner */}
      {toast && (
        <div
          className={`px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            toast.tone === 'error'
              ? 'bg-rose-600 text-white'
              : toast.tone === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          <span>{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Storefront Utility Strip */}
      <div className="bg-slate-950 text-slate-200 px-4 sm:px-6 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-white">PT GENVAR WORLD · GENVAR TEHNOLOGI</span>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="text-slate-300">
            PPOB & Pulsa: <strong className={gatewayHealth.ppobStatusLabel === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-400'}>{gatewayHealth.ppobStatusLabel}</strong>
          </span>
          <span className="text-slate-300">
            PLN Listrik: <strong className={gatewayHealth.plnStatusLabel === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-400'}>{gatewayHealth.plnStatusLabel}</strong>
          </span>
          <span className="text-slate-300">
            Gateway Bayar: <strong className={gatewayHealth.paymentStatusLabel === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-400'}>{gatewayHealth.paymentStatusLabel}</strong>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('customer')}
            className="hover:text-white cursor-pointer"
          >
            Bantuan & Tiket
          </button>
          {!firebaseUser ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
            >
              Masuk Akun
            </button>
          ) : (
            <span className="text-emerald-400 font-semibold truncate max-w-[160px]">
              {firebaseUser.email}
            </span>
          )}
        </div>
      </div>

      {/* Main Storefront Header (3-Zone Layout matching Reference) */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sticky top-0 z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand Left */}
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-orange-500 flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">
                GENVAR <span className="text-orange-600">CONNECTIVITY</span>
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mt-0.5">
                Internet · Pulsa · Kuota · WiFi · Listrik PLN
              </p>
            </div>
          </button>

          {/* Center Navigation */}
          <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
            {[
              { id: 'storefront' as const, label: 'Storefront & Listrik' },
              { id: 'wifi' as const, label: 'WiFi & Router Saya' },
              { id: 'unlimited' as const, label: 'Unlimited SLA' },
              { id: 'customer' as const, label: 'Akun Pelanggan' },
              ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin Console' }] : []),
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-50 text-orange-700 font-bold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Search + Orders + Primary Orange CTA */}
          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end">
            <div className="relative flex-1 md:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'storefront') setActiveTab('storefront');
                }}
                placeholder="Cari paket, PLN, pulsa..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className="relative rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              title="Riwayat & Tagihan Saya"
            >
              <ShoppingCart className="w-4 h-4" />
              {pendingOrdersCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 rounded-full bg-orange-600 px-1.5 text-[10px] font-bold text-white font-mono tabular-nums">
                  {pendingOrdersCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => scrollToCatalogWithFilter('wifi_install')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            >
              Pasang & Beli
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ACTIVE TAB WORKSPACE */}
      {activeTab === 'wifi' && (
        <div className="p-4 sm:p-6">
          <ConnectivityWifiConsole
            routers={wifiRouters}
            isAuthenticated={Boolean(firebaseUser)}
            onSignIn={signInWithGoogle}
            onRefresh={loadBootstrap}
            onNotify={notify}
          />
        </div>
      )}

      {activeTab === 'unlimited' && (
        <div className="p-4 sm:p-6">
          <ConnectivityUnlimitedTiersView
            products={products}
            onOrderProduct={openCheckout}
          />
        </div>
      )}

      {activeTab === 'customer' && (
        <div className="p-4 sm:p-6">
          <ConnectivityCustomerDashboard
            isAuthenticated={Boolean(firebaseUser)}
            onSignIn={signInWithGoogle}
            orders={orders}
            subscriptions={subscriptions}
            complaints={complaints}
            onRefresh={loadBootstrap}
            onNotify={notify}
          />
        </div>
      )}

      {activeTab === 'admin' && isAdmin && (
        <div className="p-4 sm:p-6">
          <ConnectivityAdminConsole onRefreshParent={loadBootstrap} onNotify={notify} />
        </div>
      )}

      {activeTab === 'storefront' && (
        <div>
          {/* 1. SPLIT HERO SECTION (Mirrors Reference Design) */}
          <section className="bg-gradient-to-br from-slate-100 via-white to-slate-100 border-b border-slate-200">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Hero Left Content */}
              <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                    KONEKTIVITAS CEPAT · LISTRIK & INTERNET TERINTEGRASI
                  </p>
                  <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
                    Complete <span className="text-orange-600">Internet, WiFi & Listrik</span> Solutions
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                    Layanan resmi PT GENVAR WORLD untuk pemasangan WiFi Fiber, paket Internet & Data Kuota ber-FUP transparan, Pulsa multi-operator, serta Token & Tagihan Listrik PLN dalam satu pusat kendali.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => scrollToCatalogWithFilter('wifi_install')}
                      className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-500 px-6 py-3 text-xs font-bold text-white shadow-sm cursor-pointer whitespace-nowrap"
                    >
                      Pasang WiFi / Beli Paket
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('wifi')}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-900 bg-white hover:bg-slate-900 hover:text-white px-5 py-3 text-xs font-bold text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Wifi className="w-4 h-4" />
                      Kelola WiFi & Buat SSID
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToCatalogWithFilter('listrik')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 hover:bg-blue-100 px-4 py-3 text-xs font-bold text-blue-800 cursor-pointer whitespace-nowrap"
                    >
                      <Zap className="w-4 h-4 text-orange-600" />
                      Beli Listrik PLN
                    </button>
                  </div>
                </div>

                {/* 4-Item Trust Bar matching reference bottom-left hero */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-200">
                  {[
                    { icon: ShieldCheck, label: 'Operator & PPOB Resmi' },
                    { icon: Wrench, label: 'Teknisi Profesional' },
                    { icon: Headphones, label: 'Dukungan Tiket 24/7' },
                    { icon: CheckCircle2, label: 'Transparan FUP & SLA' },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label} className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full border border-slate-300 bg-white flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-slate-700" />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-700 leading-tight">
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hero Right Visual + Live Telemetry Phone Preview */}
              <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[430px] bg-slate-900 overflow-hidden">
                <img
                  src="/src/assets/images/expansion_building_hero_1795590394956.jpg"
                  alt="Infrastruktur Fiber WiFi & Energi PT GENVAR WORLD"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/35 to-transparent" />

                <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-2">
                  <div className="rounded-xl bg-slate-950/85 border border-white/15 px-3.5 py-2 text-white">
                    <p className="text-[10px] uppercase tracking-widest text-orange-400 font-bold">
                      Connect Today · Power Tomorrow
                    </p>
                    <p className="text-xs font-semibold text-slate-200">
                      {products.length} Layanan Aktif di Katalog Database
                    </p>
                  </div>
                </div>

                {/* Smartphone / Live Multi-Panel Preview Card (Mirroring Reference) */}
                <div className="absolute bottom-4 right-4 left-4 sm:left-auto sm:w-[360px] rounded-2xl border-2 border-slate-700 bg-slate-950/95 p-3 shadow-2xl text-white">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px]">
                    <span className="font-bold flex items-center gap-1.5">
                      <Router className="w-3.5 h-3.5 text-orange-400" />
                      {activePrimaryRouter ? activePrimaryRouter.ssidName : 'GENVAR_FIBER_HOME'}
                    </span>
                    <span className="font-mono font-bold text-emerald-400">
                      {activePrimaryRouter
                        ? activePrimaryRouter.isConnected
                          ? 'TERSAMBUNG'
                          : 'TERPUTUS'
                        : navigator.onLine
                        ? 'ONLINE'
                        : 'OFFLINE'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setActiveTab('wifi')}
                      className="rounded-lg bg-slate-900 border border-slate-800 hover:border-orange-500 p-2 text-left cursor-pointer"
                    >
                      <p className="text-slate-400">Sinyal WiFi</p>
                      <p className="font-mono tabular-nums font-bold text-white mt-0.5">
                        {activePrimaryRouter
                          ? `${activePrimaryRouter.signalStrengthPct}% (${activePrimaryRouter.signalDbm} dBm)`
                          : 'Atur WiFi Saya ->'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToCatalogWithFilter('listrik')}
                      className="rounded-lg bg-slate-900 border border-slate-800 hover:border-orange-500 p-2 text-left cursor-pointer"
                    >
                      <p className="text-slate-400">Listrik PLN</p>
                      <p className="font-mono font-bold text-amber-300 mt-0.5">
                        {gatewayHealth.plnStatusLabel}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToCatalogWithFilter('pulsa')}
                      className="rounded-lg bg-slate-900 border border-slate-800 hover:border-orange-500 p-2 text-left cursor-pointer"
                    >
                      <p className="text-slate-400">Pulsa & Kuota</p>
                      <p className="font-mono font-bold text-white mt-0.5">
                        {gatewayHealth.ppobStatusLabel}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('unlimited')}
                      className="rounded-lg bg-slate-900 border border-slate-800 hover:border-orange-500 p-2 text-left cursor-pointer"
                    >
                      <p className="text-slate-400">Unlimited SLA</p>
                      <p className="font-mono font-bold text-emerald-400 mt-0.5">
                        5 Tier Tersedia
                      </p>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. OPERATOR & PARTNER STRIP */}
          <section className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 w-full sm:w-auto">
                  DUKUNGAN OPERATOR & UTILITY:
                </span>
                {[
                  { label: 'Telkomsel', color: 'text-rose-600' },
                  { label: 'Indosat Ooredoo', color: 'text-amber-600' },
                  { label: 'XL Axiata', color: 'text-blue-700' },
                  { label: 'Smartfren', color: 'text-pink-600' },
                  { label: 'PLN Listrik', color: 'text-cyan-700' },
                  { label: 'GENVAR Fiber', color: 'text-slate-900' },
                ].map((op) => (
                  <button
                    key={op.label}
                    type="button"
                    onClick={() =>
                      scrollToCatalogWithFilter(
                        op.label.includes('PLN')
                          ? 'listrik'
                          : op.label.includes('GENVAR')
                          ? 'wifi_install'
                          : 'all',
                        op.label.includes('PLN') || op.label.includes('GENVAR')
                          ? 'all'
                          : op.label.split(' ')[0]
                      )
                    }
                    className={`text-sm font-extrabold tracking-tight hover:underline cursor-pointer ${op.color}`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600 shrink-0">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-orange-600" />
                  Produk Resmi
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-orange-600" />
                  Harga Transparan
                </span>
                <span className="flex items-center gap-1">
                  <Headphones className="w-3.5 h-3.5 text-orange-600" />
                  Support Ahli
                </span>
              </div>
            </div>
          </section>

          {/* 3. EXPLORE OUR CONNECTIVITY & LISTRIK SOLUTIONS (6-CARD GRID) */}
          <section className="px-4 sm:px-8 py-10 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  LAYANAN UTAMA KAMI
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 mt-1">
                  Explore Our Connectivity & Listrik Solutions
                </h2>
              </div>
              <button
                type="button"
                onClick={() => scrollToCatalogWithFilter('all', 'all')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 hover:text-orange-600 cursor-pointer"
              >
                Lihat Semua Produk ({products.length})
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
              {SOLUTION_SHOWCASE_CARDS.map((card) => {
                const Icon = card.icon;
                const active = selectedCategory === card.category;
                return (
                  <button
                    key={card.category}
                    type="button"
                    onClick={() => scrollToCatalogWithFilter(card.category, 'all')}
                    className={`group rounded-2xl border p-4 text-left flex flex-col justify-between gap-4 transition-all cursor-pointer ${
                      active
                        ? 'border-orange-500 bg-white shadow-md ring-1 ring-orange-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="w-full h-24 rounded-xl bg-slate-100 flex flex-col items-center justify-center gap-1.5">
                      <Icon className="w-8 h-8 text-slate-800 group-hover:text-orange-600 transition-colors" />
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {card.spec}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                          {card.subtitle}
                        </p>
                      </div>
                      <span className="w-7 h-7 rounded-full border border-slate-200 flex items-center justify-center shrink-0 group-hover:bg-orange-600 group-hover:text-white group-hover:border-orange-600 transition-colors">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. INTERACTIVE LIVE CATALOG: INTERNET, PULSA, KUOTA, WIFI & LISTRIK PLN */}
          <section ref={catalogRef} className="px-4 sm:px-8 pb-12 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Katalog Aktif Internet, Pulsa, Data Kuota, WiFi & Listrik PLN
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih kategori di bawah ini atau filter berdasarkan cakupan wilayah & operator, lalu klik Pesan Sekarang.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value as typeof selectedRegion)}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="all">Semua Cakupan</option>
                    <option value="nasional">Paket Nasional</option>
                    <option value="lokal">Paket Lokal / Zona</option>
                  </select>
                  {selectedOperator !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedOperator('all')}
                      className="rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-700 cursor-pointer"
                    >
                      Operator: {selectedOperator} ×
                    </button>
                  )}
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
                {[
                  { id: 'all' as const, label: 'Semua Layanan' },
                  { id: 'listrik' as const, label: 'Listrik PLN (Token & Tagihan)' },
                  { id: 'wifi_install' as const, label: 'Pemasangan WiFi' },
                  { id: 'internet' as const, label: 'Paket Internet' },
                  { id: 'pulsa' as const, label: 'Pulsa Multi-Operator' },
                  { id: 'data_kuota' as const, label: 'Data Kuota' },
                  { id: 'unlimited_contract' as const, label: 'Unlimited SLA' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCategory(c.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      selectedCategory === c.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map((s) => (
                    <div key={s} className="h-44 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-900">
                    Tidak ada produk yang cocok dengan filter saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSelectedRegion('all');
                      setSelectedOperator('all');
                      setSearchQuery('');
                    }}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Reset Semua Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProducts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-4 hover:border-orange-400 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-orange-600">
                            {item.operatorName}
                          </span>
                          <span className="font-mono font-semibold text-slate-500">
                            {item.regionScope === 'lokal' ? 'Lokal' : 'Nasional'} · {item.validityDays} Hari
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-xs font-semibold text-blue-700">{item.quotaLabel}</p>
                        <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                          {item.fupPolicy}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-base font-extrabold font-mono tabular-nums text-slate-900">
                            {formatIdr(item.sellingPriceIdr)}
                          </p>
                          <p className="text-[10px] uppercase text-slate-400">
                            Siklus: {item.billingCycle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCheckout(item)}
                          className="rounded-lg bg-orange-600 hover:bg-orange-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        >
                          {item.category === 'listrik'
                            ? 'Beli / Bayar PLN'
                            : item.category === 'wifi_install'
                            ? 'Pasang WiFi'
                            : 'Beli Paket'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 5. DARK SPLIT SHOWCASE: CONNECTIVITY SOLUTIONS FOR EVERY SPACE (Mirrors Reference Middle Dark Band) */}
          <section className="bg-slate-950 text-white px-4 sm:px-8 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left 8 Cols: Space Selector + Interactive Visual Card */}
              <div className="lg:col-span-8 space-y-5">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight uppercase">
                    CONNECTIVITY & LISTRIK SOLUTIONS
                    <br />
                    <span className="text-slate-300">FOR EVERY SPACE</span>
                  </h2>
                </div>

                {/* 6 Interactive Space Buttons */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {SPACE_SOLUTIONS.map((sp) => {
                    const Icon = sp.icon;
                    const isSelected = activeSpace === sp.key;
                    return (
                      <button
                        key={sp.key}
                        type="button"
                        onClick={() => setActiveSpace(sp.key)}
                        className={`rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{sp.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Space Image + Copy Overlay */}
                <div className="relative rounded-2xl overflow-hidden border border-slate-800 min-h-[240px] flex items-end">
                  <img
                    src={currentSpaceData.imageUrl}
                    alt={currentSpaceData.headline}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/75 to-transparent" />
                  <div className="relative z-10 p-6 max-w-xl space-y-3">
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      {currentSpaceData.headline}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {currentSpaceData.description}
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          scrollToCatalogWithFilter(currentSpaceData.recommendedCategory)
                        }
                        className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Lihat Paket {currentSpaceData.label}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('wifi')}
                        className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-900/80 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Atur Profil WiFi {currentSpaceData.label}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: 4 Service Pillars */}
              <div className="lg:col-span-4 space-y-4">
                {[
                  {
                    icon: Search,
                    title: 'Survei & Cek Jangkauan Gratis',
                    desc: 'Konsultasikan kebutuhan internet, titik router WiFi & daya listrik ruang Anda.',
                    action: () => setActiveTab('customer'),
                  },
                  {
                    icon: Cpu,
                    title: 'Paket Sesuai Kebutuhan Nyata',
                    desc: 'Pilih harian, bulanan, tahunan, atau 5 tingkatan kontrak Unlimited SLA.',
                    action: () => setActiveTab('unlimited'),
                  },
                  {
                    icon: Wrench,
                    title: 'Pemasangan Teknisi Tersertifikasi',
                    desc: 'Instalasi kabel fiber rapi, penempatan access point optimal & uji kecepatan.',
                    action: () => scrollToCatalogWithFilter('wifi_install'),
                  },
                  {
                    icon: Headphones,
                    title: 'Kontrol WiFi & Bantuan 24/7',
                    desc: 'Ubah nama SSID, password, cek sinyal dBm, dan pantau pembayaran kapan saja.',
                    action: () => setActiveTab('wifi'),
                  },
                ].map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <button
                      key={pillar.title}
                      type="button"
                      onClick={pillar.action}
                      className="w-full text-left flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/60 hover:border-orange-500/60 p-4 transition-colors cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-orange-400" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">{pillar.title}</h4>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          {pillar.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. TECHNICAL CAPABILITIES ROW (6-Icon Strip) */}
          <section className="bg-white border-b border-slate-200 px-4 sm:px-8 py-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { icon: Signal, title: 'Dual-Band 2.4 & 5GHz', desc: 'Stabil di semua ruangan' },
                { icon: ShieldCheck, title: 'Transparan FUP', desc: 'Batas kuota jelas & jujur' },
                { icon: Router, title: 'Kendali WiFi Sendiri', desc: 'Ubah SSID & sandi instan' },
                { icon: PlugZap, title: 'Listrik PLN PPOB', desc: 'Token & tagihan bulanan' },
                { icon: Lock, title: 'Enkripsi WPA3 & AES', desc: 'Data & password aman' },
                { icon: UserCheck, title: 'Anti Transaksi Ganda', desc: 'Proteksi idempotency' },
              ].map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-slate-800" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{cap.title}</p>
                      <p className="text-[11px] text-slate-500">{cap.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7. REAL INSTALLATIONS / CASE SPACES (4 Cards matching Reference) */}
          <section className="px-4 sm:px-8 py-10 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-4 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  IMPLEMENTASI NYATA
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">
                  Trusted by Homes & Businesses
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dari hunian pribadi, toko UMKM, kantor studio, hingga gudang logistik di seluruh Indonesia dalam satu ekosistem PT GENVAR WORLD.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('unlimited')}
                  className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Bandingkan Paket SLA
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {REAL_SPACE_CASES.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => scrollToCatalogWithFilter(item.category)}
                    className="group rounded-2xl border border-slate-200 bg-white overflow-hidden text-left hover:border-orange-500 transition-colors cursor-pointer"
                  >
                    <div className="h-32 bg-slate-900 overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate">{item.title}</h4>
                        <p className="text-[11px] text-slate-500 truncate">{item.location}</p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-600 shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 8. SERVICE INTEGRITY & LIVE PROVIDER STATUS STRIP */}
          <section className="px-4 sm:px-8 pb-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  title: 'Integritas Transaksi Nyata',
                  body: 'Sistem tidak pernah memalsukan keberhasilan top-up atau token PLN. Jika gateway provider belum dikonfigurasi, status tampil jujur sebagai BELUM TERHUBUNG.',
                  meta: `Status PPOB: ${gatewayHealth.ppobStatusLabel}`,
                },
                {
                  title: 'Kontrol Penuh Router & Password',
                  body: 'Anda dapat membuat profil WiFi baru, menyalin/mengubah SSID & password, mengatur kanal Dual-Band, dan memutus perangkat dari dashboard.',
                  meta: `Profil WiFi Tersimpan: ${wifiRouters.length}`,
                },
                {
                  title: 'Arsitektur Siap Skala Korporat',
                  body: 'Terintegrasi dengan QRIS, Virtual Account, Transfer Bank, E-Wallet, proteksi idempotency, serta Admin Console untuk pengaturan margin & API provider.',
                  meta: `Status Payment: ${gatewayHealth.paymentStatusLabel}`,
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-bold text-slate-900">{card.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{card.body}</p>
                  </div>
                  <p className="text-[11px] font-mono font-bold text-blue-700 pt-2 border-t border-slate-100">
                    {card.meta}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 9. DARK FOOTER CTA BANNER & 4-COLUMN FOOTER */}
          <section className="bg-slate-950 text-white px-4 sm:px-8 py-10">
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight">
                  Siap Menghubungkan Internet, WiFi & Listrik Anda?
                </h2>
                <p className="text-xs text-slate-300">
                  Pilih paket Internet, Pulsa, Kuota, Pemasangan WiFi, atau Token PLN di PT GENVAR WORLD sekarang.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollToCatalogWithFilter('wifi_install')}
                  className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Ajukan Pemasangan
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('customer')}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-600 hover:border-white px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Buka Tiket Bantuan
                </button>
              </div>
            </div>

            <footer className="mt-10 pt-8 border-t border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-6 text-xs">
              <div className="col-span-2 md:col-span-1 space-y-2">
                <p className="font-extrabold text-sm text-white">
                  GENVAR <span className="text-orange-500">CONNECTIVITY</span>
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Bagian resmi dari ekosistem digital PT GENVAR WORLD — GJTV TELEVISIÓN HD.
                </p>
              </div>
              <div className="space-y-2">
                <p className="font-bold text-white">Layanan Utama</p>
                <div className="flex flex-col items-start gap-1.5 text-slate-400">
                  <button type="button" onClick={() => scrollToCatalogWithFilter('internet')} className="hover:text-white cursor-pointer">GENVAR Internet</button>
                  <button type="button" onClick={() => scrollToCatalogWithFilter('pulsa')} className="hover:text-white cursor-pointer">GENVAR Pulsa</button>
                  <button type="button" onClick={() => scrollToCatalogWithFilter('data_kuota')} className="hover:text-white cursor-pointer">Data Kuota</button>
                  <button type="button" onClick={() => scrollToCatalogWithFilter('listrik')} className="hover:text-white cursor-pointer">Listrik PLN</button>
                </div>
              </div>
              <div className="space-y-2">
                <p className="font-bold text-white">WiFi & Kontrak</p>
                <div className="flex flex-col items-start gap-1.5 text-slate-400">
                  <button type="button" onClick={() => setActiveTab('wifi')} className="hover:text-white cursor-pointer">Kelola WiFi & Password</button>
                  <button type="button" onClick={() => setActiveTab('unlimited')} className="hover:text-white cursor-pointer">Paket Unlimited (5 Tier)</button>
                  <button type="button" onClick={() => setActiveTab('customer')} className="hover:text-white cursor-pointer">Riwayat & Tagihan</button>
                  {isAdmin && (
                    <button type="button" onClick={() => setActiveTab('admin')} className="hover:text-orange-400 cursor-pointer">Admin Console</button>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <p className="font-bold text-white">Status Koneksi Gateway</p>
                <div className="space-y-1 text-slate-400 font-mono text-[11px]">
                  {providers.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{p.slug}</span>
                      <span className={p.connectionStatus === 'TERHUBUNG' ? 'text-emerald-400' : 'text-amber-400'}>
                        {p.connectionStatus === 'TERHUBUNG' ? 'AKTIF' : 'BELUM'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </footer>
          </section>
        </div>
      )}

      {/* CHECKOUT & INSTANT ORDER MODAL */}
      {checkoutProduct && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                  {checkoutProduct.operatorName} · Checkout Aman
                </p>
                <h3 className="text-base font-bold">{checkoutProduct.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutProduct(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="p-5 space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Harga Paket</span>
                  <span className="font-mono tabular-nums text-base">
                    {formatIdr(
                      (checkoutProduct.slug === 'pln-pascabayar-bill'
                        ? customBillAmountIdr + checkoutProduct.profitMarginIdr
                        : checkoutProduct.sellingPriceIdr) * quantity
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">{checkoutProduct.quotaLabel}</p>
                <p className="text-[11px] text-slate-500">{checkoutProduct.fupPolicy}</p>
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-slate-800">
                  {checkoutProduct.category === 'listrik'
                    ? 'ID Pelanggan / Nomor Meter PLN (11–12 Digit)'
                    : checkoutProduct.category === 'wifi_install' ||
                      checkoutProduct.category === 'unlimited_contract'
                    ? 'Nomor HP / WhatsApp & Kota Pemasangan'
                    : 'Nomor HP Tujuan'}
                </span>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={targetNumber}
                  onChange={(e) => setTargetNumber(e.target.value)}
                  placeholder={
                    checkoutProduct.category === 'listrik'
                      ? 'Contoh: 530012345678'
                      : 'Contoh: 081234567890'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
                />
              </label>

              {checkoutProduct.slug === 'pln-pascabayar-bill' && (
                <label className="block space-y-1">
                  <span className="font-bold text-slate-800">
                    Nominal Tagihan Listrik Bulanan (IDR)
                  </span>
                  <input
                    type="number"
                    min={10000}
                    step={1000}
                    value={customBillAmountIdr}
                    onChange={(e) => setCustomBillAmountIdr(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
                  />
                </label>
              )}

              {(checkoutProduct.category === 'wifi_install' ||
                checkoutProduct.category === 'unlimited_contract') && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-3">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    Konfigurasi Awal Nama WiFi (SSID) & Password Router Anda
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={wifiSetupSsid}
                      onChange={(e) => setWifiSetupSsid(e.target.value)}
                      placeholder="Nama WiFi (SSID)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
                    />
                    <input
                      type="text"
                      value={wifiSetupPass}
                      onChange={(e) => setWifiSetupPass(e.target.value)}
                      placeholder="Password WiFi (min. 8 karakter)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono"
                    />
                  </div>
                  <input
                    type="text"
                    value={wifiSetupAddress}
                    onChange={(e) => setWifiSetupAddress(e.target.value)}
                    placeholder="Alamat Lengkap Pemasangan Fiber WiFi"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-bold text-slate-800">Metode Pembayaran</span>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="QRIS">QRIS (Semua Bank & E-Wallet)</option>
                    <option value="Virtual Account">Virtual Account (BCA/BRI/Mandiri/BNI)</option>
                    <option value="Transfer Bank">Transfer Bank Manual</option>
                    <option value="E-Wallet">E-Wallet (GoPay, OVO, DANA, ShopeePay)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-800">Jumlah</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono tabular-nums"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Catatan Tambahan (Opsional)</span>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Jadwal kunjungan teknisi / catatan..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </label>

              {!gatewayHealth.paymentGatewayConnected && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                  <strong>Status Gateway Otomatis: BELUM TERHUBUNG.</strong> Pesanan akan tersimpan aman dengan proteksi anti-duplikasi dan dapat dikonfirmasi pembayarannya melalui Dashboard Pelanggan atau verifikasi Admin PT GENVAR WORLD.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCheckoutProduct(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 px-5 py-2.5 font-bold text-white cursor-pointer"
                >
                  {submittingOrder
                    ? 'Memproses...'
                    : firebaseUser
                    ? 'Buat Pesanan Sekarang'
                    : 'Masuk & Lanjutkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
