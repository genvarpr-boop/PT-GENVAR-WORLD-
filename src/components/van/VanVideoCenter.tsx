import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Camera,
  CheckCircle2,
  Coins,
  Eye,
  Film,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Music,
  Play,
  Radio,
  Scissors,
  Send,
  Share2,
  Trash2,
  TrendingUp,
  Upload,
  UserPlus,
  Video,
} from 'lucide-react';
import type {
  VanMediaPhotoItem,
  VanMediaVideoItem,
  VanPlaylistItem,
  VanSiteSettingsItem,
  VanUserAccountItem,
  VanVideoCommentItem,
} from '../../types/ecosystem.ts';
import { VanIcon } from './VanBrandIcons.tsx';

export type VideoSubTab = 'video' | 'shorts' | 'photos' | 'studio' | 'monetization';

interface VanVideoCenterProps {
  activeSubTab: VideoSubTab;
  token: string | null;
  account: VanUserAccountItem | null;
  settings: VanSiteSettingsItem;
  videos: VanMediaVideoItem[];
  photos: VanMediaPhotoItem[];
  searchQuery: string;
  onRefreshAll: () => void;
  onReportContent: (targetType: string, targetId: number) => void;
}

const AUDIO_TRACKS = [
  'Original Field Audio',
  'Acoustic Archipelago Horizon (Licensed)',
  'Morning Greenhouse Ambient (Licensed)',
  'Upbeat Harvest Rhythm (Licensed)',
  'Cinematic Nusantara Strings (Licensed)',
];

const STUDIO_FILTERS = [
  { id: 'none', label: 'Normal', css: 'none' },
  { id: 'vivid', label: 'Hijau Segar', css: 'saturate(1.35) contrast(1.06)' },
  { id: 'golden', label: 'Cahaya Emas', css: 'sepia(0.18) saturate(1.25) brightness(1.04)' },
  { id: 'crisp', label: 'Biru Jernih', css: 'contrast(1.12) brightness(1.03)' },
  { id: 'mono', label: 'Dokumenter Klasik', css: 'grayscale(0.95) contrast(1.15)' },
];

