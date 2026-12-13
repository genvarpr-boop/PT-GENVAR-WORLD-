import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Lock,
  Radio,
  Search,
  Send,
  Star,
  Store,
  Unlock,
  Upload,
  Video,
  Wallet,
} from 'lucide-react';
import type {
  BeautyPaymentGatewayStatus,
  WeddingBookingItem,
  WeddingGalleryItem,
  WeddingLiveStreamItem,
  WeddingReviewItem,
  WeddingServiceItem,
  WeddingVendorItem,
} from '../../types/ecosystem.ts';
import { WEDDING_SUBSCRIPTION_PLANS } from '../../lib/wedding-seed-data.ts';
import { useAuth } from '../../context/AuthContext.tsx';

interface OrganizerAndMediaProps {
  activeSection: 'vendors' | 'media' | 'streaming' | 'business';
  vendorCategories: Array<{ slug: string; name: string }>;
  vendors: WeddingVendorItem[];
  services: WeddingServiceItem[];
  galleries: WeddingGalleryItem[];
  reviews: WeddingReviewItem[];
  myBookings: WeddingBookingItem[];
  myLiveStreams: WeddingLiveStreamItem[];
  paymentGateways: BeautyPaymentGatewayStatus;
  onRefresh: () => Promise<void>;
}

