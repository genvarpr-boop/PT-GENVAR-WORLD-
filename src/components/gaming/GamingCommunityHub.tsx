import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Code2,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  MonitorPlay,
  Plus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  StopCircle,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import type {
  GameCategoryItem,
  GameCodeItem,
  GamingCatalogItem,
  GamingChatItem,
  GamingRoomItem,
  GamingStreamItem,
  GamingTournamentItem,
  GamingUserItem,
} from '../../types/ecosystem.ts';

interface GamingCommunityHubProps {
  mode: 'codes' | 'live' | 'multiplayer';
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isAuthenticated: boolean;
  isAdmin: boolean;
  currentUserId: number | null;
  gamerTag: string;
  onRequireLogin: () => void;
  games: GamingCatalogItem[];
  categories: GameCategoryItem[];
  codes: GameCodeItem[];
  streams: GamingStreamItem[];
  rooms: GamingRoomItem[];
  tournaments: GamingTournamentItem[];
  leaderboard: GamingUserItem[];
  friends: Array<{ id: number; friendUserId: number; friendGamerTag: string }>;
  liveChat: GamingChatItem[];
  activeRoom: GamingRoomItem | null;
  setActiveRoom: (r: GamingRoomItem | null) => void;
  activeStreamKey: string;
  setActiveStreamKey: (key: string) => void;
  onSendChat: (channelType: 'global' | 'room' | 'stream', channelId: string, text: string) => Promise<void>;
  onRefreshBootstrap: () => Promise<void>;
  onRefreshPlayer: () => Promise<void>;
  onLaunchGameInRoom?: (gameSlug: string) => void;
}

