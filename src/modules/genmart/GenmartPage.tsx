import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Baby,
  BadgeCheck,
  BookOpen,
  Bot,
  Car,
  CheckCircle2,
  Cpu,
  Crown,
  Dumbbell,
  Factory,
  Gift,
  Globe,
  Grid,
  Heart,
  Home,
  Link2,
  Package,
  QrCode,
  Radio,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Sofa,
  Smartphone,
  Sparkles,
  Sprout,
  Star,
  Store,
  Tag,
  Truck,
  User,
  Utensils,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenmartBootstrapPayload,
  GenmartProductItem,
  GenmartStoreItem,
  ModuleId,
} from '../../types/ecosystem.ts';
import { GENMART_HERO_IMG } from '../../lib/genmart-seed.ts';
import { GenmartMascots3D } from './GenmartMascots3D.tsx';
import { GenmartLiveAndVideoHub, GenmartSellerCenter } from './GenmartSellerAndLive.tsx';
import {
  GenmartAffiliateView,
  GenmartCartAndDeliveryView,
  GenmartCustomerAndAiView,
  GenmartWholesaleB2BView,
} from './GenmartCustomerAndB2B.tsx';
import { GenmartOwnerControlCenter } from './GenmartOwnerControl.tsx';

interface GenmartPageProps {
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}

type GenmartTab =
  | 'home'
  | 'category'
  | 'live'
  | 'video'
  | 'b2b'
  | 'affiliate'
  | 'promo'
  | 'cart'
  | 'seller'
  | 'profile'
  | 'owner';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  shirt: Shirt,
  sparkles: Sparkles,
  smartphone: Smartphone,
  sofa: Sofa,
  utensils: Utensils,
  car: Car,
  sprout: Sprout,
  baby: Baby,
  dumbbell: Dumbbell,
  'book-open': BookOpen,
  cpu: Cpu,
  factory: Factory,
  tag: Tag,
};

