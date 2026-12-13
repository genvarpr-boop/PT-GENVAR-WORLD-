import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Brush,
  CheckCircle2,
  Droplets,
  GraduationCap,
  Heart,
  Home,
  Image as ImageIcon,
  Minus,
  Palette,
  PlayCircle,
  Plus,
  Scissors,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  BeautyCategoryItem,
  BeautyEquipmentItem,
  BeautyFavoriteItem,
  BeautyGalleryItem,
  BeautyOrderItem,
  BeautyPaymentGatewayStatus,
  BeautyProductItem,
  BeautyServiceItem,
  BeautySettingsItem,
  BeautyTutorialItem,
  BeautyUserItem,
} from '../types/ecosystem.ts';
import {
  BeautyIntroOverlay,
  BeautyStudioLogo,
  formatIdr,
} from '../components/beauty/BeautyVisuals.tsx';
import {
  BeautyHomeAndCatalog,
  type CartEntry,
} from '../components/beauty/BeautyHomeAndCatalog.tsx';
import { BeautySalonAndAcademy } from '../components/beauty/BeautySalonAndAcademy.tsx';
import { BeautyDesignerAndAdmin } from '../components/beauty/BeautyDesignerAndAdmin.tsx';

interface GenvarBeautyStudioProps {
  onBackHome: () => void;
}

const DEFAULT_SETTINGS: BeautySettingsItem = {
  id: 1,
  moduleKey: 'genvar_beauty',
  isPermanentCore: true,
  brandName: 'GENVAR BEAUTY STUDIO',
  tagline: 'THE COMPLETE WORLD OF BEAUTY',
  slogan: 'BEAUTY IS ART, CONFIDENCE IS POWER.',
  parentCompany: 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  royalBlueColor: '#1D4ED8',
  electricBlueColor: '#2563EB',
  softPinkColor: '#F472B6',
  elegantPurpleColor: '#7C3AED',
  silverColor: '#E2E8F0',
  logoUrl: '',
  mascotName: 'AURA BELLA',
  mascotEnabled: true,
  promoBannerText:
    'PT GENVAR WORLD OFFICIAL BEAUTY STORE · Curated Skincare, Makeup, Hair & Salon Pro Equipment',
  heroImageUrl: '/assets/aistudio/629e00c7-b6a3-472f-bbfd-cea8254eddf7_e7a21108.jpeg',
  secondaryHeroImageUrl: '/assets/aistudio/8826a59a-f4fe-4762-bc3a-28a125eb8209_bb47706f.jpeg',
  heroSlidesJson: [],
  motionEnabled: true,
  motionSpeed: 'normal',
  motionPreset: 'editorial',
  tilt3dEnabled: true,
  backgroundStyle: 'porcelain_royal',
  customIconsJson: {},
  savedDesignsJson: [],
  updatedByEmail: '',
  updatedAt: '',
};

