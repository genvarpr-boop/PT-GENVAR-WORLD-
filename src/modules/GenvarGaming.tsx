import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  ExternalLink,
  Gamepad2,
  Heart,
  History,
  Home,
  Play,
  Plus,
  Radio,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import {
  PlayStationGameViewport,
  type PlayableSnapshotState,
} from '../components/playstation/PlayStationGameViewport.tsx';
import {
  DEFAULT_CONTROLLER_INPUT,
  VirtualPsController,
  type ControllerInputState,
} from '../components/playstation/VirtualPsController.tsx';
import { GamingAdminPanel } from '../components/gaming/GamingAdminPanel.tsx';
import { GamingCommunityHub } from '../components/gaming/GamingCommunityHub.tsx';
import type {
  GameCategoryItem,
  GameCodeItem,
  GamePlatformItem,
  GameSaveItem,
  GamingCatalogItem,
  GamingChatItem,
  GamingRoomItem,
  GamingStreamItem,
  GamingTournamentItem,
  GamingUserItem,
  PlayStationCatalogItem,
  PlayStationConsoleGen,
  PlayStationControllerConfig,
} from '../types/ecosystem.ts';

interface GenvarGamingProps {
  onBackHome: () => void;
}

type GamingTab =
  | 'lobby'
  | 'playstation'
  | 'player'
  | 'codes'
  | 'live'
  | 'multiplayer'
  | 'admin';

const DEFAULT_CONTROLLER_CFG: PlayStationControllerConfig = {
  buttonScale: 100,
  opacity: 85,
  layoutMode: 'standard',
  vibrationEnabled: true,
  soundEnabled: true,
  volume: 75,
  videoQuality: 'auto',
};

function mapToViewportCatalogItem(g: GamingCatalogItem): PlayStationCatalogItem {
  const playMode: PlayStationCatalogItem['playMode'] =
    g.compatibilityStatus === 'playable_browser' || Boolean(g.playableEngineKey)
      ? 'browser_playable'
      : g.compatibilityStatus === 'user_file_required'
      ? 'user_rom_compatible'
      : g.compatibilityStatus === 'remote_play_required'
      ? 'ps_remote_play'
      : g.compatibilityStatus === 'upcoming_not_available'
      ? 'upcoming_console'
      : g.compatibilityStatus === 'external_emulator'
      ? 'desktop_emulator_bridge'
      : 'desktop_emulator_bridge';

  const compat: PlayStationCatalogItem['compatibilityStatus'] =
    g.compatibilityStatus === 'playable_browser'
      ? 'playable_browser'
      : g.compatibilityStatus === 'user_file_required'
      ? 'user_file_required'
      : g.compatibilityStatus === 'remote_play_required'
      ? 'remote_play_required'
      : g.compatibilityStatus === 'upcoming_not_available'
      ? 'upcoming_not_available'
      : 'external_emulator';

  return {
    id: g.id,
    slug: g.slug,
    consoleGen: (['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6'].includes(g.consoleGen)
      ? g.consoleGen
      : 'PS5') as PlayStationConsoleGen,
    title: g.title,
    genre: g.categorySlug.toUpperCase(),
    releaseYear: g.releaseYear,
    publisher: g.developer,
    description: g.description,
    coverUrl: g.coverUrl,
    playMode,
    playableEngineKey: g.playableEngineKey,
    compatibilityStatus: compat,
    compatibilityNote: g.compatibilityNote || g.description,
    officialUrl: g.officialUrl,
    isFeatured: g.isFeatured,
    sortOrder: g.sortOrder,
  };
}

