import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  Crop,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenvarPriceComparisonItem,
  SmartShoppingOffer,
} from '../../types/ecosystem.ts';
import { formatWorldCurrency } from './UrlWorldShared.tsx';

interface ConnectorItem {
  id: string;
  name: string;
  country: string;
  searchTemplate: string;
  searchUrl?: string;
  apiStatus: string;
  note: string;
}

interface SmartAnalyzeResponse {
  detectedProduct: string;
  sourceUrl: string;
  safetyStatus: string;
  detectedMarketplace: string;
  countryOrigin: string;
  honestyNotice: string;
  genvarOffers: Array<SmartShoppingOffer & { title?: string; priceIdr?: number }>;
  connectors: ConnectorItem[];
}

interface ImageSearchResponse {
  productName: string;
  brand: string;
  category: string;
  keywords: string[];
  summary: string;
  marketplaceLinks: ConnectorItem[];
  genvarMatches: Array<{ id: number; title: string; priceIdr: number; category: string }>;
}

interface UrlWorldShoppingAndVisionProps {
  mode: 'smart_shopping' | 'image_search';
  initialQueryOrUrl?: string;
  currencyCode: string;
  fxRates: Record<string, number>;
  connectors: ConnectorItem[];
  comparisons: GenvarPriceComparisonItem[];
  isSignedIn: boolean;
  onComparisonCreated: (item: GenvarPriceComparisonItem) => void;
  onComparisonUpdated: (item: GenvarPriceComparisonItem) => void;
  onComparisonDeleted: (id: number) => void;
  onOpenInBrowser: (url: string) => void;
  onToast: (msg: string) => void;
}

