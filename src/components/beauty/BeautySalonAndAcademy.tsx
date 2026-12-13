import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Film,
  Image as ImageIcon,
  Play,
  Plus,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  BeautyGalleryItem,
  BeautyPaymentGatewayStatus,
  BeautyServiceItem,
  BeautySettingsItem,
  BeautyTutorialItem,
  BeautyUserItem,
} from '../../types/ecosystem.ts';
import { formatIdr } from './BeautyVisuals.tsx';

interface SalonAndAcademyProps {
  activeTab: string;
  settings: BeautySettingsItem;
  services: BeautyServiceItem[];
  tutorials: BeautyTutorialItem[];
  gallery: BeautyGalleryItem[];
  userProfile: BeautyUserItem | null;
  paymentGateways: BeautyPaymentGatewayStatus;
  onRefresh: () => Promise<void>;
  onSignIn: () => void;
}

const ACADEMY_TRACKS = [
  { slug: 'all', label: 'Semua Topik (10)' },
  { slug: 'makeup', label: 'Makeup' },
  { slug: 'skincare', label: 'Skincare' },
  { slug: 'facial', label: 'Facial' },
  { slug: 'rambut', label: 'Rambut' },
  { slug: 'salon', label: 'Salon' },
  { slug: 'nail-art', label: 'Nail Art' },
  { slug: 'penggunaan-alat', label: 'Penggunaan Alat' },
  { slug: 'pelatihan-kecantikan', label: 'Pelatihan Kecantikan' },
  { slug: 'video-edukasi', label: 'Video Edukasi' },
  { slug: 'artikel-kecantikan', label: 'Artikel Kecantikan' },
];

const GALLERY_CATS = [
  { slug: 'all', label: 'Semua Galeri' },
  { slug: 'foto-kecantikan', label: 'Foto Kecantikan' },
  { slug: 'video-tutorial', label: 'Video Tutorial' },
  { slug: 'inspirasi-makeup', label: 'Inspirasi Makeup' },
  { slug: 'inspirasi-rambut', label: 'Inspirasi Rambut' },
  { slug: 'nail-art', label: 'Nail Art' },
  { slug: 'produk-kecantikan', label: 'Produk Kecantikan' },
  { slug: 'peralatan-salon', label: 'Peralatan Salon' },
];

