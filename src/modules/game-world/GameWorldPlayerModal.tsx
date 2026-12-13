import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Copy,
  Flag,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Save,
  Settings,
  Share2,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GameProgressItem,
  GameReviewItem,
  GamingCatalogItem,
} from '../../types/ecosystem.ts';

interface GameWorldPlayerModalProps {
  game: GamingCatalogItem;
  savedProgress?: GameProgressItem | null;
  isFavorite?: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onRefreshBootstrap: () => Promise<void>;
  onOpenLegacyPlaystation?: () => void;
}

export const GameWorldPlayerModal: React.FC<GameWorldPlayerModalProps> = ({
  game,
  savedProgress,
  isFavorite = false,
  isSignedIn,
  onClose,
  onRefreshBootstrap,
  onOpenLegacyPlaystation,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const [paused, setPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [graphicsQuality, setGraphicsQuality] = useState<'auto' | 'high' | 'eco'>('auto');
  const [liveScore, setLiveScore] = useState(savedProgress?.score || 0);
  const [liveLevel, setLiveLevel] = useState(savedProgress?.levelNumber || 1);
  const [liveHp, setLiveHp] = useState(3);
  const [statusMsg, setStatusMsg] = useState('');
  const [activeSideTab, setActiveSideTab] = useState<'info' | 'reviews' | 'controls' | 'share' | 'report'>('info');

  const [reviews, setReviews] = useState<GameReviewItem[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [permanentUrl, setPermanentUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportReason, setReportReason] = useState('Bug / Crash');
  const [reportDetails, setReportDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [favLocal, setFavLocal] = useState(isFavorite);

  useEffect(() => {
    setFavLocal(isFavorite);
  }, [isFavorite]);

  useEffect(() => {
    megaApiFetch('/api/game-world/games/' + game.id + '/play', { method: 'POST' }).catch(() => {});
    megaApiFetch<{
      reviews: GameReviewItem[];
      qrDataUrl: string;
      permanentUrl: string;
    }>(`/api/game-world/public/${encodeURIComponent(game.slug)}`)
      .then((res) => {
        setReviews(res.reviews || []);
        setQrDataUrl(res.qrDataUrl || '');
        setPermanentUrl(res.permanentUrl || `${window.location.origin}/games/${game.slug}`);
      })
      .catch(() => {
        setPermanentUrl(`${window.location.origin}/games/${game.slug}`);
      });
  }, [game.id, game.slug]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'GENVAR_GAME_STATE') {
        setLiveScore(Number(ev.data.score) || 0);
        setLiveLevel(Number(ev.data.level) || 1);
        setLiveHp(Number(ev.data.hp) || 3);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const sendToSandbox = (payload: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(payload, '*');
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    sendToSandbox({ type: 'GENVAR_PAUSE', paused: next });
  };

  const handleRestart = () => {
    setPaused(false);
    setLiveScore(0);
    setLiveLevel(1);
    setLiveHp(3);
    sendToSandbox({ type: 'GENVAR_RESTART' });
    setStatusMsg('Permainan dimulai ulang.');
  };

  const handleLoadSaved = () => {
    if (!savedProgress) {
      setStatusMsg('Belum ada progres tersimpan untuk game ini.');
      return;
    }
    setLiveScore(savedProgress.score);
    setLiveLevel(savedProgress.levelNumber);
    sendToSandbox({
      type: 'GENVAR_LOAD',
      state: {
        score: savedProgress.score,
        level: savedProgress.levelNumber,
        hp: 3,
        ...(savedProgress.stateJson || {}),
      },
    });
    setStatusMsg(`Progres dimuat (Level ${savedProgress.levelNumber} • Skor ${savedProgress.score}).`);
  };

  const handleSaveProgress = async () => {
    if (!isSignedIn) {
      setStatusMsg('Silakan login akun PT GENVAR WORLD untuk menyimpan progres lintas perangkat.');
      return;
    }
    setBusy(true);
    try {
      await megaApiFetch(`/api/game-world/games/${game.id}/progress`, {
        method: 'POST',
        body: JSON.stringify({
          score: liveScore,
          levelNumber: liveLevel,
          progressPct: Math.min(100, liveLevel * 10),
          stateJson: { score: liveScore, level: liveLevel, hp: liveHp },
        }),
      });
      await onRefreshBootstrap();
      setStatusMsg('Progres tersimpan aman ke cloud akun Anda.');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Gagal menyimpan progres.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && playerContainerRef.current) {
        await playerContainerRef.current.requestFullscreen();
        setFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen((f) => !f);
    }
  };

  const handleToggleFavorite = async () => {
    if (!isSignedIn) {
      setStatusMsg('Login terlebih dahulu untuk menyimpan game favorit.');
      return;
    }
    try {
      const res = await megaApiFetch<{ favorited: boolean }>(
        `/api/game-world/games/${game.id}/favorite`,
        { method: 'POST', body: JSON.stringify({ isWishlist: false }) }
      );
      setFavLocal(res.favorited);
      await onRefreshBootstrap();
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Gagal mengubah favorit.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setStatusMsg('Login diperlukan untuk menulis ulasan.');
      return;
    }
    setBusy(true);
    try {
      const res = await megaApiFetch<{ review: GameReviewItem }>(
        `/api/game-world/games/${game.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setReviewComment('');
      setStatusMsg('Ulasan Anda telah diterbitkan.');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim ulasan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await megaApiFetch(`/api/game-world/games/${game.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setReportDetails('');
      setStatusMsg('Laporan dikirim ke tim moderator PT GENVAR WORLD.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPermanentLink = () => {
    const link = permanentUrl || `${window.location.origin}/games/${game.slug}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const hasPlayableHtml = Boolean(game.htmlBundle && game.htmlBundle.trim().length > 20);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        ref={playerContainerRef}
        className="w-full max-w-6xl rounded-2xl border border-blue-500/40 bg-[#061021] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[95vh]"
      >
        {/* Player Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#0B1A33] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-white truncate">{game.title}</h2>
                {game.isGenvarOriginal && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    GENVAR ORIGINAL
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {game.developer} • Skor: <strong className="text-emerald-400">{liveScore}</strong> • Level{' '}
                <strong className="text-blue-400">{liveLevel}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
            <button
              onClick={handleSaveProgress}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan
            </button>
            {savedProgress && (
              <button
                onClick={handleLoadSaved}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer"
              >
                Muat Save
              </button>
            )}
            <button
              onClick={handleToggleFavorite}
              title="Favorit"
              className={`p-2 rounded-xl border cursor-pointer ${
                favLocal
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSoundOn((s) => !s)}
              title="Audio UI"
              className="p-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>
            <button
              onClick={handleToggleFullscreen}
              title="Fullscreen"
              className="p-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 cursor-pointer"
            >
              {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              aria-label="Tutup Game Player"
              className="p-2 rounded-xl border border-rose-500/40 bg-rose-950/60 text-rose-200 hover:bg-rose-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="px-4 py-2 bg-blue-950/70 border-b border-blue-500/30 text-xs text-blue-200 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg('')} className="text-slate-400 hover:text-white cursor-pointer">
              Tutup
            </button>
          </div>
        )}

        {/* Main Viewport + Info Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          <div className="lg:col-span-8 bg-[#030914] flex flex-col min-h-[380px] sm:min-h-[460px]">
            {hasPlayableHtml ? (
              <iframe
                ref={iframeRef}
                title={`Play ${game.title}`}
                sandbox="allow-scripts"
                srcDoc={game.htmlBundle}
                className="w-full h-full min-h-[380px] sm:min-h-[480px] border-0 flex-1 bg-[#061021]"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <Gamepad2 className="w-12 h-12 text-blue-400" />
                <div>
                  <h3 className="text-lg font-bold text-white">{game.title} ({game.consoleGen})</h3>
                  <p className="text-xs text-slate-400 max-w-md mt-1">
                    Game ini menggunakan PlayStation / Classic Engine di GENVAR Gaming Hub. Klik tombol di bawah untuk meluncurkan konsol interaktif.
                  </p>
                </div>
                {onOpenLegacyPlaystation && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenLegacyPlaystation();
                    }}
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Buka di PlayStation Hub & Virtual Controller
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Panel */}
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#081326] p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
              {[
                { id: 'info', label: 'Detail' },
                { id: 'reviews', label: `Ulasan (${reviews.length})` },
                { id: 'controls', label: 'Pengaturan' },
                { id: 'share', label: 'URL & QR' },
                { id: 'report', label: 'Laporkan' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveSideTab(t.id as typeof activeSideTab)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    activeSideTab === t.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeSideTab === 'info' && (
              <div className="space-y-3 text-xs">
                <p className="text-slate-300 leading-relaxed">{game.description}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-2.5">
                    <p className="text-[10px] text-slate-400">Platform</p>
                    <p className="font-bold text-white">{game.platformList || 'Web, Android, iOS, PC'}</p>
                  </div>
                  <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-2.5">
                    <p className="text-[10px] text-slate-400">Ukuran & Mode</p>
                    <p className="font-bold text-emerald-300">{game.fileSizeMb ?? 2.8} MB • {game.gameMode || 'Single'}</p>
                  </div>
                  <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-2.5">
                    <p className="text-[10px] text-slate-400">Rating</p>
                    <p className="font-bold text-amber-300">★ {game.ratingAvg ?? 4.9} ({game.ratingCount ?? 1})</p>
                  </div>
                  <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-2.5">
                    <p className="text-[10px] text-slate-400">Dimainkan</p>
                    <p className="font-bold text-blue-300">{game.playCount ?? 0} sesi</p>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-1">
                  <p className="font-bold text-slate-200">Persyaratan Perangkat</p>
                  <p className="text-slate-400">{game.deviceRequirements || 'Browser Modern • RAM 2GB+'}</p>
                  <p className="text-[10px] text-slate-500 pt-1">{game.copyrightInfo || '© PT GENVAR WORLD'}</p>
                </div>
              </div>
            )}

            {activeSideTab === 'reviews' && (
              <div className="space-y-3">
                <form onSubmit={handleSubmitReview} className="space-y-2 rounded-xl bg-[#0B1A33] border border-slate-800 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Beri Rating</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setReviewRating(n)}
                          className="cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              n <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Tulis pengalaman bermain Anda..."
                    rows={2}
                    className="w-full rounded-lg bg-[#061021] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy || !reviewComment.trim()}
                    className="w-full rounded-lg bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    Kirim Ulasan
                  </button>
                </form>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {reviews.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada ulasan. Jadilah yang pertama mengulas!</p>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className="rounded-xl bg-[#0B1A33] border border-slate-800 p-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-white">{r.gamerTag}</strong>
                          <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                        </div>
                        <p className="text-slate-300 mt-1">{r.comment}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeSideTab === 'controls' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3 space-y-2">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-blue-400" /> Kontrol Bermain
                  </p>
                  <p className="text-slate-300">
                    • <strong>Desktop / Laptop:</strong> Tombol Panah Kiri/Kanan atau A/D untuk bergerak, Spasi untuk Aksi/Boost, P untuk Pause.
                  </p>
                  <p className="text-slate-300">
                    • <strong>Android / iPhone / Tablet:</strong> Sentuh atau geser langsung di layar game, atau gunakan tombol ◀ / AKSI / ▶ di bawah layar.
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3 space-y-2">
                  <p className="font-bold text-white">Kualitas Grafis</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['auto', 'high', 'eco'] as const).map((q) => (
                      <button
                        key={q}
                        onClick={() => setGraphicsQuality(q)}
                        className={`py-1.5 rounded-lg font-bold uppercase text-[10px] cursor-pointer ${
                          graphicsQuality === q ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeSideTab === 'share' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3 space-y-2">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-emerald-400" /> Halaman Permanen Game
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={permanentUrl || `/games/${game.slug}`}
                      className="flex-1 rounded-lg bg-[#061021] border border-slate-700 px-2.5 py-1.5 text-[11px] text-emerald-300"
                    />
                    <button
                      onClick={handleCopyPermanentLink}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                    >
                      {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedLink ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                </div>
                {qrDataUrl && (
                  <div className="rounded-xl bg-white p-3 flex flex-col items-center gap-2 text-slate-900">
                    <img src={qrDataUrl} alt={`QR Code ${game.title}`} className="w-36 h-36" />
                    <p className="text-[11px] font-bold flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5 text-blue-600" /> Scan QR untuk Buka di HP
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeSideTab === 'report' && (
              <form onSubmit={handleSubmitReport} className="space-y-2.5 text-xs">
                <p className="text-slate-300 flex items-center gap-1.5 font-bold">
                  <Flag className="w-3.5 h-3.5 text-rose-400" /> Laporkan Masalah Game
                </p>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-lg bg-[#061021] border border-slate-700 px-3 py-2 text-xs text-white"
                >
                  <option>Bug / Crash</option>
                  <option>Pelanggaran Hak Cipta</option>
                  <option>Konten Tidak Pantas</option>
                  <option>Masalah Keamanan / Skrip</option>
                </select>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  rows={3}
                  placeholder="Jelaskan detail laporan Anda..."
                  className="w-full rounded-lg bg-[#061021] border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-rose-600 hover:bg-rose-500 py-2 font-bold text-white cursor-pointer"
                >
                  Kirim Laporan ke Moderator
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