export const GenmartPage: React.FC<GenmartPageProps> = ({ onBackHome }) => {
  const { firebaseUser: user, getToken: getIdToken } = useAuth();
  const [data, setData] = useState<GenmartBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<GenmartTab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [selectedStoreSlug, setSelectedStoreSlug] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<GenmartProductItem | null>(null);
  const [selectedVariation, setSelectedVariation] = useState<string>('Standard');
  const [productQrUrl, setProductQrUrl] = useState<string>('');
  const [productReviews, setProductReviews] = useState<
    Array<{ id: number; reviewerName: string; rating: number; reviewText: string; createdAt: string }>
  >([]);
  const [newReview, setNewReview] = useState({ rating: 5, reviewText: '' });

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [show3DMascots, setShow3DMascots] = useState(true);
  const [announcements, setAnnouncements] = useState<Array<{ id: number; title: string; message: string }>>([]);
  const [toast, setToast] = useState<{ msg: string; isErr: boolean } | null>(null);

  const showToast = useCallback((msg: string, isErr = false) => {
    setToast({ msg, isErr });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const token = user ? await getIdToken().catch(() => null) : null;
      const res = await fetch('/api/genmart/bootstrap', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal memuat GENMART');
      const payload = (await res.json()) as GenmartBootstrapPayload;
      setData(payload);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat GENMART', true);
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken, showToast]);

  useEffect(() => {
    loadBootstrap();
    fetch('/api/genmart/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.announcements)) setAnnouncements(d.announcements);
      })
      .catch(() => {});

    // Check referral param (?ref=...)
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      fetch('/api/genmart/affiliate/track-click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode: ref }),
      }).catch(() => {});
    }
  }, [loadBootstrap]);

  const openProductDetail = async (p: GenmartProductItem) => {
    setSelectedProduct(p);
    setProductQrUrl('');
    const firstVar =
      p.variationsJson?.[0]?.options?.[0]
        ? `${p.variationsJson[0].name}: ${p.variationsJson[0].options[0]}`
        : 'Standard';
    setSelectedVariation(firstVar);

    fetch(`/api/genmart/products/${p.id}/qr`)
      .then((r) => r.json())
      .then((d) => setProductQrUrl(d.qrDataUrl || ''))
      .catch(() => {});
    fetch(`/api/genmart/products/${p.id}/reviews`)
      .then((r) => r.json())
      .then((d) => setProductReviews(d.reviews || []))
      .catch(() => {});

    if (user) {
      megaApiFetch('/api/genmart/engagement/toggle', {
        method: 'POST',
        body: JSON.stringify({ entryKind: 'recently_viewed', targetId: p.id, targetText: p.title }),
      }).catch(() => {});
    }
  };

  const handleAddToCart = async (productId: number, variation = 'Standard') => {
    if (!user) {
      showToast('Silakan masuk akun PT GENVAR WORLD untuk menambahkan ke keranjang.', true);
      return;
    }
    try {
      await megaApiFetch('/api/genmart/cart', {
        method: 'POST',
        body: JSON.stringify({ productId, selectedVariation: variation, qty: 1 }),
      });
      await loadBootstrap();
      showToast('Produk ditambahkan ke keranjang GENMART!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah ke keranjang', true);
    }
  };

  const handleToggleWishlist = async (p: GenmartProductItem) => {
    if (!user) {
      showToast('Silakan masuk akun untuk menyimpan wishlist.', true);
      return;
    }
    try {
      await megaApiFetch('/api/genmart/engagement/toggle', {
        method: 'POST',
        body: JSON.stringify({ entryKind: 'wishlist', targetId: p.id, targetText: p.title }),
      });
      await loadBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui wishlist', true);
    }
  };

  const handleFollowStore = async (storeId: number) => {
    if (!user) {
      showToast('Silakan masuk akun untuk mengikuti toko.', true);
      return;
    }
    try {
      await megaApiFetch('/api/genmart/engagement/toggle', {
        method: 'POST',
        body: JSON.stringify({ entryKind: 'follow_store', targetId: storeId, targetText: 'store' }),
      });
      await loadBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengikuti toko', true);
    }
  };

  const handleScanQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    try {
      const res = await fetch(`/api/genmart/products/scan/${encodeURIComponent(qrInput.trim())}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'QR produk tidak ditemukan');
      setQrModalOpen(false);
      setQrInput('');
      openProductDetail(d.product);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memindai produk', true);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    try {
      await megaApiFetch(`/api/genmart/products/${selectedProduct.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify(newReview),
      });
      setNewReview({ rating: 5, reviewText: '' });
      const res = await fetch(`/api/genmart/products/${selectedProduct.id}/reviews`);
      const d = await res.json();
      setProductReviews(d.reviews || []);
      await loadBootstrap();
      showToast('Ulasan produk dikirim!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Harap login untuk memberi ulasan', true);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    let list = data.products;
    if (selectedStoreSlug) {
      const st = data.stores.find((s) => s.storeSlug === selectedStoreSlug);
      if (st) list = list.filter((p) => p.storeId === st.id);
    }
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (segmentFilter === 'flash_sale') list = list.filter((p) => p.isFlashSale);
    else if (segmentFilter === 'international') list = list.filter((p) => p.isInternational);
    else if (segmentFilter === 'local_umkm') list = list.filter((p) => p.isLocalUmkm);
    else if (segmentFilter === 'wholesale') list = list.filter((p) => p.wholesaleMinQty > 0);
    else if (segmentFilter === 'premium') list = list.filter((p) => p.isPremium);
    else if (segmentFilter === 'digital') list = list.filter((p) => p.isDigital);

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.qrCodeUid.toLowerCase().includes(q) ||
          (p.storeName || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [data, selectedStoreSlug, selectedCategory, segmentFilter, searchQuery]);

  const activeStoreProfile: GenmartStoreItem | null = useMemo(() => {
    if (!data || !selectedStoreSlug) return null;
    return data.stores.find((s) => s.storeSlug === selectedStoreSlug) || null;
  }, [data, selectedStoreSlug]);

  const cartCount = data?.cart.reduce((s, c) => s + c.qty, 0) || 0;
  const isOwner = data?.myGenmartRole === 'owner';

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#061022] text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <ShoppingBag className="w-10 h-10 text-sky-400 mx-auto" />
          <p className="text-sm font-bold tracking-wider uppercase">
            Memuat GENMART — Global Marketplace World...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#061022] text-slate-100 pb-20 md:pb-10">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-xs font-semibold shadow-xl border ${
            toast.isErr
              ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Slim Sticky Top Bar (Respects 15% mobile sticky cap) */}
      <header className="sticky top-0 z-30 h-14 bg-[#071226]/95 backdrop-blur-md border-b border-blue-500/25 px-3 sm:px-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-200"
            title="Kembali ke Dashboard PT GENVAR WORLD"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight text-white leading-none truncate">
                GENMART <span className="text-[10px] font-semibold text-emerald-400">M83</span>
              </p>
              <p className="text-[10px] text-slate-400 hidden sm:block truncate">
                GLOBAL MARKETPLACE WORLD · PT GENVAR WORLD
              </p>
            </div>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex-1 max-w-md flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'home' && activeTab !== 'category') setActiveTab('home');
              }}
              placeholder="Cari produk, toko, SKU, atau QR..."
              className="w-full h-9 rounded-xl bg-[#0A1833] border border-slate-700 pl-8 pr-3 text-xs text-white placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="h-9 px-2.5 rounded-xl bg-[#0A1833] border border-slate-700 text-sky-300 hover:bg-blue-600/20 flex items-center gap-1 text-xs font-semibold shrink-0"
            title="Scan QR Produk"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden md:inline">QR</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('cart')}
            className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 tabular-nums"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{cartCount}</span>
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('owner')}
              className="hidden sm:inline-flex h-9 px-3 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold items-center gap-1"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" /> OWNER
            </button>
          )}
        </div>
      </header>

      {/* Optional Single Official Announcement Strip */}
      {announcements.length > 0 && (
        <div className="bg-blue-950/80 border-b border-blue-500/20 px-4 py-1.5 text-[11px] text-sky-200 text-center truncate">
          <strong>{announcements[0].title}:</strong> {announcements[0].message}
        </div>
      )}

      {/* Desktop Sub-Navigation */}
      <nav className="max-w-7xl mx-auto px-4 pt-3 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max pb-1">
          {[
            { id: 'home', label: 'HOME', icon: Home },
            { id: 'category', label: 'KATEGORI A–L', icon: Grid },
            { id: 'live', label: 'LIVE SHOPPING', icon: Radio },
            { id: 'video', label: 'GENMART VIDEO', icon: Video },
            { id: 'b2b', label: 'GROSIR B2B', icon: Factory },
            { id: 'affiliate', label: 'AFFILIASI', icon: Link2 },
            { id: 'promo', label: 'PROMO', icon: Gift },
            { id: 'cart', label: `KERANJANG & LACAK (${cartCount})`, icon: Truck },
            { id: 'seller', label: 'SELLER CENTER', icon: Store },
            { id: 'profile', label: 'AI & PELANGGAN', icon: Bot },
            ...(isOwner ? [{ id: 'owner', label: 'OWNER CONTROL', icon: Crown }] : []),
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as GenmartTab);
                  setSelectedStoreSlug(null);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0A1833] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Canvas */}
      <main className="max-w-7xl mx-auto px-4 py-5 space-y-8">
        {/* HOME & CATEGORY VIEWS */}
        {(activeTab === 'home' || activeTab === 'category') && (
          <>
            {activeTab === 'home' && !selectedStoreSlug && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* 16:9 Architectural Storefront Hero */}
                <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-blue-500/30 bg-[#0A1833] flex flex-col justify-between">
                  <div className="aspect-[16/9] relative overflow-hidden">
                    <img
                      src={GENMART_HERO_IMG}
                      alt="GENMART Global Marketplace Pavilion"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#061022] via-[#061022]/45 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                        POWERED BY PT GENVAR WORLD · MODULE M83
                      </p>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        GENMART — GLOBAL MARKETPLACE WORLD
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
                        ONE WORLD. ONE MARKET. UNLIMITED POSSIBILITIES. Marketplace ritel, UMKM lokal, live shopping real-time, produk digital, hingga grosir ekspor B2B.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveTab('category')}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
                        >
                          Jelajahi 12 Kategori
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('live')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                        >
                          Tonton Live Shopping
                        </button>
                        <button
                          type="button"
                          onClick={() => setShow3DMascots((v) => !v)}
                          className="px-3 py-2 rounded-xl bg-[#071329]/90 border border-slate-600 text-xs font-semibold text-slate-200"
                        >
                          {show3DMascots ? 'Sembunyikan Maskot 3D' : 'Tampilkan Maskot 3D'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Interactive 3D Mascots: Robot Biru & Robot Hijau */}
                <div className="lg:col-span-5">
                  {show3DMascots ? (
                    <GenmartMascots3D />
                  ) : (
                    <div className="h-full rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 flex flex-col justify-center space-y-3">
                      <h3 className="text-sm font-bold text-white">Kesiapan Fitur GENMART</h3>
                      {data.featureStatuses.slice(0, 5).map((st) => (
                        <div key={st.key} className="text-xs flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                          <span className="text-slate-300">{st.label}</span>
                          <span className={st.status === 'ACTIVE' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                            {st.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Selected Storefront Header */}
            {activeStoreProfile && (
              <section className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={activeStoreProfile.logoUrl || GENMART_HERO_IMG}
                    alt={activeStoreProfile.name}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-700"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-white">{activeStoreProfile.name}</h2>
                      {activeStoreProfile.verificationStatus === 'verified' && (
                        <BadgeCheck className="w-4 h-4 text-sky-400" />
                      )}
                    </div>
                    <p className="text-xs text-slate-300">{activeStoreProfile.tagline}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {activeStoreProfile.city}, {activeStoreProfile.country} · Tier: {activeStoreProfile.storeTier.toUpperCase()} · {activeStoreProfile.followerCount} Pengikut
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleFollowStore(activeStoreProfile.id)}
                    className="px-3 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white"
                  >
                    {data.followedStoreIds.includes(activeStoreProfile.id) ? 'Diikuti' : 'Ikuti Toko'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStoreSlug(null)}
                    className="px-3 py-2 rounded-xl bg-slate-800 text-xs text-slate-200"
                  >
                    Semua Toko
                  </button>
                </div>
              </section>
            )}

            {/* Category World Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
                  GENMART Category World (A–L)
                </h2>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="text-xs text-sky-400 hover:underline"
                  >
                    Tampilkan Semua Kategori
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {data.categories.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.iconKey] || ShoppingBag;
                  const active = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setSelectedCategory(active ? 'all' : cat.slug)}
                      className={`rounded-xl p-3 text-left border transition-colors ${
                        active
                          ? 'bg-blue-600/25 border-blue-400 text-white'
                          : 'bg-[#0A1833] border-slate-800 text-slate-300 hover:border-blue-500/40'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-emerald-400 mb-1.5" />
                      <p className="text-xs font-bold leading-snug line-clamp-2">{cat.name}</p>
                      <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                        {cat.subcategoriesJson.slice(0, 2).join(', ')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Curated Segment Filter Strip + Product Catalog Grid */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">
                  Katalog Produk Terkurasi ({filteredProducts.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'flash_sale', label: 'Flash Sale' },
                    { id: 'local_umkm', label: 'UMKM Lokal' },
                    { id: 'international', label: 'Internasional' },
                    { id: 'wholesale', label: 'Grosir B2B' },
                    { id: 'digital', label: 'Produk Digital' },
                    { id: 'premium', label: 'Premium' },
                  ].map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setSegmentFilter(seg.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        segmentFilter === seg.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0A1833] text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0A1833] p-10 text-center text-sm text-slate-400">
                  Tidak ada produk yang sesuai filter pencarian Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((p) => {
                    const effectivePrice =
                      p.discountPriceIdr > 0 ? p.discountPriceIdr : p.priceIdr;
                    const wished = data.wishlistProductIds.includes(p.id);
                    const singleTag = p.isFlashSale
                      ? 'Flash Sale'
                      : p.isDigital
                      ? 'Digital Instant'
                      : p.wholesaleMinQty > 0
                      ? `Grosir ${p.wholesaleMinQty}+`
                      : p.isLocalUmkm
                      ? 'UMKM Resmi'
                      : 'Tersedia';

                    return (
                      <article
                        key={p.id}
                        className="group rounded-2xl border border-slate-800 bg-[#0A1833] overflow-hidden flex flex-col hover:-translate-y-0.5 hover:border-blue-500/40 transition-all"
                      >
                        <div
                          className="aspect-[4/3] bg-[#071124] relative overflow-hidden cursor-pointer"
                          onClick={() => openProductDetail(p)}
                        >
                          <img
                            src={p.photosJson[0] || GENMART_HERO_IMG}
                            alt={p.title}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleWishlist(p);
                            }}
                            className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center bg-[#061022]/85 border border-slate-700 ${
                              wished ? 'text-rose-400' : 'text-slate-300'
                            }`}
                            aria-label="Wishlist"
                          >
                            <Heart className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-slate-400">
                              <button
                                type="button"
                                onClick={() => {
                                  const st = data.stores.find((s) => s.id === p.storeId);
                                  if (st) setSelectedStoreSlug(st.storeSlug);
                                }}
                                className="font-semibold text-sky-300 hover:underline truncate"
                              >
                                {p.storeName}
                              </button>
                              <span className="text-emerald-400 font-semibold shrink-0">{singleTag}</span>
                            </div>

                            <h3
                              onClick={() => openProductDetail(p)}
                              className="text-[15px] font-semibold text-white line-clamp-2 cursor-pointer hover:text-sky-300"
                            >
                              {p.title}
                            </h3>
                          </div>

                          <div className="pt-2 border-t border-slate-800 flex items-end justify-between gap-2">
                            <div>
                              <p className="text-base font-extrabold text-white tabular-nums">
                                Rp {effectivePrice.toLocaleString('id-ID')}
                              </p>
                              {p.discountPriceIdr > 0 && (
                                <p className="text-[11px] text-slate-500 line-through tabular-nums">
                                  Rp {p.priceIdr.toLocaleString('id-ID')}
                                </p>
                              )}
                              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                                Stok: {p.stock} · Terjual: {p.soldCount}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddToCart(p.id)}
                              className="h-10 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white flex items-center gap-1.5 shrink-0"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" /> Beli
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Operational Readiness Transparency Panel */}
            <section className="rounded-2xl border border-slate-800 bg-[#0A1833] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Transparansi Kesiapan Operasional GENMART (Section 19)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.featureStatuses.map((f) => (
                  <div key={f.key} className="rounded-xl bg-[#071124] border border-slate-800 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{f.label}</span>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          f.status === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {f.status}
                      </span>
                    </div>
                    <p className="text-slate-400">{f.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* LIVE SHOPPING & VIDEO */}
        {(activeTab === 'live' || activeTab === 'video') && (
          <GenmartLiveAndVideoHub
            mode={activeTab}
            liveSessions={data.liveSessions}
            videos={data.videos}
            products={data.products}
            myStores={data.myStores}
            isSignedIn={Boolean(user)}
            getToken={getIdToken}
            onAddToCart={(pid) => handleAddToCart(pid)}
            onFollowStore={handleFollowStore}
            followedStoreIds={data.followedStoreIds}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* PROMO CENTER */}
        {activeTab === 'promo' && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-emerald-400" />
              GENMART Promotion Center &amp; Voucher Aktif
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.promotions.map((pr) => (
                <div
                  key={pr.id}
                  className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5 space-y-2"
                >
                  <p className="text-[11px] uppercase font-bold text-emerald-400">
                    {pr.promoType} · {pr.scope}
                  </p>
                  <h3 className="text-sm font-bold text-white">{pr.title}</h3>
                  <p className="text-xs text-slate-300 tabular-nums">
                    Min. Belanja: Rp {pr.minSpendIdr.toLocaleString('id-ID')} · Kuota: {pr.usedCount}/{pr.usageLimit}
                  </p>
                  <div className="pt-2 flex items-center justify-between">
                    <code className="px-3 py-1 rounded-lg bg-[#071124] text-sky-300 font-bold text-xs">
                      {pr.promoCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(pr.promoCode);
                        showToast(`Kode promo ${pr.promoCode} disalin! Gunakan di Keranjang.`);
                      }}
                      className="text-xs font-bold text-emerald-400 hover:underline"
                    >
                      Salin Kode
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CART, CHECKOUT & DELIVERY TRACKING */}
        {activeTab === 'cart' && (
          <GenmartCartAndDeliveryView
            cart={data.cart}
            addresses={data.addresses}
            orders={data.orders}
            promotions={data.promotions}
            paymentGatewayConfigured={data.paymentGatewayConfigured}
            courierApiConfigured={data.courierApiConfigured}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* WHOLESALE B2B */}
        {activeTab === 'b2b' && (
          <GenmartWholesaleB2BView
            stores={data.stores}
            products={data.products}
            categories={data.categories}
            rfqs={data.rfqs}
            onAddToCart={(pid) => handleAddToCart(pid)}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* AFFILIATE */}
        {activeTab === 'affiliate' && (
          <GenmartAffiliateView
            profile={data.affiliateProfile}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* SELLER CENTER */}
        {activeTab === 'seller' && (
          <GenmartSellerCenter
            categories={data.categories}
            myStores={data.myStores}
            allProducts={data.products}
            orders={data.orders}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* CUSTOMER CENTER & GENMART AI */}
        {activeTab === 'profile' && (
          <GenmartCustomerAndAiView
            stores={data.stores}
            products={data.products}
            wishlistProductIds={data.wishlistProductIds}
            addresses={data.addresses}
            disputes={data.myDisputes}
            aiConfigured={data.aiConfigured}
            onAddToCart={(pid) => handleAddToCart(pid)}
            onRefresh={loadBootstrap}
            onToast={showToast}
          />
        )}

        {/* OWNER CONTROL CENTER (Strictly Guarded) */}
        {activeTab === 'owner' && isOwner && (
          <GenmartOwnerControlCenter
            getToken={getIdToken}
            onRefreshPublic={loadBootstrap}
            onToast={showToast}
          />
        )}
      </main>

      {/* Product Detail Contiguous Purchase Module Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-2xl border border-blue-500/40 bg-[#0A1833] overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase text-sky-300">
                Detail Produk · SKU {selectedProduct.sku}
              </span>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5">
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#071124]">
                  <img
                    src={selectedProduct.photosJson[0] || GENMART_HERO_IMG}
                    alt={selectedProduct.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                {productQrUrl && (
                  <div className="rounded-xl bg-[#071124] border border-slate-800 p-3 flex items-center gap-3">
                    <img src={productQrUrl} alt="QR Produk" className="w-16 h-16 rounded bg-white p-1" />
                    <div className="text-xs">
                      <p className="font-bold text-white">QR Autentikasi Produk</p>
                      <p className="text-slate-400">{selectedProduct.qrCodeUid}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-xs font-bold text-emerald-400 uppercase">
                    {selectedProduct.storeName} · {selectedProduct.storeCity}
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-1">{selectedProduct.title}</h2>
                  <p className="text-2xl font-extrabold text-white tabular-nums mt-2">
                    Rp{' '}
                    {(selectedProduct.discountPriceIdr > 0
                      ? selectedProduct.discountPriceIdr
                      : selectedProduct.priceIdr
                    ).toLocaleString('id-ID')}
                  </p>
                  {selectedProduct.wholesaleMinQty > 0 && (
                    <p className="text-xs text-sky-300 mt-1 tabular-nums">
                      Harga Grosir B2B (&ge;{selectedProduct.wholesaleMinQty} unit): Rp{' '}
                      {selectedProduct.wholesalePriceIdr.toLocaleString('id-ID')}/unit
                    </p>
                  )}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedProduct.description}
                </p>

                {selectedProduct.variationsJson.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300">Pilih Variasi:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProduct.variationsJson.flatMap((v) =>
                        v.options.map((opt) => {
                          const label = `${v.name}: ${opt}`;
                          return (
                            <button
                              key={label}
                              type="button"
                              onClick={() => setSelectedVariation(label)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                selectedVariation === label
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-[#071124] text-slate-300 border border-slate-700'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                <div className="text-xs text-slate-400 space-y-1">
                  <p>Stok Tersedia: {selectedProduct.stock} unit · Berat: {selectedProduct.weightGrams}g</p>
                  <p>Kurir: {selectedProduct.shippingOptionsJson.join(', ')}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(selectedProduct.id, selectedVariation)}
                    className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-2"
                  >
                    <ShoppingCart className="w-4 h-4" /> Tambah ke Keranjang
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleWishlist(selectedProduct)}
                    className="h-11 px-4 rounded-xl bg-slate-800 text-slate-200 hover:text-rose-400"
                  >
                    <Heart className="w-4 h-4" />
                  </button>
                </div>

                {/* Reviews Section */}
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-300" /> Ulasan Pembeli ({productReviews.length})
                  </p>
                  <form onSubmit={handleSubmitReview} className="flex gap-2">
                    <select
                      value={newReview.rating}
                      onChange={(e) => setNewReview({ ...newReview, rating: Number(e.target.value) })}
                      className="rounded-lg bg-[#071124] border border-slate-700 px-2 py-1.5 text-xs text-white"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{r} Bintang</option>
                      ))}
                    </select>
                    <input
                      value={newReview.reviewText}
                      onChange={(e) => setNewReview({ ...newReview, reviewText: e.target.value })}
                      placeholder="Tulis ulasan jujur..."
                      className="flex-1 rounded-lg bg-[#071124] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white">
                      Kirim
                    </button>
                  </form>
                  <div className="max-h-28 overflow-y-auto space-y-1.5 text-xs">
                    {productReviews.map((rv) => (
                      <div key={rv.id} className="rounded-lg bg-[#071124] p-2">
                        <span className="font-bold text-sky-300">{rv.reviewerName} ({rv.rating}/5): </span>
                        <span className="text-slate-300">{rv.reviewText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Product Scanner Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-blue-500/40 bg-[#0A1833] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-sky-400" />
                QR Product Scanner &amp; SKU Lookup
              </h3>
              <button type="button" onClick={() => setQrModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleScanQrLookup} className="space-y-3">
              <input
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Masukkan kode QR / UID / SKU (cth: GENMART-QR-AUR001)"
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {['GENMART-QR-AUR001', 'GENMART-QR-VRD003', 'GENMART-QR-NSR004'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setQrInput(sample)}
                    className="px-2 py-1 rounded bg-[#071124] text-sky-300 border border-slate-700"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                Cari &amp; Buka Produk
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Fixed Mobile Bottom Navigation (HOME | CATEGORY | VIDEO | CART | PROFILE) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#071226]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-5 items-center">
        {(
          [
            { id: 'home', label: 'HOME', icon: Home },
            { id: 'category', label: 'CATEGORY', icon: Grid },
            { id: 'video', label: 'VIDEO', icon: Video },
            { id: 'cart', label: `CART (${cartCount})`, icon: ShoppingCart },
            { id: 'profile', label: 'PROFILE', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center ${
                active ? 'text-sky-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
