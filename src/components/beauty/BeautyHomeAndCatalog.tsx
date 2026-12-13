import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Leaf,
  PackageCheck,
  PlayCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import type {
  BeautyCategoryItem,
  BeautyEquipmentItem,
  BeautyOrderItem,
  BeautyPaymentGatewayStatus,
  BeautyProductItem,
  BeautySettingsItem,
} from '../../types/ecosystem.ts';
import { BeautyMascotStage, BeautyMotionCard, formatIdr } from './BeautyVisuals.tsx';

export interface CartEntry {
  itemType: 'product' | 'equipment';
  itemId: number;
  name: string;
  brand: string;
  unitPriceIdr: number;
  quantity: number;
  imageUrl: string;
  maxStock: number;
}

interface HomeAndCatalogProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  settings: BeautySettingsItem;
  categories: BeautyCategoryItem[];
  products: BeautyProductItem[];
  equipment: BeautyEquipmentItem[];
  orders: BeautyOrderItem[];
  favoriteKeys: Set<string>;
  onToggleFavorite: (itemType: 'product' | 'equipment', itemId: number) => void;
  cart: CartEntry[];
  onAddToCart: (entry: Omit<CartEntry, 'quantity'>) => void;
  onUpdateCartQty: (itemType: 'product' | 'equipment', itemId: number, delta: number) => void;
  onOpenCart: () => void;
  paymentGateways: BeautyPaymentGatewayStatus;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isSignedIn: boolean;
  onSignIn: () => void;
}