export const GamingCommunityHub: React.FC<GamingCommunityHubProps> = ({
  mode,
  authFetch,
  isAuthenticated,
  isAdmin,
  currentUserId,
  gamerTag,
  onRequireLogin,
  games,
  categories,
  codes,
  streams,
  rooms,
  tournaments,
  leaderboard,
  friends,
  liveChat,
  activeRoom,
  setActiveRoom,
  activeStreamKey,
  setActiveStreamKey,
  onSendChat,
  onRefreshBootstrap,
  onRefreshPlayer,
  onLaunchGameInRoom,
}) => {
  const [notice, setNotice] = useState('');
  const [copiedId, setCopiedId] = useState<number | string | null>(null);

  // Code Center state
  const [codeQuery, setCodeQuery] = useState('');
  const [codePlatformFilter, setCodePlatformFilter] = useState('all');
  const [editingCodeId, setEditingCodeId] = useState<number | null>(null);
  const [codeForm, setCodeForm] = useState({
    gameTitle: '',
    platform: 'PS2',
    externalGameId: '',
    codeType: 'Offline Cheat',
    codeValue: '',
    description: '',
    compatibilityStatus: 'Compatible',
  });

  // Live Streaming & WebRTC local preview state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const localMediaRef = useRef<MediaStream | null>(null);
  const [isBroadcastingLocal, setIsBroadcastingLocal] = useState(false);
  const [liveForm, setLiveForm] = useState({
    title: '',
    gameTitle: games[0]?.title || 'Neon Drift Circuit: Midnight GT',
    categorySlug: 'action',
    allowRecording: true,
    captureSource: 'screen' as 'screen' | 'camera',
  });
  const [chatInput, setChatInput] = useState('');

  // Multiplayer Room & Friends state
  const [roomForm, setRoomForm] = useState({
    title: '',
    gameSlug: games[0]?.slug || 'neon-drift-circuit-midnight-gt-ps2',
    isPrivate: false,
    maxPlayers: 4,
  });
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [friendTagInput, setFriendTagInput] = useState('');
  const [roomChatInput, setRoomChatInput] = useState('');

  useEffect(() => {
    return () => {
      if (localMediaRef.current) {
        localMediaRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleCopyText = async (key: number | string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  // ==================== CODE CENTER HANDLERS ====================
  const handleSaveCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    setNotice('');
    const url = editingCodeId ? `/api/gaming/codes/${editingCodeId}` : '/api/gaming/codes';
    const method = editingCodeId ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify(codeForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Gagal menyimpan kode.');
      return;
    }
    setNotice(editingCodeId ? 'Kode game berhasil diperbarui.' : 'Kode game berhasil ditambahkan.');
    setEditingCodeId(null);
    setCodeForm({
      gameTitle: '',
      platform: 'PS2',
      externalGameId: '',
      codeType: 'Offline Cheat',
      codeValue: '',
      description: '',
      compatibilityStatus: 'Compatible',
    });
    await onRefreshBootstrap();
  };

  const handleDeleteCode = async (id: number) => {
    const res = await authFetch(`/api/gaming/codes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setNotice('Kode berhasil dihapus.');
      await onRefreshBootstrap();
    }
  };

  // ==================== LIVE STREAMING HANDLERS ====================
  const handleStartBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    setNotice('');

    let streamCapture: MediaStream | null = null;
    try {
      if (liveForm.captureSource === 'screen' && navigator.mediaDevices?.getDisplayMedia) {
        streamCapture = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
      } else if (navigator.mediaDevices?.getUserMedia) {
        streamCapture = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      }
    } catch {
      setNotice(
        'Izin layar/kamera tidak diberikan, memulai sesi Live Studio dengan mode siaran chat & status.'
      );
    }

    const res = await authFetch('/api/gaming/streams/start', {
      method: 'POST',
      body: JSON.stringify({
        title: liveForm.title || `Live ${liveForm.gameTitle}`,
        gameTitle: liveForm.gameTitle,
        categorySlug: liveForm.categorySlug,
        allowRecording: liveForm.allowRecording,
        streamMode: streamCapture ? 'webrtc_browser' : 'studio_lobby',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (streamCapture) streamCapture.getTracks().forEach((t) => t.stop());
      setNotice(data.error || 'Gagal memulai siaran.');
      return;
    }

    if (streamCapture && videoRef.current) {
      localMediaRef.current = streamCapture;
      videoRef.current.srcObject = streamCapture;
      setIsBroadcastingLocal(true);
    }

    setActiveStreamKey(data.stream.streamKey);
    setLiveForm((f) => ({ ...f, title: '' }));
    setNotice(`Siaran Live "${data.stream.title}" aktif sekarang!`);
    await onRefreshBootstrap();
  };

  const handleStopBroadcast = async (streamKey: string) => {
    const res = await authFetch(`/api/gaming/streams/${streamKey}/stop`, { method: 'POST' });
    if (res.ok) {
      if (localMediaRef.current) {
        localMediaRef.current.getTracks().forEach((t) => t.stop());
        localMediaRef.current = null;
      }
      setIsBroadcastingLocal(false);
      setNotice('Siaran Live diakhiri.');
      await onRefreshBootstrap();
    }
  };

  // ==================== MULTIPLAYER HANDLERS ====================
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    setNotice('');
    const selectedGame = games.find((g) => g.slug === roomForm.gameSlug) || games[0];
    const res = await authFetch('/api/gaming/rooms', {
      method: 'POST',
      body: JSON.stringify({
        title: roomForm.title || `Room ${gamerTag}`,
        gameSlug: selectedGame?.slug || roomForm.gameSlug,
        gameTitle: selectedGame?.title || 'Neon Drift Circuit',
        consoleGen: selectedGame?.consoleGen || 'PS5',
        isPrivate: roomForm.isPrivate,
        maxPlayers: roomForm.maxPlayers,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Gagal membuat room.');
      return;
    }
    setActiveRoom(data.room);
    setRoomForm((r) => ({ ...r, title: '' }));
    setNotice(`Room ${data.room.roomCode} dibuat! Bagikan kode invite ke teman.`);
    await onRefreshBootstrap();
  };

  const handleJoinRoom = async (code: string) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    const res = await authFetch('/api/gaming/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ roomCode: clean }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Gagal masuk room.');
      return;
    }
    setActiveRoom(data.room);
    setJoinCodeInput('');
    setNotice(`Berhasil bergabung ke room ${data.room.roomCode}.`);
    await onRefreshBootstrap();
  };

  const handleLeaveRoom = async () => {
    if (!activeRoom) return;
    await authFetch(`/api/gaming/rooms/${activeRoom.roomCode}/leave`, { method: 'POST' });
    setActiveRoom(null);
    await onRefreshBootstrap();
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    const res = await authFetch('/api/gaming/friends/add', {
      method: 'POST',
      body: JSON.stringify({ gamerTag: friendTagInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Gagal menambah teman.');
      return;
    }
    setFriendTagInput('');
    setNotice(`${data.friend.friendGamerTag} ditambahkan ke daftar teman.`);
    await onRefreshPlayer();
  };

  const handleJoinTournament = async (id: number) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    const res = await authFetch(`/api/gaming/tournaments/${id}/join`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Gagal mendaftar turnamen.');
      return;
    }
    setNotice(`Terdaftar di turnamen "${data.tournament.title}".`);
    await onRefreshBootstrap();
  };

  // ==================== RENDER MODE 1: CODES CENTER ====================
  if (mode === 'codes') {
    const filteredCodes = codes.filter((c) => {
      const q = codeQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        c.gameTitle.toLowerCase().includes(q) ||
        c.codeValue.toLowerCase().includes(q) ||
        c.externalGameId.toLowerCase().includes(q);
      const matchP =
        codePlatformFilter === 'all' ||
        c.platform.toLowerCase().includes(codePlatformFilter.toLowerCase());
      return matchQ && matchP;
    });

    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[#00B4FF]">
              GAME CODE & CHEAT CODE CENTER
            </p>
            <h2 className="text-lg font-extrabold font-display text-white mt-0.5">
              Pusat Kode Game, Game ID & Cheat Resmi Offline
            </h2>
            <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              Sistem keamanan GENVAR otomatis menolak kode pembobolan akun, pencurian data, bypass lisensi, atau exploit game online.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={codeQuery}
                onChange={(e) => setCodeQuery(e.target.value)}
                placeholder="CARI KODE / GAME ID..."
                className="rounded-xl border border-slate-700 bg-[#050811] pl-8 pr-3 py-2 text-xs text-white"
              />
            </div>
            <select
              value={codePlatformFilter}
              onChange={(e) => setCodePlatformFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white"
            >
              <option value="all">Semua Platform</option>
              {['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'Browser', 'PC', 'Android'].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-[#0070F3]/60 bg-[#0B162C] px-4 py-2.5 text-xs text-cyan-200">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Add/Edit Code Form */}
          <form
            onSubmit={handleSaveCode}
            className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs h-fit"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#00B4FF]" />
              {editingCodeId ? 'EDIT KODE GAME' : 'TAMBAH KODE BARU'}
            </h3>
            <input
              required
              value={codeForm.gameTitle}
              onChange={(e) => setCodeForm({ ...codeForm, gameTitle: e.target.value })}
              placeholder="Nama Game (mis. GTA San Andreas)"
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={codeForm.platform}
                onChange={(e) => setCodeForm({ ...codeForm, platform: e.target.value })}
                placeholder="Platform (PS1/PS2/PC)"
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
              <input
                value={codeForm.externalGameId}
                onChange={(e) => setCodeForm({ ...codeForm, externalGameId: e.target.value })}
                placeholder="Game ID (SLUS-20946)"
                className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular"
              />
            </div>
            <select
              value={codeForm.codeType}
              onChange={(e) => setCodeForm({ ...codeForm, codeType: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            >
              <option value="Offline Cheat">INPUT CHEAT CODE (Offline Classic)</option>
              <option value="Game ID / Redeem">INPUT GAME CODE</option>
              <option value="GENVAR Arcade Boost">GENVAR Browser Boost</option>
              <option value="Practice Unlock">Panduan Unlock Sah</option>
            </select>
            <textarea
              required
              rows={2}
              value={codeForm.codeValue}
              onChange={(e) => setCodeForm({ ...codeForm, codeValue: e.target.value })}
              placeholder="Masukkan kombinasi tombol atau kode game..."
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular"
            />
            <textarea
              rows={2}
              value={codeForm.description}
              onChange={(e) => setCodeForm({ ...codeForm, description: e.target.value })}
              placeholder="Deskripsi efek kode..."
              className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#0070F3] px-4 py-2.5 font-bold text-white hover:bg-[#0060D5] cursor-pointer"
              >
                SIMPAN KODE
              </button>
              {editingCodeId && (
                <button
                  type="button"
                  onClick={() => setEditingCodeId(null)}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          {/* Code Cards Grid */}
          <div className="lg:col-span-8 space-y-3">
            {filteredCodes.map((c) => {
              const canEdit = isAdmin || (currentUserId !== null && c.createdByUserId === currentUserId);
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular">
                      <span className="text-[#00B4FF] font-bold">{c.platform}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">{c.codeType}</span>
                      {c.externalGameId && (
                        <>
                          <span className="text-slate-500">·</span>
                          <span className="text-emerald-400">ID: {c.externalGameId}</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white">{c.gameTitle}</h4>
                    <div className="rounded-lg border border-slate-800 bg-[#050811] px-3 py-1.5 font-mono-tabular text-xs text-cyan-200 break-all">
                      <KeyRound className="w-3.5 h-3.5 inline mr-1.5 text-[#00B4FF]" />
                      {c.codeValue}
                    </div>
                    <p className="text-xs text-slate-400">{c.description}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyText(c.id, c.codeValue)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070F3] px-3 py-2 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                    >
                      {copiedId === c.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === c.id ? 'DISALIN' : 'SALIN KODE'}
                    </button>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCodeId(c.id);
                            setCodeForm({
                              gameTitle: c.gameTitle,
                              platform: c.platform,
                              externalGameId: c.externalGameId,
                              codeType: c.codeType,
                              codeValue: c.codeValue,
                              description: c.description,
                              compatibilityStatus: c.compatibilityStatus,
                            });
                          }}
                          className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:border-[#0070F3] cursor-pointer"
                          title="EDIT KODE"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCode(c.id)}
                          className="rounded-lg border border-rose-800/60 p-2 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                          title="HAPUS KODE"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {!filteredCodes.length && (
              <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-8 text-center text-xs text-slate-400">
                <Code2 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                Tidak ada kode yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== RENDER MODE 2: LIVE GAMING CENTER ====================
  if (mode === 'live') {
    const activeStream =
      streams.find((s) => s.streamKey === activeStreamKey) ||
      streams.find((s) => s.isLive) ||
      streams[0] ||
      null;

    return (
      <div className="space-y-6">
        {notice && (
          <div className="rounded-xl border border-[#0070F3]/60 bg-[#0B162C] px-4 py-2.5 text-xs text-cyan-200">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Broadcast Stage & Start Live Form */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-[#0070F3]/40 bg-[#050811] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-[#070B16]">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
                  <span className="text-xs font-bold text-white">
                    {activeStream
                      ? `${activeStream.title} · ${activeStream.streamerName}`
                      : 'GENVAR LIVE GAMING STAGE'}
                  </span>
                </div>
                {activeStream && (
                  <div className="flex items-center gap-2 text-xs font-mono-tabular">
                    <span className="text-[#00B4FF]">
                      {activeStream.viewerCount} Penonton Live
                    </span>
                    {(isAdmin || activeStream.streamerUserId === currentUserId) && activeStream.isLive && (
                      <button
                        type="button"
                        onClick={() => handleStopBroadcast(activeStream.streamKey)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <StopCircle className="w-3.5 h-3.5" />
                        Akhiri Live
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="aspect-video bg-[#040710] relative flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-contain ${isBroadcastingLocal ? 'block' : 'hidden'}`}
                />
                {!isBroadcastingLocal && (
                  <div className="text-center p-6 space-y-2 max-w-md">
                    <MonitorPlay className="w-12 h-12 text-[#00B4FF] mx-auto" />
                    <p className="text-sm font-bold text-white">
                      {activeStream
                        ? `Kanal Live: ${activeStream.gameTitle}`
                        : 'Siap Siaran Langsung WebRTC & Rekaman Layar'}
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Klik &ldquo;Mulai Live Gameplay&rdquo; di bawah untuk menangkap layar game atau kamera Anda secara langsung dengan chat WebSocket real-time.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Start Live Form */}
            <form
              onSubmit={handleStartBroadcast}
              className="rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-[#00B4FF]" />
                Mulai Live Streaming Gameplay Anda
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  value={liveForm.title}
                  onChange={(e) => setLiveForm({ ...liveForm, title: e.target.value })}
                  placeholder="Judul Siaran Live..."
                  className="rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                />
                <input
                  value={liveForm.gameTitle}
                  onChange={(e) => setLiveForm({ ...liveForm, gameTitle: e.target.value })}
                  placeholder="Game yang dimainkan"
                  className="rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                />
                <select
                  value={liveForm.categorySlug}
                  onChange={(e) => setLiveForm({ ...liveForm, categorySlug: e.target.value })}
                  className="rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={liveForm.captureSource}
                  onChange={(e) =>
                    setLiveForm({
                      ...liveForm,
                      captureSource: e.target.value as 'screen' | 'camera',
                    })
                  }
                  className="rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
                >
                  <option value="screen">Rekam Layar Gameplay</option>
                  <option value="camera">Kamera Streamer</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveForm.allowRecording}
                    onChange={(e) =>
                      setLiveForm({ ...liveForm, allowRecording: e.target.checked })
                    }
                  />
                  Simpan Rekaman & Replay Ulang
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0070F3] px-4 py-2 font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Mulai Live Gameplay
                </button>
              </div>
            </form>

            {/* Stream List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {streams.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveStreamKey(s.streamKey)}
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    activeStream?.streamKey === s.streamKey
                      ? 'border-[#0070F3] bg-[#0B162C]'
                      : 'border-slate-800 bg-[#070B16] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className={s.isLive ? 'text-rose-400 font-bold' : 'text-slate-500'}>
                      {s.isLive ? '● LIVE SEKARANG' : 'REPLAY / SELESAI'}
                    </span>
                    <span className="text-[#00B4FF]">{s.viewerCount} Penonton</span>
                  </div>
                  <p className="text-sm font-bold text-white mt-1 truncate">{s.title}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {s.streamerName} · {s.gameTitle}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Live Chat WebSocket Column */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#070B16] flex flex-col h-[540px]">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                LIVE CHAT KOMUNITAS ({activeStream ? activeStream.streamerName : 'LOBBY'})
              </span>
              <span className="text-[11px] font-mono-tabular text-emerald-400">Real-Time WS</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
              {liveChat.map((m) => (
                <div key={m.id} className="rounded-lg bg-[#050811] border border-slate-800/80 p-2.5">
                  <span className="font-bold text-[#00B4FF]">{m.senderTag}: </span>
                  <span className="text-slate-200 break-words">{m.message}</span>
                </div>
              ))}
              {!liveChat.length && (
                <p className="text-center text-slate-500 pt-10">
                  Belum ada pesan. Sapa komunitas gamer GENVAR sekarang!
                </p>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                const chType = activeStream ? 'stream' : 'global';
                const chId = activeStream ? activeStream.streamKey : 'lobby';
                await onSendChat(chType, chId, chatInput);
                setChatInput('');
              }}
              className="p-3 border-t border-slate-800 flex gap-2"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={isAuthenticated ? 'Tulis pesan live chat...' : 'Masuk untuk chat...'}
                className="flex-1 rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0070F3] px-3 py-2 text-white hover:bg-[#0060D5] cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ==================== RENDER MODE 3: MULTIPLAYER & TOURNAMENTS ====================
  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-[#0070F3]/60 bg-[#0B162C] px-4 py-2.5 text-xs text-cyan-200">
          {notice}
        </div>
      )}

      {/* Active Multiplayer Room Stage */}
      {activeRoom && (
        <div className="rounded-2xl border border-[#0070F3] bg-[#070B16] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <p className="text-xs font-mono-tabular text-[#00B4FF]">
                ROOM AKTIF · KODE INVITE: {activeRoom.roomCode}{' '}
                {activeRoom.isPrivate ? '(PRIVAT)' : '(PUBLIK)'}
              </p>
              <h3 className="text-lg font-extrabold font-display text-white">
                {activeRoom.title} — {activeRoom.gameTitle}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopyText('room-code', activeRoom.roomCode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#050811] px-3 py-1.5 text-xs text-white cursor-pointer"
              >
                {copiedId === 'room-code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Salin Invite ({activeRoom.roomCode})
              </button>
              {onLaunchGameInRoom && (
                <button
                  type="button"
                  onClick={() => onLaunchGameInRoom(activeRoom.gameSlug)}
                  className="rounded-lg bg-[#0070F3] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                >
                  MAIN DI ROOM INI
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="rounded-lg border border-rose-700/60 px-3 py-1.5 text-xs text-rose-300 cursor-pointer"
              >
                Keluar Room
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-2">
              <h4 className="text-xs font-bold text-slate-300">
                Pemain di Room ({activeRoom.playersJson.length}/{activeRoom.maxPlayers})
              </h4>
              {activeRoom.playersJson.map((p) => (
                <div
                  key={p.userId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#050811] px-3 py-2 text-xs"
                >
                  <span className="font-bold text-white">{p.gamerTag}</span>
                  <span className="font-mono-tabular text-[#00B4FF] font-bold">{p.score} PTS</span>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#050811] p-3 flex flex-col h-52">
              <div className="flex-1 overflow-y-auto space-y-1.5 text-xs">
                {liveChat.map((m) => (
                  <p key={m.id} className="text-slate-200">
                    <span className="font-bold text-[#00B4FF]">{m.senderTag}: </span>
                    {m.message}
                  </p>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!roomChatInput.trim()) return;
                  await onSendChat('room', activeRoom.roomCode, roomChatInput);
                  setRoomChatInput('');
                }}
                className="flex gap-2 pt-2 border-t border-slate-800 mt-2"
              >
                <input
                  value={roomChatInput}
                  onChange={(e) => setRoomChatInput(e.target.value)}
                  placeholder="Chat antar pemain di room..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#070B16] px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0070F3] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Kirim
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Room Builder + Join + Friends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleCreateRoom}
          className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#00B4FF]" />
            Buat Private / Public Multiplayer Room
          </h3>
          <input
            required
            value={roomForm.title}
            onChange={(e) => setRoomForm({ ...roomForm, title: e.target.value })}
            placeholder="Nama Room (mis. Drift Malam Squad)"
            className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
          />
          <select
            value={roomForm.gameSlug}
            onChange={(e) => setRoomForm({ ...roomForm, gameSlug: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
          >
            {games.slice(0, 20).map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.title} ({g.consoleGen})
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={roomForm.isPrivate}
                onChange={(e) => setRoomForm({ ...roomForm, isPrivate: e.target.checked })}
              />
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Private Room (Kode Invite)
            </label>
            <select
              value={roomForm.maxPlayers}
              onChange={(e) => setRoomForm({ ...roomForm, maxPlayers: Number(e.target.value) })}
              className="rounded-lg border border-slate-700 bg-[#050811] px-2.5 py-1.5 text-white"
            >
              {[2, 4, 8, 16].map((n) => (
                <option key={n} value={n}>
                  Max {n} Pemain
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-[#0070F3] px-4 py-2.5 font-bold text-white hover:bg-[#0060D5] cursor-pointer"
          >
            BUAT ROOM & DAPATKAN INVITE CODE
          </button>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <p className="font-bold text-slate-300">Gabung Room dengan Kode Invite</p>
            <div className="flex gap-2">
              <input
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder="Kode Invite (GNV-...)"
                className="flex-1 rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white font-mono-tabular uppercase"
              />
              <button
                type="button"
                onClick={() => handleJoinRoom(joinCodeInput)}
                className="rounded-lg border border-[#0070F3] bg-[#0B162C] px-3.5 py-2 font-bold text-[#00B4FF] hover:bg-[#0070F3] hover:text-white cursor-pointer"
              >
                Gabung
              </button>
            </div>
          </div>
        </form>

        {/* Public Rooms + Friends */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#00B4FF]" />
              Lobby Multiplayer Publik ({rooms.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {rooms.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-800 bg-[#050811] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{r.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {r.gameTitle} · {r.playersJson.length}/{r.maxPlayers} Pemain
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoinRoom(r.roomCode)}
                    className="rounded-lg bg-[#0070F3] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer shrink-0"
                  >
                    Gabung
                  </button>
                </div>
              ))}
              {!rooms.length && (
                <p className="text-slate-400 col-span-full">
                  Belum ada room publik terbuka — jadilah host pertama!
                </p>
              )}
            </div>
          </div>

          {/* Friends */}
          <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#00B4FF]" />
              Play With Friends ({friends.length})
            </h3>
            <form onSubmit={handleAddFriend} className="flex gap-2">
              <input
                value={friendTagInput}
                onChange={(e) => setFriendTagInput(e.target.value)}
                placeholder="Masukkan Gamer Tag teman..."
                className="flex-1 rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0070F3] px-4 py-2 font-bold text-white cursor-pointer"
              >
                Tambah Teman
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {friends.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-slate-800 bg-[#050811] px-3 py-1.5 flex items-center gap-2"
                >
                  <span className="font-bold text-white">{f.friendGamerTag}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Leaderboard & Tournaments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Papan Skor & Ranking Pemain Global
          </h3>
          <div className="space-y-2">
            {leaderboard.slice(0, 10).map((u, idx) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#050811] px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 text-center font-mono-tabular font-bold text-[#00B4FF]">
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-white">{u.gamerTag}</span>
                </div>
                <span className="font-mono-tabular text-emerald-400 font-bold">
                  {u.rankPoints} PTS · {u.matchesCount} Match
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#070B16] p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#00B4FF]" />
            Turnamen Resmi PT GENVAR WORLD ({tournaments.length})
          </h3>
          <div className="space-y-2.5">
            {tournaments.map((t) => {
              const joined =
                currentUserId !== null &&
                t.participantsJson.some((p) => p.userId === currentUserId);
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-800 bg-[#050811] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-white text-sm">{t.title}</p>
                      <p className="text-slate-400">
                        {t.gameTitle} · {t.consoleGen} · {t.participantsJson.length}/{t.maxSlots} Peserta
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={joined}
                      onClick={() => handleJoinTournament(t.id)}
                      className={`rounded-lg px-3 py-1.5 font-bold shrink-0 cursor-pointer ${
                        joined
                          ? 'border border-emerald-600/60 text-emerald-400'
                          : 'bg-[#0070F3] text-white hover:bg-[#0060D5]'
                      }`}
                    >
                      {joined ? 'Terdaftar' : 'Ikuti Turnamen'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#00B4FF]">{t.prizeInfo}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