export const BeautySalonAndAcademy: React.FC<SalonAndAcademyProps> = ({
  activeTab,
  settings,
  services,
  tutorials,
  gallery,
  userProfile,
  paymentGateways,
  onRefresh,
  onSignIn,
}) => {
  const { firebaseUser, dbUser, getToken, isAdmin, isOwner } = useAuth();

  // Salon Booking State
  const [bookingService, setBookingService] = useState<BeautyServiceItem | null>(null);
  const [bookingDate, setBookingDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [bookingSlot, setBookingSlot] = useState('10:00');
  const [bookingName, setBookingName] = useState('');
  const [bookingPhone, setBookingPhone] = useState('');
  const [bookingPayment, setBookingPayment] = useState('cod');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [bookingErr, setBookingErr] = useState('');

  // Beauty AI State
  const [aiFocus, setAiFocus] = useState('Rutinitas Skincare');
  const [aiSkinType, setAiSkinType] = useState(userProfile?.skinType || 'Kombinasi');
  const [aiHairType, setAiHairType] = useState(userProfile?.hairType || 'Normal / Sedikit Kering');
  const [aiConcern, setAiConcern] = useState(userProfile?.beautyGoals || 'Kusam & Skin Barrier');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiReply, setAiReply] = useState<{ answer: string; disclaimer: string } | null>(null);

  // Academy & Tutorial State
  const [trackFilter, setTrackFilter] = useState('all');
  const [selectedTutorial, setSelectedTutorial] = useState<BeautyTutorialItem | null>(null);

  // Gallery State
  const [galleryFilter, setGalleryFilter] = useState('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('foto-kecantikan');
  const [uploadKind, setUploadKind] = useState<'photo' | 'video'>('photo');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadErr, setUploadErr] = useState('');

  const filteredTutorials = useMemo(() => {
    if (trackFilter === 'all') return tutorials;
    return tutorials.filter((t) => t.trackSlug === trackFilter);
  }, [tutorials, trackFilter]);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return gallery;
    return gallery.filter((g) => g.categorySlug === galleryFilter);
  }, [gallery, galleryFilter]);

  const handleBookSalon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingService) return;
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setBookingBusy(true);
    setBookingErr('');
    setBookingMsg('');
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          customerName: bookingName || dbUser?.displayName || firebaseUser.email,
          customerPhone: bookingPhone,
          shippingAddress: 'Studio Salon Resmi PT GENVAR WORLD',
          paymentMethod: bookingPayment,
          notes: bookingNotes,
          items: [
            {
              itemType: 'service',
              itemId: bookingService.id,
              quantity: 1,
              bookingDate,
              bookingSlot,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat reservasi salon.');
      setBookingMsg(
        `Reservasi berhasil (${data.order.orderCode}) untuk ${bookingService.title} tanggal ${bookingDate} jam ${bookingSlot}. Status pembayaran: ${data.order.paymentStatus}.`
      );
      setBookingService(null);
      await onRefresh();
    } catch (err: unknown) {
      setBookingErr(err instanceof Error ? err.message : 'Reservasi gagal.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleAskBeautyAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setAiBusy(true);
    setAiError('');
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/ai-consult', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          focus: aiFocus,
          skinType: aiSkinType,
          hairType: aiHairType,
          concern: aiConcern,
          question: aiQuestion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Beauty AI gagal merespons.');
      setAiReply(data);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi Beauty AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4_000_000) {
      setUploadErr('Ukuran file maksimal 4 MB.');
      return;
    }
    setUploadKind(file.type.startsWith('video/') ? 'video' : 'photo');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadUrl(reader.result);
        setUploadErr('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setUploadBusy(true);
    setUploadErr('');
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/gallery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: uploadTitle,
          categorySlug: uploadCategory,
          mediaKind: uploadKind,
          description: uploadDesc,
          mediaUrl: uploadUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengunggah media.');
      setShowUploadModal(false);
      setUploadTitle('');
      setUploadDesc('');
      setUploadUrl('');
      await onRefresh();
    } catch (err: unknown) {
      setUploadErr(err instanceof Error ? err.message : 'Unggahan gagal.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleDeleteGallery = async (id: number) => {
    if (!firebaseUser) return;
    try {
      const token = await getToken();
      const res = await fetch(`/api/beauty/gallery/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) await onRefresh();
    } catch {
      // silent refresh fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 6: PROFESSIONAL SALON CENTER */}
      {activeTab === 'salon' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-700">
                SECTION 6 · PROFESSIONAL SALON & SPA CENTER
              </p>
              <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                Layanan Salon, MUA, Hair Stylist, Nail & Spa ({services.length} Layanan)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Pilih layanan kecantikan profesional, lihat profil spesialis, daftar harga transparan, dan jadwalkan reservasi langsung.
              </p>
            </div>
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Jadwal Tersedia Hari Ini & Besok</span>
            </div>
          </div>

          {bookingMsg && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
              <span>{bookingMsg}</span>
              <button type="button" onClick={() => setBookingMsg('')} className="text-emerald-700 font-bold">
                Tutup
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow grid grid-cols-1 sm:grid-cols-12"
              >
                <div className="sm:col-span-5 bg-slate-100 min-h-[190px]">
                  <img src={srv.imageUrl} alt={srv.title} className="w-full h-full object-cover" />
                </div>
                <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                        {srv.serviceCategory}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {srv.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="text-base font-serif font-bold text-slate-900 mt-1">{srv.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{srv.description}</p>
                    <div className="mt-2.5 space-y-1 text-[11px] text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                        <strong>{srv.specialistName}</strong> · {srv.specialistRole}
                      </p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        Durasi {srv.durationMinutes} menit · Slot: {srv.availableSlotsJson.join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 tabular-nums">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Tarif Resmi</p>
                      <p className="text-base font-bold text-slate-900">{formatIdr(srv.priceIdr)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBookingService(srv);
                        setBookingSlot(srv.availableSlotsJson[0] || '10:00');
                        setBookingName(dbUser?.displayName || '');
                        setBookingErr('');
                      }}
                      style={{ backgroundColor: settings.royalBlueColor }}
                      className="rounded-xl px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      Booking Layanan
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 7: BEAUTY AI ASSISTANT */}
      {activeTab === 'beauty_ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-700 to-purple-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  SECTION 7 · BEAUTY AI ASSISTANT
                </p>
                <h2 className="text-lg font-serif font-bold text-slate-900">
                  Konsultasi Skincare, Makeup & Alat Salon AI
                </h2>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 leading-relaxed">
              <strong>Penting:</strong> Beauty AI memberikan edukasi perawatan kecantikan kosmetik umum dan panduan penggunaan alat. Bukan diagnosis medis dan tidak menggantikan konsultasi dokter spesialis kulit.
            </div>

            <form onSubmit={handleAskBeautyAi} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Fokus Topik</label>
                <select
                  value={aiFocus}
                  onChange={(e) => setAiFocus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  <option>Rutinitas Skincare Harian</option>
                  <option>Rekomendasi Tutorial Makeup</option>
                  <option>Pemilihan & Cara Pakai Alat Kecantikan</option>
                  <option>Perawatan Rambut & Kulit Kepala</option>
                  <option>Edukasi Bahan Aktif Kosmetik</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Jenis Kulit</label>
                  <input
                    type="text"
                    value={aiSkinType}
                    onChange={(e) => setAiSkinType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Jenis Rambut</label>
                  <input
                    type="text"
                    value={aiHairType}
                    onChange={(e) => setAiHairType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Kebutuhan / Tujuan</label>
                <input
                  type="text"
                  value={aiConcern}
                  onChange={(e) => setAiConcern(e.target.value)}
                  placeholder="Contoh: kulit kering, kusam, rambut rontok"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Pertanyaan Anda</label>
                <textarea
                  rows={4}
                  required
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Contoh: Bagaimana urutan skincare pagi yang aman untuk kulit kombinasi dan cara pakai Nano Facial Steamer?"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Susun rutinitas skincare pagi & malam untuk kulit sensitif',
                  'Rekomendasi alat facial rumahan dan langkah amannya',
                  'Tips makeup natural tahan lama untuk acara malam',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAiQuestion(preset)}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100 cursor-pointer text-left"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={aiBusy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {aiBusy ? 'Menganalisis via Beauty AI...' : 'Tanya Beauty AI Sekarang'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 min-h-[420px] flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-serif font-bold text-slate-900">
                  Hasil Edukasi & Rekomendasi Beauty AI
                </h3>
                <span className="text-[11px] font-semibold text-purple-700">
                  Powered by PT GENVAR AI
                </span>
              </div>

              {aiError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Permintaan Beauty AI tidak dapat diproses</p>
                    <p className="mt-0.5">{aiError}</p>
                  </div>
                </div>
              )}

              {aiReply ? (
                <div className="space-y-4">
                  <div className="prose prose-sm max-w-none text-slate-800 whitespace-pre-wrap text-xs sm:text-sm leading-relaxed">
                    {aiReply.answer}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                    {aiReply.disclaimer}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center space-y-2 text-slate-500">
                  <Sparkles className="w-8 h-8 mx-auto text-blue-600/70" />
                  <p className="text-sm font-semibold text-slate-800">
                    Siap menjawab pertanyaan kecantikan Anda
                  </p>
                  <p className="text-xs max-w-md mx-auto">
                    Masukkan jenis kulit, kebutuhan perawatan, atau alat kecantikan yang ingin dipelajari di formulir sebelah kiri.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 8: BEAUTY ACADEMY & TUTORIAL */}
      {(activeTab === 'academy' || activeTab === 'tutorial') && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700">
                SECTION 8 · BEAUTY TUTORIAL & ACADEMY
              </p>
              <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                {activeTab === 'academy'
                  ? 'GENVAR Beauty Academy — Kurikulum & Pelatihan Kecantikan'
                  : 'Pusat Tutorial Langkah Demi Langkah & Artikel Kecantikan'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                10 jalur pembelajaran terstruktur: Makeup, Skincare, Facial, Rambut, Salon, Nail Art, Penggunaan Alat, Pelatihan Karier, Video Edukasi, dan Artikel Sains Populer.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {ACADEMY_TRACKS.map((tr) => (
                <button
                  key={tr.slug}
                  type="button"
                  onClick={() => setTrackFilter(tr.slug)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    trackFilter === tr.slug
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTutorials.map((tut) => (
              <div
                key={tut.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/9] bg-slate-100">
                    <img
                      src={tut.thumbnailUrl || settings.heroImageUrl}
                      alt={tut.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 rounded-md bg-blue-700 px-2.5 py-1 text-[10px] font-bold uppercase text-white">
                      {tut.trackSlug.replace('-', ' ')}
                    </span>
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-[11px] font-semibold text-purple-700">
                      {tut.level} · {tut.durationLabel}
                    </p>
                    <h3 className="text-base font-serif font-bold text-slate-900">{tut.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{tut.summary}</p>
                    <p className="text-[11px] text-slate-500">Instruktur: {tut.instructorName}</p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => setSelectedTutorial(tut)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    Buka Materi & Langkah ({tut.stepsJson.length} Tahap)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 9: BEAUTY GALLERY */}
      {activeTab === 'gallery' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-pink-600">
                SECTION 9 · GENVAR BEAUTY GALLERY
              </p>
              <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                Inspirasi Foto, Video Tutorial, Makeup, Rambut & Nail Art
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Pengguna dapat mengunggah foto atau video kecantikan langsung dari galeri HP maupun komputer ke koleksi studio.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!firebaseUser) onSignIn();
                else setShowUploadModal(true);
              }}
              style={{ backgroundColor: settings.royalBlueColor }}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Unggah Foto / Video Saya
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {GALLERY_CATS.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setGalleryFilter(cat.slug)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  galleryFilter === cat.slug
                    ? 'bg-blue-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGallery.map((item) => {
              const canDelete =
                isOwner ||
                isAdmin ||
                (dbUser && item.uploadedByUserId === dbUser.id);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-slate-100">
                    {item.mediaKind === 'video' && item.mediaUrl.startsWith('data:video') ? (
                      <video src={item.mediaUrl} controls className="w-full h-full object-cover" />
                    ) : (
                      <img src={item.mediaUrl} alt={item.title} className="w-full h-full object-cover" />
                    )}
                    <span className="absolute top-3 left-3 rounded-md bg-slate-950/75 px-2.5 py-1 text-[10px] font-bold uppercase text-white inline-flex items-center gap-1">
                      {item.mediaKind === 'video' ? (
                        <Film className="w-3 h-3" />
                      ) : (
                        <ImageIcon className="w-3 h-3" />
                      )}
                      {item.categorySlug.replace('-', ' ')}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGallery(item.id)}
                        className="absolute top-3 right-3 rounded-lg bg-white/90 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus media ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                    <p className="text-[11px] text-slate-400 pt-1">Oleh: {item.uploadedByName}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SALON BOOKING MODAL */}
      {bookingService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-blue-700">
                  RESERVASI SALON · {bookingService.serviceCategory}
                </p>
                <h3 className="text-lg font-serif font-bold text-slate-900">
                  {bookingService.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Spesialis: {bookingService.specialistName} · {formatIdr(bookingService.priceIdr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingService(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {bookingErr}
              </div>
            )}

            <form onSubmit={handleBookSalon} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Tanggal Kunjungan</label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      required
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Jam Tersedia</label>
                  <select
                    value={bookingSlot}
                    onChange={(e) => setBookingSlot(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    {bookingService.availableSlotsJson.map((s) => (
                      <option key={s} value={s}>
                        {s} WIB
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Nama Pemesan</label>
                <input
                  type="text"
                  required
                  value={bookingName}
                  onChange={(e) => setBookingName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Nomor WhatsApp Aktif</label>
                <input
                  type="tel"
                  required
                  value={bookingPhone}
                  onChange={(e) => setBookingPhone(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Metode Pembayaran</label>
                <select
                  value={bookingPayment}
                  onChange={(e) => setBookingPayment(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  {paymentGateways.availableMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Catatan Khusus</label>
                <input
                  type="text"
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="Alergi produk / preferensi styling"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={bookingBusy}
                className="w-full rounded-xl bg-blue-700 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                {bookingBusy ? 'Mengonfirmasi...' : `Konfirmasi Reservasi · ${formatIdr(bookingService.priceIdr)}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TUTORIAL LESSON MODAL */}
      {selectedTutorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-blue-700">
                  {selectedTutorial.trackSlug.replace('-', ' ')} · {selectedTutorial.level} ·{' '}
                  {selectedTutorial.durationLabel}
                </p>
                <h3 className="text-xl font-serif font-bold text-slate-900 mt-1">
                  {selectedTutorial.title}
                </h3>
                <p className="text-xs text-slate-500">Instruktur: {selectedTutorial.instructorName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTutorial(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedTutorial.videoUrl && (
              <div className="rounded-2xl overflow-hidden bg-slate-950 aspect-video">
                {selectedTutorial.videoUrl.includes('.mp4') ||
                selectedTutorial.videoUrl.startsWith('data:video') ? (
                  <video src={selectedTutorial.videoUrl} controls className="w-full h-full" />
                ) : (
                  <a
                    href={selectedTutorial.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-full flex items-center justify-center gap-2 text-white text-sm font-bold"
                  >
                    <Play className="w-6 h-6" /> Putar Video Tutorial
                  </a>
                )}
              </div>
            )}

            <p className="text-xs text-slate-700 leading-relaxed">{selectedTutorial.summary}</p>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                Langkah Praktis:
              </p>
              {selectedTutorial.stepsJson.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-800">
                  <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="leading-relaxed">{step}</p>
                </div>
              ))}
            </div>

            {selectedTutorial.articleBody && (
              <div className="text-xs text-slate-700 leading-relaxed border-t border-slate-100 pt-3">
                {selectedTutorial.articleBody}
              </div>
            )}
          </div>
        </div>
      )}

      {/* GALLERY UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-serif font-bold text-slate-900">
                Unggah Foto / Video ke Galeri Kecantikan
              </h3>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {uploadErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {uploadErr}
              </div>
            )}

            <form onSubmit={handleUploadGallery} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Judul Karya / Foto</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Contoh: Look Makeup Soft Pink Bridal"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Kategori Galeri</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  {GALLERY_CATS.filter((c) => c.slug !== 'all').map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Pilih Foto / Video dari HP atau Komputer
                </label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/40 p-4 cursor-pointer hover:bg-blue-50">
                  <Upload className="w-4 h-4 text-blue-700" />
                  <span className="font-semibold text-blue-800">
                    Pilih File Gambar / Video (Max 4 MB)
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    onChange={handleFilePick}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Atau Masukkan URL Publik HTTPS
                </label>
                <input
                  type="text"
                  value={uploadUrl.startsWith('data:') ? '(File lokal terpilih)' : uploadUrl}
                  onChange={(e) => setUploadUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={uploadBusy}
                className="w-full rounded-xl bg-blue-700 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                {uploadBusy ? 'Mengunggah...' : 'Simpan ke Beauty Gallery'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
