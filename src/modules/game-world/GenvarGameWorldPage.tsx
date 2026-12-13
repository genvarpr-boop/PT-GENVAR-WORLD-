import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  Bot,
  Compass,
  Crown,
  FileArchive,
  FolderKanban,
  Gamepad2,
  Grid3X3,
  Home,
  Library,
  Play,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Tv,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import { Mascot3DStage } from '../../components/Mascot3DStage.tsx';
import { GenvarGaming } from '../GenvarGaming.tsx';
import { GameWorldPlayerModal } from './GameWorldPlayerModal.tsx';
import { GameWorldStudioAndAi } from './GameWorldStudioAndAi.tsx';
import { GameWorldCommerceAndCommunity } from './GameWorldCommerceAndCommunity.tsx';
import type {
  GameAchievementItem,
  GameAssetItem,
  GameBuildItem,
  GameCategoryItem,
  GameCreatorProfileItem,
  GameCreatorRevenueItem,
  GameFavoriteItem,
  GameImportItem,
  GameLibraryItem,
  GameModerationLogItem,
  GameOrderItem,
  GamePayoutItem,
  GameProgressItem,
  GameProjectItem,
  GamePublicationItem,
  GameReportItem,
  GamingCatalogItem,
  GamingChatItem,
  GamingRoomItem,
  GamingTournamentItem,
  GamingUserItem,
  ModuleId,
} from '../../types/ecosystem.ts';

type GameWorldTabId =
  | 'home'
  | 'discover'
  | 'categories'
  | 'ai_generator'
  | 'manual_studio'
  | 'import_game'
  | 'my_projects'
  | 'library'
  | 'marketplace'
  | 'creator_center'
  | 'community'
  | 'tournament'
  | 'admin'
  | 'settings';

interface GenvarGameWorldPageProps {
  initialGameSlug?: string;
  onBackHome: () => void;
  onNavigateEcosystem?: (module: ModuleId) => void;
}

const NAV_TABS: Array<{
  id: GameWorldTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'HOME', icon: Home },
  { id: 'discover', label: 'DISCOVER GAMES', icon: Compass },
  { id: 'categories', label: 'GAME CATEGORIES', icon: Grid3X3 },
  { id: 'ai_generator', label: 'AI GAME GENERATOR', icon: Bot },
  { id: 'manual_studio', label: 'MANUAL GAME STUDIO', icon: Wrench },
  { id: 'import_game', label: 'IMPORT GAME', icon: FileArchive },
  { id: 'my_projects', label: 'MY PROJECTS', icon: FolderKanban },
  { id: 'library', label: 'GAME LIBRARY', icon: Library },
  { id: 'marketplace', label: 'GAME MARKETPLACE', icon: ShoppingBag },
  { id: 'creator_center', label: 'CREATOR CENTER', icon: Award },
  { id: 'community', label: 'GAMER COMMUNITY', icon: Users },
  { id: 'tournament', label: 'TOURNAMENT', icon: Trophy },
  { id: 'admin', label: 'GAME ADMIN', icon: Crown },
  { id: 'settings', label: 'SETTINGS', icon: Settings },
];