export const GenvarGaming: React.FC<GenvarGamingProps> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, isAdmin, isOwner, authFetch, signInWithGoogle } = useAuth();
  const effectiveAdmin = isAdmin || isOwner;

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  });

  const [activeTab, setActiveTab] = useState<GamingTab>('lobby');
  const [selectedConsole, setSelectedConsole] = useState<PlayStationConsoleGen>('PS5');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Bootstrap ecosystem data
  const [categories, setCategories] = useState<GameCategoryItem[]>([]);
  const [platforms, setPlatforms] = useState<GamePlatformItem[]>([]);
  const [games, setGames] = useState<GamingCatalogItem[]>([]);
  const [codes, setCodes] = useState<GameCodeItem[]>([]);
  const [tournaments, setTournaments] = useState<GamingTournamentItem[]>([]);
  const [streams, setStreams] = useState<GamingStreamItem[]>([]);
  const [rooms, setRooms] = useState<GamingRoomItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<GamingUserItem[]>([]);
  const [liveChat, setLiveChat] = useState<GamingChatItem[]>([]);
  const [onlineWsCount, setOnlineWsCount] = useState(1);

  // Player state
  const [playerProfile, setPlayerProfile] = useState<GamingUserItem | null>(null);
  const [saves, setSaves] = useState<GameSaveItem[]>([]);
  const [sessions, setSessions] = useState<
    Array<{ id: number; gameSlug: string; title: string; consoleGen: string; startedAt: string }>
  >([]);
  const [friends, setFriends] = useState<
    Array<{ id: number; friendUserId: number; friendGamerTag: string }>
  >([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [controllerCfg, setControllerCfg] =
    useState<PlayStationControllerConfig>(DEFAULT_CONTROLLER_CFG);
  const [gamerTagInput, setGamerTagInput] = useState('GENVAR_PLAYER');

  // Active Game Player & Controller refs
  const inputRef = useRef<ControllerInputState>({ ...DEFAULT_CONTROLLER_INPUT });
  const [selectedGameSlug, setSelectedGameSlug] = useState<string>(
    'neon-drift-circuit-midnight-gt-ps2'
  );
  const [paused, setPaused] = useState(false);
  const [homeMenuOpen, setHomeMenuOpen] = useState(false);
  const [loadedSaveState, setLoadedSaveState] = useState<PlayableSnapshotState | null>(null);
  const [loadToken, setLoadToken] = useState(0);
  const [saveStatusText, setSaveStatusText] = useState('');
  const [touchVisible, setTouchVisible] = useState(true);
  const [showControllerSettings, setShowControllerSettings] = useState(false);

  // Live WebSocket & room/stream channels
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeRoom, setActiveRoom] = useState<GamingRoomItem | null>(null);
  const [activeStreamKey, setActiveStreamKey] = useState('');

  useEffect(() => {
    if (!showIntro) return;
    const t = setTimeout(() => setShowIntro(false), 1800);
    return () => clearTimeout(t);
  }, [showIntro]);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await authFetch('/api/gaming/bootstrap');
      if (!res.ok) return;
      const data = await res.json();
      setCategories(data.categories || []);
      setPlatforms(data.platforms || []);
      setGames(data.games || []);
      setCodes(data.codes || []);
      setTournaments(data.tournaments || []);
      setStreams(data.streams || []);
      setRooms(data.rooms || []);
      setLeaderboard(data.leaderboard || []);
      setLiveChat(data.globalChat || []);
      setOnlineWsCount(data.onlineWsCount || 1);
      if (data.streams?.length && !activeStreamKey) {
        setActiveStreamKey(data.streams[0].streamKey);
      }
    } catch {}
  }, [activeStreamKey, authFetch]);

  const loadPlayer = useCallback(async () => {
    if (!firebaseUser) {
      // Load local guest controller prefs if saved
      try {
        const raw = localStorage.getItem('genvar_gaming_guest_cfg');
        if (raw) setControllerCfg(JSON.parse(raw));
        const favRaw = localStorage.getItem('genvar_gaming_guest_favs');
        if (favRaw) setFavorites(JSON.parse(favRaw));
      } catch {}
      return;
    }
    try {
      const res = await authFetch('/api/gaming/player');
      if (!res.ok) return;
      const data = await res.json();
      if (data.profile) {
        setPlayerProfile(data.profile);
        setGamerTagInput(data.profile.gamerTag);
        if (data.profile.controllerConfigJson) {
          setControllerCfg(data.profile.controllerConfigJson);
        }
      }
      setSaves(data.saves || []);
      setSessions(data.sessions || []);
      setFriends(data.friends || []);
      setFavorites((data.favorites || []).map((f: { gameSlug: string }) => f.gameSlug));
    } catch {}
  }, [authFetch, firebaseUser]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    loadPlayer();
  }, [loadPlayer]);

  // Real WebSocket /ws/gaming client connection
  const currentChannel = useMemo(() => {
    if (activeTab === 'multiplayer' && activeRoom) return `room:${activeRoom.roomCode}`;
    if (activeTab === 'live' && activeStreamKey) return `stream:${activeStreamKey}`;
    return 'global';
  }, [activeRoom, activeStreamKey, activeTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/gaming`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'subscribe',
          channel: currentChannel,
          gamerTag: playerProfile?.gamerTag || dbUser?.displayName || 'GUEST_GAMER',
          userId: dbUser?.id || null,
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const payload = JSON.parse(String(ev.data)) as Record<string, unknown>;
        if (payload.type === 'chat:new' && payload.message) {
          setLiveChat((prev) => [...prev.slice(-79), payload.message as GamingChatItem]);
        } else if (payload.type === 'room:updated' && payload.room) {
          const updated = payload.room as GamingRoomItem;
          setActiveRoom((prev) => (prev && prev.roomCode === updated.roomCode ? updated : prev));
        } else if (payload.type === 'stream:viewers' && payload.streamKey) {
          setStreams((prev) =>
            prev.map((s) =>
              s.streamKey === payload.streamKey
                ? { ...s, viewerCount: Number(payload.viewerCount) || s.viewerCount }
                : s
            )
          );
        } else if (payload.type === 'catalog:updated') {
          loadBootstrap();
        }
      } catch {}
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      ws.close();
    };
  }, [currentChannel, dbUser?.displayName, dbUser?.id, loadBootstrap, playerProfile?.gamerTag]);

  // Load persisted channel chat when switching between lobby/room/stream
  useEffect(() => {
    const [chType, chId] = currentChannel.includes(':')
      ? [currentChannel.split(':')[0], currentChannel.split(':').slice(1).join(':')]
      : ['global', 'lobby'];
    authFetch(
      `/api/gaming/chat?channelType=${encodeURIComponent(chType)}&channelId=${encodeURIComponent(chId)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.messages) setLiveChat(d.messages);
      })
      .catch(() => {});
  }, [authFetch, currentChannel]);

  const activeGame = useMemo(() => {
    return (
      games.find((g) => g.slug === selectedGameSlug) ||
      games.find((g) => Boolean(g.playableEngineKey)) ||
      games[0] ||
      null
    );
  }, [games, selectedGameSlug]);

  const activeViewportItem = useMemo(
    () => (activeGame ? mapToViewportCatalogItem(activeGame) : null),
    [activeGame]
  );

  const handlePlayGame = async (game: GamingCatalogItem) => {
    setSelectedGameSlug(game.slug);
    setPaused(false);
    setHomeMenuOpen(false);
    setSaveStatusText('');
    setActiveTab('player');

    if (firebaseUser) {
      await authFetch('/api/gaming/sessions', {
        method: 'POST',
        body: JSON.stringify({
          gameId: game.id,
          gameSlug: game.slug,
          title: game.title,
          consoleGen: game.consoleGen,
          launchMode: game.compatibilityStatus,
        }),
      }).catch(() => {});
      loadPlayer();
    }
  };

  const handleToggleFavorite = async (game: GamingCatalogItem) => {
    if (!firebaseUser) {
      const next = favorites.includes(game.slug)
        ? favorites.filter((s) => s !== game.slug)
        : [...favorites, game.slug];
      setFavorites(next);
      try {
        localStorage.setItem('genvar_gaming_guest_favs', JSON.stringify(next));
      } catch {}
      return;
    }
    const res = await authFetch('/api/gaming/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({
        gameSlug: game.slug,
        consoleGen: game.consoleGen,
        title: game.title,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setFavorites((prev) =>
        d.favorited ? [...prev, game.slug] : prev.filter((s) => s !== game.slug)
      );
    }
  };

  const handleUpdateControllerConfig = async (
    partial: Partial<PlayStationControllerConfig>
  ) => {
    const next = { ...controllerCfg, ...partial };
    setControllerCfg(next);
    if (!firebaseUser) {
      try {
        localStorage.setItem('genvar_gaming_guest_cfg', JSON.stringify(next));
      } catch {}
      return;
    }
    await authFetch('/api/gaming/player/profile', {
      method: 'PUT',
      body: JSON.stringify({
        gamerTag: gamerTagInput,
        favoriteConsole: selectedConsole,
        controllerConfigJson: next,
      }),
    }).catch(() => {});
  };

  const handleSaveGameSnapshot = async (snapshot: PlayableSnapshotState) => {
    if (!activeGame) return;
    if (!firebaseUser) {
      try {
        localStorage.setItem(
          `genvar_save_${activeGame.slug}`,
          JSON.stringify(snapshot)
        );
        setSaveStatusText(`Tersimpan Lokal (Skor ${snapshot.score})`);
      } catch {}
      return;
    }
    const res = await authFetch('/api/gaming/saves', {
      method: 'POST',
      body: JSON.stringify({
        gameSlug: activeGame.slug,
        slotName: 'Slot 1',
        scoreSnapshot: snapshot.score,
        hpSnapshot: snapshot.hp,
        saveStateJson: snapshot,
      }),
    });
    if (res.ok) {
      setSaveStatusText(`Tersimpan ke Cloud DB (Skor ${snapshot.score})`);
      await loadPlayer();
    }
  };

  const handleLoadGameSnapshot = async () => {
    if (!activeGame) return;
    if (!firebaseUser) {
      try {
        const raw = localStorage.getItem(`genvar_save_${activeGame.slug}`);
        if (!raw) {
          setSaveStatusText('Belum ada Save Lokal untuk game ini.');
          return;
        }
        const parsed = JSON.parse(raw) as PlayableSnapshotState;
        setLoadedSaveState(parsed);
        setLoadToken((t) => t + 1);
        setSaveStatusText(`Dimuat dari Lokal (Skor ${parsed.score})`);
      } catch {}
      return;
    }
    const found = saves.find((s) => s.gameSlug === activeGame.slug);
    if (!found) {
      setSaveStatusText('Belum ada Save Slot 1 untuk game ini.');
      return;
    }
    const st = found.saveStateJson as Record<string, unknown>;
    setLoadedSaveState({
      score: found.scoreSnapshot,
      hp: found.hpSnapshot,
      px: Number(st.px) || 420,
      py: Number(st.py) || 260,
    });
    setLoadToken((t) => t + 1);
    setSaveStatusText(`Dimuat dari Cloud DB (Skor ${found.scoreSnapshot})`);
  };

  const handleSendChatMessage = async (
    channelType: 'global' | 'room' | 'stream',
    channelId: string,
    text: string
  ) => {
    if (!firebaseUser) {
      signInWithGoogle();
      return;
    }
    await authFetch('/api/gaming/chat', {
      method: 'POST',
      body: JSON.stringify({ channelType, channelId, message: text }),
    });
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games.filter((g) => {
      const catOk = selectedCategory === 'all' || g.categorySlug === selectedCategory;
      const qOk =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.consoleGen.toLowerCase().includes(q) ||
        g.developer.toLowerCase().includes(q) ||
        g.gameIdCode.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [games, searchQuery, selectedCategory]);

  const psGamesForGen = useMemo(() => {
    return games.filter((g) => {
      const matchGen =
        g.consoleGen === selectedConsole ||
        g.platformList.toLowerCase().includes(selectedConsole.toLowerCase());
      const q = searchQuery.trim().toLowerCase();
      return (
        matchGen &&
        (!q || g.title.toLowerCase().includes(q) || g.gameIdCode.toLowerCase().includes(q))
      );
    });
  }, [games, searchQuery, selectedConsole]);

  const activePlatformInfo = useMemo(
    () => platforms.find((p) => p.code === selectedConsole),
    [platforms, selectedConsole]
  );

  const hasSavedForActive = Boolean(
    activeGame &&
      (saves.some((s) => s.gameSlug === activeGame.slug) ||
        (typeof window !== 'undefined' &&
          localStorage.getItem(`genvar_save_${activeGame.slug}`)))
  );

  return (
    <div className="space-y-6 text-slate-100">
      {/* Sleek Animated Intro Overlay */}
      {showIntro && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 bg-[#040710]/95 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full rounded-2xl border border-[#0070F3]/60 bg-[#070B16] p-8 text-center space-y-4 shadow-2xl">
            <div className="flex justify-center">
              <DivisionEmblem divisionId="genvar_gaming" size={64} />
            </div>
            <p className="text-xs font-mono-tabular tracking-widest text-[#00B4FF]">
              PT GENVAR WORLD OFFICIAL GAMING PLATFORM
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-white">
              GENVAR GAMING +
            </h2>
            <p className="text-xs text-slate-300 tracking-wide">
              ONE WORLD. ALL GAMES. UNLIMITED ENTERTAINMENT.
            </p>
            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="rounded-xl bg-[#0070F3] px-5 py-2 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
            >
              Masuk ke Arena Gaming
            </button>
          </div>
        </motion.div>
      )}

      {/* Top Module Bar */}
      <div className="rounded-2xl border border-[#0070F3]/40 bg-[#050811] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="p-2 rounded-xl border border-slate-800 bg-[#070B16] text-slate-300 hover:text-white hover:border-[#0070F3] cursor-pointer shrink-0"
              title="Kembali ke PT GENVAR WORLD"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <DivisionEmblem divisionId="genvar_gaming" size={44} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold font-display text-white tracking-tight truncate">
                  GENVAR GAMING
                </h1>
                <span className="font-mono-tabular text-[11px] font-bold text-[#00B4FF]">
                  + PLAYSTATION HUB
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                ONE WORLD. ALL GAMES. UNLIMITED ENTERTAINMENT. · {games.length} Game Terdaftar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070B16] px-3 py-1.5 font-mono-tabular text-slate-300 whitespace-nowrap shrink-0">
              <Wifi className={`w-3.5 h-3.5 ${wsConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
              {wsConnected ? `WS Live (${onlineWsCount} Online)` : 'Menghubungkan WS'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070B16] px-3 py-1.5 font-mono-tabular text-[#00B4FF] whitespace-nowrap shrink-0">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              {playerProfile ? `${playerProfile.gamerTag} · ${playerProfile.rankPoints} PTS` : 'Mode Pengunjung'}
            </span>
            {effectiveAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070F3] px-3.5 py-1.5 font-bold text-white hover:bg-[#0060D5] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                TAMBAH GAME
              </button>
            )}
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
          {[
            { id: 'lobby', label: 'Lobby Utama', icon: Home },
            { id: 'playstation', label: 'PlayStation (PS1–PS6)', icon: Gamepad2 },
            { id: 'player', label: 'Game Player & Controller', icon: Play },
            { id: 'codes', label: 'Game Code Center', icon: Code2 },
            { id: 'live', label: `Live Gaming (${streams.filter((s) => s.isLive).length})`, icon: Radio },
            { id: 'multiplayer', label: 'Multiplayer & Turnamen', icon: Users },
            { id: 'admin', label: effectiveAdmin ? 'Dashboard Admin' : 'Panel Admin', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as GamingTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0070F3] text-white'
                    : 'border border-slate-800 bg-[#070B16] text-slate-300 hover:border-[#0070F3]/60 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: LOBBY UTAMA ==================== */}
      {activeTab === 'lobby' && (
        <div className="space-y-6">
          {/* Hero Showcase Banner */}
          <div className="relative rounded-2xl border border-[#0070F3]/40 bg-[#070B16] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <p className="text-xs font-mono-tabular text-[#00B4FF] tracking-wider">
                  PUSAT HIBURAN DIGITAL RESMI · PT GENVAR WORLD
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-white leading-tight">
                  Mainkan Koleksi Lintas Generasi di Browser, Android, Tablet & PC
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                  Nikmati game 60 FPS langsung di browser dengan DualTouch Virtual Controller, Bluetooth DualSense/Xbox Gamepad, Save/Load Cloud, Live Streaming WebRTC, Multiplayer Room, dan integrasi resmi PS Remote Play & RPCS3.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const playable = games.find((g) => Boolean(g.playableEngineKey));
                    if (playable) handlePlayGame(playable);
                    else setActiveTab('player');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0070F3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  PLAY NOW DI BROWSER
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('playstation')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1221] px-4 py-2.5 text-xs font-bold text-white hover:border-[#0070F3] cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4 text-[#00B4FF]" />
                  Buka PlayStation PS1–PS6
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('multiplayer')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1221] px-4 py-2.5 text-xs font-bold text-white hover:border-[#0070F3] cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#00B4FF]" />
                  Arena Multiplayer
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[220px] bg-[#040710]">
              <img
                src="/src/assets/images/ps_hub_hero_banner_1795058097721.jpg"
                alt="GENVAR GAMING Hero Banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#070B16] via-transparent to-transparent" />
            </div>
          </div>

          {/* Search + PlayStation Quick Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari 58+ game (GTA, Tekken, FIFA, Gran Turismo, Mario...)"
                className="w-full rounded-xl border border-slate-800 bg-[#070B16] pl-10 pr-4 py-2.5 text-xs text-white focus:border-[#0070F3] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
              {(['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6'] as PlayStationConsoleGen[]).map((gen) => (
                <button
                  key={gen}
                  type="button"
                  onClick={() => {
                    setSelectedConsole(gen);
                    setActiveTab('playstation');
                  }}
                  className="rounded-xl border border-slate-800 bg-[#070B16] px-3.5 py-2 text-xs font-extrabold font-mono-tabular text-white hover:border-[#0070F3] hover:text-[#00B4FF] cursor-pointer"
                >
                  {gen}
                </button>
              ))}
            </div>
          </div>

          {/* 8 Category Tabs (A–H) */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#0070F3] text-white'
                  : 'border border-slate-800 bg-[#070B16] text-slate-300 hover:border-[#0070F3]'
              }`}
            >
              Semua ({games.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'bg-[#0070F3] text-white'
                    : 'border border-slate-800 bg-[#070B16] text-slate-300 hover:border-[#0070F3]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Favorites & Play History Strip */}
          {(favorites.length > 0 || sessions.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-2 text-xs">
                <p className="font-bold text-white flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-400" />
                  Game Favorit Anda ({favorites.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {favorites.slice(0, 6).map((slug) => {
                    const g = games.find((x) => x.slug === slug);
                    if (!g) return null;
                    return (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => handlePlayGame(g)}
                        className="rounded-lg border border-slate-800 bg-[#050811] px-2.5 py-1.5 text-slate-200 hover:border-[#0070F3] cursor-pointer"
                      >
                        {g.title}
                      </button>
                    );
                  })}
                  {!favorites.length && (
                    <span className="text-slate-500">Klik ikon hati pada kartu game untuk menyimpan favorit.</span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 space-y-2 text-xs">
                <p className="font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-[#00B4FF]" />
                  Riwayat Permainan Terakhir ({sessions.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {sessions.slice(0, 5).map((s) => (
                    <span
                      key={s.id}
                      className="rounded-lg border border-slate-800 bg-[#050811] px-2.5 py-1.5 text-slate-300"
                    >
                      {s.title} <span className="text-[#00B4FF]">({s.consoleGen})</span>
                    </span>
                  ))}
                  {!sessions.length && (
                    <span className="text-slate-500">Masuk dengan akun Anda untuk mencatat riwayat sesi.</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Game Catalog Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredGames.map((g) => {
              const isFav = favorites.includes(g.slug);
              const isPlayableNow = Boolean(g.playableEngineKey);
              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-800 bg-[#070B16] hover:border-[#0070F3]/70 transition-colors overflow-hidden flex flex-col"
                >
                  <div className="relative h-36 bg-[#040710]">
                    <img
                      src={g.coverUrl || '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg'}
                      alt={g.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#070B16] via-transparent to-transparent" />
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(g)}
                      aria-label={`Favorit ${g.title}`}
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/70 border border-slate-700 text-slate-200 hover:text-rose-400 cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-mono-tabular text-[#00B4FF] truncate">
                        {g.consoleGen} · {g.gameIdCode} · {g.releaseYear}
                      </p>
                      <h3 className="text-sm font-bold font-display text-white line-clamp-1">
                        {g.title}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-2">{g.description}</p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-slate-300 truncate">
                        Status:{' '}
                        <span
                          className={
                            isPlayableNow
                              ? 'text-emerald-400'
                              : g.compatibilityStatus === 'upcoming_not_available'
                              ? 'text-amber-400'
                              : 'text-sky-300'
                          }
                        >
                          {isPlayableNow
                            ? 'Playable di Browser (60 FPS)'
                            : g.compatibilityStatus === 'user_file_required'
                            ? 'File Disk Pengguna / Emulator'
                            : g.compatibilityStatus === 'remote_play_required'
                            ? 'PS Remote Play Resmi'
                            : g.compatibilityStatus === 'upcoming_not_available'
                            ? 'Belum Dirilis Resmi'
                            : 'Tautan Resmi / Panduan'}
                        </span>
                      </p>

                      {g.compatibilityStatus === 'upcoming_not_available' ? (
                        <button
                          type="button"
                          onClick={() => handlePlayGame(g)}
                          className="w-full rounded-xl border border-amber-600/60 bg-amber-950/40 px-3 py-2 text-xs font-bold text-amber-200 cursor-pointer"
                        >
                          Lihat Info Resmi PS6
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePlayGame(g)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0070F3] px-3 py-2 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          {isPlayableNow ? 'PLAY NOW' : 'BUKA PLAYER / PANDUAN'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PLAYSTATION CENTER (PS1–PS6) ==================== */}
      {activeTab === 'playstation' && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {(['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6'] as PlayStationConsoleGen[]).map((gen) => (
              <button
                key={gen}
                type="button"
                onClick={() => setSelectedConsole(gen)}
                className={`rounded-2xl border p-3.5 text-center transition-all cursor-pointer ${
                  selectedConsole === gen
                    ? 'border-[#00B4FF] bg-[#0070F3]/20 text-white'
                    : 'border-slate-800 bg-[#070B16] text-slate-300 hover:border-[#0070F3]/60'
                }`}
              >
                <p className="text-base font-extrabold font-display">{gen}</p>
                <p className="text-[10px] font-mono-tabular text-[#00B4FF]">
                  {gen === 'PS6' ? 'Upcoming' : 'Hub Resmi'}
                </p>
              </button>
            ))}
          </div>

          {activePlatformInfo && (
            <div className="rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono-tabular text-[#00B4FF]">
                    {activePlatformInfo.code} · {activePlatformInfo.generationLabel}
                  </p>
                  <h2 className="text-xl font-extrabold font-display text-white">
                    {activePlatformInfo.name}
                  </h2>
                  <p className="text-xs text-slate-300">{activePlatformInfo.emulatorEngine}</p>
                </div>
                {activePlatformInfo.officialUrl && (
                  <a
                    href={activePlatformInfo.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0070F3] px-4 py-2 text-xs font-bold text-white hover:bg-[#0060D5]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Dokumentasi & Klien Resmi
                  </a>
                )}
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#050811] p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{activePlatformInfo.legalGuidance}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {psGamesForGen.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-800 bg-[#070B16] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex gap-3">
                  <img
                    src={g.coverUrl || '/src/assets/images/ps_hub_game_icon_1795058099049.jpg'}
                    alt={g.title}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-800"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono-tabular text-[#00B4FF]">
                      {g.consoleGen} · {g.gameIdCode}
                    </p>
                    <h3 className="text-sm font-bold text-white truncate">{g.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{g.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handlePlayGame(g)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0070F3] px-3 py-2 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  {g.compatibilityStatus === 'upcoming_not_available'
                    ? 'Lihat Keterangan Resmi PS6'
                    : g.playableEngineKey
                    ? 'PLAY NOW'
                    : 'Buka Mode Peluncuran'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: GAME PLAYER & VIRTUAL CONTROLLER ==================== */}
      {activeTab === 'player' && activeViewportItem && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={activeGame?.slug || ''}
                onChange={(e) => {
                  const chosen = games.find((g) => g.slug === e.target.value);
                  if (chosen) handlePlayGame(chosen);
                }}
                className="rounded-xl border border-slate-700 bg-[#070B16] px-3 py-2 text-xs font-semibold text-white"
              >
                {games.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    [{g.consoleGen}] {g.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setTouchVisible((v) => !v)}
                className="rounded-xl border border-slate-700 bg-[#070B16] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-[#0070F3] cursor-pointer"
              >
                {touchVisible ? 'Sembunyikan Virtual Stick' : 'Tampilkan Virtual Stick'}
              </button>
              <button
                type="button"
                onClick={() => setShowControllerSettings((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070B16] px-3 py-2 text-xs font-semibold text-[#00B4FF] hover:border-[#0070F3] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Pengaturan Kontrol & Profil
              </button>
            </div>
          </div>

          {showControllerSettings && (
            <div className="rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <label className="space-y-1">
                <span className="text-slate-300 font-semibold">Gamer Tag Profil</span>
                <div className="flex gap-1.5">
                  <input
                    value={gamerTagInput}
                    onChange={(e) => setGamerTagInput(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#050811] px-2.5 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateControllerConfig({})}
                    className="rounded-lg bg-[#0070F3] px-2.5 py-1.5 font-bold text-white cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                  </button>
                </div>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-semibold">
                  Ukuran Tombol ({controllerCfg.buttonScale}%)
                </span>
                <input
                  type="range"
                  min={75}
                  max={135}
                  value={controllerCfg.buttonScale}
                  onChange={(e) =>
                    handleUpdateControllerConfig({ buttonScale: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-semibold">
                  Transparansi ({controllerCfg.opacity}%)
                </span>
                <input
                  type="range"
                  min={35}
                  max={100}
                  value={controllerCfg.opacity}
                  onChange={(e) =>
                    handleUpdateControllerConfig({ opacity: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </label>

              <div className="space-y-1">
                <span className="text-slate-300 font-semibold">Posisi & Getaran</span>
                <div className="flex items-center gap-2">
                  <select
                    value={controllerCfg.layoutMode}
                    onChange={(e) =>
                      handleUpdateControllerConfig({
                        layoutMode: e.target.value as PlayStationControllerConfig['layoutMode'],
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-[#050811] px-2 py-1.5 text-white"
                  >
                    <option value="compact">Rapat</option>
                    <option value="standard">Standar</option>
                    <option value="wide">Lebar</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={controllerCfg.vibrationEnabled}
                      onChange={(e) =>
                        handleUpdateControllerConfig({ vibrationEnabled: e.target.checked })
                      }
                    />
                    Getar
                  </label>
                </div>
              </div>
            </div>
          )}

          <PlayStationGameViewport
            game={activeViewportItem}
            inputRef={inputRef}
            config={controllerCfg}
            onUpdateConfig={handleUpdateControllerConfig}
            paused={paused}
            onTogglePause={() => setPaused((p) => !p)}
            homeMenuOpen={homeMenuOpen}
            onCloseHomeMenu={() => setHomeMenuOpen(false)}
            onSaveGame={handleSaveGameSnapshot}
            onLoadGame={handleLoadGameSnapshot}
            loadedSaveState={loadedSaveState}
            loadToken={loadToken}
            hasSavedSlot={hasSavedForActive}
            saveStatusText={saveStatusText}
            onScoreTick={(score) => {
              if (activeRoom && firebaseUser) {
                authFetch(`/api/gaming/rooms/${activeRoom.roomCode}/score`, {
                  method: 'POST',
                  body: JSON.stringify({ score }),
                }).catch(() => {});
              }
            }}
            onExitGame={() => setActiveTab('lobby')}
          />

          {touchVisible && (
            <VirtualPsController
              config={controllerCfg}
              onInputChange={(next) => {
                inputRef.current = next;
              }}
              onStartPress={() => setPaused((p) => !p)}
              onHomePress={() => setHomeMenuOpen((h) => !h)}
              compactMode={controllerCfg.layoutMode === 'compact'}
            />
          )}
        </div>
      )}

      {/* ==================== TAB 4, 5, 6: COMMUNITY HUBS ==================== */}
      {(activeTab === 'codes' || activeTab === 'live' || activeTab === 'multiplayer') && (
        <GamingCommunityHub
          mode={activeTab}
          authFetch={authFetch}
          isAuthenticated={Boolean(firebaseUser)}
          isAdmin={effectiveAdmin}
          currentUserId={dbUser?.id || null}
          gamerTag={playerProfile?.gamerTag || dbUser?.displayName || 'GUEST_PLAYER'}
          onRequireLogin={signInWithGoogle}
          games={games}
          categories={categories}
          codes={codes}
          streams={streams}
          rooms={rooms}
          tournaments={tournaments}
          leaderboard={leaderboard}
          friends={friends}
          liveChat={liveChat}
          activeRoom={activeRoom}
          setActiveRoom={setActiveRoom}
          activeStreamKey={activeStreamKey}
          setActiveStreamKey={setActiveStreamKey}
          onSendChat={handleSendChatMessage}
          onRefreshBootstrap={loadBootstrap}
          onRefreshPlayer={loadPlayer}
          onLaunchGameInRoom={(slug) => {
            const g = games.find((x) => x.slug === slug);
            if (g) handlePlayGame(g);
          }}
        />
      )}

      {/* ==================== TAB 7: ADMIN DASHBOARD & + TAMBAH GAME ==================== */}
      {activeTab === 'admin' && (
        <GamingAdminPanel
          authFetch={authFetch}
          isAdmin={effectiveAdmin}
          categories={categories}
          onRefreshBootstrap={loadBootstrap}
        />
      )}

      {/* Legal Footer Verification */}
      <div className="rounded-xl border border-slate-800/80 bg-[#050811] px-4 py-3 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          PT GENVAR WORLD · GENVAR GAMING mematuhi hak cipta resmi (tanpa ROM/BIOS bajakan atau eksploitasi keamanan).
        </span>
        <span className="font-mono-tabular text-[#00B4FF]">
          PS1 · PS2 · PS3 · PS4 · PS5 · PS6 · PC · ANDROID · CLOUD
        </span>
      </div>
    </div>
  );
};
