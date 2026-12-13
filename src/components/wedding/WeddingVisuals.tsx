import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Gift,
  Heart,
  Image as ImageIcon,
  MailOpen,
  MapPin,
  MessageSquareHeart,
  Music,
  Pause,
  Play,
  QrCode,
  Send,
  Share2,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type {
  WeddingGalleryItem,
  WeddingInvitationItem,
  WeddingMessageItem,
  WeddingProfileItem,
  WeddingTemplateItem,
} from '../../types/ecosystem.ts';
import type { WeddingTranslationBundle } from '../../lib/wedding-i18n.ts';
import { WEDDING_MUSIC_TRACKS, weddingMusicEngine } from '../../lib/wedding-i18n.ts';

// Lightweight floating petals & luminous fireflies (mobile-safe GPU transforms only)
export const FloatingWeddingAtmosphere: React.FC<{
  enabled: boolean;
  goldColor?: string;
  petalColor?: string;
}> = ({ enabled, goldColor = '#D4AF37', petalColor = '#F9A8D4' }) => {
  if (!enabled) return null;
  const particles = [
    { left: '6%', delay: '0s', dur: '11s', size: 10, kind: 'petal' },
    { left: '18%', delay: '2.2s', dur: '13s', size: 7, kind: 'spark' },
    { left: '31%', delay: '4.1s', dur: '10s', size: 11, kind: 'petal' },
    { left: '46%', delay: '1.4s', dur: '14s', size: 6, kind: 'spark' },
    { left: '62%', delay: '3.0s', dur: '12s', size: 10, kind: 'petal' },
    { left: '77%', delay: '0.8s', dur: '10.5s', size: 8, kind: 'spark' },
    { left: '89%', delay: '2.7s', dur: '13.5s', size: 11, kind: 'petal' },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-0" aria-hidden="true">
      {particles.map((p, i) => (
        <motion.div
          key={i}
          initial={{ y: -24, opacity: 0, rotate: 0 }}
          animate={{
            y: ['0%', '540%'],
            x: [0, i % 2 === 0 ? 18 : -18, 0],
            rotate: [0, i % 2 === 0 ? 140 : -140],
            opacity: [0, 0.72, 0.55, 0],
          }}
          transition={{
            duration: parseFloat(p.dur),
            delay: parseFloat(p.delay),
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{
            left: p.left,
            width: p.size,
            height: p.kind === 'petal' ? p.size * 1.35 : p.size,
            background: p.kind === 'petal' ? petalColor : goldColor,
            borderRadius: p.kind === 'petal' ? '80% 10% 80% 10%' : '9999px',
            boxShadow: p.kind === 'spark' ? `0 0 10px ${goldColor}` : 'none',
          }}
          className="absolute top-0"
        />
      ))}
    </div>
  );
};

interface InteractiveWeddingSlideViewerProps {
  invitation: WeddingInvitationItem;
  profile: WeddingProfileItem | null;
  template: WeddingTemplateItem | null;
  messages: WeddingMessageItem[];
  galleries: WeddingGalleryItem[];
  rsvpSummary: { totalResponses: number; attendingGuests: number };
  shareUrl: string;
  qrDataUrl: string;
  mapsApiKey: string;
  langBundle: WeddingTranslationBundle;
  guestNamePrefill?: string;
  inviteTokenPrefill?: string;
  onMessageAdded?: (m: WeddingMessageItem) => void;
  onRsvpSubmitted?: () => void;
}

export const InteractiveWeddingSlideViewer: React.FC<InteractiveWeddingSlideViewerProps> = ({
  invitation,
  profile,
  template,
  messages,
  galleries,
  rsvpSummary,
  shareUrl,
  qrDataUrl,
  mapsApiKey,
  langBundle,
  guestNamePrefill = '',
  inviteTokenPrefill = '',
  onMessageAdded,
  onRsvpSubmitted,
}) => {
  const t = langBundle.strings;
  const palette = useMemo(() => {
    const base = template?.paletteJson || {
      primary: '#1D4ED8',
      secondary: '#FFFFFF',
      gold: '#D4AF37',
      bg: '#FAF8F5',
      surface: '#FFFFFF',
      text: '#0F172A',
      accent: '#059669',
    };
    return { ...base, ...(invitation.customColorsJson || {}) };
  }, [template, invitation.customColorsJson]);

  const isDarkTheme = palette.bg === '#050B14' || palette.bg === '#071224';
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Live countdown state
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  useEffect(() => {
    const updateTimer = () => {
      const target = new Date(`${invitation.akadDate}T08:00:00`).getTime();
      const diff = Math.max(0, target - Date.now());
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / (1000 * 60)) % 60),
        secs: Math.floor((diff / 1000) % 60),
      });
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [invitation.akadDate]);

  // RSVP & Guestbook Form state
  const [rsvpName, setRsvpName] = useState(guestNamePrefill);
  const [rsvpStatus, setRsvpStatus] = useState<'hadir' | 'tidak_hadir' | 'ragu'>('hadir');
  const [rsvpCount, setRsvpCount] = useState(1);
  const [rsvpNotes, setRsvpNotes] = useState('');
  const [rsvpResult, setRsvpResult] = useState<{ token: string; qr: string } | null>(null);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [rsvpFeedback, setRsvpFeedback] = useState<string | null>(null);

  // Digital Gift state
  const [giftSender, setGiftSender] = useState(guestNamePrefill);
  const [giftAmount, setGiftAmount] = useState(250000);
  const [giftNote, setGiftNote] = useState('');
  const [giftReceipt, setGiftReceipt] = useState<string | null>(null);

  const trackTitle =
    WEDDING_MUSIC_TRACKS.find((tr) => tr.key === invitation.musicTrackKey)?.label ||
    'Romantic Piano Waltz';

  const touchStartX = useRef<number | null>(null);

  const slides = [
    { id: 'opening', label: 'Opening' },
    { id: 'couple', label: 'Mempelai' },
    { id: 'story', label: 'Kisah Cinta' },
    { id: 'events', label: 'Akad & Resepsi' },
    { id: 'gallery', label: 'Galeri' },
    { id: 'rsvp', label: 'RSVP & Doa' },
    { id: 'gift', label: 'Amplop & QR' },
  ];

  const handleOpenEnvelope = () => {
    setEnvelopeOpen(true);
    setActiveSlide(1);
    const playing = weddingMusicEngine.toggle(invitation.musicTrackKey);
    if (!playing) {
      weddingMusicEngine.start(invitation.musicTrackKey);
    }
    setMusicPlaying(true);
  };

  const toggleMusic = () => {
    const next = weddingMusicEngine.toggle(invitation.musicTrackKey);
    setMusicPlaying(next);
  };

  const prevSlide = () => setActiveSlide((s) => Math.max(0, s - 1));
  const nextSlide = () => setActiveSlide((s) => Math.min(slides.length - 1, s + 1));

  const submitRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rsvpName.trim()) {
      setRsvpFeedback('Nama tamu wajib diisi.');
      return;
    }
    setRsvpBusy(true);
    setRsvpFeedback(null);
    try {
      const res = await fetch(`/api/wedding/invitations/${encodeURIComponent(invitation.slug)}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: rsvpName.trim(),
          attendanceStatus: rsvpStatus,
          guestsCount: rsvpCount,
          notes: rsvpNotes.trim(),
          inviteToken: inviteTokenPrefill,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim RSVP');
      setRsvpResult({ token: data.checkinToken, qr: data.qrDataUrl });
      setRsvpFeedback('Konfirmasi RSVP & ucapan doa berhasil disimpan!');
      if (data.message && onMessageAdded) onMessageAdded(data.message);
      if (onRsvpSubmitted) onRsvpSubmitted();
      setRsvpNotes('');
    } catch (err: unknown) {
      setRsvpFeedback(err instanceof Error ? err.message : 'Gagal mengirim RSVP');
    } finally {
      setRsvpBusy(false);
    }
  };

  const submitDigitalGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftSender.trim()) return;
    try {
      const res = await fetch(`/api/wedding/invitations/${encodeURIComponent(invitation.slug)}/gift`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: giftSender.trim(),
          amountIdr: giftAmount,
          paymentMethod: 'bank_transfer_manual',
          proofNote: giftNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat amplop');
      setGiftReceipt(`Kode Referensi: ${data.payment.referenceCode} (Menunggu konfirmasi transfer)`);
    } catch (err: unknown) {
      setGiftReceipt(err instanceof Error ? err.message : 'Gagal mencatat amplop');
    }
  };

  const copyShareLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
  };

  const downloadInvitationCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 10;
    ctx.strokeRect(48, 48, 984, 1254);
    ctx.lineWidth = 2;
    ctx.strokeRect(68, 68, 944, 1214);

    ctx.fillStyle = palette.gold;
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText('GENVAR WEDDING · PT GENVAR WORLD', 540, 150);

    ctx.fillStyle = palette.text;
    ctx.font = 'italic bold 64px serif';
    const coupleLine = profile ? `${profile.groomName} & ${profile.brideName}` : invitation.title;
    ctx.fillText(coupleLine.slice(0, 38), 540, 340);

    ctx.fillStyle = palette.primary;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`Akad Nikah: ${invitation.akadDate} · ${invitation.akadTime}`, 540, 520);
    ctx.fillText(invitation.akadVenue, 540, 580);

    ctx.fillStyle = palette.text;
    ctx.font = '28px sans-serif';
    ctx.fillText(`Resepsi: ${invitation.resepsiDate} · ${invitation.resepsiTime}`, 540, 700);
    ctx.fillText(invitation.resepsiAddress.slice(0, 62), 540, 755);

    ctx.fillStyle = palette.gold;
    ctx.font = '24px monospace';
    ctx.fillText(shareUrl, 540, 1200);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `undangan-${invitation.slug}.png`;
    a.click();
  };

  return (
    <div
      dir={langBundle.rtl ? 'rtl' : 'ltr'}
      style={{ backgroundColor: palette.bg, color: palette.text, borderColor: `${palette.gold}55` }}
      className="relative rounded-3xl border-2 overflow-hidden shadow-2xl"
    >
      <FloatingWeddingAtmosphere enabled goldColor={palette.gold} petalColor={palette.accent} />

      {/* Top Showcase / Music Bar matching Screenshot 6 */}
      <div
        style={{ backgroundColor: isDarkTheme ? '#0B1A33EE' : '#FFFFFFEE', borderColor: `${palette.gold}44` }}
        className="relative z-10 border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            style={{ backgroundColor: palette.primary }}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0"
          >
            <Heart className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: palette.text }}>
              {profile ? `${profile.groomName} & ${profile.brideName}` : invitation.title}
            </p>
            <p className="text-[11px] opacity-75 truncate">
              {invitation.isSampleDemo
                ? 'Editable Showcase Template · PT GENVAR WORLD'
                : `/wedding/${invitation.slug}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleMusic}
            style={{
              backgroundColor: musicPlaying ? palette.gold : palette.primary,
              color: '#FFFFFF',
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold shadow cursor-pointer whitespace-nowrap"
          >
            {musicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <Music className="w-3 h-3" />
            <span>{musicPlaying ? t.musicPlaying : t.musicPaused}</span>
          </button>

          <button
            onClick={downloadInvitationCard}
            style={{ borderColor: palette.gold, color: palette.text }}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kartu PNG</span>
          </button>
        </div>
      </div>

      {/* Horizontal Swipeable Cards Showcase (Kanan-Kiri Slide) */}
      <div
        className="relative z-10 p-4 sm:p-6 min-h-[540px] flex flex-col justify-between"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          if (dx < -45) nextSlide();
          else if (dx > 45) prevSlide();
        }}
      >
        {/* Top Slide Arrow Controls */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            onClick={prevSlide}
            disabled={activeSlide === 0}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold disabled:opacity-30 cursor-pointer"
            style={{ borderColor: palette.gold, backgroundColor: palette.surface }}
          >
            <ChevronLeft className="w-4 h-4" /> Geser Kiri
          </button>
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: palette.gold }}>
              Halaman {activeSlide + 1} / {slides.length} · {slides[activeSlide].label}
            </p>
            <p className="text-[10px] opacity-65">{t.slideHint}</p>
          </div>
          <button
            onClick={nextSlide}
            disabled={activeSlide === slides.length - 1}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold disabled:opacity-30 cursor-pointer"
            style={{ borderColor: palette.gold, backgroundColor: palette.surface }}
          >
            Geser Kanan <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Animated Slide Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -28 }}
            transition={{ duration: 0.28 }}
            style={{
              backgroundColor: palette.surface,
              borderColor: `${palette.gold}66`,
            }}
            className="rounded-3xl border p-5 sm:p-8 shadow-xl max-w-3xl mx-auto w-full"
          >
            {/* SLIDE 0: Wax Seal Envelope & Opening Hero */}
            {activeSlide === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 relative rounded-2xl overflow-hidden border" style={{ borderColor: palette.gold }}>
                  <img
                    src={template?.previewImageUrl || '/assets/aistudio/Screenshot_20261125-092841_bfd23eb7.png'}
                    alt={template?.name || 'Undangan Pernikahan'}
                    className="w-full h-72 sm:h-80 object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                      {template?.name || 'GENVAR WEDDING TEMPLATE'}
                    </p>
                    <p className="text-xs opacity-90">{trackTitle}</p>
                  </div>
                </div>

                <div className="md:col-span-6 text-center space-y-4">
                  <p className="text-xs uppercase tracking-[0.22em] font-bold" style={{ color: palette.gold }}>
                    THE WEDDING CELEBRATION OF
                  </p>
                  <h2
                    style={{ fontFamily: template?.fontFamily || 'serif', color: palette.primary }}
                    className="text-3xl sm:text-4xl font-extrabold leading-tight"
                  >
                    {profile ? `${profile.groomName.split(' ')[0]} & ${profile.brideName.split(' ')[0]}` : invitation.title}
                  </h2>

                  {guestNamePrefill && (
                    <div className="inline-block rounded-xl border px-4 py-2 text-xs" style={{ borderColor: palette.gold }}>
                      Kepada Yth: <strong>{guestNamePrefill}</strong>
                    </div>
                  )}

                  <p className="text-xs leading-relaxed opacity-85">{invitation.openingGreeting}</p>

                  {/* Heart-Locket / Countdown Boxes inspired by Screenshot 1 & 7 */}
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {[
                      { val: countdown.days, lbl: t.days },
                      { val: countdown.hours, lbl: t.hours },
                      { val: countdown.mins, lbl: t.minutes },
                      { val: countdown.secs, lbl: t.seconds },
                    ].map((c) => (
                      <div
                        key={c.lbl}
                        style={{ backgroundColor: palette.primary, color: '#FFFFFF' }}
                        className="rounded-xl py-2 px-1 text-center shadow"
                      >
                        <div className="text-lg font-extrabold tabular-nums">{String(c.val).padStart(2, '0')}</div>
                        <div className="text-[10px] opacity-85">{c.lbl}</div>
                      </div>
                    ))}
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleOpenEnvelope}
                    style={{ backgroundColor: palette.gold, color: '#071224' }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-extrabold shadow-lg cursor-pointer"
                  >
                    <MailOpen className="w-4 h-4" />
                    {envelopeOpen ? 'Lanjut ke Kartu Mempelai' : t.openInvitation}
                  </motion.button>
                </div>
              </div>
            )}

            {/* SLIDE 1: Couple Portrait & Parents */}
            {activeSlide === 1 && (
              <div className="space-y-6 text-center">
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: palette.gold }}>
                  {t.coupleTitle}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                  <div className="rounded-2xl border p-5 space-y-3" style={{ borderColor: `${palette.gold}55` }}>
                    <div className="w-28 h-28 mx-auto rounded-full overflow-hidden border-4 shadow-md" style={{ borderColor: palette.gold }}>
                      <img
                        src={profile?.groomPhotoUrl || '/assets/aistudio/Screenshot_20261125-092949_1c60be6a.png'}
                        alt={profile?.groomName || 'Groom'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h3 className="text-xl font-extrabold" style={{ color: palette.primary }}>
                      {profile?.groomName || 'Mempelai Pria'}
                    </h3>
                    <p className="text-xs opacity-80">{profile?.groomParents || 'Putra Pertama Keluarga Berbahagia'}</p>
                    {profile?.groomInstagram && (
                      <span className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold" style={{ backgroundColor: `${palette.primary}18`, color: palette.primary }}>
                        {profile.groomInstagram}
                      </span>
                    )}
                  </div>

                  <div className="rounded-2xl border p-5 space-y-3" style={{ borderColor: `${palette.gold}55` }}>
                    <div className="w-28 h-28 mx-auto rounded-full overflow-hidden border-4 shadow-md" style={{ borderColor: palette.accent }}>
                      <img
                        src={profile?.bridePhotoUrl || '/assets/aistudio/Screenshot_20261125-093003_936a72d2.png'}
                        alt={profile?.brideName || 'Bride'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h3 className="text-xl font-extrabold" style={{ color: palette.primary }}>
                      {profile?.brideName || 'Mempelai Wanita'}
                    </h3>
                    <p className="text-xs opacity-80">{profile?.brideParents || 'Putri Tercinta Keluarga Berbahagia'}</p>
                    {profile?.brideInstagram && (
                      <span className="inline-block rounded-full px-3 py-1 text-[11px] font-semibold" style={{ backgroundColor: `${palette.accent}18`, color: palette.accent }}>
                        {profile.brideInstagram}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SLIDE 2: Love Story Timeline & Dress Code Swatches */}
            {activeSlide === 2 && (
              <div className="space-y-6">
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: palette.gold }}>
                    OUR LOVE STORY & DRESS CODE
                  </p>
                  <h3 className="text-2xl font-extrabold mt-1" style={{ color: palette.primary }}>
                    Perjalanan Cinta Kami
                  </h3>
                </div>

                <div className="space-y-3">
                  {(profile?.loveStoryJson?.length
                    ? profile.loveStoryJson
                    : [
                        { year: '2023', title: 'Pertemuan Pertama', story: 'Kisah sederhana yang dipersatukan oleh doa dan niat baik.' },
                        { year: '2026', title: 'Komitmen Bersama', story: 'Memutuskan melangkah menuju ikatan suci pernikahan.' },
                      ]
                  ).map((chap, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border p-4 flex items-start gap-4"
                      style={{ borderColor: `${palette.gold}55` }}
                    >
                      <span
                        style={{ backgroundColor: palette.primary, color: '#FFFFFF' }}
                        className="rounded-xl px-3 py-1.5 text-xs font-extrabold shrink-0 tabular-nums"
                      >
                        {chap.year}
                      </span>
                      <div>
                        <p className="text-sm font-bold">{chap.title}</p>
                        <p className="text-xs opacity-80 mt-0.5 leading-relaxed">{chap.story}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border p-4 text-center space-y-2" style={{ borderColor: `${palette.gold}55` }}>
                  <p className="text-xs font-bold uppercase tracking-wider">Dress Code Warna Tamu</p>
                  <div className="flex items-center justify-center gap-3">
                    {(invitation.dressCodeJson || ['#FFFFFF', '#D4AF37', '#1D4ED8', '#059669']).map((hex, i) => (
                      <div key={i} className="flex flex-col items-center gap-1">
                        <span
                          className="w-8 h-8 rounded-full border border-slate-300 shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[10px] font-mono opacity-75">{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SLIDE 3: Akad, Resepsi, Rundown & Live Google Maps */}
            {activeSlide === 3 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border p-4 space-y-1.5" style={{ borderColor: palette.gold }}>
                    <div className="flex items-center gap-2 font-bold text-sm" style={{ color: palette.primary }}>
                      <Calendar className="w-4 h-4" /> {t.akadNikah}
                    </div>
                    <p className="text-base font-extrabold">{invitation.akadDate}</p>
                    <p className="text-xs flex items-center gap-1.5 opacity-80">
                      <Clock className="w-3.5 h-3.5" /> {invitation.akadTime}
                    </p>
                    <p className="text-xs font-semibold pt-1">{invitation.akadVenue}</p>
                    <p className="text-[11px] opacity-75">{invitation.akadAddress}</p>
                  </div>

                  <div className="rounded-2xl border p-4 space-y-1.5" style={{ borderColor: palette.gold }}>
                    <div className="flex items-center gap-2 font-bold text-sm" style={{ color: palette.accent }}>
                      <Sparkles className="w-4 h-4" /> {t.reception}
                    </div>
                    <p className="text-base font-extrabold">{invitation.resepsiDate}</p>
                    <p className="text-xs flex items-center gap-1.5 opacity-80">
                      <Clock className="w-3.5 h-3.5" /> {invitation.resepsiTime}
                    </p>
                    <p className="text-xs font-semibold pt-1">{invitation.resepsiVenue}</p>
                    <p className="text-[11px] opacity-75">{invitation.resepsiAddress}</p>
                  </div>
                </div>

                {/* Live Google Maps Widget */}
                <div className="rounded-2xl overflow-hidden border h-52 relative" style={{ borderColor: palette.gold }}>
                  {mapsApiKey ? (
                    <APIProvider apiKey={mapsApiKey} language="id" region="ID">
                      <GoogleMap
                        mapId="DEMO_MAP_ID"
                        defaultCenter={{ lat: invitation.latitude || -6.2088, lng: invitation.longitude || 106.8456 }}
                        defaultZoom={14}
                        gestureHandling="greedy"
                        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                        style={{ width: '100%', height: '100%' }}
                      >
                        <AdvancedMarker
                          position={{ lat: invitation.latitude || -6.2088, lng: invitation.longitude || 106.8456 }}
                          title={invitation.resepsiVenue}
                        >
                          <Pin background={palette.primary} borderColor={palette.gold} glyphColor="#FFFFFF" />
                        </AdvancedMarker>
                      </GoogleMap>
                    </APIProvider>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center p-4 text-center bg-slate-900 text-white space-y-2">
                      <MapPin className="w-6 h-6 text-amber-400" />
                      <p className="text-xs font-semibold">{invitation.resepsiVenue}</p>
                      <p className="text-[11px] text-slate-300">
                        Koordinat: {invitation.latitude.toFixed(4)}, {invitation.longitude.toFixed(4)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${invitation.latitude},${invitation.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: palette.primary, color: '#FFFFFF' }}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold shadow"
                  >
                    <MapPin className="w-3.5 h-3.5" /> {t.viewLocation}
                  </a>
                </div>
              </div>
            )}

            {/* SLIDE 4: Couple Photo Gallery & Prewedding Video */}
            {activeSlide === 4 && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: palette.gold }}>
                    MOMENTS & PREWEDDING GALLERY
                  </p>
                  <h3 className="text-xl font-extrabold" style={{ color: palette.primary }}>
                    Galeri Foto & Video Pasangan
                  </h3>
                </div>

                {profile?.preweddingVideoUrl && (
                  <div className="rounded-2xl overflow-hidden border bg-black" style={{ borderColor: palette.gold }}>
                    <video src={profile.preweddingVideoUrl} controls className="w-full max-h-60 object-contain" />
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(galleries.length
                    ? galleries
                    : [
                        {
                          id: 0,
                          title: 'Moment Portrait',
                          caption: 'GENVAR WEDDING',
                          mediaUrl: profile?.couplePhotoUrl || '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png',
                          mediaKind: 'photo' as const,
                        },
                      ]
                  ).map((g) => (
                    <div key={g.id} className="rounded-xl overflow-hidden border group relative" style={{ borderColor: `${palette.gold}66` }}>
                      {g.mediaKind === 'video' ? (
                        <video src={g.mediaUrl} controls className="w-full h-36 object-cover" />
                      ) : (
                        <img src={g.mediaUrl} alt={g.title} className="w-full h-36 object-cover group-hover:scale-105 transition-transform duration-300" />
                      )}
                      <div className="p-2 text-[11px] font-semibold truncate">{g.title}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SLIDE 5: RSVP & Digital Guestbook Wishes */}
            {activeSlide === 5 && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <form onSubmit={submitRsvp} className="md:col-span-6 space-y-3">
                  <h3 className="text-lg font-extrabold flex items-center gap-2" style={{ color: palette.primary }}>
                    <MessageSquareHeart className="w-5 h-5" /> {t.rsvpNow}
                  </h3>
                  <div className="flex items-center gap-3 text-xs opacity-80">
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {rsvpSummary.attendingGuests} Tamu Hadir</span>
                    <span>•</span>
                    <span>{messages.length} Ucapan</span>
                  </div>
                  <input
                    value={rsvpName}
                    onChange={(e) => setRsvpName(e.target.value)}
                    placeholder="Nama Lengkap Tamu..."
                    className="w-full rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                    style={{ borderColor: `${palette.gold}88` }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={rsvpStatus}
                      onChange={(e) => setRsvpStatus(e.target.value as 'hadir' | 'tidak_hadir' | 'ragu')}
                      className="rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                      style={{ borderColor: `${palette.gold}88` }}
                    >
                      <option value="hadir">Hadir</option>
                      <option value="ragu">Masih Ragu</option>
                      <option value="tidak_hadir">Berhalangan Hadir</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={rsvpCount}
                      onChange={(e) => setRsvpCount(Number(e.target.value))}
                      className="rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                      style={{ borderColor: `${palette.gold}88` }}
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={rsvpNotes}
                    onChange={(e) => setRsvpNotes(e.target.value)}
                    placeholder="Tuliskan ucapan selamat & doa untuk kedua mempelai..."
                    className="w-full rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                    style={{ borderColor: `${palette.gold}88` }}
                  />
                  <button
                    type="submit"
                    disabled={rsvpBusy}
                    style={{ backgroundColor: palette.primary, color: '#FFFFFF' }}
                    className="w-full rounded-xl py-2.5 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> {rsvpBusy ? 'Mengirim...' : 'Kirim Konfirmasi & Doa'}
                  </button>
                  {rsvpFeedback && <p className="text-xs font-semibold text-emerald-600">{rsvpFeedback}</p>}
                  {rsvpResult?.qr && (
                    <div className="rounded-xl border p-3 bg-white text-slate-900 flex items-center gap-3">
                      <img src={rsvpResult.qr} alt="QR Check-in" className="w-16 h-16" />
                      <div className="text-[11px]">
                        <p className="font-bold">Tiket QR Check-in Tamu</p>
                        <p className="font-mono">{rsvpResult.token}</p>
                      </div>
                    </div>
                  )}
                </form>

                <div className="md:col-span-6 space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.gold }}>
                    {t.guestbook} ({messages.length})
                  </p>
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border p-3 text-xs space-y-1"
                      style={{ borderColor: `${palette.gold}44`, backgroundColor: isDarkTheme ? '#071224' : '#FAF8F5' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong style={{ color: palette.primary }}>{m.senderName}</strong>
                        <span className="text-[10px] opacity-65">{m.relationship}</span>
                      </div>
                      <p className="opacity-90 leading-relaxed">{m.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SLIDE 6: Digital Gift / Amplop Digital + Share QR + WhatsApp */}
            {activeSlide === 6 && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <form onSubmit={submitDigitalGift} className="md:col-span-7 space-y-3">
                  <h3 className="text-lg font-extrabold flex items-center gap-2" style={{ color: palette.primary }}>
                    <Gift className="w-5 h-5" /> {t.digitalGift}
                  </h3>
                  <div className="space-y-2">
                    {(invitation.giftAccountsJson?.length
                      ? invitation.giftAccountsJson
                      : [{ bankName: 'Transfer Resmi', accountName: profile ? `${profile.groomName} & ${profile.brideName}` : invitation.title, accountNumber: 'Hubungi Keluarga / Konfirmasi Manual' }]
                    ).map((acc, i) => (
                      <div key={i} className="rounded-xl border p-3 text-xs flex items-center justify-between" style={{ borderColor: palette.gold }}>
                        <div>
                          <p className="font-bold">{acc.bankName}</p>
                          <p>{acc.accountNumber}</p>
                          <p className="opacity-75">a.n. {acc.accountName}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard?.writeText(acc.accountNumber)}
                          className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          <Copy className="w-3 h-3 inline mr-1" /> Salin
                        </button>
                      </div>
                    ))}
                  </div>
                  <input
                    value={giftSender}
                    onChange={(e) => setGiftSender(e.target.value)}
                    placeholder="Nama Pengirim Amplop Digital"
                    className="w-full rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                    style={{ borderColor: `${palette.gold}88` }}
                  />
                  <input
                    type="number"
                    min={10000}
                    step={50000}
                    value={giftAmount}
                    onChange={(e) => setGiftAmount(Number(e.target.value))}
                    className="w-full rounded-xl border px-3 py-2 text-xs bg-white text-slate-900 tabular-nums"
                    style={{ borderColor: `${palette.gold}88` }}
                  />
                  <input
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder="Nomor Referensi / Catatan Transfer"
                    className="w-full rounded-xl border px-3 py-2 text-xs bg-white text-slate-900"
                    style={{ borderColor: `${palette.gold}88` }}
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: palette.gold, color: '#071224' }}
                    className="w-full rounded-xl py-2.5 text-xs font-extrabold cursor-pointer"
                  >
                    Catat Konfirmasi Amplop Digital
                  </button>
                  {giftReceipt && (
                    <p className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" /> {giftReceipt}
                    </p>
                  )}
                </form>

                <div className="md:col-span-5 rounded-2xl border p-4 text-center space-y-3 bg-white text-slate-900" style={{ borderColor: palette.gold }}>
                  <p className="text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <QrCode className="w-4 h-4 text-blue-600" /> QR Code Undangan
                  </p>
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="QR Code Undangan" className="w-36 h-36 mx-auto rounded-lg border p-1" />
                  ) : (
                    <div className="w-36 h-36 mx-auto bg-slate-100 rounded-lg flex items-center justify-center text-xs">QR Ready</div>
                  )}
                  <p className="text-[10px] font-mono break-all text-slate-600">{shareUrl}</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <button
                      type="button"
                      onClick={copyShareLink}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <Share2 className="w-3 h-3 inline mr-1" /> Salin Link
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Kami mengundang Anda ke pernikahan ${profile ? `${profile.groomName} & ${profile.brideName}` : invitation.title}: ${shareUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-[11px] font-semibold"
                    >
                      Kirim WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Bottom Sticky Quick-Jump Tab Dock matching Screenshot 1 */}
        <div
          style={{ backgroundColor: isDarkTheme ? '#0B1A33' : '#FFFFFF', borderColor: `${palette.gold}66` }}
          className="mt-5 mx-auto rounded-2xl border p-1.5 flex items-center gap-1 overflow-x-auto max-w-full shadow-lg"
        >
          {slides.map((s, idx) => {
            const active = activeSlide === idx;
            return (
              <button
                key={s.id}
                onClick={() => setActiveSlide(idx)}
                style={
                  active
                    ? { backgroundColor: palette.primary, color: '#FFFFFF' }
                    : { color: palette.text }
                }
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