const NAV_TABS = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'equipment', label: 'Alat Kecantikan', icon: Wrench },
  { id: 'skincare', label: 'Skincare', icon: Droplets },
  { id: 'makeup', label: 'Makeup', icon: Palette },
  { id: 'hair', label: 'Hair Beauty', icon: Scissors },
  { id: 'body', label: 'Body Beauty', icon: Sparkles },
  { id: 'salon', label: 'Salon & Spa', icon: Heart },
  { id: 'beauty_ai', label: 'Beauty AI', icon: Bot },
  { id: 'academy', label: 'Beauty Academy', icon: GraduationCap },
  { id: 'tutorial', label: 'Tutorial', icon: PlayCircle },
  { id: 'gallery', label: 'Galeri', icon: ImageIcon },
  { id: 'shop', label: 'Beauty Shop', icon: ShoppingBag },
  { id: 'designer', label: 'Beauty Designer', icon: Brush },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export const GenvarBeautyStudio: React.FC<GenvarBeautyStudioProps> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, getToken, signInWithGoogle, isAdmin, isOwner } = useAuth();
  const canAdmin = isOwner || isAdmin;

  const [activeTab, setActiveTab] = useState<string>('home');
  const [showIntro, setShowIntro] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [settings, setSettings] = useState<BeautySettingsItem>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<BeautyCategoryItem[]>([]);
  const [products, setProducts] = useState<BeautyProductItem[]>([]);
  const [equipment, setEquipment] = useState<BeautyEquipmentItem[]>([]);
  const [services, setServices] = useState<BeautyServiceItem[]>([]);
  const [tutorials, setTutorials] = useState<BeautyTutorialItem[]>([]);
  const [gallery, setGallery] = useState<BeautyGalleryItem[]>([]);
  const [favorites, setFavorites] = useState<BeautyFavoriteItem[]>([]);
  const [orders, setOrders] = useState<BeautyOrderItem[]>([]);
  const [userProfile, setUserProfile] = useState<BeautyUserItem | null>(null);
  const [paymentGateways, setPaymentGateways] = useState<BeautyPaymentGatewayStatus>({
    onlineGatewayConfigured: false,
    configuredProviders: [],
    availableMethods: [
      {
        id: 'cod',
        label: 'Bayar di Tempat / Bayar di Salon (COD)',
        requiresGatewayConfig: false,
        availableNow: true,
        note: 'Konfirmasi langsung bersama tim kurir/salon.',
      },
    ],
  });

  // Search, Cart & Checkout State
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutName, setCheckoutName] = useState('');
  const [checkoutPhone, setCheckoutPhone] = useState('');
  const [checkoutAddress, setCheckoutAddress] = useState('');
  const [checkoutPayment, setCheckoutPayment] = useState('cod');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutErr, setCheckoutErr] = useState('');
  const [lastOrderReceipt, setLastOrderReceipt] = useState<BeautyOrderItem | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      setErrorMsg('');
      const headers: Record<string, string> = {};
      if (firebaseUser) {
        const token = await getToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/beauty/bootstrap', { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat Beauty Studio.');

      if (data.settings) setSettings(data.settings);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setEquipment(data.equipment || []);
      setServices(data.services || []);
      setTutorials(data.tutorials || []);
      setGallery(data.gallery || []);
      if (data.paymentGateways) setPaymentGateways(data.paymentGateways);
      if (data.userState) {
        setUserProfile(data.userState.profile || null);
        setFavorites(data.userState.favorites || []);
        setOrders(data.userState.orders || []);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal terhubung ke server Beauty Studio.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, getToken]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (dbUser?.displayName && !checkoutName) {
      setCheckoutName(dbUser.displayName);
    }
  }, [dbUser, checkoutName]);

  const favoriteKeys = useMemo(() => {
    const set = new Set<string>();
    for (const f of favorites) set.add(`${f.itemType}:${f.itemId}`);
    return set;
  }, [favorites]);

  const handleToggleFavorite = async (itemType: 'product' | 'equipment', itemId: number) => {
    if (!firebaseUser) {
      signInWithGoogle();
      return;
    }
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/favorites/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ itemType, itemId }),
      });
      if (res.ok) await loadBootstrap();
    } catch {
      // ignore transient
    }
  };

  const handleAddToCart = (entry: Omit<CartEntry, 'quantity'>) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.itemType === entry.itemType && c.itemId === entry.itemId
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: Math.min(copy[idx].maxStock, copy[idx].quantity + 1),
        };
        return copy;
      }
      return [...prev, { ...entry, quantity: 1 }];
    });
    setLastOrderReceipt(null);
    setCartOpen(true);
  };

  const handleUpdateCartQty = (
    itemType: 'product' | 'equipment',
    itemId: number,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.itemType === itemType && c.itemId === itemId
            ? { ...c, quantity: Math.min(c.maxStock, c.quantity + delta) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartTotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.unitPriceIdr * c.quantity, 0),
    [cart]
  );

  const handleSubmitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      signInWithGoogle();
      return;
    }
    setCheckoutBusy(true);
    setCheckoutErr('');
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          customerName: checkoutName || dbUser?.displayName || firebaseUser.email,
          customerPhone: checkoutPhone,
          shippingAddress: checkoutAddress,
          paymentMethod: checkoutPayment,
          notes: checkoutNotes,
          items: cart.map((c) => ({
            itemType: c.itemType,
            itemId: c.itemId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout gagal diproses.');
      setLastOrderReceipt(data.order);
      setCart([]);
      await loadBootstrap();
    } catch (err: unknown) {
      setCheckoutErr(err instanceof Error ? err.message : 'Checkout gagal.');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const isHomeOrCatalog = ['home', 'equipment', 'skincare', 'makeup', 'hair', 'body', 'shop'].includes(
    activeTab
  );
  const isSalonOrAcademy = ['salon', 'beauty_ai', 'academy', 'tutorial', 'gallery'].includes(
    activeTab
  );
  const isDesignerOrAdmin = ['designer', 'settings', 'admin'].includes(activeTab);

  return (
    <div className="rounded-3xl border border-slate-200 bg-gradient-to-b from-[#F8FAFC] via-[#FFFFFF] to-[#FDF2F8]/50 text-slate-900 overflow-hidden shadow-2xl">
      {showIntro && (
        <BeautyIntroOverlay settings={settings} onClose={() => setShowIntro(false)} />
      )}

      {/* TOP SLIM PROMO BAR (<= 40px matching attached editorial reference) */}
      <div
        style={{ backgroundColor: settings.royalBlueColor || '#1D4ED8' }}
        className="px-4 py-2 text-white text-[11px] font-medium flex flex-wrap items-center justify-between gap-2"
      >
        <p className="truncate">{settings.promoBannerText}</p>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 hover:text-pink-200 cursor-pointer font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ekosistem PT GENVAR
          </button>
        </div>
      </div>

      {/* EDITORIAL NAVIGATION HEADER */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-left cursor-pointer"
          >
            <BeautyStudioLogo settings={settings} size={40} />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSearchBar((v) => !v)}
              aria-label="Cari produk kecantikan"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:border-blue-600 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!firebaseUser) signInWithGoogle();
                else setActiveTab('settings');
              }}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:border-blue-600 cursor-pointer"
              title={firebaseUser ? dbUser?.displayName || 'Profil' : 'Masuk'}
            >
              <User className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Tas Belanja</span>
              <span className="rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {cartCount}
              </span>
            </button>

            {canAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                  activeTab === 'admin'
                    ? 'bg-purple-700 text-white'
                    : 'border border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin Studio</span>
              </button>
            )}
          </div>
        </div>

        {showSearchBar && (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab === 'home') setActiveTab('shop');
              }}
              placeholder="Cari serum, cushion, hair dryer, facial steamer, parfum..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-hidden"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setShowSearchBar(false);
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* 14 MAIN NAVIGATION TABS */}
        <nav
          aria-label="Menu Utama GENVAR BEAUTY STUDIO"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={active ? { backgroundColor: settings.royalBlueColor } : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white shadow-xs'
                    : 'text-slate-600 hover:bg-blue-50 hover:text-blue-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN CONTENT WORKSPACE */}
      <div className="p-4 sm:p-6 space-y-6">
        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Memuat GENVAR BEAUTY STUDIO...
          </div>
        ) : (
          <>
            {isHomeOrCatalog && (
              <BeautyHomeAndCatalog
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                settings={settings}
                categories={categories}
                products={products}
                equipment={equipment}
                orders={orders}
                favoriteKeys={favoriteKeys}
                onToggleFavorite={handleToggleFavorite}
                cart={cart}
                onAddToCart={handleAddToCart}
                onUpdateCartQty={handleUpdateCartQty}
                onOpenCart={() => setCartOpen(true)}
                paymentGateways={paymentGateways}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                isSignedIn={Boolean(firebaseUser)}
                onSignIn={signInWithGoogle}
              />
            )}

            {isSalonOrAcademy && (
              <BeautySalonAndAcademy
                activeTab={activeTab}
                settings={settings}
                services={services}
                tutorials={tutorials}
                gallery={gallery}
                userProfile={userProfile}
                paymentGateways={paymentGateways}
                onRefresh={loadBootstrap}
                onSignIn={signInWithGoogle}
              />
            )}

            {isDesignerOrAdmin && (
              <BeautyDesignerAndAdmin
                activeTab={activeTab}
                settings={settings}
                categories={categories}
                products={products}
                equipment={equipment}
                services={services}
                tutorials={tutorials}
                userProfile={userProfile}
                onRefresh={loadBootstrap}
                onSignIn={signInWithGoogle}
                onReplayIntro={() => setShowIntro(true)}
              />
            )}
          </>
        )}
      </div>

      {/* EDITORIAL FOOTER (MATCHING VELVETIQUE REFERENCE STRUCTURE) */}
      <footer className="bg-[#0B1A33] text-slate-200 px-6 py-8 border-t border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div className="space-y-2.5">
            <BeautyStudioLogo settings={settings} size={34} lightText />
            <p className="text-slate-400 leading-relaxed">
              {settings.slogan} · Modul resmi & permanen PT GENVAR WORLD — GJTV TELEVISIÓN HD.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-bold text-white uppercase tracking-wider mb-2">Pusat Layanan</p>
            <button type="button" onClick={() => setActiveTab('skincare')} className="block hover:text-pink-300 cursor-pointer">
              Skincare & Kosmetik
            </button>
            <button type="button" onClick={() => setActiveTab('equipment')} className="block hover:text-pink-300 cursor-pointer">
              Alat Kecantikan & Salon Pro
            </button>
            <button type="button" onClick={() => setActiveTab('salon')} className="block hover:text-pink-300 cursor-pointer">
              Reservasi Salon & Spa
            </button>
            <button type="button" onClick={() => setActiveTab('beauty_ai')} className="block hover:text-pink-300 cursor-pointer">
              Beauty AI Assistant
            </button>
          </div>
          <div className="space-y-1.5">
            <p className="font-bold text-white uppercase tracking-wider mb-2">Studio & Edukasi</p>
            <button type="button" onClick={() => setActiveTab('academy')} className="block hover:text-pink-300 cursor-pointer">
              Beauty Academy & Pelatihan
            </button>
            <button type="button" onClick={() => setActiveTab('designer')} className="block hover:text-pink-300 cursor-pointer">
              GENVAR Beauty Designer
            </button>
            <button type="button" onClick={() => setActiveTab('gallery')} className="block hover:text-pink-300 cursor-pointer">
              Galeri Inspirasi Kecantikan
            </button>
            <button type="button" onClick={() => setActiveTab('shop')} className="block hover:text-pink-300 cursor-pointer">
              Lacak Pesanan Saya
            </button>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Keamanan & Integrasi</p>
            <p className="text-slate-400 leading-relaxed">
              Gateway Pembayaran Online:{' '}
              <span className="text-white font-semibold">
                {paymentGateways.onlineGatewayConfigured
                  ? paymentGateways.configuredProviders.join(', ')
                  : 'COD & Konfirmasi Manual Aktif'}
              </span>
            </p>
            <p className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
              <Shield className="w-3.5 h-3.5" />
              Core Module Lock: Permanent ({settings.moduleKey})
            </p>
          </div>
        </div>
      </footer>

      {/* SLIDE-OVER CART & CHECKOUT DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60">
          <div className="w-full max-w-md bg-white h-full overflow-y-auto p-6 flex flex-col justify-between gap-6 shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-lg font-serif font-bold text-slate-900">
                  Tas Belanja ({cartCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {lastOrderReceipt && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-1.5 text-xs text-emerald-950">
                  <p className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    Pesanan Tercatat ({lastOrderReceipt.orderCode})
                  </p>
                  <p>
                    Total: <strong>{formatIdr(lastOrderReceipt.totalAmountIdr)}</strong>
                  </p>
                  <p>
                    Status Pembayaran: <strong>{lastOrderReceipt.paymentStatus}</strong> · Pengiriman:{' '}
                    <strong>{lastOrderReceipt.fulfillmentStatus}</strong>
                  </p>
                </div>
              )}

              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Tas belanja Anda masih kosong. Tambahkan produk kosmetik atau alat kecantikan dari katalog.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {cart.map((item) => (
                    <div
                      key={`${item.itemType}-${item.itemId}`}
                      className="py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 truncate">{item.name}</p>
                        <p className="text-slate-500 tabular-nums">
                          {formatIdr(item.unitPriceIdr)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(item.itemType, item.itemId, -1)}
                          className="w-6 h-6 rounded-md border border-slate-300 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(item.itemType, item.itemId, 1)}
                          className="w-6 h-6 rounded-md border border-slate-300 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateCartQty(item.itemType, item.itemId, -item.quantity)
                          }
                          className="p-1 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <form
                onSubmit={handleSubmitCheckout}
                className="border-t border-slate-200 pt-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between text-sm font-bold text-slate-900 tabular-nums">
                  <span>Total Pembayaran</span>
                  <span>{formatIdr(cartTotal)}</span>
                </div>

                {checkoutErr && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-rose-800">
                    {checkoutErr}
                  </div>
                )}

                <input
                  type="text"
                  required
                  value={checkoutName}
                  onChange={(e) => setCheckoutName(e.target.value)}
                  placeholder="Nama Lengkap Penerima"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
                <input
                  type="tel"
                  required
                  value={checkoutPhone}
                  onChange={(e) => setCheckoutPhone(e.target.value)}
                  placeholder="Nomor WhatsApp (08xxx)"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
                <textarea
                  rows={2}
                  required
                  value={checkoutAddress}
                  onChange={(e) => setCheckoutAddress(e.target.value)}
                  placeholder="Alamat Lengkap & Kode Pos Pengiriman"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
                <select
                  value={checkoutPayment}
                  onChange={(e) => setCheckoutPayment(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  {paymentGateways.availableMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  {paymentGateways.availableMethods.find((m) => m.id === checkoutPayment)?.note}
                </p>
                <input
                  type="text"
                  value={checkoutNotes}
                  onChange={(e) => setCheckoutNotes(e.target.value)}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />

                <button
                  type="submit"
                  disabled={checkoutBusy}
                  className="w-full rounded-xl bg-blue-700 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-blue-600 cursor-pointer"
                >
                  {checkoutBusy ? 'Memproses Pesanan...' : `Buat Pesanan · ${formatIdr(cartTotal)}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