export const WeddingOrganizerAndMedia: React.FC<OrganizerAndMediaProps> = ({
  activeSection,
  vendorCategories,
  vendors,
  services,
  galleries,
  reviews,
  myBookings,
  myLiveStreams,
  paymentGateways,
  onRefresh,
}) => {
  const { firebaseUser, authFetch, signInWithGoogle } = useAuth();

  // Vendors & Booking State
  const [catFilter, setCatFilter] = useState('all');
  const [searchVendor, setSearchVendor] = useState('');
  const [bookingVendor, setBookingVendor] = useState<WeddingVendorItem | null>(null);
  const [bookingDate, setBookingDate] = useState('2027-09-12');
  const [bookingCity, setBookingCity] = useState('Jakarta');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);

  // Photo & Video Studio State
  const [mediaKind, setMediaKind] = useState<'photo' | 'video'>('photo');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [brightness, setBrightness] = useState(105);
  const [contrast, setContrast] = useState(105);
  const [saturate, setSaturate] = useState(110);
  const [sepia, setSepia] = useState(0);
  const [selectedMedia, setSelectedMedia] = useState<WeddingGalleryItem | null>(galleries[0] || null);

  // Live Streaming + WebSocket Chat State
  const [streamTitle, setStreamTitle] = useState('Siaran Pernikahan Keluarga Besar');
  const [streamUrlInput, setStreamUrlInput] = useState('');
  const [streamPrivacy, setStreamPrivacy] = useState<'public' | 'private_family'>('private_family');
  const [streamCode, setStreamCode] = useState('KELUARGA2027');
  const [chatRoomKey, setChatRoomKey] = useState(myLiveStreams[0]?.streamKey || 'raka-dinda-live');
  const [chatSender, setChatSender] = useState('Tamu Keluarga');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ id: string; sender: string; text: string; createdAt: string }>>([]);
  const [viewerCount, setViewerCount] = useState(1);
  const wsRef = useRef<WebSocket | null>(null);

  // Partner Business Registration State
  const [bizName, setBizName] = useState('');
  const [bizCat, setBizCat] = useState(vendorCategories[0]?.slug || 'wedding_organizer');
  const [bizCity, setBizCity] = useState('Jakarta');
  const [bizPrice, setBizPrice] = useState(7500000);
  const [bizDesc, setBizDesc] = useState('');
  const [bizMsg, setBizMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeSection !== 'streaming') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/wedding-live`);
    wsRef.current = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe', streamKey: chatRoomKey, senderName: chatSender }));
    };
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === 'presence' && typeof data.viewerCount === 'number') {
          setViewerCount(data.viewerCount);
        }
        if (data.type === 'chat:new' && data.message) {
          setChatMessages((prev) => [...prev.slice(-49), data.message]);
        }
      } catch {}
    };
    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [activeSection, chatRoomKey]);

  const sendLiveChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'chat:send', text: chatInput.trim() }));
    setChatInput('');
  };

  const handleBookVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    if (!bookingVendor) return;
    const svc = services.find((s) => s.vendorId === bookingVendor.id);
    const res = await authFetch('/api/wedding/bookings', {
      method: 'POST',
      body: JSON.stringify({
        vendorId: bookingVendor.id,
        serviceId: svc?.id || null,
        eventDate: bookingDate,
        venueCity: bookingCity,
        notes: bookingNotes,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBookingMsg(`Booking ${data.booking.bookingCode} berhasil dikirim!`);
      setBookingVendor(null);
      await onRefresh();
    } else {
      setBookingMsg(data.error || 'Booking gagal.');
    }
  };

  const handleUploadGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    if (!mediaUrl.trim()) return;
    const res = await authFetch('/api/wedding/galleries', {
      method: 'POST',
      body: JSON.stringify({
        mediaKind,
        title: mediaTitle.trim() || 'Momen Prewedding',
        mediaUrl: mediaUrl.trim(),
        filterPresetJson: { brightness, contrast, saturate, sepia },
        isPublic: true,
      }),
    });
    if (res.ok) {
      setMediaTitle('');
      setMediaUrl('');
      await onRefresh();
    }
  };

  const downloadEnhancedPhoto = () => {
    if (!selectedMedia || selectedMedia.mediaKind !== 'photo') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width || 1200;
      c.height = img.height || 800;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%)`;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `genvar-wedding-photo-${selectedMedia.id}.png`;
      a.click();
    };
    img.src = selectedMedia.mediaUrl;
  };

  const handleCreateStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    const res = await authFetch('/api/wedding/live-streams', {
      method: 'POST',
      body: JSON.stringify({
        title: streamTitle,
        streamUrl: streamUrlInput.trim(),
        privacyMode: streamPrivacy,
        accessCode: streamCode,
        isLive: Boolean(streamUrlInput.trim()),
      }),
    });
    const data = await res.json();
    if (res.ok && data.liveStream) {
      setChatRoomKey(data.liveStream.streamKey);
      await onRefresh();
    }
  };

  const handleRegisterBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    if (!bizName.trim()) return;
    const res = await authFetch('/api/wedding/business/register', {
      method: 'POST',
      body: JSON.stringify({
        businessName: bizName.trim(),
        categorySlug: bizCat,
        city: bizCity,
        priceStartIdr: bizPrice,
        description: bizDesc,
        serviceTitle: `Paket Utama ${bizName.trim()}`,
      }),
    });
    if (res.ok) {
      setBizMsg('Pendaftaran Partner Wedding Business Center berhasil disimpan dan langsung tayang!');
      setBizName('');
      await onRefresh();
    }
  };

  const activatePlan = async (planSlug: string) => {
    if (!firebaseUser) return signInWithGoogle();
    const res = await authFetch('/api/wedding/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ planSlug, paymentMethod: 'bank_transfer_manual' }),
    });
    if (res.ok) {
      setBizMsg('Paket layanan berhasil dipilih dan tercatat pada akun Anda.');
      await onRefresh();
    }
  };

  const filteredVendors = vendors.filter((v) => {
    const matchCat = catFilter === 'all' || v.categorySlug === catFilter;
    const q = searchVendor.toLowerCase();
    const matchQ = !q || v.businessName.toLowerCase().includes(q) || v.city.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-6">
      {/* SECTION 1: WEDDING ORGANIZER CENTER (20 VENDOR CATEGORIES) */}
      {activeSection === 'vendors' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-white">Wedding Organizer & Vendor Marketplace (20 Kategori Resmi)</h3>
              <p className="text-xs text-slate-300">Planner, WO, Gedung, Dekorasi, Catering, MUA, Busana, Fotografer, Drone, Mobil Pengantin & Hiburan.</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={searchVendor}
                  onChange={(e) => setSearchVendor(e.target.value)}
                  placeholder="Cari vendor atau kota..."
                  className="rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setCatFilter('all')}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                catFilter === 'all' ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-[#0B1A33] text-slate-300 border-slate-700'
              }`}
            >
              Semua ({vendors.length})
            </button>
            {vendorCategories.map((c) => (
              <button
                key={c.slug}
                onClick={() => setCatFilter(c.slug)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                  catFilter === c.slug ? 'bg-blue-600 text-white border-blue-400' : 'bg-[#0B1A33] text-slate-300 border-slate-700'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {bookingMsg && <p className="text-xs font-bold text-emerald-300">{bookingMsg}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVendors.map((v) => {
              const vServices = services.filter((s) => s.vendorId === v.id);
              return (
                <div key={v.id} className="rounded-2xl border border-slate-700 bg-[#0B1A33] overflow-hidden flex flex-col justify-between">
                  <div>
                    <img src={v.coverImageUrl || '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png'} alt={v.businessName} className="w-full h-40 object-cover" />
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-amber-300 font-bold uppercase">{v.categorySlug.replace(/_/g, ' ')}</span>
                        <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                          <Star className="w-3 h-3 fill-amber-400" /> {v.rating.toFixed(1)}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-white">{v.businessName}</h4>
                      <p className="text-xs text-slate-300 line-clamp-2">{v.tagline}</p>
                      <p className="text-xs font-extrabold text-emerald-400 tabular-nums">
                        Mulai Rp {v.priceStartIdr.toLocaleString('id-ID')} · {v.city}
                      </p>
                      {vServices[0] && (
                        <p className="text-[11px] text-slate-400">Paket Unggulan: {vServices[0].title}</p>
                      )}
                    </div>
                  </div>
                  <div className="p-4 pt-0">
                    <button
                      onClick={() => setBookingVendor(v)}
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Pesan / Booking Layanan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {myBookings.length > 0 && (
            <div className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 space-y-2 text-xs">
              <h4 className="font-bold text-white">Riwayat Booking Layanan Saya ({myBookings.length})</h4>
              {myBookings.map((b) => (
                <div key={b.id} className="rounded-xl bg-[#071224] border border-slate-800 p-3 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono text-amber-300 font-bold">{b.bookingCode}</span> · Tanggal Acara: {b.eventDate} ({b.venueCity})
                  </div>
                  <span className="font-bold text-emerald-300 tabular-nums">Rp {b.totalPriceIdr.toLocaleString('id-ID')} ({b.bookingStatus})</span>
                </div>
              ))}
            </div>
          )}

          {bookingVendor && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <form onSubmit={handleBookVendor} className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-6 max-w-md w-full space-y-3 text-xs">
                <h4 className="text-base font-extrabold text-white">Booking {bookingVendor.businessName}</h4>
                <input type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                <input value={bookingCity} onChange={(e) => setBookingCity(e.target.value)} placeholder="Kota Lokasi Acara" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                <textarea rows={3} value={bookingNotes} onChange={(e) => setBookingNotes(e.target.value)} placeholder="Catatan konsep atau kebutuhan khusus..." className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                <div className="flex gap-2">
                  <button type="submit" className="flex-1 rounded-xl bg-amber-500 py-2.5 font-extrabold text-slate-950 cursor-pointer">
                    Konfirmasi Booking
                  </button>
                  <button type="button" onClick={() => setBookingVendor(null)} className="rounded-xl border border-slate-600 px-4 py-2 text-slate-300 cursor-pointer">
                    Batal
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: PHOTO & VIDEO STUDIO */}
      {activeSection === 'media' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-amber-400" /> Wedding Photo & Video Studio
            </h3>
            <form onSubmit={handleUploadGallery} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setMediaKind('photo')} className={`rounded-xl py-2 font-bold border cursor-pointer ${mediaKind === 'photo' ? 'bg-blue-600 text-white border-blue-400' : 'bg-slate-900 text-slate-300 border-slate-700'}`}>
                  Foto Pasangan
                </button>
                <button type="button" onClick={() => setMediaKind('video')} className={`rounded-xl py-2 font-bold border cursor-pointer ${mediaKind === 'video' ? 'bg-blue-600 text-white border-blue-400' : 'bg-slate-900 text-slate-300 border-slate-700'}`}>
                  Video Prewedding
                </button>
              </div>
              <input value={mediaTitle} onChange={(e) => setMediaTitle(e.target.value)} placeholder="Judul Album / Momen" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <div className="flex gap-2">
                <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="URL Foto/Video atau Upload File" className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                <label className="rounded-xl bg-slate-800 border border-slate-600 px-3 py-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <input
                    type="file"
                    accept={mediaKind === 'photo' ? 'image/*' : 'video/mp4,video/webm'}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === 'string' && setMediaUrl(r.result);
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
              <button type="submit" className="w-full rounded-xl bg-amber-500 py-2.5 font-extrabold text-slate-950 cursor-pointer">
                Simpan ke Album Galeri
              </button>
            </form>

            <div className="pt-3 border-t border-slate-700 space-y-2">
              <p className="font-bold text-white">Editor Cahaya & Warna Foto (Canvas Export)</p>
              <label className="block">Kecerahan ({brightness}%)<input type="range" min={60} max={150} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full" /></label>
              <label className="block">Kontras ({contrast}%)<input type="range" min={60} max={150} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full" /></label>
              <label className="block">Saturasi ({saturate}%)<input type="range" min={40} max={180} value={saturate} onChange={(e) => setSaturate(Number(e.target.value))} className="w-full" /></label>
              <label className="block">Nuansa Klasik Sepia ({sepia}%)<input type="range" min={0} max={80} value={sepia} onChange={(e) => setSepia(Number(e.target.value))} className="w-full" /></label>
              <button onClick={downloadEnhancedPhoto} className="w-full rounded-xl bg-blue-600 py-2 font-bold text-white cursor-pointer">
                <Download className="w-3.5 h-3.5 inline mr-1" /> Download Foto Teredit (.PNG)
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {selectedMedia && (
              <div className="rounded-2xl border border-amber-500/40 bg-[#0B1A33] p-4">
                {selectedMedia.mediaKind === 'video' ? (
                  <video src={selectedMedia.mediaUrl} controls className="w-full max-h-72 rounded-xl bg-black" />
                ) : (
                  <img
                    src={selectedMedia.mediaUrl}
                    alt={selectedMedia.title}
                    style={{ filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%)` }}
                    className="w-full max-h-72 object-contain rounded-xl bg-slate-950"
                  />
                )}
                <p className="text-xs font-bold text-white mt-2">{selectedMedia.title}</p>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {galleries.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setSelectedMedia(g)}
                  className="rounded-xl border border-slate-700 bg-[#0B1A33] overflow-hidden text-left hover:border-amber-400 cursor-pointer"
                >
                  {g.mediaKind === 'video' ? (
                    <div className="h-28 bg-slate-900 flex items-center justify-center text-blue-300"><Video className="w-7 h-7" /></div>
                  ) : (
                    <img src={g.mediaUrl} alt={g.title} className="w-full h-28 object-cover" />
                  )}
                  <p className="p-2 text-[11px] font-semibold text-white truncate">{g.title}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: LIVE WEDDING STREAMING (GJTV HD + WEBSOCKET CHAT) */}
      {activeSection === 'streaming' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-amber-400" /> Live Wedding Streaming — GJTV TELEVISIÓN HD
              </h3>
              <span className="rounded-full border border-slate-600 bg-slate-900 px-3 py-1 text-[11px] text-slate-200">
                {myLiveStreams[0]?.isLive && myLiveStreams[0]?.streamUrl
                  ? 'Siaran Terhubung'
                  : 'Siap Dikonfigurasi (Belum Ada Aliran Live)'}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 h-56 flex flex-col items-center justify-center p-4 text-center">
              {myLiveStreams[0]?.streamUrl ? (
                <video src={myLiveStreams[0].streamUrl} controls className="w-full h-full object-contain rounded-xl" />
              ) : (
                <div className="space-y-2 max-w-md">
                  <Radio className="w-9 h-9 text-blue-400 mx-auto" />
                  <p className="font-bold text-white">Ruang Siaran GJTV HD Belum Menghubungkan Sumber Stream</p>
                  <p className="text-slate-400">
                    Masukkan URL aliran video/HLS resmi atau tautan rekaman replay keluarga di bawah untuk menyiarkan secara publik atau privat.
                  </p>
                </div>
              )}
            </div>

            <form onSubmit={handleCreateStream} className="space-y-3 pt-2 border-t border-slate-800">
              <input value={streamTitle} onChange={(e) => setStreamTitle(e.target.value)} placeholder="Judul Siaran Pernikahan" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <input value={streamUrlInput} onChange={(e) => setStreamUrlInput(e.target.value)} placeholder="URL Sumber Stream MP4 / HLS (.m3u8) (Opsional)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={streamPrivacy} onChange={(e) => setStreamPrivacy(e.target.value as 'public' | 'private_family')} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white">
                  <option value="private_family">Link Keluarga Privat</option>
                  <option value="public">Siaran Publik GJTV</option>
                </select>
                <input value={streamCode} onChange={(e) => setStreamCode(e.target.value)} placeholder="Kode Akses Keluarga" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              </div>
              <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 font-bold text-white cursor-pointer">
                Simpan & Terbitkan Ruang Siaran
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 flex flex-col justify-between space-y-3 text-xs h-[460px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h4 className="font-extrabold text-white">Live Chat Keluarga (WebSocket)</h4>
                <p className="text-[11px] text-slate-400">Room: {chatRoomKey}</p>
              </div>
              <span className="text-emerald-300 font-bold tabular-nums">{viewerCount} Online</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 py-2">
              {chatMessages.length === 0 ? (
                <p className="text-slate-400 text-center pt-10">Kirim doa & sapaan langsung untuk kedua mempelai dan keluarga yang menonton di rumah.</p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-[#071224] border border-slate-800 p-2.5">
                    <strong className="text-amber-300">{m.sender}: </strong>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendLiveChat} className="space-y-2">
              <input value={chatSender} onChange={(e) => setChatSender(e.target.value)} placeholder="Nama Anda" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white" />
              <div className="flex gap-2">
                <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Tulis pesan live chat..." className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                <button type="submit" className="rounded-xl bg-amber-500 px-4 py-2 font-extrabold text-slate-950 cursor-pointer">
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 4: WEDDING BUSINESS CENTER, MONETIZATION & PACKAGES */}
      {activeSection === 'business' && (
        <div className="space-y-6">
          {/* Monetization Packages */}
          <div className="space-y-3">
            <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-amber-400" /> Paket Layanan GENVAR WEDDING & Status Pembayaran
            </h3>
            <p className="text-xs text-slate-300">
              {paymentGateways.onlineGatewayConfigured
                ? `Gateway Pembayaran Otomatis Aktif: ${paymentGateways.configuredProviders.join(', ')}`
                : 'Pembayaran Online Otomatis menunggu kunci gateway pada Secrets server; Konfirmasi Transfer Manual & Pembayaran di Venue tersedia langsung.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WEDDING_SUBSCRIPTION_PLANS.map((plan) => (
                <div key={plan.slug} className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 flex flex-col justify-between space-y-3 text-xs">
                  <div className="space-y-2">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-amber-400">{plan.planType}</span>
                    <h4 className="text-sm font-extrabold text-white">{plan.name}</h4>
                    <p className="text-lg font-extrabold text-emerald-400 tabular-nums">
                      {plan.priceIdr === 0 ? 'GRATIS' : `Rp ${plan.priceIdr.toLocaleString('id-ID')}`}
                    </p>
                    <ul className="space-y-1 text-slate-300">
                      {plan.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    onClick={() => activatePlan(plan.slug)}
                    className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 font-bold text-white cursor-pointer"
                  >
                    Pilih Paket
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Partner Business Registration */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleRegisterBusiness} className="lg:col-span-6 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h4 className="text-base font-extrabold text-white flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-400" /> Daftar Partner Wedding Business Center
              </h4>
              <p className="text-slate-400">Untuk WO, Dekorasi, Catering, MUA, Fotografer, Gedung, dan Wedding Planner di ekosistem PT GENVAR WORLD.</p>
              <input value={bizName} onChange={(e) => setBizName(e.target.value)} placeholder="Nama Usaha / Studio Wedding *" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={bizCat} onChange={(e) => setBizCat(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white">
                  {vendorCategories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                <input value={bizCity} onChange={(e) => setBizCity(e.target.value)} placeholder="Kota Layanan" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              </div>
              <input type="number" value={bizPrice} onChange={(e) => setBizPrice(Number(e.target.value))} placeholder="Harga Mulai (Rp)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white tabular-nums" />
              <textarea rows={3} value={bizDesc} onChange={(e) => setBizDesc(e.target.value)} placeholder="Deskripsi layanan, keunggulan, dan portofolio..." className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white cursor-pointer">
                <Briefcase className="w-3.5 h-3.5 inline mr-1" /> Daftarkan Usaha Partner
              </button>
              {bizMsg && <p className="text-emerald-300 font-semibold">{bizMsg}</p>}
            </form>

            <div className="lg:col-span-6 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3 text-xs">
              <h4 className="text-base font-extrabold text-white">Statistik Ulasan & Partner Aktif</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                  <p className="text-slate-400">Total Vendor Katalog</p>
                  <p className="text-xl font-extrabold text-white tabular-nums">{vendors.length}</p>
                </div>
                <div className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                  <p className="text-slate-400">Ulasan Terverifikasi</p>
                  <p className="text-xl font-extrabold text-amber-400 tabular-nums">{reviews.length}</p>
                </div>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-xl bg-[#071224] border border-slate-800 p-3">
                    <div className="flex justify-between">
                      <strong className="text-white">{r.reviewerName}</strong>
                      <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                    </div>
                    <p className="text-slate-300 mt-1">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