export const UrlWorldShoppingAndVision: React.FC<UrlWorldShoppingAndVisionProps> = ({
  mode,
  initialQueryOrUrl,
  currencyCode,
  fxRates,
  connectors,
  comparisons,
  isSignedIn,
  onComparisonCreated,
  onComparisonUpdated,
  onComparisonDeleted,
  onOpenInBrowser,
  onToast,
}) => {
  // Smart Shopping state
  const [queryInput, setQueryInput] = useState(initialQueryOrUrl || '');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<SmartAnalyzeResponse | null>(null);
  const [sortBy, setSortBy] = useState<'cheapest' | 'popular' | 'rating' | 'shipping' | 'best_deal'>('cheapest');
  const [activeCompId, setActiveCompId] = useState<number | null>(comparisons[0]?.id || null);

  // Add manual verified offer state
  const [offerMp, setOfferMp] = useState('Shopee');
  const [offerStore, setOfferStore] = useState('');
  const [offerCountry, setOfferCountry] = useState('ID');
  const [offerOrigIdr, setOfferOrigIdr] = useState('');
  const [offerDiscIdr, setOfferDiscIdr] = useState('');
  const [offerVoucherIdr, setOfferVoucherIdr] = useState('0');
  const [offerShipIdr, setOfferShipIdr] = useState('0');
  const [offerRating, setOfferRating] = useState('4.8');
  const [offerReviews, setOfferReviews] = useState('120');
  const [offerDays, setOfferDays] = useState('2');
  const [offerUrl, setOfferUrl] = useState('');
  const [offerMatchType, setOfferMatchType] = useState<'identical' | 'similar'>('identical');
  const [savingComp, setSavingComp] = useState(false);

  // Image Search & Cropper state
  const [rawImageUrl, setRawImageUrl] = useState<string>('');
  const [croppedImageUrl, setCroppedImageUrl] = useState<string>('');
  const [imageHint, setImageHint] = useState('');
  const [searchingImage, setSearchingImage] = useState(false);
  const [imageResult, setImageResult] = useState<ImageSearchResponse | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (initialQueryOrUrl && initialQueryOrUrl.trim() && mode === 'smart_shopping') {
      setQueryInput(initialQueryOrUrl.trim());
      runAnalyze(initialQueryOrUrl.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQueryOrUrl]);

  useEffect(() => {
    if (!activeCompId && comparisons.length > 0) {
      setActiveCompId(comparisons[0].id);
    }
  }, [comparisons, activeCompId]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const runAnalyze = async (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    setAnalyzing(true);
    try {
      const res = await megaApiFetch<SmartAnalyzeResponse>('/api/url-world/smart-shopping/analyze', {
        method: 'POST',
        body: JSON.stringify({ query: clean }),
      });
      setAnalysis(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menganalisis produk.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePasteShopping = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt.trim()) {
        setQueryInput(txt.trim());
        runAnalyze(txt.trim());
      } else {
        onToast('Clipboard kosong.');
      }
    } catch {
      onToast('Tekan Ctrl+V langsung pada kolom input produk/URL.');
    }
  };

  const idrPerUsd = fxRates.IDR || 15850;
  const toUsd = (idrVal: string) => {
    const num = Number(idrVal.replace(/[^0-9.]/g, '')) || 0;
    return Number((num / idrPerUsd).toFixed(4));
  };

  const handleCreateComparisonFromAnalysis = async () => {
    if (!isSignedIn) {
      onToast('Silakan masuk dengan akun Google PT GENVAR WORLD untuk menyimpan tabel perbandingan.');
      return;
    }
    if (!analysis) return;
    setSavingComp(true);
    try {
      const res = await megaApiFetch<{ comparison: GenvarPriceComparisonItem }>(
        '/api/url-world/smart-shopping/compare',
        {
          method: 'POST',
          body: JSON.stringify({
            productName: analysis.detectedProduct,
            sourceUrl: analysis.sourceUrl,
            detectedMarketplace: analysis.detectedMarketplace,
            currency: currencyCode,
            offers: analysis.genvarOffers || [],
          }),
        }
      );
      onComparisonCreated(res.comparison);
      setActiveCompId(res.comparison.id);
      onToast('Tabel perbandingan dibuat! Tambahkan penawaran toko dari marketplace untuk membandingkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat perbandingan.');
    } finally {
      setSavingComp(false);
    }
  };

  const handleAddObservedOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onToast('Masuk terlebih dahulu untuk mencatat harga penawaran.');
      return;
    }
    if (!activeCompId) {
      onToast('Buat atau pilih produk pembanding terlebih dahulu.');
      return;
    }
    try {
      const res = await megaApiFetch<{ comparison: GenvarPriceComparisonItem }>(
        `/api/url-world/smart-shopping/${activeCompId}/offers`,
        {
          method: 'POST',
          body: JSON.stringify({
            marketplace: offerMp,
            storeName: offerStore || `${offerMp} Official`,
            countryOrigin: offerCountry,
            originalPriceUsd: toUsd(offerOrigIdr || offerDiscIdr),
            discountPriceUsd: toUsd(offerDiscIdr),
            voucherDiscountUsd: toUsd(offerVoucherIdr),
            shippingUsd: toUsd(offerShipIdr),
            rating: Number(offerRating) || 4.8,
            reviewsCount: Number(offerReviews) || 0,
            shippingDays: Number(offerDays) || 3,
            productUrl: offerUrl,
            matchType: offerMatchType,
          }),
        }
      );
      onComparisonUpdated(res.comparison);
      setOfferStore('');
      setOfferOrigIdr('');
      setOfferDiscIdr('');
      setOfferUrl('');
      onToast('Penawaran terverifikasi ditambahkan ke tabel perbandingan!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambahkan penawaran.');
    }
  };

  const activeComparison = comparisons.find((c) => c.id === activeCompId) || null;
  const sortedOffers = [...(activeComparison?.offersJson || [])].sort((a, b) => {
    if (sortBy === 'cheapest') return a.totalPriceUsd - b.totalPriceUsd;
    if (sortBy === 'popular') return b.reviewsCount - a.reviewsCount;
    if (sortBy === 'rating') return b.rating - a.rating;
    if (sortBy === 'shipping') return a.shippingDays - b.shippingDays;
    // best_deal: weighted discount + rating + low total
    const dealA = (a.originalPriceUsd - a.totalPriceUsd) + a.rating * 2;
    const dealB = (b.originalPriceUsd - b.totalPriceUsd) + b.rating * 2;
    return dealB - dealA;
  });
  const cheapestTotalUsd =
    sortedOffers.length > 0 ? Math.min(...sortedOffers.map((o) => o.totalPriceUsd)) : 0;

  // Image Upload / Camera / Paste / Crop handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      setRawImageUrl(url);
      setCroppedImageUrl(url);
      setCropRect(null);
      setImageResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handlePasteZone = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) {
          const reader = new FileReader();
          reader.onload = () => {
            const url = String(reader.result || '');
            setRawImageUrl(url);
            setCroppedImageUrl(url);
            setCropRect(null);
            setImageResult(null);
            onToast('Screenshot berhasil ditempel dari clipboard!');
          };
          reader.readAsDataURL(blob);
          break;
        }
      }
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      onToast('Tidak dapat mengakses kamera perangkat. Gunakan Upload Gambar atau Paste Screenshot.');
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setRawImageUrl(dataUrl);
    setCroppedImageUrl(dataUrl);
    setCropRect(null);
    setCameraOpen(false);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const applyCropSelection = () => {
    const img = imgRef.current;
    if (!img || !cropRect || cropRect.w < 12 || cropRect.h < 12) {
      onToast('Seret kotak pada gambar terlebih dahulu untuk memilih area crop.');
      return;
    }
    const scaleX = img.naturalWidth / img.clientWidth;
    const scaleY = img.naturalHeight / img.clientHeight;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(40, Math.round(cropRect.w * scaleX));
    canvas.height = Math.max(40, Math.round(cropRect.h * scaleY));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(
      img,
      cropRect.x * scaleX,
      cropRect.y * scaleY,
      cropRect.w * scaleX,
      cropRect.h * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );
    setCroppedImageUrl(canvas.toDataURL('image/jpeg', 0.92));
    onToast('Area gambar berhasil dipotong (crop) siap dianalisis AI!');
  };

  const runImageAiSearch = async () => {
    if (!isSignedIn) {
      onToast('Masuk dengan akun Google PT GENVAR WORLD untuk menjalankan GENVAR Image Search AI.');
      return;
    }
    const payloadImg = croppedImageUrl || rawImageUrl;
    if (!payloadImg) {
      onToast('Unggah, foto, atau tempel screenshot produk terlebih dahulu.');
      return;
    }
    setSearchingImage(true);
    try {
      const res = await megaApiFetch<ImageSearchResponse>('/api/url-world/image-search', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl: payloadImg, hint: imageHint }),
      });
      setImageResult(res);
      onToast(`Produk terdeteksi: ${res.productName}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menganalisis gambar.');
    } finally {
      setSearchingImage(false);
    }
  };

  if (mode === 'image_search') {
    return (
      <div
        onPaste={handlePasteZone}
        tabIndex={0}
        className="rounded-3xl border border-emerald-500/30 bg-[#081529] p-5 sm:p-6 space-y-6 focus:outline-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-extrabold text-emerald-300">
              <Camera className="w-3.5 h-3.5" /> GENVAR IMAGE SEARCH — CARI DARI SCREENSHOT
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-2">
              Deteksi Produk dari Foto, Kamera & Screenshot
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Unggah gambar dari galeri, ambil foto kamera langsung, atau tekan <strong className="text-emerald-300">Ctrl+V</strong> untuk menempel screenshot, lalu crop area produk.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-extrabold text-white cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Galeri / PC
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              onClick={startCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Ambil Foto Kamera
            </button>
          </div>
        </div>

        {cameraOpen && (
          <div className="rounded-2xl border border-emerald-500/40 bg-slate-950 p-4 space-y-3 text-center">
            <video ref={videoRef} autoPlay playsInline className="w-full max-w-md mx-auto rounded-xl bg-black" />
            <div className="flex justify-center gap-2">
              <button
                onClick={captureCameraFrame}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-xs font-extrabold text-white cursor-pointer"
              >
                Tangkap Gambar
              </button>
              <button
                onClick={() => {
                  setCameraOpen(false);
                  streamRef.current?.getTracks().forEach((t) => t.stop());
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Interactive Cropper */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <Crop className="w-4 h-4" /> Alat Potong (Crop / Trim) Area Produk
              </h3>
              {cropRect && (
                <button
                  onClick={applyCropSelection}
                  className="px-3 py-1 rounded-lg bg-emerald-600 text-[11px] font-bold text-white cursor-pointer"
                >
                  Terapkan Crop
                </button>
              )}
            </div>
            {rawImageUrl ? (
              <div
                className="relative inline-block max-w-full select-none cursor-crosshair overflow-hidden rounded-xl border border-slate-700 bg-black"
                onMouseDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const y = e.clientY - rect.top;
                  setDragStart({ x, y });
                  setCropRect({ x, y, w: 0, h: 0 });
                }}
                onMouseMove={(e) => {
                  if (!dragStart) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const curX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                  const curY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
                  setCropRect({
                    x: Math.min(dragStart.x, curX),
                    y: Math.min(dragStart.y, curY),
                    w: Math.abs(curX - dragStart.x),
                    h: Math.abs(curY - dragStart.y),
                  });
                }}
                onMouseUp={() => setDragStart(null)}
              >
                <img ref={imgRef} src={rawImageUrl} alt="Upload Screenshot" className="max-h-[320px] object-contain pointer-events-none" />
                {cropRect && cropRect.w > 4 && (
                  <div
                    className="absolute border-2 border-emerald-400 bg-emerald-400/15 pointer-events-none"
                    style={{
                      left: `${cropRect.x}px`,
                      top: `${cropRect.y}px`,
                      width: `${cropRect.w}px`,
                      height: `${cropRect.h}px`,
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="h-56 rounded-xl border-2 border-dashed border-blue-500/40 bg-slate-950/60 flex flex-col items-center justify-center text-center p-4">
                <ImageIcon className="w-10 h-10 text-blue-400 mb-2" />
                <p className="text-xs font-bold text-slate-200">
                  Seret/upload gambar atau klik di sini lalu tekan Ctrl+V untuk menempel screenshot
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={imageHint}
                onChange={(e) => setImageHint(e.target.value)}
                placeholder="Catatan opsional (misal: cari sepatu warna hitam ukuran 42)"
                className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-400"
              />
              <button
                onClick={runImageAiSearch}
                disabled={searchingImage || !rawImageUrl}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 ${searchingImage ? 'animate-spin' : ''}`} />
                {searchingImage ? 'Menganalisis AI...' : 'Identifikasi Produk AI'}
              </button>
            </div>
          </div>

          {/* Cropped Preview & AI Result */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Hasil Identifikasi GENVAR AI Vision & Pencarian Marketplace
            </h3>
            {croppedImageUrl && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <img src={croppedImageUrl} alt="Preview Crop" className="w-16 h-16 rounded-lg object-cover border border-emerald-500/40" />
                <div className="text-xs text-slate-300">
                  <div className="font-bold text-white">Pratinjau Target Analisis</div>
                  <div>Klik Identifikasi Produk AI untuk mencari nama produk & tautan marketplace.</div>
                </div>
              </div>
            )}

            {imageResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-2">
                  <div className="text-xs font-bold text-emerald-300">
                    {imageResult.category} • Merek: {imageResult.brand}
                  </div>
                  <h4 className="text-lg font-black text-white">{imageResult.productName}</h4>
                  <p className="text-xs text-slate-200">{imageResult.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {imageResult.keywords.map((kw) => (
                      <span key={kw} className="px-2 py-0.5 rounded-md bg-blue-600/30 border border-blue-400/40 text-[11px] font-semibold text-blue-200">
                        #{kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-2">
                    Buka Pencarian Resmi di Marketplace Lokal & Global:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {imageResult.marketplaceLinks.map((mp) => (
                      <a
                        key={mp.id}
                        href={mp.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-700 border border-slate-700 text-xs font-bold text-white"
                      >
                        {mp.name}
                        <ExternalLink className="w-3 h-3 text-emerald-400" />
                      </a>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => {
                    setQueryInput(imageResult.productName);
                    runAnalyze(imageResult.productName);
                    onToast('Kata kunci produk dibawa ke Smart Shopping!');
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 text-xs font-extrabold text-white cursor-pointer"
                >
                  Lanjutkan ke Smart Shopping Comparator →
                </button>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                Belum ada hasil analisis gambar. Unggah atau tempel screenshot lalu klik <strong>Identifikasi Produk AI</strong>.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // SMART SHOPPING VIEW
  return (
    <div className="space-y-6">
      {/* Search & URL Paste Banner */}
      <div className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-[#0A1C3A] via-[#081326] to-[#062124] p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-extrabold text-emerald-300">
              <ShoppingBag className="w-3.5 h-3.5" /> SMART SHOPPING & GLOBAL PRICE COMPARATOR
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-2">
              Tempel URL Produk atau Cari Barang di Marketplace Dunia
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">
              Mendukung URL Shopee, Tokopedia, Lazada, Blibli, TikTok Shop, Amazon, AliExpress, eBay, Walmart & katalog resmi PT GENVAR WORLD.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnalyze(queryInput);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="flex-1 flex items-center gap-2 rounded-2xl bg-slate-950/90 border border-blue-500/40 px-4 py-2.5">
            <Search className="w-4 h-4 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Tempel URL produk (https://shopee.co.id/...) atau ketik nama produk (misal: Mouse Wireless Logitech)"
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handlePasteShopping}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 hover:border-emerald-400 text-xs font-bold text-emerald-300 cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" /> Tempel URL
          </button>
          <button
            type="submit"
            disabled={analyzing}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-xs sm:text-sm font-extrabold text-white shadow-lg cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Menganalisis...' : 'Analisis & Bandingkan'}
          </button>
        </form>

        {/* Honest Transparency Banner */}
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-3.5 flex items-start gap-3 text-xs text-amber-100">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-300">Prinsip Kejujuran Data Smart Shopping:</strong>{' '}
            {analysis?.honestyNotice ||
              'Harga live marketplace eksternal (Shopee, Tokopedia, Lazada, Amazon, eBay, AliExpress, Walmart, TikTok Shop, Blibli) belum ditarik otomatis karena koneksi API partner berstatus BELUM TERHUBUNG. Kami tidak mengarang harga palsu atau menembus proteksi login situs mana pun.'}
          </div>
        </div>
      </div>

      {/* Analysis Result & Connector Status Grid */}
      {analysis && (
        <div className="rounded-3xl border border-blue-500/30 bg-[#0B1A33] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-emerald-400">
                Produk Terdeteksi {analysis.detectedMarketplace ? `• Dari ${analysis.detectedMarketplace}` : ''}
              </div>
              <h3 className="text-lg font-black text-white">{analysis.detectedProduct}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {analysis.sourceUrl && (
                <button
                  onClick={() => onOpenInBrowser(analysis.sourceUrl)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                >
                  Pratinjau di Browser
                </button>
              )}
              <button
                onClick={handleCreateComparisonFromAnalysis}
                disabled={savingComp}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {savingComp ? 'Menyimpan...' : 'Buat Tabel Perbandingan Produk Ini'}
              </button>
            </div>
          </div>

          {/* PT GENVAR E-Commerce Real Matches */}
          {analysis.genvarOffers.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                Penawaran Resmi Tersedia di Database PT GENVAR E-Commerce
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {analysis.genvarOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="p-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-950/25 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">{offer.title || offer.marketplace}</div>
                      <div className="text-[11px] text-emerald-300">
                        {offer.storeName} • {offer.countryOrigin} • Terverifikasi Database Resmi
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-emerald-300">
                        {formatWorldCurrency(offer.totalPriceUsd, currencyCode, fxRates)}
                      </div>
                      <div className="text-[10px] text-slate-400">Stok: {offer.reviewsCount}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Direct Search Links & Honest API Status */}
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-300 mb-2.5">
              Status Integrasi API Marketplace & Tautan Pencarian Resmi
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(analysis.connectors || connectors).map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-2xl border border-slate-800 bg-slate-950/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-white">{c.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold text-amber-300">
                        {c.apiStatus}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{c.country}</div>
                  </div>
                  <a
                    href={c.searchUrl || c.searchTemplate.replace('{query}', encodeURIComponent(analysis.detectedProduct))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] font-bold text-white shrink-0"
                  >
                    Cari <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Saved Verified Comparison Tables */}
      <div className="rounded-3xl border border-blue-500/30 bg-[#081326] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-black text-white">
              Tabel Perbandingan Harga Terverifikasi Anda
            </h3>
            <p className="text-xs text-slate-400">
              Catat hasil cek harga asli dari berbagai toko/marketplace untuk menghitung harga termurah, selisih harga & skor penawaran terbaik.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-emerald-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <option value="cheapest">Urutkan: Termurah (Total Harga)</option>
              <option value="best_deal">Urutkan: Penawaran Terbaik</option>
              <option value="rating">Urutkan: Rating Tertinggi</option>
              <option value="popular">Urutkan: Populer (Ulasan)</option>
              <option value="shipping">Urutkan: Pengiriman Tercepat</option>
            </select>
          </div>
        </div>

        {/* Comparison Tabs */}
        {comparisons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {comparisons.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveCompId(c.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border ${
                  activeCompId === c.id
                    ? 'bg-blue-600/30 border-emerald-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-blue-500'
                }`}
              >
                <span className="truncate max-w-[180px]">{c.productName}</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px]">
                  {(c.offersJson || []).length}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onComparisonDeleted(c.id);
                  }}
                  className="text-slate-400 hover:text-rose-400"
                  title="Hapus Perbandingan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Active Comparison Table */}
        {activeComparison ? (
          <div className="space-y-4">
            {sortedOffers.length > 0 ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0B1A33] text-slate-300 border-b border-slate-800">
                      <th className="p-3 font-extrabold">Marketplace & Toko</th>
                      <th className="p-3 font-extrabold">Kecocokan</th>
                      <th className="p-3 font-extrabold">Harga Asli / Diskon</th>
                      <th className="p-3 font-extrabold">Voucher & Ongkir</th>
                      <th className="p-3 font-extrabold">Total Estimasi</th>
                      <th className="p-3 font-extrabold">Selisih vs Termurah</th>
                      <th className="p-3 font-extrabold">Rating & Kirim</th>
                      <th className="p-3 font-extrabold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-950/60">
                    {sortedOffers.map((offer) => {
                      const diffUsd = Math.max(0, offer.totalPriceUsd - cheapestTotalUsd);
                      const isCheapest = offer.totalPriceUsd === cheapestTotalUsd;
                      return (
                        <tr key={offer.id} className={isCheapest ? 'bg-emerald-950/20' : ''}>
                          <td className="p-3">
                            <div className="font-extrabold text-white flex items-center gap-1.5">
                              {offer.marketplace}
                              {isCheapest && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black">
                                  TERMURAH
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {offer.storeName} • {offer.countryOrigin}
                            </div>
                          </td>
                          <td className="p-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                offer.matchType === 'identical'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {offer.matchType === 'identical' ? 'Produk Identik' : 'Produk Mirip'}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {offer.verificationSource === 'genvar_ecosystem_db'
                                ? 'DB Resmi GENVAR'
                                : 'Input Terverifikasi'}
                            </div>
                          </td>
                          <td className="p-3">
                            {offer.originalPriceUsd > offer.discountPriceUsd && (
                              <div className="text-[10px] text-slate-500 line-through">
                                {formatWorldCurrency(offer.originalPriceUsd, currencyCode, fxRates)}
                              </div>
                            )}
                            <div className="font-bold text-slate-100">
                              {formatWorldCurrency(offer.discountPriceUsd, currencyCode, fxRates)}
                            </div>
                          </td>
                          <td className="p-3 text-[11px] text-slate-300">
                            <div>Voucher: -{formatWorldCurrency(offer.voucherDiscountUsd, currencyCode, fxRates)}</div>
                            <div>Ongkir: +{formatWorldCurrency(offer.shippingUsd, currencyCode, fxRates)}</div>
                          </td>
                          <td className="p-3">
                            <div className="text-sm font-black text-emerald-300">
                              {formatWorldCurrency(offer.totalPriceUsd, currencyCode, fxRates)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Update: {new Date(offer.updatedAt).toLocaleDateString('id-ID')}
                            </div>
                          </td>
                          <td className="p-3">
                            {isCheapest ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Terbaik
                              </span>
                            ) : (
                              <span className="text-rose-300 font-semibold">
                                +{formatWorldCurrency(diffUsd, currencyCode, fxRates)}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-[11px] text-slate-300">
                            <div className="flex items-center gap-1 text-amber-300 font-bold">
                              <Star className="w-3.5 h-3.5 fill-amber-400" /> {offer.rating} ({offer.reviewsCount})
                            </div>
                            <div>Estimasi {offer.shippingDays} hari</div>
                          </td>
                          <td className="p-3">
                            {offer.productUrl ? (
                              <a
                                href={offer.productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold"
                              >
                                Buka <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-slate-500">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400">
                Tabel <strong>{activeComparison.productName}</strong> belum memiliki daftar penawaran toko. Tambahkan harga pengamatan asli dari Shopee/Tokopedia/Amazon di formulir bawah untuk membandingkan total biaya!
              </div>
            )}

            {/* Add Observed Marketplace Offer Form */}
            <form
              onSubmit={handleAddObservedOffer}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33]/70 p-4 space-y-3"
            >
              <div className="text-xs font-extrabold text-emerald-300">
                + Catat Penawaran Toko untuk "{activeComparison.productName}" (Nominal dalam IDR)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                <select
                  value={offerMp}
                  onChange={(e) => setOfferMp(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                >
                  <option>Shopee</option>
                  <option>Tokopedia</option>
                  <option>Lazada</option>
                  <option>Blibli</option>
                  <option>TikTok Shop</option>
                  <option>Amazon</option>
                  <option>AliExpress</option>
                  <option>eBay</option>
                  <option>Walmart</option>
                  <option>Toko Lokal</option>
                </select>
                <input
                  type="text"
                  value={offerStore}
                  onChange={(e) => setOfferStore(e.target.value)}
                  placeholder="Nama Toko"
                  required
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="text"
                  value={offerCountry}
                  onChange={(e) => setOfferCountry(e.target.value)}
                  placeholder="Negara (ID/US/CN)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerOrigIdr}
                  onChange={(e) => setOfferOrigIdr(e.target.value)}
                  placeholder="Harga Asli (Rp)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerDiscIdr}
                  onChange={(e) => setOfferDiscIdr(e.target.value)}
                  placeholder="Harga Jual (Rp)"
                  required
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerVoucherIdr}
                  onChange={(e) => setOfferVoucherIdr(e.target.value)}
                  placeholder="Potongan Voucher (Rp)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerShipIdr}
                  onChange={(e) => setOfferShipIdr(e.target.value)}
                  placeholder="Ongkir (Rp)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  max="5"
                  value={offerRating}
                  onChange={(e) => setOfferRating(e.target.value)}
                  placeholder="Rating (0-5)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerReviews}
                  onChange={(e) => setOfferReviews(e.target.value)}
                  placeholder="Jumlah Ulasan"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  value={offerDays}
                  onChange={(e) => setOfferDays(e.target.value)}
                  placeholder="Estimasi Hari Kirim"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                />
                <select
                  value={offerMatchType}
                  onChange={(e) => setOfferMatchType(e.target.value as 'identical' | 'similar')}
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white"
                >
                  <option value="identical">Produk Identik</option>
                  <option value="similar">Produk Mirip</option>
                </select>
                <input
                  type="url"
                  value={offerUrl}
                  onChange={(e) => setOfferUrl(e.target.value)}
                  placeholder="URL Produk (https://...)"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-2 text-white col-span-2 sm:col-span-2 lg:col-span-3"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white cursor-pointer col-span-2 sm:col-span-2 lg:col-span-3"
                >
                  Simpan & Hitung Total Harga
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
            Analisis produk di atas lalu klik <strong>Buat Tabel Perbandingan Produk Ini</strong> untuk mulai membandingkan harga secara terstruktur.
          </div>
        )}
      </div>
    </div>
  );
};