export const GenvarGameWorldPage: React.FC<GenvarGameWorldPageProps> = ({
  initialGameSlug,
  onBackHome,
}) => {
  const { dbUser, signInWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<GameWorldTabId>('home');
  const [showLegacyPlaystationHub, setShowLegacyPlaystationHub] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [showIntroPulse, setShowIntroPulse] = useState(true);

  // Bootstrap Data
  const [categories, setCategories] = useState<GameCategoryItem[]>([]);
  const [games, setGames] = useState<GamingCatalogItem[]>([]);
  const [assets, setAssets] = useState<GameAssetItem[]>([]);
  const [projects, setProjects] = useState<GameProjectItem[]>([]);
  const [imports, setImports] = useState<GameImportItem[]>([]);
  const [builds, setBuilds] = useState<GameBuildItem[]>([]);
  const [library, setLibrary] = useState<GameLibraryItem[]>([]);
  const [favorites, setFavorites] = useState<GameFavoriteItem[]>([]);
  const [progress, setProgress] = useState<GameProgressItem[]>([]);
  const [achievements, setAchievements] = useState<GameAchievementItem[]>([]);
  const [orders, setOrders] = useState<GameOrderItem[]>([]);
  const [creatorProfile, setCreatorProfile] = useState<GameCreatorProfileItem | null>(null);
  const [creatorRevenue, setCreatorRevenue] = useState<GameCreatorRevenueItem | null>(null);
  const [payouts, setPayouts] = useState<GamePayoutItem[]>([]);
  const [rooms, setRooms] = useState<GamingRoomItem[]>([]);
  const [tournaments, setTournaments] = useState<GamingTournamentItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<GamingUserItem[]>([]);
  const [chatRows, setChatRows] = useState<GamingChatItem[]>([]);
  const [fxToIdr, setFxToIdr] = useState<Record<string, number>>({ IDR: 1, USD: 15850 });
  const [aiConfigured, setAiConfigured] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminData, setAdminData] = useState<{
    publications?: GamePublicationItem[];
    reports?: GameReportItem[];
    payouts?: GamePayoutItem[];
    moderationLogs?: GameModerationLogItem[];
    creators?: GameCreatorProfileItem[];
  } | null>(null);

  // Active Player Modal
  const [activePlayerGame, setActivePlayerGame] = useState<GamingCatalogItem | null>(null);

  // Discover Multi-Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState('ALL');
  const [filterPlatform, setFilterPlatform] = useState('ALL');
  const [filterPrice, setFilterPrice] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');
  const [filterType, setFilterType] = useState<'ALL' | 'ORIGINAL' | 'CREATOR'>('ALL');
  const [sortBy, setSortBy] = useState<'featured' | 'rating' | 'popular' | 'newest'>('featured');

  const playClickTone = () => {
    if (!sfxEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 660;
      g.gain.setValueAtTime(0.04, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.08);
    } catch {
      // Audio optional
    }
  };

  const fetchBootstrap = async () => {
    try {
      const data = await megaApiFetch<{
        categories: GameCategoryItem[];
        games: GamingCatalogItem[];
        assets: GameAssetItem[];
        projects: GameProjectItem[];
        imports: GameImportItem[];
        builds: GameBuildItem[];
        library: GameLibraryItem[];
        favorites: GameFavoriteItem[];
        progress: GameProgressItem[];
        achievements: GameAchievementItem[];
        orders: GameOrderItem[];
        creatorProfile: GameCreatorProfileItem | null;
        creatorRevenue: GameCreatorRevenueItem | null;
        payouts: GamePayoutItem[];
        rooms: GamingRoomItem[];
        tournaments: GamingTournamentItem[];
        leaderboard: GamingUserItem[];
        chat: GamingChatItem[];
        fxToIdr: Record<string, number>;
        aiStatus?: { configured: boolean };
        isAdmin: boolean;
        adminData: {
          publications?: GamePublicationItem[];
          reports?: GameReportItem[];
          payouts?: GamePayoutItem[];
          moderationLogs?: GameModerationLogItem[];
          creators?: GameCreatorProfileItem[];
        } | null;
      }>('/api/game-world/bootstrap');

      setCategories(data.categories || []);
      setGames(data.games || []);
      setAssets(data.assets || []);
      setProjects(data.projects || []);
      setImports(data.imports || []);
      setBuilds(data.builds || []);
      setLibrary(data.library || []);
      setFavorites(data.favorites || []);
      setProgress(data.progress || []);
      setAchievements(data.achievements || []);
      setOrders(data.orders || []);
      setCreatorProfile(data.creatorProfile || null);
      setCreatorRevenue(data.creatorRevenue || null);
      setPayouts(data.payouts || []);
      setRooms(data.rooms || []);
      setTournaments(data.tournaments || []);
      setLeaderboard(data.leaderboard || []);
      setChatRows(data.chat || []);
      if (data.fxToIdr) setFxToIdr(data.fxToIdr);
      setAiConfigured(Boolean(data.aiStatus?.configured));
      setIsAdmin(Boolean(data.isAdmin));
      setAdminData(data.adminData || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrap();
    const t = window.setTimeout(() => setShowIntroPulse(false), 1800);
    return () => window.clearTimeout(t);
  }, [dbUser?.id]);

  useEffect(() => {
    if (!initialGameSlug) return;
    megaApiFetch<{ game: GamingCatalogItem }>(
      `/api/game-world/public/${encodeURIComponent(initialGameSlug)}`
    )
      .then((res) => {
        if (res.game) setActivePlayerGame(res.game);
      })
      .catch(() => {});
  }, [initialGameSlug]);

  const openPermanentGameSlug = (slug: string) => {
    const matched = games.find((g) => g.slug === slug);
    if (matched) {
      setActivePlayerGame(matched);
      return;
    }
    megaApiFetch<{ game: GamingCatalogItem }>(`/api/game-world/public/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (res.game) setActivePlayerGame(res.game);
      })
      .catch(() => {});
  };

  const filteredGames = useMemo(() => {
    let list = [...games];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.developer.toLowerCase().includes(q) ||
          g.categorySlug.toLowerCase().includes(q)
      );
    }
    if (filterCat !== 'ALL') {
      list = list.filter((g) => g.categorySlug === filterCat);
    }
    if (filterPlatform !== 'ALL') {
      list = list.filter((g) =>
        (g.platformList || g.consoleGen || '').toLowerCase().includes(filterPlatform.toLowerCase())
      );
    }
    if (filterPrice === 'FREE') list = list.filter((g) => g.isFree !== false);
    if (filterPrice === 'PAID') list = list.filter((g) => g.isFree === false);
    if (filterType === 'ORIGINAL') list = list.filter((g) => g.isGenvarOriginal);
    if (filterType === 'CREATOR') list = list.filter((g) => g.isCreatorGame);

    if (sortBy === 'rating') list.sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
    if (sortBy === 'popular') list.sort((a, b) => (b.playCount || 0) - (a.playCount || 0));
    if (sortBy === 'newest') list.sort((a, b) => b.id - a.id);

    return list;
  }, [games, searchQuery, filterCat, filterPlatform, filterPrice, filterType, sortBy]);

  const genvarOriginalGames = useMemo(() => games.filter((g) => g.isGenvarOriginal), [games]);
  const featuredGames = useMemo(() => games.filter((g) => g.isFeatured || g.isEditorsChoice), [games]);
  const trendingGames = useMemo(() => games.filter((g) => g.isTrending || (g.playCount || 0) > 0), [games]);
  const creatorGames = useMemo(() => games.filter((g) => g.isCreatorGame), [games]);
  const continueGames = useMemo(() => {
    const progIds = new Set(progress.map((p) => p.gameId));
    const libIds = new Set(library.map((l) => l.gameId));
    return games.filter((g) => progIds.has(g.id) || libIds.has(g.id));
  }, [games, progress, library]);

  if (showLegacyPlaystationHub) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-blue-500/40 bg-[#0B1A33] px-4 py-3 flex items-center justify-between">
          <p className="text-xs font-bold text-white">
            Mode Hub Konsol PlayStation PS1–PS6 & Virtual Controller
          </p>
          <button
            onClick={() => setShowLegacyPlaystationHub(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke GENVAR GAME WORLD
          </button>
        </div>
        <GenvarGaming onBackHome={onBackHome} />
      </div>
    );
  }

  const renderGameCard = (g: GamingCatalogItem) => {
    const saved = progress.find((p) => p.gameId === g.id);
    return (
      <motion.div
        key={g.id}
        whileHover={{ y: -3 }}
        className="rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-emerald-500/60 transition-all overflow-hidden flex flex-col justify-between shadow-lg"
      >
        <div className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                g.isGenvarOriginal
                  ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {g.isGenvarOriginal ? 'GENVAR ORIGINAL' : g.consoleGen || 'HTML5'}
            </span>
            <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
              <Star className="w-3 h-3 fill-amber-400" /> {g.ratingAvg ?? 4.9}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-white line-clamp-1">{g.title}</h3>
            <p className="text-[11px] text-emerald-400 font-semibold">{g.categorySlug.toUpperCase()} • {g.developer}</p>
          </div>
          <p className="text-xs text-slate-400 line-clamp-2">{g.description}</p>
          {saved && (
            <div className="text-[10px] font-bold text-blue-300 bg-blue-950/60 border border-blue-500/30 rounded-lg px-2 py-1">
              Progres Tersimpan: Level {saved.levelNumber} • Skor {saved.score}
            </div>
          )}
        </div>
        <div className="px-4 py-3 bg-[#061021] border-t border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-white">
            {g.isFree === false && (g.priceIdr || 0) > 0
              ? `Rp ${(g.priceIdr || 0).toLocaleString('id-ID')}`
              : 'GRATIS'}
          </span>
          <button
            onClick={() => {
              playClickTone();
              setActivePlayerGame(g);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 hover:opacity-95 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" /> Mainkan
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 3D HERO HEADER — ROYAL BLUE, EMERALD GREEN, DARK NAVY, SILVER */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-2xl border border-blue-500/40 bg-gradient-to-br from-[#061021] via-[#0B1A33] to-[#062426] p-5 sm:p-7 overflow-hidden shadow-2xl"
      >
        {showIntroPulse && (
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 via-emerald-500/20 to-transparent animate-pulse pointer-events-none" />
        )}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Dashboard Utama
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-blue-600/25 border border-blue-400/50 text-[10px] font-extrabold text-blue-200 tracking-wider">
                MODULE 72 • PT GENVAR WORLD | POWERED BY GENVAR AI
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-500 flex items-center justify-center shadow-lg border border-white/20 shrink-0">
                <Gamepad2 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
                  GENVAR GAME WORLD
                </h1>
                <p className="text-xs sm:text-sm font-bold text-emerald-400 tracking-wide">
                  GLOBAL GAMING UNIVERSE • CREATE YOUR GAME. PLAY YOUR WORLD. SHARE YOUR UNIVERSE.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setSfxEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#061021]/90 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {sfxEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
              SFX {sfxEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setShowLegacyPlaystationHub(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/50 bg-blue-950/70 px-3.5 py-2 text-xs font-bold text-blue-200 hover:bg-blue-900 cursor-pointer"
            >
              <Tv className="w-4 h-4" /> PlayStation PS1–PS6 Hub
            </button>
            <button
              onClick={() => {
                playClickTone();
                setActiveTab('ai_generator');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-lg cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Buat Game AI
            </button>
          </div>
        </div>
      </motion.div>

      {/* 14 NAVIGATION TABS (RESPONSIVE ANDROID / IPHONE / TABLET / DESKTOP) */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-2.5 overflow-x-auto">
        <div className="flex flex-wrap gap-1.5">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playClickTone();
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-extrabold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-md'
                    : 'bg-[#061021] text-slate-300 border border-slate-800 hover:border-blue-500/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-12 text-center text-sm text-slate-300">
          Memuat GENVAR GAME WORLD...
        </div>
      ) : (
        <>
          {/* TAB 1: HOME */}
          {activeTab === 'home' && (
            <div className="space-y-8">
              {/* Robot Mascots + Featured Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7 rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-[#0B1A33] to-[#061F24] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <span className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider">
                      GAME UNGGULAN PERTAMA PT GENVAR WORLD
                    </span>
                    <h2 className="text-2xl font-extrabold text-white">GENVAR RACING WORLD</h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Game balap resmi pertama dari seri 10 GENVAR Original Games. Langsung mainkan di browser HP Android, iPhone, Tablet, maupun PC dengan kontrol responsif & penyimpanan progres cloud.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => openPermanentGameSlug('genvar-racing-world')}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" /> Mainkan GENVAR RACING WORLD
                    </button>
                    <button
                      onClick={() => setActiveTab('manual_studio')}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#061021] px-4 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      <Wrench className="w-4 h-4 text-blue-400" /> Buka Manual Studio
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-5">
                  <Mascot3DStage />
                </div>
              </div>

              {continueGames.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-base font-extrabold text-white">Continue Playing & Recently Played</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {continueGames.slice(0, 4).map(renderGameCard)}
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      10 GENVAR Original Games (Resmi PT GENVAR WORLD)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Seluruh game orisinal PT GENVAR WORLD tersedia gratis & dapat dimainkan langsung.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('discover')}
                    className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                  >
                    Lihat Semua ({games.length}) →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {genvarOriginalGames.map(renderGameCard)}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-base font-extrabold text-white">
                  Featured, Trending & Editor&apos;s Choice
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {(featuredGames.length ? featuredGames : trendingGames).slice(0, 8).map(renderGameCard)}
                </div>
              </section>

              {creatorGames.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-base font-extrabold text-white">Creator Games & New Releases</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {creatorGames.slice(0, 8).map(renderGameCard)}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: DISCOVER GAMES */}
          {activeTab === 'discover' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
                <div className="lg:col-span-2 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama game, developer, deskripsi..."
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 pl-9 pr-3 py-2 text-white"
                  />
                </div>
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="ALL">Semua Kategori ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={filterPlatform}
                  onChange={(e) => setFilterPlatform(e.target.value)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="ALL">Semua Platform</option>
                  <option value="Web">Web / Browser</option>
                  <option value="Android">Android</option>
                  <option value="iOS">iOS</option>
                  <option value="Desktop">Desktop / PC</option>
                  <option value="PS">PlayStation</option>
                </select>
                <select
                  value={filterPrice}
                  onChange={(e) => setFilterPrice(e.target.value as typeof filterPrice)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="ALL">Semua Harga</option>
                  <option value="FREE">Gratis</option>
                  <option value="PAID">Berbayar</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="featured">Urutkan: Unggulan</option>
                  <option value="rating">Rating Tertinggi</option>
                  <option value="popular">Paling Banyak Dimainkan</option>
                  <option value="newest">Terbaru</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                {(['ALL', 'ORIGINAL', 'CREATOR'] as const).map((tp) => (
                  <button
                    key={tp}
                    onClick={() => setFilterType(tp)}
                    className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                      filterType === tp ? 'bg-blue-600 text-white' : 'bg-[#0B1A33] text-slate-300 border border-slate-800'
                    }`}
                  >
                    {tp === 'ALL' ? 'Semua Karya' : tp === 'ORIGINAL' ? 'GENVAR Original' : 'Game Kreator'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredGames.map(renderGameCard)}
              </div>
            </div>
          )}

          {/* TAB 3: 26 CATEGORIES A-Z + CUSTOM */}
          {activeTab === 'categories' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  26 Kategori Game Dunia (A–Z) & Kategori Khusus
                </h2>
                <p className="text-xs text-slate-400">
                  Klik kategori untuk menelusuri game yang tersedia di katalog.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {categories.map((c) => {
                  const matchedCount = games.filter((g) => g.categorySlug === c.slug).length;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setFilterCat(c.slug);
                        setActiveTab('discover');
                      }}
                      className="text-left rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-emerald-500/60 p-4 space-y-1.5 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-white">{c.name}</h3>
                        <span className="text-[11px] font-bold text-emerald-400">
                          {matchedCount > 0 ? `${matchedCount} game` : 'Jelajahi'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{c.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4, 5, 6: AI GENERATOR, MANUAL STUDIO, IMPORT GAME */}
          {(activeTab === 'ai_generator' || activeTab === 'manual_studio' || activeTab === 'import_game') && (
            <GameWorldStudioAndAi
              section={activeTab}
              projects={projects}
              imports={imports}
              builds={builds}
              categories={categories}
              aiConfigured={aiConfigured}
              isSignedIn={Boolean(dbUser)}
              onRefreshBootstrap={fetchBootstrap}
              onRequireSignIn={() => signInWithGoogle()}
              onOpenPermanentSlug={openPermanentGameSlug}
            />
          )}

          {/* TAB 7: MY PROJECTS */}
          {activeTab === 'my_projects' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-white">Proyek & Paket Game Saya</h2>
                <button
                  onClick={() => setActiveTab('manual_studio')}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  + Buka Studio Proyek
                </button>
              </div>
              {!dbUser ? (
                <p className="text-xs text-slate-400">Silakan login untuk mengelola proyek pribadi Anda.</p>
              ) : projects.length === 0 && imports.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada proyek atau file impor. Gunakan AI Game Generator, Manual Studio, atau Import Game.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {projects.map((p) => (
                    <div key={p.id} className="rounded-xl bg-[#061021] border border-slate-800 p-4 flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-white text-sm">{p.title}</strong>
                        <p className="text-slate-400">{p.genre} • Mode: {p.creationMode.toUpperCase()} • {p.status}</p>
                      </div>
                      <button
                        onClick={() => setActiveTab('manual_studio')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        Edit / Uji
                      </button>
                    </div>
                  ))}
                  {imports.map((imp) => (
                    <div key={imp.id} className="rounded-xl bg-[#061021] border border-slate-800 p-4 flex items-center justify-between gap-2">
                      <div>
                        <strong className="text-white text-sm">{imp.title}</strong>
                        <p className="text-slate-400">Impor: {imp.originalFilename} • Scan: {imp.securityScanStatus}</p>
                      </div>
                      <button
                        onClick={() => setActiveTab('import_game')}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        Buka Sandbox
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 8: GAME LIBRARY */}
          {activeTab === 'library' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-white">Game Library & Progres Tersimpan</h2>
              {!dbUser ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 text-xs text-slate-300 space-y-3">
                  <p>Login akun PT GENVAR WORLD untuk menyinkronkan Library, Favorit, dan Save Progres lintas perangkat.</p>
                  <button
                    onClick={() => signInWithGoogle()}
                    className="rounded-xl bg-blue-600 px-4 py-2 font-bold text-white cursor-pointer"
                  >
                    Login Sekarang
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {games
                    .filter(
                      (g) =>
                        library.some((l) => l.gameId === g.id) ||
                        favorites.some((f) => f.gameId === g.id) ||
                        progress.some((p) => p.gameId === g.id)
                    )
                    .map(renderGameCard)}
                </div>
              )}
            </div>
          )}

          {/* TAB 9, 10, 11, 12, 13: MARKETPLACE, CREATOR, COMMUNITY, TOURNAMENT, ADMIN */}
          {(activeTab === 'marketplace' ||
            activeTab === 'creator_center' ||
            activeTab === 'community' ||
            activeTab === 'tournament' ||
            activeTab === 'admin') && (
            <GameWorldCommerceAndCommunity
              section={activeTab}
              games={games}
              assets={assets}
              categories={categories}
              orders={orders}
              achievements={achievements}
              creatorProfile={creatorProfile}
              creatorRevenue={creatorRevenue}
              payouts={payouts}
              rooms={rooms}
              tournaments={tournaments}
              leaderboard={leaderboard}
              chatRows={chatRows}
              fxToIdr={fxToIdr}
              isAdmin={isAdmin}
              isSignedIn={Boolean(dbUser)}
              adminData={adminData}
              onRefreshBootstrap={fetchBootstrap}
              onRequireSignIn={() => signInWithGoogle()}
              onPlayGame={(g) => setActivePlayerGame(g)}
            />
          )}

          {/* TAB 14: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4 text-xs">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" /> Pengaturan GENVAR GAME WORLD
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#061021] border border-slate-800 p-4 space-y-2">
                  <p className="font-bold text-white">Efek Suara Navigasi (Web Audio)</p>
                  <button
                    onClick={() => setSfxEnabled((s) => !s)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    {sfxEnabled ? 'Nonaktifkan Efek Suara UI' : 'Aktifkan Efek Suara UI'}
                  </button>
                </div>
                <div className="rounded-xl bg-[#061021] border border-slate-800 p-4 space-y-2">
                  <p className="font-bold text-white">Hub PlayStation PS1–PS6 & Virtual Controller</p>
                  <button
                    onClick={() => setShowLegacyPlaystationHub(true)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    Buka Hub PlayStation & Virtual Controller
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {activePlayerGame && (
        <GameWorldPlayerModal
          game={activePlayerGame}
          savedProgress={progress.find((p) => p.gameId === activePlayerGame.id) || null}
          isFavorite={favorites.some((f) => f.gameId === activePlayerGame.id)}
          isSignedIn={Boolean(dbUser)}
          onClose={() => setActivePlayerGame(null)}
          onRefreshBootstrap={fetchBootstrap}
          onOpenLegacyPlaystation={() => setShowLegacyPlaystationHub(true)}
        />
      )}
    </div>
  );
};