export const VanVideoCenter: React.FC<VanVideoCenterProps> = ({
  activeSubTab,
  token,
  account,
  settings,
  videos,
  photos,
  searchQuery,
  onRefreshAll,
  onReportContent,
}) => {
  // Video player & feed
  const [feedMode, setFeedMode] = useState<'all' | 'trending' | 'mine' | 'history'>('all');
  const [activeVideo, setActiveVideo] = useState<VanMediaVideoItem | null>(null);
  const [comments, setComments] = useState<VanVideoCommentItem[]>([]);
  const [newComment, setNewComment] = useState('');
  const [playlists, setPlaylists] = useState<VanPlaylistItem[]>([]);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [watchHistoryIds, setWatchHistoryIds] = useState<number[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [liveBroadcasting, setLiveBroadcasting] = useState(false);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);

  // Upload Video form
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [upTitle, setUpTitle] = useState('');
  const [upDesc, setUpDesc] = useState('');
  const [upCat, setUpCat] = useState('Pertanian');
  const [upTags, setUpTags] = useState('#VarAlamNusantara #Pertanian');
  const [upVideoUrl, setUpVideoUrl] = useState('');
  const [upThumbUrl, setUpThumbUrl] = useState('');
  const [upIsShort, setUpIsShort] = useState(false);
  const [upPrivacy, setUpPrivacy] = useState<'public' | 'private' | 'draft'>('public');
  const [upAudio, setUpAudio] = useState(AUDIO_TRACKS[0]);

  // Photos gallery
  const [activeAlbum, setActiveAlbum] = useState<string>('semua');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoAlbum, setPhotoAlbum] = useState<'pribadi' | 'publik' | 'profil' | 'kegiatan' | 'pertanian' | 'perjalanan'>('publik');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoPrivacy, setPhotoPrivacy] = useState<'public' | 'private'>('public');

  // VAR STUDIO Editor state
  const [stTitle, setStTitle] = useState('Dokumenter Panen Nusantara');
  const [stFilter, setStFilter] = useState(STUDIO_FILTERS[1].id);
  const [stOverlayText, setStOverlayText] = useState('VAR ALAM NUSANTARA · By PT GENVAR WORLD');
  const [stTrimStart, setStTrimStart] = useState(0);
  const [stTrimEnd, setStTrimEnd] = useState(45);
  const [stAudio, setStAudio] = useState(AUDIO_TRACKS[1]);
  const [stSpeed, setStSpeed] = useState(1);
  const [stLocalVideoUrl, setStLocalVideoUrl] = useState('');
  const [stRecordingExport, setStRecordingExport] = useState(false);
  const [stExportedUrl, setStExportedUrl] = useState('');
  const studioCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Monetization state
  const [monetData, setMonetData] = useState<{
    account: VanUserAccountItem;
    stats: {
      videoCount: number;
      totalViews: number;
      totalLikes: number;
      followers: number;
      eligible: boolean;
      requirementText: string;
    };
    payouts: Array<{ id: number; amountIdr: number; bankOrWallet: string; status: string; createdAt: string }>;
  } | null>(null);
  const [payoutAmt, setPayoutAmt] = useState(100000);
  const [payoutBank, setPayoutBank] = useState('BCA / Mandiri / GoPay');
  const [payoutRef, setPayoutRef] = useState('');

  const authHeaders = (): HeadersInit => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  useEffect(() => {
    if (!activeVideo && videos.length > 0) {
      const longVids = videos.filter((v) => !v.isShort);
      setActiveVideo(longVids[0] || videos[0]);
    }
  }, [videos, activeVideo]);

  useEffect(() => {
    if (activeVideo) {
      fetch(`/api/van/videos/${activeVideo.id}/comments`)
        .then((r) => r.json())
        .then((d) => setComments(d.comments || []))
        .catch(() => undefined);
    }
  }, [activeVideo]);

  useEffect(() => {
    if (token && activeSubTab === 'video') {
      fetch('/api/van/playlists', { headers: authHeaders() })
        .then((r) => r.json())
        .then((d) => setPlaylists(d.playlists || []))
        .catch(() => undefined);
      fetch('/api/van/watch-history', { headers: authHeaders() })
        .then((r) => r.json())
        .then((d) => setWatchHistoryIds((d.history || []).map((h: { videoId: number }) => h.videoId)))
        .catch(() => undefined);
    }
    if (token && activeSubTab === 'monetization') {
      fetch('/api/van/monetization', { headers: authHeaders() })
        .then((r) => r.json())
        .then((d) => setMonetData(d))
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, activeSubTab]);

  useEffect(() => {
    return () => {
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Animated Studio Preview Canvas
  useEffect(() => {
    if (activeSubTab !== 'studio' || !studioCanvasRef.current) return;
    const canvas = studioCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let frame = 0;
    const draw = () => {
      frame += 1 * stSpeed;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#064E3B');
      grad.addColorStop(0.55, '#059669');
      grad.addColorStop(1, '#0284C7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Motion waveform bars
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 16; i++) {
        const h = 24 + Math.sin(frame * 0.06 + i * 0.6) * 18;
        ctx.fillRect(40 + i * 36, canvas.height - 55 - h, 20, h);
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(stTitle || 'VAR STUDIO', 36, 62);

      ctx.fillStyle = '#FCD34D';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(stOverlayText || '', 36, 94);

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '13px monospace';
      ctx.fillText(
        `TRIM ${stTrimStart}s - ${stTrimEnd}s · SPEED ${stSpeed}x · AUDIO: ${stAudio}`,
        36,
        canvas.height - 20
      );

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [activeSubTab, stTitle, stOverlayText, stTrimStart, stTrimEnd, stSpeed, stAudio]);

  const openAndCountView = async (vid: VanMediaVideoItem) => {
    setActiveVideo(vid);
    try {
      await fetch(`/api/van/videos/${vid.id}/view`, {
        method: 'POST',
        headers: authHeaders(),
      });
    } catch {
      // ignore
    }
  };

  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setStatusMsg('Silakan masuk akun untuk mengunggah video.');
      return;
    }
    const res = await fetch('/api/van/videos', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        title: upTitle,
        description: upDesc,
        category: upCat,
        hashtags: upTags,
        videoUrl: upVideoUrl,
        thumbnailUrl: upThumbUrl,
        isShort: upIsShort,
        privacy: upPrivacy,
        audioTrackName: upAudio,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Gagal mengunggah video.');
      return;
    }
    setUpTitle('');
    setUpDesc('');
    setUpVideoUrl('');
    setShowUploadBox(false);
    setStatusMsg(`Video "${data.video.title}" berhasil disimpan (${data.video.privacy}).`);
    onRefreshAll();
  };

  const handleToggleLike = async (videoId: number) => {
    if (!token) {
      setStatusMsg('Masuk akun untuk menyukai video.');
      return;
    }
    const res = await fetch(`/api/van/videos/${videoId}/like`, {
      method: 'POST',
      headers: authHeaders(),
    });
    if (res.ok) {
      const d = await res.json();
      if (activeVideo?.id === videoId) {
        setActiveVideo({ ...activeVideo, likesCount: d.likesCount });
      }
      onRefreshAll();
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeVideo || !newComment.trim()) return;
    const res = await fetch(`/api/van/videos/${activeVideo.id}/comments`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ content: newComment }),
    });
    if (res.ok) {
      const d = await res.json();
      setComments((prev) => [...prev, d.comment]);
      setNewComment('');
    }
  };

  const handleLiveBroadcastToggle = async () => {
    if (liveBroadcasting) {
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => t.stop());
        liveStreamRef.current = null;
      }
      setLiveBroadcasting(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      liveStreamRef.current = stream;
      if (liveVideoRef.current) liveVideoRef.current.srcObject = stream;
      setLiveBroadcasting(true);
      if (token) {
        await fetch('/api/van/videos', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            title: `Siaran Langsung Lapangan — ${account?.fullName || 'Kreator Nusantara'}`,
            description: 'Siaran langsung kamera WebRTC dari VAR VIDEO.',
            category: 'Siaran Langsung',
            isLive: true,
            privacy: 'public',
          }),
        });
        onRefreshAll();
      }
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? `Kamera siaran tidak tersedia (${err.message})` : 'Izin kamera ditolak.'
      );
    }
  };

  // ==========================================
  // 1. VAR VIDEO (FULL PLAYER + UPLOAD + SOCIAL)
  // ==========================================
  if (activeSubTab === 'video') {
    let displayVideos = videos.filter((v) => !v.isShort);
    if (feedMode === 'trending') {
      displayVideos = [...displayVideos].sort((a, b) => b.viewsCount - a.viewsCount);
    } else if (feedMode === 'mine' && account) {
      displayVideos = displayVideos.filter((v) => v.creatorUserId === account.userId);
    } else if (feedMode === 'history') {
      displayVideos = displayVideos.filter((v) => watchHistoryIds.includes(v.id));
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      displayVideos = displayVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.hashtags.toLowerCase().includes(q) ||
          v.creatorName.toLowerCase().includes(q)
      );
    }

    return (
      <div className="space-y-6">
        {statusMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            {statusMsg}
          </div>
        )}

        {/* Top Action Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <VanIcon iconKey="var_video" customUrl={settings.customIconsJson?.var_video} size={28} />
            {[
              { id: 'all', label: 'Terbaru' },
              { id: 'trending', label: 'Trending' },
              { id: 'mine', label: 'Video Saya' },
              { id: 'history', label: 'Riwayat Tonton' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setFeedMode(m.id as 'all' | 'trending' | 'mine' | 'history')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  feedMode === m.id ? 'text-white' : 'bg-slate-100 text-slate-700'
                }`}
                style={feedMode === m.id ? { backgroundColor: settings.techBlue } : undefined}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleLiveBroadcastToggle}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white cursor-pointer ${
                liveBroadcasting ? 'bg-rose-600' : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {liveBroadcasting ? 'Akhiri Live Studio' : 'Siaran Langsung'}
            </button>
            <button
              onClick={() => setShowUploadBox((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Video
            </button>
          </div>
        </div>

        {/* Live WebRTC Preview Box */}
        {liveBroadcasting && (
          <div className="bg-slate-950 rounded-2xl p-4 space-y-2 border border-rose-500/40">
            <p className="text-xs font-bold text-rose-400">KAMERA SIARAN LANGSUNG AKTIF</p>
            <video ref={liveVideoRef} autoPlay muted playsInline className="w-full max-h-80 rounded-xl object-cover" />
          </div>
        )}

        {/* Upload Video Form */}
        {showUploadBox && (
          <form onSubmit={handleUploadVideo} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <h3 className="sm:col-span-2 text-sm font-bold text-slate-900">Unggah Video Baru ke VAR VIDEO</h3>
            <input
              type="text"
              required
              placeholder="Judul video"
              value={upTitle}
              onChange={(e) => setUpTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
            <input
              type="text"
              placeholder="Kategori (Pertanian, Edukasi, Dokumenter)"
              value={upCat}
              onChange={(e) => setUpCat(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
            <input
              type="text"
              placeholder="URL Video MP4/WebM atau pilih file di bawah"
              value={upVideoUrl}
              onChange={(e) => setUpVideoUrl(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
            <input
              type="text"
              placeholder="Hashtag (mis. #Pertanian #VarVideo)"
              value={upTags}
              onChange={(e) => setUpTags(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
            <select
              value={upPrivacy}
              onChange={(e) => setUpPrivacy(e.target.value as 'public' | 'private' | 'draft')}
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
            >
              <option value="public">Publik (Tampil untuk Semua)</option>
              <option value="private">Privat (Hanya Pemilik)</option>
              <option value="draft">Draft (Belum Terbit)</option>
            </select>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={upIsShort}
                onChange={(e) => setUpIsShort(e.target.checked)}
              />
              <span>Publikasikan ke VAR SHORT VIDEO (Vertikal)</span>
            </label>
            <textarea
              rows={2}
              placeholder="Deskripsi lengkap video..."
              value={upDesc}
              onChange={(e) => setUpDesc(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUploadBox(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-5 py-2 font-semibold text-white cursor-pointer"
              >
                Terbitkan Video
              </button>
            </div>
          </form>
        )}

        {/* Pro Video Player + Sidebar Playlist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {activeVideo && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="aspect-video bg-slate-950 relative">
                  {activeVideo.videoUrl ? (
                    <video
                      src={activeVideo.videoUrl}
                      poster={activeVideo.thumbnailUrl}
                      controls
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="relative w-full h-full">
                      <img
                        src={activeVideo.thumbnailUrl}
                        alt={activeVideo.title}
                        className="w-full h-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent flex flex-col justify-end p-5 text-white">
                        <p className="text-xs font-mono uppercase text-amber-300">
                          {activeVideo.category} · {activeVideo.audioTrackName}
                        </p>
                        <p className="text-sm font-semibold">
                          Pratinjau Dokumenter Resmi — Unggah file MP4/WebM atau render dari VAR STUDIO untuk pemutaran video penuh.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{activeVideo.title}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {activeVideo.creatorName} · {activeVideo.viewsCount.toLocaleString('id-ID')} tayangan · {activeVideo.hashtags}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleToggleLike(activeVideo.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        Suka ({activeVideo.likesCount})
                      </button>
                      <button
                        onClick={async () => {
                          if (!token) return setStatusMsg('Masuk akun untuk mengikuti kreator.');
                          const res = await fetch('/api/van/follows/toggle', {
                            method: 'POST',
                            headers: authHeaders(),
                            body: JSON.stringify({ creatorUserId: activeVideo.creatorUserId }),
                          });
                          const d = await res.json();
                          setStatusMsg(d.following ? 'Anda sekarang mengikuti kreator ini.' : 'Berhenti mengikuti kreator.');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Subscribe
                      </button>
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(window.location.href);
                          setStatusMsg('Tautan video disalin ke clipboard.');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        Bagikan
                      </button>
                      <button
                        onClick={() => onReportContent('video', activeVideo.id)}
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Laporkan
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{activeVideo.description}</p>

                  {/* Comments */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                      Komentar ({comments.length})
                    </h4>
                    <form onSubmit={handlePostComment} className="flex gap-2">
                      <input
                        type="text"
                        placeholder={token ? 'Tulis komentar membangun...' : 'Masuk akun untuk berkomentar'}
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={!token}
                        className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
                      >
                        Kirim
                      </button>
                    </form>
                    <div className="space-y-2 max-h-52 overflow-y-auto">
                      {comments.map((c) => (
                        <div key={c.id} className="rounded-xl bg-slate-50 p-2.5 text-xs">
                          <span className="font-bold text-slate-900">{c.authorName}: </span>
                          <span className="text-slate-700">{c.content}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Daftar Putar Video ({displayVideos.length})
              </h3>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {displayVideos.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => openAndCountView(v)}
                    className={`w-full text-left flex gap-3 p-2 rounded-xl border transition-colors cursor-pointer ${
                      activeVideo?.id === v.id
                        ? 'border-emerald-500 bg-emerald-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="w-24 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">{v.title}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{v.creatorName}</p>
                      <p className="text-[10px] text-slate-400 font-mono-tabular">
                        {v.viewsCount} tayangan · {v.likesCount} suka
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {token && (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <BookmarkPlus className="w-4 h-4 text-emerald-600" />
                  Playlist Saya ({playlists.length})
                </h4>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Nama playlist baru..."
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
                  />
                  <button
                    onClick={async () => {
                      if (!newPlaylistName.trim()) return;
                      const res = await fetch('/api/van/playlists', {
                        method: 'POST',
                        headers: authHeaders(),
                        body: JSON.stringify({ name: newPlaylistName, videoId: activeVideo?.id }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setPlaylists((p) => [d.playlist, ...p]);
                        setNewPlaylistName('');
                      }
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white font-semibold cursor-pointer"
                  >
                    Buat
                  </button>
                </div>
                {playlists.map((pl) => (
                  <div key={pl.id} className="rounded-lg bg-slate-50 px-3 py-2 flex justify-between">
                    <span className="font-semibold text-slate-800">{pl.name}</span>
                    <span className="text-slate-500 font-mono-tabular">{pl.videoIdsJson.length} video</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 2. VAR SHORT VIDEO
  // ==========================================
  if (activeSubTab === 'shorts') {
    const shortVideos = videos.filter((v) => v.isShort);
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              VAR SHORT VIDEO — Feed Vertikal Singkat & Edukasi Cepat
            </h2>
            <p className="text-xs text-slate-500">
              Video pendek 15–60 detik dengan filter kreatif, teks overlay, dan audio berlisensi.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {shortVideos.map((sv) => (
            <div
              key={sv.id}
              className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 aspect-[9/16] relative flex flex-col justify-end group"
            >
              {sv.videoUrl ? (
                <video
                  src={sv.videoUrl}
                  poster={sv.thumbnailUrl}
                  controls
                  loop
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <img
                  src={sv.thumbnailUrl}
                  alt={sv.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-85"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent pointer-events-none" />
              <div className="relative z-10 p-4 text-white space-y-2">
                <p className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                  <Music className="w-3 h-3" /> {sv.audioTrackName}
                </p>
                <h3 className="text-sm font-bold leading-snug">{sv.title}</h3>
                <p className="text-[11px] text-slate-300">{sv.creatorName}</p>
                <div className="flex items-center justify-between pt-1">
                  <button
                    onClick={() => handleToggleLike(sv.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-400" /> {sv.likesCount}
                  </button>
                  <span className="text-[11px] font-mono-tabular text-slate-300 flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> {sv.viewsCount}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. VAR PHOTO & ALBUM
  // ==========================================
  if (activeSubTab === 'photos') {
    const albums = ['semua', 'pertanian', 'publik', 'kegiatan', 'perjalanan', 'profil', 'pribadi'];
    const filteredPhotos = photos.filter((p) => activeAlbum === 'semua' || p.album === activeAlbum);

    const handleUploadPhoto = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!token) {
        setStatusMsg('Silakan masuk akun untuk mengunggah foto.');
        return;
      }
      const res = await fetch('/api/van/photos', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: photoTitle,
          caption: photoCaption,
          album: photoAlbum,
          imageUrl: photoUrl,
          privacy: photoPrivacy,
        }),
      });
      if (res.ok) {
        setPhotoTitle('');
        setPhotoCaption('');
        setPhotoUrl('');
        onRefreshAll();
      }
    };

    const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        if (typeof r.result === 'string') setPhotoUrl(r.result);
      };
      r.readAsDataURL(f);
    };

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <VanIcon iconKey="galeri" customUrl={settings.customIconsJson?.galeri} size={30} />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  VAR PHOTO & ALBUM ({filteredPhotos.length} Foto)
                </h2>
                <p className="text-xs text-slate-500">
                  Album Pribadi, Publik, Profil, Kegiatan, Pertanian, dan Perjalanan.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {albums.map((a) => (
                <button
                  key={a}
                  onClick={() => setActiveAlbum(a)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                    activeAlbum === a ? 'text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                  style={activeAlbum === a ? { backgroundColor: settings.primaryGreen } : undefined}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {token && (
            <form onSubmit={handleUploadPhoto} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-3 border-t border-slate-100 text-xs">
              <input
                type="text"
                required
                placeholder="Judul foto"
                value={photoTitle}
                onChange={(e) => setPhotoTitle(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <select
                value={photoAlbum}
                onChange={(e) => setPhotoAlbum(e.target.value as typeof photoAlbum)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="publik">Album Publik</option>
                <option value="pertanian">Album Pertanian</option>
                <option value="kegiatan">Album Kegiatan</option>
                <option value="perjalanan">Album Perjalanan</option>
                <option value="profil">Album Profil</option>
                <option value="pribadi">Album Pribadi</option>
              </select>
              <input
                type="text"
                required
                placeholder="URL gambar atau pilih file"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <label className="rounded-xl border border-slate-300 px-3 py-2 text-center font-semibold text-slate-700 bg-slate-50 cursor-pointer">
                Pilih File Foto
                <input type="file" accept="image/*" onChange={handlePhotoFile} className="hidden" />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 text-white font-semibold px-4 py-2 cursor-pointer"
              >
                Unggah Foto
              </button>
              <input
                type="text"
                placeholder="Caption foto..."
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                className="sm:col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <select
                value={photoPrivacy}
                onChange={(e) => setPhotoPrivacy(e.target.value as 'public' | 'private')}
                className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
              >
                <option value="public">Publik</option>
                <option value="private">Privat</option>
              </select>
            </form>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredPhotos.map((ph) => (
            <div key={ph.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="h-44 bg-slate-100">
                <img src={ph.imageUrl} alt={ph.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] uppercase text-emerald-700 font-semibold">
                  <span>{ph.album}</span>
                  <span className="text-slate-400">{ph.privacy}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 truncate">{ph.title}</h4>
                <p className="text-xs text-slate-600 line-clamp-2">{ph.caption}</p>
                <p className="text-[11px] text-slate-400 pt-1">Oleh {ph.ownerName}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==========================================
  // 4. VAR STUDIO (BROWSER VIDEO EDITOR & EXPORTER)
  // ==========================================
  if (activeSubTab === 'studio') {
    const handleExportWebM = async () => {
      if (!studioCanvasRef.current || typeof MediaRecorder === 'undefined') {
        setStatusMsg('Peramban Anda belum mendukung MediaRecorder WebM.');
        return;
      }
      setStRecordingExport(true);
      setStExportedUrl('');
      try {
        const stream = studioCanvasRef.current.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          setStExportedUrl(url);
          setStRecordingExport(false);
        };
        recorder.start();
        setTimeout(() => {
          recorder.stop();
        }, 3500);
      } catch {
        setStRecordingExport(false);
      }
    };

    const handlePublishStudio = async () => {
      if (!token) {
        setStatusMsg('Silakan masuk akun untuk menerbitkan proyek VAR STUDIO.');
        return;
      }
      const res = await fetch('/api/van/videos', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: stTitle,
          description: `Disunting dengan VAR STUDIO (${stOverlayText})`,
          category: 'Karya VAR STUDIO',
          audioTrackName: stAudio,
          editMetaJson: {
            trimStart: stTrimStart,
            trimEnd: stTrimEnd,
            filter: stFilter,
            overlayText: stOverlayText,
            speed: stSpeed,
          },
          privacy: 'public',
        }),
      });
      if (res.ok) {
        setStatusMsg('Proyek VAR STUDIO berhasil diterbitkan ke VAR VIDEO!');
        onRefreshAll();
      }
    };

    const activeFilterCss = STUDIO_FILTERS.find((f) => f.id === stFilter)?.css || 'none';

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <Film className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  VAR STUDIO — Editor Video & Konten Kreator
                </h2>
                <p className="text-xs text-slate-500">
                  Potong durasi, efek warna, teks overlay, musik berlisensi & ekspor WebM langsung di peramban.
                </p>
              </div>
            </div>
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {statusMsg}
            </div>
          )}

          <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-800 relative">
            {stLocalVideoUrl ? (
              <video
                src={stLocalVideoUrl}
                controls
                style={{ filter: activeFilterCss }}
                className="w-full aspect-video object-contain"
              />
            ) : (
              <canvas
                ref={studioCanvasRef}
                width={720}
                height={405}
                style={{ filter: activeFilterCss }}
                className="w-full aspect-video block"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-sky-600" />
              Muat Klip Video Lokal
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setStLocalVideoUrl(URL.createObjectURL(file));
                }}
                className="hidden"
              />
            </label>
            <button
              onClick={handleExportWebM}
              disabled={stRecordingExport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <Scissors className="w-3.5 h-3.5" />
              {stRecordingExport ? 'Merekam Klip WebM (3.5d)...' : 'Render & Ekspor WebM'}
            </button>
            <button
              onClick={handlePublishStudio}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Terbitkan ke VAR VIDEO
            </button>
            {stExportedUrl && (
              <a
                href={stExportedUrl}
                download="var_studio_export.webm"
                className="text-xs font-bold text-emerald-700 underline"
              >
                Unduh Video WebM Hasil Render
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Kontrol Lini Masa, Teks & Efek</h3>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Judul Proyek</label>
            <input
              type="text"
              value={stTitle}
              onChange={(e) => setStTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Teks Overlay</label>
            <input
              type="text"
              value={stOverlayText}
              onChange={(e) => setStOverlayText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trim Mulai (detik)</label>
              <input
                type="number"
                value={stTrimStart}
                onChange={(e) => setStTrimStart(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trim Akhir (detik)</label>
              <input
                type="number"
                value={stTrimEnd}
                onChange={(e) => setStTrimEnd(Math.max(5, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 font-mono-tabular"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Filter Warna</label>
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                    stFilter === f.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Kecepatan Klip</label>
            <select
              value={stSpeed}
              onChange={(e) => setStSpeed(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
            >
              <option value={0.5}>0.5x (Slow Motion)</option>
              <option value={1}>1.0x (Normal)</option>
              <option value={1.5}>1.5x (Cepat)</option>
              <option value={2}>2.0x (Timelapse)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Musik Berlisensi</label>
            <select
              value={stAudio}
              onChange={(e) => setStAudio(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 bg-white"
            >
              {AUDIO_TRACKS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 5. MONETISASI KREATOR
  // ==========================================
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <Coins className="w-6 h-6 text-amber-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pusat Monetisasi Kreator VAR ALAM NUSANTARA
            </h2>
            <p className="text-xs text-slate-500">
              Bagi hasil iklan resmi, program partner kreator edukasi pertanian, dan penarikan dana transparan tanpa skema palsu.
            </p>
          </div>
        </div>
      </div>

      {!token || !monetData ? (
        <p className="text-xs text-slate-600">
          Silakan masuk akun pada tab <strong>Akun & Admin</strong> untuk memeriksa kelayakan monetisasi, statistik tayangan, dan pengajuan pencairan pendapatan kreator Anda.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Total Video</p>
                <p className="text-lg font-bold font-mono-tabular text-slate-900">
                  {monetData.stats.videoCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Total Tayangan</p>
                <p className="text-lg font-bold font-mono-tabular text-slate-900">
                  {monetData.stats.totalViews.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Pengikut</p>
                <p className="text-lg font-bold font-mono-tabular text-slate-900">
                  {monetData.stats.followers.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 bg-emerald-50/60">
                <p className="text-[11px] text-emerald-800">Saldo Terverifikasi</p>
                <p className="text-lg font-bold font-mono-tabular text-emerald-700">
                  Rp {monetData.account.payoutBalanceIdr.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
              <p className="font-bold text-slate-900">
                Status Program Partner: {monetData.account.monetizationStatus.toUpperCase()}
              </p>
              <p className="text-slate-600">{monetData.stats.requirementText}</p>
              {monetData.account.monetizationStatus === 'not_applied' && (
                <button
                  onClick={async () => {
                    const res = await fetch('/api/van/monetization/apply', {
                      method: 'POST',
                      headers: authHeaders(),
                    });
                    if (res.ok) {
                      const d = await res.json();
                      setMonetData({ ...monetData, account: d.account });
                    }
                  }}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Daftar Verifikasi Monetisasi
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
            <h4 className="font-bold text-slate-900">Ajukan Pencairan Pendapatan (Min. Rp 50.000)</h4>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch('/api/van/monetization/request-payout', {
                  method: 'POST',
                  headers: authHeaders(),
                  body: JSON.stringify({
                    amountIdr: payoutAmt,
                    bankOrWallet: payoutBank,
                    accountRef: payoutRef,
                  }),
                });
                const d = await res.json();
                if (!res.ok) {
                  setStatusMsg(d.error || 'Gagal mengajukan penarikan.');
                  return;
                }
                setPayoutRef('');
                setStatusMsg('Permintaan penarikan berhasil dikirim untuk verifikasi admin.');
                const refRes = await fetch('/api/van/monetization', { headers: authHeaders() });
                if (refRes.ok) setMonetData(await refRes.json());
              }}
              className="space-y-2.5"
            >
              <input
                type="number"
                min={50000}
                value={payoutAmt}
                onChange={(e) => setPayoutAmt(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 font-mono-tabular"
              />
              <input
                type="text"
                required
                placeholder="Nama Bank / E-Wallet"
                value={payoutBank}
                onChange={(e) => setPayoutBank(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <input
                type="text"
                required
                placeholder="Nomor Rekening / Akun (dienkripsi AES-256-GCM)"
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Ajukan Penarikan Dana
              </button>
            </form>
            {monetData.payouts.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {monetData.payouts.map((p) => (
                  <div key={p.id} className="flex justify-between text-[11px] font-mono-tabular">
                    <span>{p.bankOrWallet}</span>
                    <span>Rp {p.amountIdr.toLocaleString('id-ID')} ({p.status})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