export const BeautyHomeAndCatalog: React.FC<HomeAndCatalogProps> = ({
  activeTab,
  onSelectTab,
  settings,
  categories,
  products,
  equipment,
  orders,
  favoriteKeys,
  onToggleFavorite,
  onAddToCart,
  onOpenCart,
  searchQuery,
  onSearchChange,
}) => {
  const [heroIndex, setHeroIndex] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<BeautyProductItem | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<BeautyEquipmentItem | null>(null);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const [selectedEquipCategory, setSelectedEquipCategory] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const heroSlides = useMemo(() => {
    if (settings.heroSlidesJson && settings.heroSlidesJson.length > 0) {
      return settings.heroSlidesJson;
    }
    return [
      {
        id: 'default-1',
        eyebrow: 'PT GENVAR WORLD · NATURALLY RADIANT',
        title: 'Beauty that cares, confidence that shines.',
        subtitle:
          'Koleksi skincare, kosmetik, perawatan rambut, tubuh, serta alat salon terkurasi resmi dalam ekosistem GENVAR BEAUTY STUDIO.',
        ctaLabel: 'SHOP NOW',
        targetTab: 'shop',
        imageUrl: settings.heroImageUrl,
        accentColor: settings.royalBlueColor,
      },
      {
        id: 'default-2',
        eyebrow: 'GENVAR BEAUTY ATELIER · EDITION 2026',
        title: 'Radiant Skin. Real Confidence.',
        subtitle:
          'Dapatkan pengalaman belanja kecantikan yang bersih, transparan, dan terhubung dengan Salon Pro serta Beauty AI Assistant.',
        ctaLabel: 'ALAT KECANTIKAN',
        targetTab: 'equipment',
        imageUrl: settings.secondaryHeroImageUrl,
        accentColor: settings.elegantPurpleColor,
      },
    ];
  }, [settings]);

  const currentSlide = heroSlides[heroIndex % heroSlides.length];

  // Filter featured products for Home (4-column matching reference Glowérive/Velvetique)
  const featuredProducts = useMemo(() => {
    const feat = products.filter((p) => p.isFeatured);
    return (feat.length >= 4 ? feat : products).slice(0, 4);
  }, [products]);

  // 6 Circular Shop-by-Category tiles mirroring the two uploaded reference layouts
  const circularCategories = useMemo(
    () => [
      {
        label: 'SKINCARE',
        subtitle: 'Serum & Hydration',
        tab: 'skincare',
        image:
          categories.find((c) => c.slug === 'serum')?.imageUrl ||
          products[0]?.imageUrl ||
          settings.heroImageUrl,
      },
      {
        label: 'MAKEUP',
        subtitle: 'Velvet Complexion',
        tab: 'makeup',
        image:
          categories.find((c) => c.slug === 'lipstick')?.imageUrl ||
          settings.secondaryHeroImageUrl,
      },
      {
        label: 'ALAT KECANTIKAN',
        subtitle: '24+ Salon & Home Tools',
        tab: 'equipment',
        image: equipment[0]?.imageUrl || settings.heroImageUrl,
      },
      {
        label: 'HAIR BEAUTY',
        subtitle: 'Keratin & Styling',
        tab: 'hair',
        image: categories.find((c) => c.slug === 'shampoo')?.imageUrl || settings.secondaryHeroImageUrl,
      },
      {
        label: 'BODY BEAUTY',
        subtitle: 'Scrub, Lotion & Nails',
        tab: 'body',
        image:
          categories.find((c) => c.slug === 'body-lotion')?.imageUrl ||
          settings.secondaryHeroImageUrl,
      },
      {
        label: 'SALON & SPA',
        subtitle: 'Booking Profesional',
        tab: 'salon',
        image: settings.heroImageUrl,
      },
    ],
    [categories, equipment, products, settings]
  );

  // Catalog filtering for skincare / makeup / hair / body / shop tabs
  const sectionProducts = useMemo(() => {
    let base = products;
    if (activeTab === 'skincare') base = products.filter((p) => p.sectionGroup === 'skincare');
    else if (activeTab === 'makeup') base = products.filter((p) => p.sectionGroup === 'makeup');
    else if (activeTab === 'hair') base = products.filter((p) => p.sectionGroup === 'hair');
    else if (activeTab === 'body') base = products.filter((p) => p.sectionGroup === 'body');

    if (selectedCategorySlug !== 'all') {
      base = base.filter((p) => p.categorySlug === selectedCategorySlug);
    }
    if (onlyFavorites) {
      base = base.filter((p) => favoriteKeys.has(`product:${p.id}`));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categorySlug.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    return base;
  }, [activeTab, products, selectedCategorySlug, onlyFavorites, favoriteKeys, searchQuery]);

  const filteredEquipment = useMemo(() => {
    let base = equipment;
    if (selectedEquipCategory !== 'all') {
      base = base.filter((e) => e.categoryName === selectedEquipCategory);
    }
    if (onlyFavorites) {
      base = base.filter((e) => favoriteKeys.has(`equipment:${e.id}`));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.categoryName.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
      );
    }
    return base;
  }, [equipment, selectedEquipCategory, onlyFavorites, favoriteKeys, searchQuery]);

  const equipmentCategories = useMemo(
    () => ['all', ...Array.from(new Set(equipment.map((e) => e.categoryName)))],
    [equipment]
  );

  const tabCategories = useMemo(() => {
    if (activeTab === 'shop') {
      return categories.filter((c) => !['equipment', 'salon'].includes(c.sectionGroup));
    }
    return categories.filter((c) => c.sectionGroup === activeTab);
  }, [activeTab, categories]);

  const renderProductCard = (p: BeautyProductItem) => {
    const isFav = favoriteKeys.has(`product:${p.id}`);
    return (
      <BeautyMotionCard
        key={p.id}
        motionEnabled={settings.motionEnabled}
        tiltEnabled={settings.tilt3dEnabled}
        preset={settings.motionPreset}
        className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
      >
        <div className="relative aspect-[4/3] bg-gradient-to-br from-slate-50 via-blue-50/40 to-pink-50/40 overflow-hidden">
          {p.badgeText && (
            <span
              style={{ backgroundColor: settings.royalBlueColor }}
              className="absolute top-3 left-3 z-10 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white"
            >
              {p.badgeText}
            </span>
          )}
          <button
            type="button"
            onClick={() => onToggleFavorite('product', p.id)}
            aria-label={`Simpan ${p.name} ke favorit`}
            className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-pink-600 cursor-pointer shadow-xs"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-pink-500 text-pink-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setSelectedProduct(p)}
            className="w-full h-full cursor-pointer"
          >
            <img
              src={p.imageUrl}
              alt={p.name}
              className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
            />
          </button>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {p.brand} · {p.categorySlug.replace('-', ' ')}
            </p>
            <button
              type="button"
              onClick={() => setSelectedProduct(p)}
              className="text-left mt-1 cursor-pointer"
            >
              <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 line-clamp-2">
                {p.name}
              </h3>
            </button>
            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-600 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-slate-800">{p.rating.toFixed(1)}</span>
              <span className="text-slate-400">({p.reviewCount})</span>
              <span className="text-slate-300">·</span>
              <span className={p.stock > 0 ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}>
                {p.stock > 0 ? `Stok ${p.stock}` : 'Habis'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 pt-1 border-t border-slate-100">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-bold text-slate-900">{formatIdr(p.priceIdr)}</span>
              {p.originalPriceIdr > p.priceIdr && (
                <span className="text-xs text-slate-400 line-through">
                  {formatIdr(p.originalPriceIdr)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={p.stock <= 0}
                onClick={() => {
                  onAddToCart({
                    itemType: 'product',
                    itemId: p.id,
                    name: p.name,
                    brand: p.brand,
                    unitPriceIdr: p.priceIdr,
                    imageUrl: p.imageUrl,
                    maxStock: p.stock,
                  });
                }}
                style={{ backgroundColor: p.stock > 0 ? settings.royalBlueColor : '#94A3B8' }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {p.stock > 0 ? 'ADD TO CART' : 'STOK HABIS'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedProduct(p)}
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Detail
              </button>
            </div>
          </div>
        </div>
      </BeautyMotionCard>
    );
  };

  return (
    <div className="space-y-8">
      {/* HOME EDITORIAL VIEW MATCHING BOTH USER REFERENCE IMAGES */}
      {activeTab === 'home' && (
        <div className="space-y-8">
          {/* Editorial Hero Showcase (Glowérive & Velvetique synthesis with Royal Blue / Purple / Soft Pink) */}
          <section className="relative rounded-3xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#0F2B6B] via-[#1D4ED8] to-[#7C3AED] text-white shadow-lg">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center min-h-[380px]">
              <div className="lg:col-span-6 p-7 sm:p-10 space-y-5 relative z-10">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-pink-200">
                  {currentSlide.eyebrow}
                </p>
                <h1 className="text-3xl sm:text-5xl font-serif font-bold leading-[1.12] tracking-tight">
                  {currentSlide.title}
                </h1>
                <p className="text-sm sm:text-base text-blue-100 leading-relaxed max-w-xl">
                  {currentSlide.subtitle}
                </p>
                <p className="text-xs font-semibold tracking-wider text-pink-200">
                  “{settings.slogan}”
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectTab(currentSlide.targetTab || 'shop')}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-xs font-bold uppercase tracking-wider text-blue-900 hover:bg-pink-50 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    {currentSlide.ctaLabel || 'SHOP NOW'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTab('academy')}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <PlayCircle className="w-4 h-4 text-pink-200" />
                    WATCH VIDEO & ACADEMY
                  </button>
                </div>

                {/* Carousel Controls */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                    }
                    className="w-8 h-8 rounded-full border border-white/30 bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
                    aria-label="Slide sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)}
                    className="w-8 h-8 rounded-full border border-white/30 bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
                    aria-label="Slide berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-mono text-blue-200 ml-1 tabular-nums">
                    0{(heroIndex % heroSlides.length) + 1} / 0{heroSlides.length}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6 relative h-72 sm:h-96 lg:h-[430px]">
                <img
                  src={currentSlide.imageUrl || settings.heroImageUrl}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#1D4ED8]/50 via-transparent to-transparent lg:block hidden" />
              </div>
            </div>
          </section>

          {/* 4-Column Trust & Benefit Strip (matches Glowérive / Velvetique Trust Strip) */}
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Leaf,
                  title: 'Clean & Curated Formulas',
                  desc: 'Daftar bahan aktif jelas & panduan pemakaian',
                },
                {
                  icon: ShieldCheck,
                  title: 'Safety & Hygiene Focus',
                  desc: 'Standar kebersihan salon & edukasi patch-test',
                },
                {
                  icon: Heart,
                  title: 'Cruelty Free Atelier',
                  desc: 'Koleksi ramah kulit sensitif & bebas uji hewan',
                },
                {
                  icon: Award,
                  title: 'PT GENVAR WORLD Official',
                  desc: 'Terintegrasi Beauty AI, Salon & Toko Resmi',
                },
              ].map((usp) => {
                const Icon = usp.icon;
                return (
                  <div key={usp.title} className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{usp.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{usp.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Digital Mascot Bar (when enabled by admin) */}
          <BeautyMascotStage settings={settings} onConsultAi={() => onSelectTab('beauty_ai')} />

          {/* Circular "SHOP BY CATEGORY" Row (Matches Both Attached References) */}
          <section className="space-y-5">
            <div className="text-center space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-blue-700">
                THE COMPLETE WORLD OF BEAUTY
              </p>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900 tracking-wide">
                SHOP BY CATEGORY
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {circularCategories.map((cat) => (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => onSelectTab(cat.tab)}
                  className="group flex flex-col items-center text-center gap-2.5 p-2 rounded-2xl hover:bg-blue-50/50 transition-colors cursor-pointer"
                >
                  <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-slate-200 group-hover:border-blue-600 transition-colors bg-gradient-to-br from-blue-50 to-pink-50 shadow-xs p-1">
                    <img
                      src={cat.image}
                      alt={cat.label}
                      className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-900 group-hover:text-blue-700">
                      {cat.label}
                    </p>
                    <p className="text-[11px] text-slate-500">{cat.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Featured Products / Best Sellers 4-Column Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-700">
                  BEST SELLERS & EDITORS’ PICK
                </p>
                <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                  Featured Beauty Collection
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('shop')}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-800 hover:border-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                VIEW ALL ({products.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featuredProducts.map((prod) => renderProductCard(prod))}
            </div>
          </section>

          {/* Split Special Offer Showcase (Matches Velvetique / Glowérive Promo Split) */}
          <section className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 bg-gradient-to-br from-[#1D4ED8] via-[#4F46E5] to-[#7C3AED] text-white p-8 sm:p-10 flex flex-col justify-center gap-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-pink-200">
                LIMITED SALON & SHOP PRIVILEGE
              </p>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold leading-snug">
                Lengkapi Rutinitas Skincare, Salon Pro & AI Beauty Studio Anda
              </h2>
              <p className="text-sm text-blue-100 leading-relaxed">
                Nikmati layanan reservasi Salon & Spa profesional, konsultasi Beauty AI, dan perlengkapan studio kecantikan resmi PT GENVAR WORLD.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectTab('salon')}
                  className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-blue-900 hover:bg-pink-50 cursor-pointer whitespace-nowrap"
                >
                  BOOK SALON & SPA
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('designer')}
                  className="rounded-xl border border-white/40 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/15 cursor-pointer whitespace-nowrap"
                >
                  BEAUTY DESIGNER
                </button>
              </div>
            </div>
            <div className="lg:col-span-7 min-h-[260px] bg-slate-100">
              <img
                src={settings.secondaryHeroImageUrl}
                alt="GENVAR Beauty Atelier Showcase"
                className="w-full h-full object-cover"
              />
            </div>
          </section>

          {/* Bottom 4-Column Guarantee Bar & Editorial Footer */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                { icon: Truck, title: 'Pengiriman Terjadwal', sub: 'Kemasan aman & rapi' },
                { icon: ShieldCheck, title: 'Pembayaran Transparan', sub: 'COD / Transfer / Gateway resmi' },
                { icon: PackageCheck, title: 'Stok Produk Terpantau', sub: 'Sinkron real-time database' },
                { icon: Sparkles, title: 'Dukungan Beauty AI 24/7', sub: 'Edukasi skincare & alat aman' },
              ].map((g) => {
                const Icon = g.icon;
                return (
                  <div key={g.title} className="flex items-center gap-3">
                    <Icon className="w-5 h-5 text-blue-700 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900">{g.title}</p>
                      <p className="text-[11px] text-slate-500">{g.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* BEAUTY EQUIPMENT CENTER (24+ EQUIPMENT ITEMS) */}
      {activeTab === 'equipment' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700">
                SECTION 2 · BEAUTY EQUIPMENT CENTER
              </p>
              <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                Pusat Peralatan Kecantikan & Salon Profesional ({equipment.length} Unit)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Facial steamer, skin scrubber, LED mask, hair styling pro, airbrush makeup, nail dryer, hingga kabinet sterilisasi salon.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Cari alat kecantikan..."
                  className="rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-hidden w-52"
                />
              </div>
              <button
                type="button"
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  onlyFavorites
                    ? 'border-pink-500 bg-pink-50 text-pink-700'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Favorit
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {equipmentCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedEquipCategory(cat)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedEquipCategory === cat
                    ? 'bg-blue-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
              >
                {cat === 'all' ? `Semua Peralatan (${equipment.length})` : cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredEquipment.map((eq) => {
              const isFav = favoriteKeys.has(`equipment:${eq.id}`);
              return (
                <BeautyMotionCard
                  key={eq.id}
                  motionEnabled={settings.motionEnabled}
                  tiltEnabled={settings.tilt3dEnabled}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
                    {eq.isProfessionalGrade && (
                      <span className="absolute top-3 left-3 rounded-md bg-purple-700 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                        PRO SALON
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFavorite('equipment', eq.id)}
                      className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-pink-600 cursor-pointer"
                      aria-label={`Favorit ${eq.name}`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-pink-500 text-pink-500' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedEquipment(eq)}
                      className="w-full h-full cursor-pointer"
                    >
                      <img src={eq.imageUrl} alt={eq.name} className="w-full h-full object-contain p-3" />
                    </button>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                        {eq.categoryName} · {eq.powerSpec}
                      </p>
                      <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2">{eq.name}</h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{eq.description}</p>
                    </div>
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="text-base font-bold text-slate-900">{formatIdr(eq.priceIdr)}</span>
                        <span className="text-xs font-medium text-emerald-700">Stok {eq.stock}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={eq.stock <= 0}
                          onClick={() =>
                            onAddToCart({
                              itemType: 'equipment',
                              itemId: eq.id,
                              name: eq.name,
                              brand: eq.brand,
                              unitPriceIdr: eq.priceIdr,
                              imageUrl: eq.imageUrl,
                              maxStock: eq.stock,
                            })
                          }
                          className="flex-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-600 disabled:bg-slate-400 cursor-pointer whitespace-nowrap"
                        >
                          {eq.stock > 0 ? 'TAMBAH KE KERANJANG' : 'HABIS'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedEquipment(eq)}
                          className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Panduan
                        </button>
                      </div>
                    </div>
                  </div>
                </BeautyMotionCard>
              );
            })}
          </div>
        </div>
      )}

      {/* SKINCARE, MAKEUP, HAIR BEAUTY, BODY BEAUTY, AND FULL BEAUTY SHOP */}
      {['skincare', 'makeup', 'hair', 'body', 'shop'].includes(activeTab) && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700">
                  {activeTab === 'hair'
                    ? 'SECTION 4 · HAIR BEAUTY CENTER (10 LAYANAN & PERAWATAN)'
                    : activeTab === 'body'
                    ? 'SECTION 5 · BODY BEAUTY, NAIL & SPA CARE CENTER'
                    : activeTab === 'shop'
                    ? 'SECTION 11 · GENVAR BEAUTY SHOP OFFICIAL'
                    : `COMPLETE COSMETIC CENTER · ${activeTab.toUpperCase()}`}
                </p>
                <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                  {activeTab === 'skincare' && 'Skincare & Facial Care Studio'}
                  {activeTab === 'makeup' && 'Makeup, Complexion & Lip Atelier'}
                  {activeTab === 'hair' && 'Hair Beauty, Styling, Coloring & Keratin Center'}
                  {activeTab === 'body' && 'Body Beauty, Scrub, Hand, Foot, Manicure & Nail Care'}
                  {activeTab === 'shop' && `Katalog Resmi Kosmetik & Perawatan (${products.length} Produk)`}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Cari nama produk atau merek..."
                    className="rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-hidden w-56"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    onlyFavorites
                      ? 'border-pink-500 bg-pink-50 text-pink-700'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Favorit Saya
                </button>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer whitespace-nowrap"
                >
                  Lihat Keranjang
                </button>
              </div>
            </div>

            {/* Section Highlights for Hair Beauty (10 tracks) or Body Beauty (10 tracks) */}
            {activeTab === 'hair' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                {[
                  'Hair Styling',
                  'Hair Coloring',
                  'Hair Treatment',
                  'Hair Cutting',
                  'Rebonding',
                  'Smoothing Keratin',
                  'Hair Spa Mist',
                  'Hair Care Harian',
                  'Hair Accessories',
                  'Tutorial Rambut',
                ].map((track) => (
                  <div
                    key={track}
                    className="rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 font-semibold text-blue-900 flex items-center justify-between"
                  >
                    <span>{track}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'body' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                {[
                  'Body Care',
                  'Body Scrub',
                  'Body Massage',
                  'Body Lotion',
                  'Hand Care',
                  'Foot Care',
                  'Nail Art Studio',
                  'Manicure Kit',
                  'Pedicure Kit',
                  'Spa Treatment',
                ].map((track) => (
                  <div
                    key={track}
                    className="rounded-xl border border-pink-100 bg-pink-50/70 px-3 py-2 font-semibold text-purple-900 flex items-center justify-between"
                  >
                    <span>{track}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                  </div>
                ))}
              </div>
            )}

            {/* Category filter strip */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedCategorySlug('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedCategorySlug === 'all'
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Semua Kategori
              </button>
              {tabCategories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setSelectedCategorySlug(cat.slug)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    selectedCategorySlug === cat.slug
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {sectionProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Tidak ada produk yang cocok dengan filter atau pencarian Anda.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {sectionProducts.map((prod) => renderProductCard(prod))}
            </div>
          )}

          {/* Customer Transaction History in Shop Tab */}
          {activeTab === 'shop' && orders.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h3 className="text-base font-serif font-bold text-slate-900">
                Riwayat Pesanan & Reservasi Saya ({orders.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 font-mono">
                        {ord.orderCode} · {ord.orderType.toUpperCase()}
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {ord.itemsJson.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-bold text-blue-700">{formatIdr(ord.totalAmountIdr)}</span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 font-semibold text-slate-700">
                        {ord.paymentStatus}
                      </span>
                      <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                        {ord.fulfillmentStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PRODUCT DETAIL MODAL */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="bg-gradient-to-br from-blue-50 to-pink-50 p-6 flex items-center justify-center">
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  className="w-full max-h-64 object-contain"
                />
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      {selectedProduct.brand} · {selectedProduct.categorySlug}
                    </p>
                    <h3 className="text-xl font-serif font-bold text-slate-900 mt-1">
                      {selectedProduct.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{selectedProduct.description}</p>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">Bahan Utama:</p>
                    <p className="text-slate-600">{selectedProduct.keyIngredients || '-'}</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Cara Penggunaan:</p>
                    <p className="text-slate-600">{selectedProduct.usageGuide || '-'}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 tabular-nums">
                  <div>
                    <p className="text-lg font-bold text-slate-900">
                      {formatIdr(selectedProduct.priceIdr)}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Stok tersedia: {selectedProduct.stock}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => {
                      onAddToCart({
                        itemType: 'product',
                        itemId: selectedProduct.id,
                        name: selectedProduct.name,
                        brand: selectedProduct.brand,
                        unitPriceIdr: selectedProduct.priceIdr,
                        imageUrl: selectedProduct.imageUrl,
                        maxStock: selectedProduct.stock,
                      });
                      setSelectedProduct(null);
                    }}
                    className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
                  >
                    Tambah ke Keranjang
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EQUIPMENT DETAIL MODAL */}
      {selectedEquipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  {selectedEquipment.categoryName} · {selectedEquipment.powerSpec}
                </p>
                <h3 className="text-xl font-serif font-bold text-slate-900 mt-1">
                  {selectedEquipment.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEquipment(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{selectedEquipment.description}</p>
            <div className="rounded-xl bg-blue-50/60 border border-blue-200 p-3.5 space-y-2 text-xs">
              <p>
                <strong className="text-slate-900">Cara Penggunaan:</strong>{' '}
                <span className="text-slate-700">{selectedEquipment.usageGuide}</span>
              </p>
              <p>
                <strong className="text-rose-700">Catatan Keamanan:</strong>{' '}
                <span className="text-slate-700">{selectedEquipment.safetyNote}</span>
              </p>
            </div>
            <div className="flex items-center justify-between tabular-nums pt-2">
              <span className="text-lg font-bold text-slate-900">
                {formatIdr(selectedEquipment.priceIdr)}
              </span>
              <button
                type="button"
                disabled={selectedEquipment.stock <= 0}
                onClick={() => {
                  onAddToCart({
                    itemType: 'equipment',
                    itemId: selectedEquipment.id,
                    name: selectedEquipment.name,
                    brand: selectedEquipment.brand,
                    unitPriceIdr: selectedEquipment.priceIdr,
                    imageUrl: selectedEquipment.imageUrl,
                    maxStock: selectedEquipment.stock,
                  });
                  setSelectedEquipment(null);
                }}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                Tambah Alat ke Keranjang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
