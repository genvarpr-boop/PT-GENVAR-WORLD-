import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Eye,
  Film,
  Flame,
  Heart,
  HelpCircle,
  Lock,
  Play,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { megaApiFetch, formatIdr } from '../components/mega/mega-types.ts';
import { playInteractiveSfx } from '../components/AudioMotionEngine.tsx';
import { EntertainmentVideoPlayer } from '../components/entertainment/EntertainmentVideoPlayer.tsx';
import { EntertainmentAdminModal } from '../components/entertainment/EntertainmentAdminModal.tsx';
import {
  listOfflineMedia,
  removeOfflineMedia,
  saveOfflineMedia,
  type OfflineEntertainmentEntry,
} from '../components/entertainment/EntertainmentOfflineStore.ts';
import type {
  EntertainmentCategoryItem,
  EntertainmentDramaItem,
  EntertainmentEpisodeItem,
  EntertainmentFavoriteItem,
  EntertainmentGenreItem,
  EntertainmentLiveChannelItem,
  EntertainmentMovieItem,
  EntertainmentReviewItem,
  EntertainmentSeasonItem,
  EntertainmentSubtitleItem,
  EntertainmentWatchHistoryItem,
  ModuleId,
} from '../types/ecosystem.ts';

interface GenvarDramaMovieCenterProps {
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}

type CenterViewTab = 'home' | 'drama' | 'movie' | 'live' | 'mylist' | 'packages' | 'help' | 'search';
type TrendsMode = 'popular' | 'premium' | 'recent' | 'top_rated' | 'for_you';
type ShowcaseMode = 'movies' | 'series' | 'original' | 'live_tv' | 'search';
type SortMode = 'latest' | 'year' | 'az' | 'rating';

interface RecommendationsPayload {
  popularDramas: EntertainmentDramaItem[];
  latestMovies: EntertainmentMovieItem[];
  mostWatched: Array<(EntertainmentDramaItem | EntertainmentMovieItem) & { contentType: 'drama' | 'movie' }>;
  topRated: Array<(EntertainmentDramaItem | EntertainmentMovieItem) & { contentType: 'drama' | 'movie' }>;
  romancePicks: EntertainmentDramaItem[];
  weeklyPicks: EntertainmentMovieItem[];
  forYou: Array<(EntertainmentDramaItem | EntertainmentMovieItem) & { contentType: 'drama' | 'movie' }>;
}

interface ActivePlaybackPayload {
  kind: 'movie' | 'episode' | 'live';
  id: number;
  dramaId?: number;
  seasonId?: number;
  episodeNumber?: number;
  title: string;
  posterUrl: string;
  videoUrl: string;
  hlsUrl: string;
  dashUrl: string;
  qualityUrls: Record<string, string>;
  audioLanguages: string[];
  allowOfflineDownload: boolean;
  isDemo: boolean;
  isLive?: boolean;
  licenseOwner: string;
  introEndSec: number;
  subtitles: EntertainmentSubtitleItem[];
}

export const GenvarDramaMovieCenter: React.FC<GenvarDramaMovieCenterProps> = ({
  onBackHome,
}) => {
  const { firebaseUser, signInWithGoogle, isOwner, isAdmin } = useAuth();

  // Intro & Audio UX
  const [show3DLoader, setShow3DLoader] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(false);

  // Core Bootstrap State
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<EntertainmentCategoryItem[]>([]);
  const [genres, setGenres] = useState<EntertainmentGenreItem[]>([]);
  const [dramas, setDramas] = useState<EntertainmentDramaItem[]>([]);
  const [movies, setMovies] = useState<EntertainmentMovieItem[]>([]);
  const [liveChannels, setLiveChannels] = useState<EntertainmentLiveChannelItem[]>([]);
  const [history, setHistory] = useState<EntertainmentWatchHistoryItem[]>([]);
  const [favorites, setFavorites] = useState<EntertainmentFavoriteItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationsPayload>({
    popularDramas: [],
    latestMovies: [],
    mostWatched: [],
    topRated: [],
    romancePicks: [],
    weeklyPicks: [],
    forYou: [],
  });
  const [userTier, setUserTier] = useState<'free' | 'premium' | 'vip'>('free');
  const [serverIsAdmin, setServerIsAdmin] = useState(false);
  const [paymentGatewayStatus, setPaymentGatewayStatus] = useState<{
    onlineGatewayConfigured: boolean;
    configuredProviders: string[];
    gatewayStatusLabel: string;
  }>({ onlineGatewayConfigured: false, configuredProviders: [], gatewayStatusLabel: 'BELUM TERHUBUNG' });
  const [offlineItems, setOfflineItems] = useState<OfflineEntertainmentEntry[]>([]);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<CenterViewTab>('home');
  const [heroIndex, setHeroIndex] = useState(0);
  const [trendsMode, setTrendsMode] = useState<TrendsMode>('popular');
  const [selectedDramaCategory, setSelectedDramaCategory] = useState<string>('all');
  const [selectedDramaSubcategory, setSelectedDramaSubcategory] = useState<string>('all');
  const [showcaseMode, setShowcaseMode] = useState<ShowcaseMode>('movies');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [selectedMovieCategory, setSelectedMovieCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('latest');
  const [minRating, setMinRating] = useState<number>(0);

  // Smart Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchYear, setSearchYear] = useState('');
  const [searchCountry, setSearchCountry] = useState('');
  const [searchResults, setSearchResults] = useState<{
    dramas: EntertainmentDramaItem[];
    movies: EntertainmentMovieItem[];
  } | null>(null);
  const [searching, setSearching] = useState(false);

  // Detail & Player Modal State
  const [detailKind, setDetailKind] = useState<'drama' | 'movie' | null>(null);
  const [detailDrama, setDetailDrama] = useState<EntertainmentDramaItem | null>(null);
  const [detailSeasons, setDetailSeasons] = useState<EntertainmentSeasonItem[]>([]);
  const [detailEpisodes, setDetailEpisodes] = useState<EntertainmentEpisodeItem[]>([]);
  const [selectedSeasonId, setSelectedSeasonId] = useState<number>(0);
  const [detailMovie, setDetailMovie] = useState<EntertainmentMovieItem | null>(null);
  const [detailReviews, setDetailReviews] = useState<EntertainmentReviewItem[]>([]);
  const [playback, setPlayback] = useState<ActivePlaybackPayload | null>(null);
  const [resumeSec, setResumeSec] = useState(0);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [offlineBlobUrl, setOfflineBlobUrl] = useState<string | null>(null);

  // Review Form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Billing & Toast Feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const trendsScrollRef = useRef<HTMLDivElement | null>(null);
  const moviesScrollRef = useRef<HTMLDivElement | null>(null);

  const triggerSfx = () => {
    if (sfxEnabled) playInteractiveSfx(true);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadBootstrap = useCallback(async () => {
    try {
      setLoading(true);
      const data = await megaApiFetch<{
        categories: EntertainmentCategoryItem[];
        genres: EntertainmentGenreItem[];
        dramas: EntertainmentDramaItem[];
        movies: EntertainmentMovieItem[];
        liveChannels: EntertainmentLiveChannelItem[];
        history: EntertainmentWatchHistoryItem[];
        favorites: EntertainmentFavoriteItem[];
        recommendations: RecommendationsPayload;
        userTier: 'free' | 'premium' | 'vip';
        isAdmin: boolean;
        paymentGateway: {
          onlineGatewayConfigured: boolean;
          configuredProviders: string[];
          gatewayStatusLabel: string;
        };
      }>('/api/entertainment/bootstrap');

      setCategories(data.categories || []);
      setGenres(data.genres || []);
      setDramas(data.dramas || []);
      setMovies(data.movies || []);
      setLiveChannels(data.liveChannels || []);
      setHistory(data.history || []);
      setFavorites(data.favorites || []);
      if (data.recommendations) setRecommendations(data.recommendations);
      setUserTier(data.userTier || 'free');
      setServerIsAdmin(Boolean(data.isAdmin));
      if (data.paymentGateway) setPaymentGatewayStatus(data.paymentGateway);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat pusat hiburan.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshOfflineList = useCallback(async () => {
    try {
      const items = await listOfflineMedia();
      setOfflineItems(items);
    } catch {
      // IndexedDB unavailable
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
    refreshOfflineList();
    const timer = setTimeout(() => setShow3DLoader(false), 950);
    return () => clearTimeout(timer);
  }, [loadBootstrap, refreshOfflineList, firebaseUser]);

  // Revoke local offline blob URL on change
  useEffect(() => {
    return () => {
      if (offlineBlobUrl) URL.revokeObjectURL(offlineBlobUrl);
    };
  }, [offlineBlobUrl]);

  const canManageAdmin = isOwner || isAdmin || serverIsAdmin;

  const dramaCategories = useMemo(
    () => categories.filter((c) => c.mediaKind === 'drama'),
    [categories]
  );
  const movieCategories = useMemo(
    () => categories.filter((c) => c.mediaKind === 'movie'),
    [categories]
  );

  // Hero Carousel Slides (Featured Dramas + Movies)
  const heroSlides = useMemo(() => {
    const featuredDramas = dramas
      .filter((d) => d.isFeatured)
      .map((d) => ({
        kind: 'drama' as const,
        id: d.id,
        eyebrow: `SEASON 1 · ${d.totalEpisodes || 1} EPISODE`,
        rating: d.ratingAvg || 9.0,
        year: d.releaseYear,
        meta: `${d.country} · ${d.genresJson.slice(0, 2).join(' · ')}`,
        title: d.title,
        synopsis: d.synopsis,
        bannerUrl: d.bannerUrl || d.posterUrl,
        isDemo: d.isDemo,
        accessTier: d.accessTier,
      }));
    const featuredMovies = movies
      .filter((m) => m.isFeatured)
      .map((m) => ({
        kind: 'movie' as const,
        id: m.id,
        eyebrow: `FEATURED MOVIE · ${m.durationMin} MIN`,
        rating: m.ratingAvg || 8.9,
        year: m.releaseYear,
        meta: `${m.country} · ${m.genresJson.slice(0, 2).join(' · ')}`,
        title: m.title,
        synopsis: m.synopsis,
        bannerUrl: m.bannerUrl || m.posterUrl,
        isDemo: m.isDemo,
        accessTier: m.accessTier,
      }));
    const combined = [...featuredDramas, ...featuredMovies];
    return combined.length > 0
      ? combined
      : [
          {
            kind: 'drama' as const,
            id: dramas[0]?.id || 1,
            eyebrow: 'GENVAR WORLD ENTERTAINMENT',
            rating: 9.1,
            year: 2026,
            meta: 'International Streaming Studio',
            title: 'GENVAR WORLD ENTERTAINMENT',
            synopsis: 'ONE WORLD, UNLIMITED ENTERTAINMENT. Tonton drama internasional, film HD/4K, dan siaran live resmi PT GENVAR WORLD.',
            bannerUrl: '/src/assets/images/entertainment_hero_backdrop_1795594307012.jpg',
            isDemo: true,
            accessTier: 'free' as const,
          },
        ];
  }, [dramas, movies]);

  const activeHero = heroSlides[heroIndex % heroSlides.length];

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const iv = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 7000);
    return () => clearInterval(iv);
  }, [heroSlides.length]);

  // Dynamic Subcategories for selected Drama category
  const activeDramaSubcategories = useMemo(() => {
    if (selectedDramaCategory === 'all') return [];
    const found = dramaCategories.find((c) => c.slug === selectedDramaCategory);
    return found?.subcategoriesJson || [];
  }, [dramaCategories, selectedDramaCategory]);

  // Filtered "Trends Now" list
  const filteredTrendsItems = useMemo(() => {
    const base: Array<{
      kind: 'drama' | 'movie';
      id: number;
      title: string;
      posterUrl: string;
      releaseYear: number;
      ratingAvg: number;
      viewsCount: number;
      categorySlug: string;
      subcategory?: string;
      genresJson: string[];
      accessTier: string;
      isDemo: boolean;
      isTrending: boolean;
      isOriginal: boolean;
    }> = [
      ...dramas.map((d) => ({ ...d, kind: 'drama' as const })),
      ...movies.map((m) => ({ ...m, kind: 'movie' as const })),
    ];

    let list = base.filter((item) => {
      if (selectedDramaCategory !== 'all' && item.categorySlug !== selectedDramaCategory) {
        return false;
      }
      if (
        selectedDramaSubcategory !== 'all' &&
        (item.subcategory || '').toLowerCase() !== selectedDramaSubcategory.toLowerCase()
      ) {
        return false;
      }
      if (trendsMode === 'premium' && item.accessTier === 'free') return false;
      return true;
    });

    if (trendsMode === 'popular') {
      list = [...list].sort((a, b) => b.viewsCount - a.viewsCount);
    } else if (trendsMode === 'recent') {
      list = [...list].sort((a, b) => b.releaseYear - a.releaseYear || b.id - a.id);
    } else if (trendsMode === 'top_rated') {
      list = [...list].sort((a, b) => b.ratingAvg - a.ratingAvg);
    } else if (trendsMode === 'for_you') {
      const favIds = new Set(favorites.map((f) => `${f.contentType}:${f.dramaId || f.movieId}`));
      list = [...list].sort((a, b) => {
        const aFav = favIds.has(`${a.kind}:${a.id}`) ? 1 : 0;
        const bFav = favIds.has(`${b.kind}:${b.id}`) ? 1 : 0;
        return bFav - aFav || b.ratingAvg - a.ratingAvg;
      });
    }
    return list;
  }, [dramas, movies, selectedDramaCategory, selectedDramaSubcategory, trendsMode, favorites]);

  // Filtered "Movies / Series / Original Series" Showcase Section
  const filteredShowcaseItems = useMemo(() => {
    let list: Array<{
      kind: 'drama' | 'movie';
      id: number;
      title: string;
      posterUrl: string;
      releaseYear: number;
      ratingAvg: number;
      viewsCount: number;
      categorySlug: string;
      genresJson: string[];
      accessTier: string;
      isDemo: boolean;
      isOriginal: boolean;
    }> = [];

    if (showcaseMode === 'movies') {
      list = movies.map((m) => ({ ...m, kind: 'movie' as const }));
    } else if (showcaseMode === 'series') {
      list = dramas.map((d) => ({ ...d, kind: 'drama' as const }));
    } else if (showcaseMode === 'original') {
      list = [
        ...dramas.filter((d) => d.isOriginal).map((d) => ({ ...d, kind: 'drama' as const })),
        ...movies.filter((m) => m.isOriginal).map((m) => ({ ...m, kind: 'movie' as const })),
      ];
    } else {
      list = [
        ...movies.map((m) => ({ ...m, kind: 'movie' as const })),
        ...dramas.map((d) => ({ ...d, kind: 'drama' as const })),
      ];
    }

    list = list.filter((item) => {
      if (selectedMovieCategory !== 'all' && item.categorySlug !== selectedMovieCategory) return false;
      if (
        selectedGenre !== 'all' &&
        !item.genresJson.some((g) => g.toLowerCase() === selectedGenre.toLowerCase())
      ) {
        return false;
      }
      if (minRating > 0 && item.ratingAvg < minRating) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'az') return a.title.localeCompare(b.title);
      if (sortBy === 'year') return b.releaseYear - a.releaseYear;
      if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
      return b.id - a.id;
    });
  }, [movies, dramas, showcaseMode, selectedMovieCategory, selectedGenre, minRating, sortBy]);

  const runSmartSearch = async (overrideQ?: string) => {
    const q = overrideQ !== undefined ? overrideQ : searchQuery;
    setSearching(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (selectedGenre !== 'all') params.set('genre', selectedGenre);
      if (searchYear.trim()) params.set('year', searchYear.trim());
      if (searchCountry.trim()) params.set('country', searchCountry.trim());
      if (minRating > 0) params.set('minRating', String(minRating));
      params.set('sortBy', sortBy);
      const res = await megaApiFetch<{
        dramas: EntertainmentDramaItem[];
        movies: EntertainmentMovieItem[];
      }>(`/api/entertainment/search?${params.toString()}`);
      setSearchResults({ dramas: res.dramas || [], movies: res.movies || [] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pencarian gagal.');
    } finally {
      setSearching(false);
    }
  };

  // Open Detail Modal (Drama or Movie) & Play Immediately if autoPlay=true
  const openContentDetail = async (
    kind: 'drama' | 'movie',
    id: number,
    autoPlay = false
  ) => {
    triggerSfx();
    setPlayback(null);
    setPlaybackNotice(null);
    setOfflineBlobUrl(null);
    setDetailKind(kind);

    try {
      if (kind === 'drama') {
        const res = await megaApiFetch<{
          drama: EntertainmentDramaItem;
          seasons: EntertainmentSeasonItem[];
          episodes: EntertainmentEpisodeItem[];
          reviews: EntertainmentReviewItem[];
          history: EntertainmentWatchHistoryItem[];
        }>(`/api/entertainment/dramas/${id}`);
        setDetailDrama(res.drama);
        setDetailMovie(null);
        setDetailSeasons(res.seasons || []);
        setDetailEpisodes(res.episodes || []);
        setDetailReviews(res.reviews || []);
        if (res.seasons?.length) setSelectedSeasonId(res.seasons[0].id);
        if (autoPlay && res.episodes?.length) {
          const lastHist = res.history?.[0];
          const targetEp =
            (lastHist?.episodeId && res.episodes.find((e) => e.id === lastHist.episodeId)) ||
            res.episodes[0];
          await startPlay('episode', targetEp.id, lastHist?.lastPositionSec || 0);
        }
      } else {
        const res = await megaApiFetch<{
          movie: EntertainmentMovieItem;
          reviews: EntertainmentReviewItem[];
          history: EntertainmentWatchHistoryItem | null;
        }>(`/api/entertainment/movies/${id}`);
        setDetailMovie(res.movie);
        setDetailDrama(null);
        setDetailSeasons([]);
        setDetailEpisodes([]);
        setDetailReviews(res.reviews || []);
        if (autoPlay) {
          await startPlay('movie', res.movie.id, res.history?.lastPositionSec || 0);
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat detail tontonan.');
    }
  };

  const startPlay = async (
    kind: 'movie' | 'episode' | 'live',
    id: number,
    initialSec = 0
  ) => {
    triggerSfx();
    setPlaybackNotice(null);
    setOfflineBlobUrl(null);
    try {
      const payload = await megaApiFetch<ActivePlaybackPayload>(
        `/api/entertainment/play?kind=${kind}&id=${id}`
      );
      setResumeSec(initialSec);
      setPlayback(payload);
    } catch (err) {
      setPlaybackNotice(
        err instanceof Error
          ? err.message
          : 'Konten memerlukan upgrade paket atau belum tersedia.'
      );
    }
  };

  const handleSaveWatchProgress = async (
    positionSec: number,
    durationSec: number,
    completed: boolean
  ) => {
    if (!firebaseUser || !playback || playback.kind === 'live') return;
    try {
      await megaApiFetch('/api/entertainment/history', {
        method: 'POST',
        body: JSON.stringify({
          contentType: playback.kind === 'episode' ? 'drama' : 'movie',
          dramaId: playback.dramaId || null,
          episodeId: playback.kind === 'episode' ? playback.id : null,
          movieId: playback.kind === 'movie' ? playback.id : null,
          title: playback.title,
          posterUrl: playback.posterUrl,
          episodeNumber: playback.episodeNumber || 1,
          lastPositionSec: positionSec,
          durationSec,
          completed,
        }),
      });
    } catch {
      // Non-blocking progress save
    }
  };

  const handleToggleList = async (
    listType: 'favorite' | 'watchlist',
    contentType: 'drama' | 'movie',
    id: number
  ) => {
    triggerSfx();
    if (!firebaseUser) {
      showToast('Silakan masuk akun PT GENVAR WORLD untuk menyimpan Favorit / Watchlist.');
      return;
    }
    try {
      const res = await megaApiFetch<{ active: boolean }>('/api/entertainment/favorites', {
        method: 'POST',
        body: JSON.stringify({
          listType,
          contentType,
          dramaId: contentType === 'drama' ? id : null,
          movieId: contentType === 'movie' ? id : null,
        }),
      });
      showToast(
        res.active
          ? `Ditambahkan ke ${listType === 'watchlist' ? 'My List' : 'Favorit'}.`
          : `Dihapus dari ${listType === 'watchlist' ? 'My List' : 'Favorit'}.`
      );
      await loadBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui daftar.');
    }
  };

  const handleOfflineDownload = async (kind: 'movie' | 'episode', id: number) => {
    if (!firebaseUser) {
      showToast('Masuk akun PT GENVAR WORLD untuk mengunduh tontonan offline resmi.');
      return;
    }
    setDownloadBusy(true);
    try {
      const manifest = await megaApiFetch<{
        allowed: boolean;
        kind: 'movie' | 'episode';
        id: number;
        title: string;
        posterUrl: string;
        downloadUrl: string;
        licenseOwner: string;
        checksumToken: string;
      }>(`/api/entertainment/offline-manifest?kind=${kind}&id=${id}`);

      const resp = await fetch(manifest.downloadUrl);
      if (!resp.ok) throw new Error('Berkas video gagal diunduh dari server.');
      const blob = await resp.blob();
      await saveOfflineMedia({
        key: `${kind}:${id}`,
        kind,
        id,
        title: manifest.title,
        posterUrl: manifest.posterUrl,
        licenseOwner: manifest.licenseOwner,
        checksumToken: manifest.checksumToken,
        sizeBytes: blob.size,
        savedAt: new Date().toISOString(),
        blob,
      });
      await refreshOfflineList();
      showToast(`Tersimpan di penyimpanan offline perangkat (${(blob.size / (1024 * 1024)).toFixed(1)} MB).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unduhan offline tidak tersedia untuk item ini.');
    } finally {
      setDownloadBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('Masuk akun PT GENVAR WORLD untuk memberi rating & ulasan.');
      return;
    }
    if (!detailKind) return;
    const targetId = detailKind === 'drama' ? detailDrama?.id : detailMovie?.id;
    if (!targetId) return;

    setReviewBusy(true);
    try {
      const res = await megaApiFetch<{ review: EntertainmentReviewItem }>('/api/entertainment/reviews', {
        method: 'POST',
        body: JSON.stringify({
          contentType: detailKind,
          dramaId: detailKind === 'drama' ? targetId : null,
          movieId: detailKind === 'movie' ? targetId : null,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setDetailReviews((prev) => [res.review, ...prev]);
      setReviewComment('');
      showToast('Ulasan Anda telah diterbitkan.');
      await loadBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulasan.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleSubscribePlan = async (plan: 'free' | 'premium' | 'vip') => {
    triggerSfx();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    try {
      const res = await megaApiFetch<{ message: string; activatedImmediately: boolean }>(
        '/api/entertainment/subscribe',
        {
          method: 'POST',
          body: JSON.stringify({ plan }),
        }
      );
      showToast(res.message);
      await loadBootstrap();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses paket.');
    }
  };

  const isInMyList = (kind: 'drama' | 'movie', id: number) =>
    favorites.some(
      (f) => f.contentType === kind && (kind === 'drama' ? f.dramaId === id : f.movieId === id)
    );

  const scrollTrack = (ref: React.RefObject<HTMLDivElement | null>, dir: 'left' | 'right') => {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir === 'left' ? -540 : 540, behavior: 'smooth' });
  };

  const currentDramaEpisodesForSeason = useMemo(() => {
    if (!selectedSeasonId) return detailEpisodes;
    return detailEpisodes.filter((e) => e.seasonId === selectedSeasonId);
  }, [detailEpisodes, selectedSeasonId]);

  const activeEpisodeIndex = useMemo(() => {
    if (!playback || playback.kind !== 'episode') return -1;
    return detailEpisodes.findIndex((e) => e.id === playback.id);
  }, [playback, detailEpisodes]);

  return (
    <div className="relative min-h-screen rounded-3xl overflow-hidden bg-[#05050A] text-slate-100 border border-slate-800/80 shadow-2xl">
      {/* Subtle Atmospheric Moving Light Background (Blue, Purple, Gold, Crimson Cinema Glow) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 35, 0], y: [0, -25, 0], opacity: [0.22, 0.34, 0.22] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-blue-600/20 blur-[130px]"
        />
        <motion.div
          animate={{ x: [0, -30, 0], y: [0, 30, 0], opacity: [0.18, 0.28, 0.18] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-purple-700/20 blur-[140px]"
        />
        <motion.div
          animate={{ opacity: [0.12, 0.22, 0.12] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-0 left-1/3 w-96 h-72 rounded-full bg-amber-500/10 blur-[140px]"
        />
      </div>

      {/* 3D Opening Loader */}
      <AnimatePresence>
        {show3DLoader && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-50 bg-[#040408] flex flex-col items-center justify-center p-6"
          >
            <motion.div
              animate={{ rotateY: 360 }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
              className="w-20 h-20 rounded-2xl border-2 border-blue-500/80 bg-gradient-to-br from-blue-600/30 via-purple-600/30 to-amber-500/30 flex items-center justify-center shadow-[0_0_50px_rgba(37,99,235,0.45)]"
            >
              <Film className="w-9 h-9 text-white" />
            </motion.div>
            <h2 className="mt-5 text-lg sm:text-xl font-black tracking-[0.22em] text-white text-center">
              GENVAR WORLD ENTERTAINMENT
            </h2>
            <p className="mt-1 text-[11px] tracking-[0.28em] text-amber-300/90 uppercase">
              ONE WORLD, UNLIMITED ENTERTAINMENT
            </p>
            <button
              onClick={() => setShow3DLoader(false)}
              className="mt-6 text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
            >
              Lewati Animasi
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 right-6 z-50 rounded-xl border border-blue-500/60 bg-[#0B1020]/95 px-4 py-3 text-xs font-semibold text-white shadow-2xl max-w-sm"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Cinema Navigation Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-3.5 bg-gradient-to-b from-black/95 via-black/80 to-transparent border-b border-white/5">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackHome}
            title="Kembali ke Dashboard PT GENVAR WORLD"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ekosistem</span>
          </button>
          <div>
            <p className="text-sm sm:text-base font-black tracking-wider text-white flex items-center gap-2">
              <span className="text-red-500">GENVAR WORLD</span>
              <span className="text-slate-300 font-semibold hidden sm:inline">ENTERTAINMENT</span>
            </p>
            <p className="text-[10px] tracking-widest text-slate-400 uppercase hidden md:block">
              ONE WORLD, UNLIMITED ENTERTAINMENT · PT GENVAR WORLD
            </p>
          </div>
        </div>

        {/* Center Navigation Links matching mockup */}
        <nav className="flex flex-wrap items-center gap-1 sm:gap-2 text-xs font-semibold">
          {[
            { id: 'home', label: 'Home' },
            { id: 'drama', label: 'Drama' },
            { id: 'movie', label: 'Movie' },
            { id: 'live', label: 'Live' },
            { id: 'mylist', label: 'My List' },
            { id: 'packages', label: 'Paket' },
            { id: 'help', label: 'Help' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                triggerSfx();
                setActiveTab(item.id as CenterViewTab);
              }}
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'text-white bg-red-600/90'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              triggerSfx();
              setActiveTab('search');
            }}
            title="Pencarian Cerdas"
            className="p-2 rounded-lg border border-slate-800 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSfxEnabled((v) => !v)}
            title={sfxEnabled ? 'Matikan Efek Suara UI' : 'Aktifkan Efek Suara UI'}
            className={`p-2 rounded-lg border border-slate-800 cursor-pointer ${
              sfxEnabled ? 'bg-blue-600/30 text-blue-300' : 'bg-white/5 text-slate-400'
            }`}
          >
            {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-300">
            <Crown className="w-3 h-3" />
            {userTier.toUpperCase()}
          </span>

          {canManageAdmin && (
            <button
              onClick={() => {
                triggerSfx();
                setAdminModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white shadow-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>TAMBAH KONTEN</span>
            </button>
          )}
        </div>
      </header>

      {/* MAIN CONTENT SWITCHER */}
      <div className="relative z-10 pb-12">
        {activeTab === 'home' && (
          <>
            {/* HERO SPOTLIGHT BANNER (Matching Reference Mockup Layout) */}
            <section className="relative h-[430px] sm:h-[500px] overflow-hidden border-b border-white/5">
              <img
                src={activeHero.bannerUrl}
                alt={activeHero.title}
                className="w-full h-full object-cover object-center transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#05050A] via-[#05050A]/75 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-transparent to-black/40" />

              <div className="relative z-10 h-full flex flex-col justify-end px-6 sm:px-12 pb-12 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider text-slate-300 uppercase mb-2">
                  <span>{activeHero.eyebrow}</span>
                  {activeHero.isDemo && (
                    <span className="rounded bg-blue-600/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      DEMO
                    </span>
                  )}
                  {activeHero.accessTier !== 'free' && (
                    <span className="rounded bg-amber-500/90 px-2 py-0.5 text-[10px] font-bold text-black">
                      {activeHero.accessTier.toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-200 mb-2">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {Number(activeHero.rating || 9.0).toFixed(1)}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span>{activeHero.year}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-300">{activeHero.meta}</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white uppercase leading-none mb-3">
                  {activeHero.title}
                </h1>

                <p className="text-xs sm:text-sm text-slate-300 line-clamp-2 max-w-xl mb-6 leading-relaxed">
                  {activeHero.synopsis}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => openContentDetail(activeHero.kind, activeHero.id, true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 px-6 py-2.5 text-xs font-extrabold tracking-wider text-white shadow-[0_0_25px_rgba(220,38,38,0.45)] cursor-pointer transition-transform hover:scale-105"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    WATCH
                  </button>
                  <button
                    onClick={() => handleToggleList('watchlist', activeHero.kind, activeHero.id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 px-5 py-2.5 text-xs font-extrabold tracking-wider text-white cursor-pointer"
                  >
                    {isInMyList(activeHero.kind, activeHero.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        IN MY LIST
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        ADD LIST
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Hero Slide Indicator Bars */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                {heroSlides.map((sl, idx) => (
                  <button
                    key={`${sl.kind}-${sl.id}-${idx}`}
                    onClick={() => setHeroIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-1 rounded-full transition-all cursor-pointer ${
                      idx === heroIndex % heroSlides.length
                        ? 'w-8 bg-white'
                        : 'w-4 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </section>

            {/* SECTION 1: TRENDS NOW (Matching Reference Mockup) */}
            <section className="px-5 sm:px-10 pt-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <TrendingUp className="w-5 h-5 text-white" />
                  <h2 className="text-lg font-extrabold text-white">Trends Now</h2>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                  {[
                    { id: 'popular', label: 'Popular', icon: Flame },
                    { id: 'premium', label: 'Premium', icon: Star },
                    { id: 'recent', label: 'Recently Added', icon: Plus },
                    { id: 'top_rated', label: 'Top Rated', icon: Crown },
                    { id: 'for_you', label: 'For You', icon: Sparkles },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = trendsMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          triggerSfx();
                          setTrendsMode(tab.id as TrendsMode);
                        }}
                        className={`inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active ? 'text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-red-500' : ''}`} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drama A–G Region Category Buttons */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => {
                    setSelectedDramaCategory('all');
                    setSelectedDramaSubcategory('all');
                  }}
                  className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                    selectedDramaCategory === 'all'
                      ? 'bg-red-600 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  All Regions
                </button>
                {dramaCategories.map((cat) => {
                  const active = selectedDramaCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        triggerSfx();
                        setSelectedDramaCategory(cat.slug);
                        setSelectedDramaSubcategory('all');
                      }}
                      className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-red-600 text-white'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>

              {/* Subcategories for Active Drama Category */}
              {activeDramaSubcategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setSelectedDramaSubcategory('all')}
                    className={`rounded-md px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                      selectedDramaSubcategory === 'all'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Semua Subkategori
                  </button>
                  {activeDramaSubcategories.map((sub) => (
                    <button
                      key={sub}
                      onClick={() => setSelectedDramaSubcategory(sub)}
                      className={`rounded-md px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                        selectedDramaSubcategory === sub
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}

              {/* Trends Horizontal Poster Carousel */}
              <div className="relative group">
                <button
                  onClick={() => scrollTrack(trendsScrollRef, 'left')}
                  aria-label="Geser kiri"
                  className="hidden sm:flex absolute -left-3 top-1/3 z-20 w-9 h-9 rounded-full bg-white text-black items-center justify-center shadow-xl hover:scale-110 transition-transform cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div
                  ref={trendsScrollRef}
                  className="flex gap-4 overflow-x-auto pb-3 scroll-smooth"
                >
                  {filteredTrendsItems.map((item) => (
                    <button
                      key={`trend-${item.kind}-${item.id}`}
                      onClick={() => openContentDetail(item.kind, item.id, false)}
                      className="shrink-0 w-40 sm:w-44 text-left group/card cursor-pointer"
                    >
                      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-slate-900 border border-white/10 group-hover/card:border-blue-500/70 transition-all">
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent opacity-70" />
                        <div className="absolute top-2 left-2 flex flex-col gap-1">
                          {item.isDemo && (
                            <span className="rounded bg-blue-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              DEMO
                            </span>
                          )}
                          {item.accessTier !== 'free' && (
                            <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold text-black">
                              {item.accessTier.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-xs font-bold text-white truncate group-hover/card:text-blue-400">
                        {item.title}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
                        <span>{item.releaseYear}</span>
                        <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                          <Eye className="w-3 h-3 text-slate-400" />
                          {item.viewsCount}
                          <Star className="w-3 h-3 fill-amber-400 ml-1" />
                          {Number(item.ratingAvg || 8.5).toFixed(1)}
                        </span>
                      </div>
                    </button>
                  ))}
                  {!loading && filteredTrendsItems.length === 0 && (
                    <div className="py-10 text-xs text-slate-400">
                      Belum ada judul di kategori ini. Admin dapat menambahkannya lewat tombol + TAMBAH KONTEN.
                    </div>
                  )}
                </div>
                <button
                  onClick={() => scrollTrack(trendsScrollRef, 'right')}
                  aria-label="Geser kanan"
                  className="hidden sm:flex absolute -right-3 top-1/3 z-20 w-9 h-9 rounded-full bg-white text-black items-center justify-center shadow-xl hover:scale-110 transition-transform cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </section>

            {/* SECTION 2: MOVIES / SERIES / GENRES / SORT & RATING SLIDER (Matching Mockup) */}
            <section className="px-5 sm:px-10 pt-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <Film className="w-5 h-5 text-white" />
                  <h2 className="text-lg font-extrabold text-white">Movies</h2>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                  {[
                    { id: 'movies', label: 'Movies', icon: Film },
                    { id: 'series', label: 'Series', icon: Tv },
                    { id: 'original', label: 'Original Series', icon: Check },
                    { id: 'live_tv', label: 'Live TV', icon: Radio },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = showcaseMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          triggerSfx();
                          if (tab.id === 'live_tv') {
                            setActiveTab('live');
                          } else {
                            setShowcaseMode(tab.id as ShowcaseMode);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active ? 'text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-red-500' : ''}`} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setActiveTab('search')}
                    className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search</span>
                  </button>
                </div>
              </div>

              {/* 17 Genres Bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedGenre('all')}
                  className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer ${
                    selectedGenre === 'all'
                      ? 'bg-red-600 text-white'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  All Genres
                </button>
                {genres.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => {
                      triggerSfx();
                      setSelectedGenre(g.name);
                    }}
                    className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                      selectedGenre === g.name
                        ? 'bg-red-600 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>

              {/* Sort By + Category Filter + Rating Slider */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400 mr-1">Sort by:</span>
                  {[
                    { id: 'latest', label: 'Latest' },
                    { id: 'year', label: 'Year' },
                    { id: 'az', label: 'A-Z' },
                    { id: 'rating', label: 'Rating' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSortBy(s.id as SortMode)}
                      className={`rounded-md px-3 py-1 font-bold cursor-pointer ${
                        sortBy === s.id
                          ? 'bg-red-600 text-white'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}

                  {showcaseMode === 'movies' && (
                    <select
                      value={selectedMovieCategory}
                      onChange={(e) => setSelectedMovieCategory(e.target.value)}
                      className="ml-2 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
                    >
                      <option value="all">Semua 13 Kategori Film</option>
                      {movieCategories.map((mc) => (
                        <option key={mc.id} value={mc.slug}>
                          {mc.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-2.5 text-xs">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <input
                    type="range"
                    min={0}
                    max={9.5}
                    step={0.5}
                    value={minRating}
                    onChange={(e) => setMinRating(Number(e.target.value))}
                    aria-label="Minimum Rating Filter"
                    className="w-28 sm:w-36 accent-amber-400 cursor-pointer"
                  />
                  <span className="font-mono text-white font-bold w-8">
                    {minRating.toFixed(1)}
                  </span>
                </div>
              </div>

              {/* Movies Horizontal Carousel */}
              <div className="relative">
                <button
                  onClick={() => scrollTrack(moviesScrollRef, 'left')}
                  aria-label="Geser film kiri"
                  className="hidden sm:flex absolute -left-3 top-1/3 z-20 w-9 h-9 rounded-full bg-white text-black items-center justify-center shadow-xl hover:scale-110 transition-transform cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div
                  ref={moviesScrollRef}
                  className="flex gap-4 overflow-x-auto pb-3 scroll-smooth"
                >
                  {filteredShowcaseItems.map((item) => (
                    <button
                      key={`show-${item.kind}-${item.id}`}
                      onClick={() => openContentDetail(item.kind, item.id, false)}
                      className="shrink-0 w-40 sm:w-44 text-left group/card cursor-pointer"
                    >
                      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-slate-900 border border-white/10 group-hover/card:border-red-500/70 transition-all">
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-2 left-2 flex flex-col gap-1">
                          {item.isDemo && (
                            <span className="rounded bg-blue-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              DEMO
                            </span>
                          )}
                          {item.accessTier !== 'free' && (
                            <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold text-black">
                              {item.accessTier.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-xs font-bold text-white truncate group-hover/card:text-red-400">
                        {item.title}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
                        <span>{item.releaseYear}</span>
                        <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                          <Star className="w-3 h-3 fill-amber-400" />
                          {Number(item.ratingAvg || 8.5).toFixed(1)}
                        </span>
                      </div>
                    </button>
                  ))}
                  {!loading && filteredShowcaseItems.length === 0 && (
                    <div className="py-10 text-xs text-slate-400">
                      Tidak ada film yang cocok dengan filter rating/genre ini.
                    </div>
                  )}
                </div>
                <button
                  onClick={() => scrollTrack(moviesScrollRef, 'right')}
                  aria-label="Geser film kanan"
                  className="hidden sm:flex absolute -right-3 top-1/3 z-20 w-9 h-9 rounded-full bg-white text-black items-center justify-center shadow-xl hover:scale-110 transition-transform cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </section>

            {/* SECTION 3: AUTOMATIC RECOMMENDATIONS & LIVE PREVIEW */}
            <section className="px-5 sm:px-10 pt-10 space-y-8">
              {/* Continue Watching (if logged in & has history) */}
              {history.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-blue-300 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Lanjutkan Menonton
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {history.slice(0, 4).map((h) => (
                      <button
                        key={h.id}
                        onClick={() =>
                          openContentDetail(
                            h.contentType === 'movie' ? 'movie' : 'drama',
                            (h.contentType === 'movie' ? h.movieId : h.dramaId) || 1,
                            true
                          )
                        }
                        className="flex items-center gap-3 rounded-xl border border-slate-800 bg-white/[0.03] hover:bg-white/[0.07] p-2.5 text-left cursor-pointer"
                      >
                        <img src={h.posterUrl} alt={h.title} className="w-12 h-16 object-cover rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">{h.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {Math.floor(h.lastPositionSec / 60)}m {h.lastPositionSec % 60}s tersimpan
                          </p>
                          <div className="mt-1.5 h-1 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-red-600"
                              style={{
                                width: `${
                                  h.durationSec > 0
                                    ? Math.min(100, Math.round((h.lastPositionSec / h.durationSec) * 100))
                                    : 25
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Automatic Curation Rows */}
              {[
                { title: 'Rekomendasi Untuk Anda', items: recommendations.forYou },
                { title: 'Drama Romantis Pilihan', items: recommendations.romancePicks.map((d) => ({ ...d, contentType: 'drama' as const })) },
                { title: 'Film Pilihan Minggu Ini', items: recommendations.weeklyPicks.map((m) => ({ ...m, contentType: 'movie' as const })) },
              ].map((row) =>
                row.items.length > 0 ? (
                  <div key={row.title} className="space-y-3">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                      {row.title}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
                      {row.items.slice(0, 6).map((it) => (
                        <button
                          key={`${row.title}-${it.contentType}-${it.id}`}
                          onClick={() => openContentDetail(it.contentType, it.id, false)}
                          className="text-left group/rec cursor-pointer"
                        >
                          <div className="relative aspect-[2/3] rounded-xl overflow-hidden border border-white/10 bg-slate-900">
                            <img
                              src={it.posterUrl}
                              alt={it.title}
                              className="w-full h-full object-cover group-hover/rec:scale-105 transition-transform duration-500"
                            />
                            {it.isDemo && (
                              <span className="absolute top-2 left-2 rounded bg-blue-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                DEMO
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-xs font-bold text-white truncate">{it.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {it.country} · ★ {Number(it.ratingAvg || 8.8).toFixed(1)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null
              )}
            </section>
          </>
        )}

        {/* DRAMA ALL-REGIONS TAB */}
        {activeTab === 'drama' && (
          <section className="px-5 sm:px-10 pt-8 space-y-6">
            <div>
              <h2 className="text-2xl font-black text-white">KATALOG DRAMA INTERNASIONAL (A–G)</h2>
              <p className="text-xs text-slate-400 mt-1">
                Indonesia, K-Drama, C-Drama, J-Drama, Thailand, Turki, dan Drama Barat lengkap dengan subkategori.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setSelectedDramaCategory('all');
                  setSelectedDramaSubcategory('all');
                }}
                className={`rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                  selectedDramaCategory === 'all' ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300'
                }`}
              >
                Semua Wilayah Drama
              </button>
              {dramaCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedDramaCategory(cat.slug);
                    setSelectedDramaSubcategory('all');
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                    selectedDramaCategory === cat.slug ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            {activeDramaSubcategories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeDramaSubcategories.map((sub) => (
                  <button
                    key={sub}
                    onClick={() =>
                      setSelectedDramaSubcategory((prev) => (prev === sub ? 'all' : sub))
                    }
                    className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                      selectedDramaSubcategory === sub
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {dramas
                .filter(
                  (d) =>
                    (selectedDramaCategory === 'all' || d.categorySlug === selectedDramaCategory) &&
                    (selectedDramaSubcategory === 'all' ||
                      d.subcategory.toLowerCase() === selectedDramaSubcategory.toLowerCase())
                )
                .map((d) => (
                  <button
                    key={d.id}
                    onClick={() => openContentDetail('drama', d.id, false)}
                    className="text-left group cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] rounded-xl overflow-hidden border border-white/10 bg-slate-900">
                      <img
                        src={d.posterUrl}
                        alt={d.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {d.isDemo && (
                        <span className="absolute top-2 left-2 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs font-bold text-white truncate">{d.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {d.subcategory || d.country} · {d.totalEpisodes} Ep
                    </p>
                  </button>
                ))}
            </div>
          </section>
        )}

        {/* MOVIE ALL-13-CATEGORIES TAB */}
        {activeTab === 'movie' && (
          <section className="px-5 sm:px-10 pt-8 space-y-6">
            <div>
              <h2 className="text-2xl font-black text-white">KATEGORI FILM DUNIA (13 KATEGORI & 17 GENRE)</h2>
              <p className="text-xs text-slate-400 mt-1">
                Film Indonesia, Korea, China, Jepang, Thailand, Hollywood, Bollywood, Asia, Eropa, Animasi, Dokumenter, Keluarga & Film Pendek.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedMovieCategory('all')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  selectedMovieCategory === 'all' ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300'
                }`}
              >
                Semua Film
              </button>
              {movieCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedMovieCategory(cat.slug)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    selectedMovieCategory === cat.slug ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {movies
                .filter((m) => selectedMovieCategory === 'all' || m.categorySlug === selectedMovieCategory)
                .map((m) => (
                  <button
                    key={m.id}
                    onClick={() => openContentDetail('movie', m.id, false)}
                    className="text-left group cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] rounded-xl overflow-hidden border border-white/10 bg-slate-900">
                      <img
                        src={m.posterUrl}
                        alt={m.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {m.isDemo && (
                        <span className="absolute top-2 left-2 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          DEMO
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs font-bold text-white truncate">{m.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {m.country} · {m.durationMin}m · ★ {Number(m.ratingAvg).toFixed(1)}
                    </p>
                  </button>
                ))}
            </div>
          </section>
        )}

        {/* LIVE ENTERTAINMENT TAB */}
        {activeTab === 'live' && (
          <section className="px-5 sm:px-10 pt-8 space-y-6">
            <div>
              <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
                <Radio className="w-6 h-6 text-red-500" />
                LIVE ENTERTAINMENT & SIARAN KHUSUS PT GENVAR WORLD
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Indikator merah LIVE hanya menyala untuk kanal siaran langsung yang benar-benar aktif dan memiliki stream resmi.
              </p>
            </div>

            {playback && playback.kind === 'live' && (
              <div className="max-w-4xl">
                <EntertainmentVideoPlayer
                  title={playback.title}
                  posterUrl={playback.posterUrl}
                  videoUrl={playback.videoUrl}
                  hlsUrl={playback.hlsUrl}
                  isLive={Boolean(playback.isLive)}
                  licenseOwner={playback.licenseOwner}
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {liveChannels.map((ch) => {
                const hasFeed = Boolean(ch.streamUrl || ch.hlsUrl);
                return (
                  <div
                    key={ch.id}
                    className="rounded-2xl border border-slate-800 bg-[#0A0D18] overflow-hidden flex flex-col"
                  >
                    <div className="relative h-44 bg-slate-900">
                      <img src={ch.posterUrl} alt={ch.title} className="w-full h-full object-cover" />
                      <div className="absolute top-3 left-3 flex items-center gap-2">
                        {ch.isLive && hasFeed ? (
                          <span className="inline-flex items-center gap-1.5 rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg">
                            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                            LIVE
                          </span>
                        ) : (
                          <span className="rounded bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                            {hasFeed ? 'TERJADWAL' : 'BELUM TERHUBUNG'}
                          </span>
                        )}
                        <span className="rounded bg-black/75 px-2 py-1 text-[10px] font-semibold text-blue-300">
                          {ch.category}
                        </span>
                      </div>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-white">{ch.title}</h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{ch.description}</p>
                        <p className="text-[11px] text-amber-300/90 mt-2">Jadwal: {ch.scheduleTime}</p>
                      </div>
                      {hasFeed ? (
                        <button
                          onClick={() => startPlay('live', ch.id, 0)}
                          className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          Tonton Siaran Live
                        </button>
                      ) : (
                        <div className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-[11px] text-slate-400 text-center">
                          BELUM TERHUBUNG — Menunggu sumber siaran resmi dari Admin
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SMART SEARCH TAB */}
        {activeTab === 'search' && (
          <section className="px-5 sm:px-10 pt-8 space-y-6">
            <div>
              <h2 className="text-2xl font-black text-white">PENCARIAN CERDAS</h2>
              <p className="text-xs text-slate-400 mt-1">
                Cari berdasarkan judul drama/film, nama aktor, negara, genre, tahun rilis, atau nomor/judul episode.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSmartSearch();
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 rounded-2xl border border-slate-800 bg-[#0A0D18] p-4"
            >
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Judul, aktor, episode..."
                className="lg:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="all">Semua 17 Genre</option>
                {genres.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                value={searchCountry}
                onChange={(e) => setSearchCountry(e.target.value)}
                placeholder="Negara (mis. Korea)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                value={searchYear}
                onChange={(e) => setSearchYear(e.target.value)}
                placeholder="Tahun (mis. 2026)"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={searching}
                className="rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {searching ? 'Mencari...' : 'Cari Sekarang'}
              </button>
            </form>

            {searchResults && (
              <div className="space-y-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Hasil Pencarian: {searchResults.dramas.length} Drama · {searchResults.movies.length} Film
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {searchResults.dramas.map((d) => (
                    <button
                      key={`sd-${d.id}`}
                      onClick={() => openContentDetail('drama', d.id, false)}
                      className="text-left cursor-pointer"
                    >
                      <img src={d.posterUrl} alt={d.title} className="aspect-[2/3] w-full object-cover rounded-xl border border-white/10" />
                      <p className="mt-1.5 text-xs font-bold text-white truncate">{d.title}</p>
                      <p className="text-[11px] text-slate-400">Drama · {d.releaseYear}</p>
                    </button>
                  ))}
                  {searchResults.movies.map((m) => (
                    <button
                      key={`sm-${m.id}`}
                      onClick={() => openContentDetail('movie', m.id, false)}
                      className="text-left cursor-pointer"
                    >
                      <img src={m.posterUrl} alt={m.title} className="aspect-[2/3] w-full object-cover rounded-xl border border-white/10" />
                      <p className="mt-1.5 text-xs font-bold text-white truncate">{m.title}</p>
                      <p className="text-[11px] text-slate-400">Film · {m.releaseYear}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* MY LIST, HISTORY & OFFLINE DOWNLOADS TAB */}
        {activeTab === 'mylist' && (
          <section className="px-5 sm:px-10 pt-8 space-y-8">
            <h2 className="text-2xl font-black text-white">MY LIST, RIWAYAT & DOWNLOAD OFFLINE</h2>

            {offlineBlobUrl && (
              <div className="max-w-3xl">
                <EntertainmentVideoPlayer
                  title="Pemutaran Offline Resmi (Perangkat Lokal)"
                  videoUrl={offlineBlobUrl}
                  licenseOwner="Tersimpan Resmi di Perangkat Anda"
                />
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-blue-300">Tersimpan Offline ({offlineItems.length})</h3>
              {offlineItems.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Belum ada video offline tersimpan. Buka detail film/episode berizin offline dan klik Unduh Offline.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {offlineItems.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0A0D18] p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {(item.sizeBytes / (1024 * 1024)).toFixed(1)} MB · {item.licenseOwner}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setOfflineBlobUrl(URL.createObjectURL(item.blob))}
                          className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Putar
                        </button>
                        <button
                          onClick={async () => {
                            await removeOfflineMedia(item.key);
                            await refreshOfflineList();
                          }}
                          className="p-1.5 rounded-lg border border-red-900/60 text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Favorit & Watchlist Saya ({favorites.length})</h3>
              {!firebaseUser ? (
                <button
                  onClick={signInWithGoogle}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Masuk Akun untuk Sinkronisasi Daftar Saya
                </button>
              ) : favorites.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada judul di daftar favorit atau watchlist Anda.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {favorites.map((fav) => (
                    <button
                      key={fav.id}
                      onClick={() =>
                        openContentDetail(
                          fav.contentType,
                          (fav.contentType === 'drama' ? fav.dramaId : fav.movieId) || 1,
                          false
                        )
                      }
                      className="text-left cursor-pointer"
                    >
                      <img src={fav.posterUrl} alt={fav.title} className="aspect-[2/3] w-full object-cover rounded-xl border border-white/10" />
                      <p className="mt-1.5 text-xs font-bold text-white truncate">{fav.title}</p>
                      <p className="text-[11px] text-slate-400 capitalize">{fav.listType}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* PACKAGES & MONETIZATION TAB */}
        {activeTab === 'packages' && (
          <section className="px-5 sm:px-10 pt-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-white">PAKET LANGGANAN RESMI PT GENVAR WORLD</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Tingkatkan pengalaman streaming ke kualitas 1080p / 4K, bebas iklan, dan akses konten VIP eksklusif.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0A0D18] px-4 py-2 text-xs">
                <span className="text-slate-400">Status Payment Gateway Otomatis: </span>
                <span
                  className={`font-bold ${
                    paymentGatewayStatus.onlineGatewayConfigured ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {paymentGatewayStatus.gatewayStatusLabel}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  id: 'free' as const,
                  name: 'GENVAR FREE',
                  price: 'Gratis',
                  accent: 'border-slate-800',
                  features: ['Streaming 360p – 720p HD', 'Akses Drama & Film Gratis + DEMO', 'Siaran Live Publik GJTV', 'Dukungan Subtitles Indonesia/EN'],
                },
                {
                  id: 'premium' as const,
                  name: 'GENVAR PREMIUM',
                  price: `${formatIdr(49000)} / bulan`,
                  accent: 'border-blue-500/70',
                  features: ['Streaming 1080p Full HD', 'Bebas Iklan Antar-Episode', 'Akses Serial Drama & Film Premium', 'Unduhan Offline Berizin Perangkat'],
                },
                {
                  id: 'vip' as const,
                  name: 'GENVAR VIP',
                  price: `${formatIdr(99000)} / bulan`,
                  accent: 'border-amber-500/80',
                  features: ['Streaming Ultra HD 2K & 4K', 'Akses Penuh VIP Originals & Live Concert', 'Unduhan Offline Prioritas', 'Lencana Anggota Eksklusif PT GENVAR WORLD'],
                },
              ].map((pkg) => {
                const isCurrent = userTier === pkg.id;
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-2xl border ${pkg.accent} bg-[#0A0D18] p-6 flex flex-col justify-between gap-5`}
                  >
                    <div>
                      <p className="text-xs font-extrabold tracking-widest text-blue-400">{pkg.name}</p>
                      <h3 className="text-2xl font-black text-white mt-2">{pkg.price}</h3>
                      <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
                        {pkg.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      onClick={() => handleSubscribePlan(pkg.id)}
                      disabled={isCurrent}
                      className={`w-full rounded-xl py-2.5 text-xs font-bold cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : 'bg-red-600 hover:bg-red-500 text-white'
                      }`}
                    >
                      {isCurrent ? 'Paket Aktif Saat Ini' : `Pilih ${pkg.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* HELP & COMPLIANCE CENTER TAB */}
        {activeTab === 'help' && (
          <section className="px-5 sm:px-10 pt-8 max-w-4xl space-y-5">
            <h2 className="text-2xl font-black text-white flex items-center gap-2">
              <HelpCircle className="w-6 h-6 text-blue-400" />
              PUSAT BANTUAN & KEPATUHAN LISENSI RESMI
            </h2>
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed rounded-2xl border border-slate-800 bg-[#0A0D18] p-6">
              <p>
                <strong>1. Perlindungan Hak Cipta & Kepatuhan Legal:</strong> GENVAR WORLD DRAMA & MOVIE CENTER adalah modul resmi dalam ekosistem PT GENVAR WORLD. Platform hanya menayangkan karya studio orisinal, demo resmi berlabel <strong>DEMO</strong>, atau katalog dari pemilik hak siar berlisensi resmi.
              </p>
              <p>
                <strong>2. Pengelolaan Konten Admin:</strong> Administrator PT GENVAR WORLD dapat mengunggah drama, film, episode multi-season, subtitle WebVTT, dan tautan stream berlisensi langsung melalui tombol <strong>+ TAMBAH KONTEN</strong>.
              </p>
              <p>
                <strong>3. Pemutaran Offline Resmi:</strong> Fitur unduh ke perangkat (IndexedDB) hanya tersedia apabila pemilik lisensi mengaktifkan izin unduhan offline pada konten tersebut dan pengguna masuk dengan akun resmi.
              </p>
            </div>
          </section>
        )}

        {/* 4-COLUMN DARK CINEMA FOOTER (Matching Mockup Footer) */}
        <footer className="mt-14 mx-5 sm:mx-10 pt-10 border-t border-white/10 grid grid-cols-2 md:grid-cols-5 gap-8 text-xs">
          <div className="space-y-2">
            <h4 className="font-bold text-white">Resource</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => setActiveTab('home')} className="hover:text-white cursor-pointer">Trending Studio</button></li>
              <li><button onClick={() => setActiveTab('drama')} className="hover:text-white cursor-pointer">Drama A–G</button></li>
              <li><button onClick={() => setActiveTab('movie')} className="hover:text-white cursor-pointer">Film Dunia</button></li>
              <li><button onClick={() => setActiveTab('live')} className="hover:text-white cursor-pointer">Live GJTV HD</button></li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-white">Legal</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => setActiveTab('help')} className="hover:text-white cursor-pointer">Terms Of Use</button></li>
              <li><button onClick={() => setActiveTab('help')} className="hover:text-white cursor-pointer">Privacy Policy</button></li>
              <li><button onClick={() => setActiveTab('help')} className="hover:text-white cursor-pointer">Copyright & Licensing</button></li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-white">Account</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><button onClick={() => setActiveTab('mylist')} className="hover:text-white cursor-pointer">My Watchlist</button></li>
              <li><button onClick={() => setActiveTab('mylist')} className="hover:text-white cursor-pointer">Offline Downloads</button></li>
              <li><button onClick={() => setActiveTab('packages')} className="hover:text-white cursor-pointer">GENVAR VIP & Premium</button></li>
            </ul>
          </div>
          <div className="space-y-2 col-span-2 md:col-span-1">
            <h4 className="font-bold text-white">NewsLetter</h4>
            <p className="text-[11px] text-slate-400">Dapatkan jadwal rilis serial & film terbaru PT GENVAR WORLD.</p>
            {newsletterDone ? (
              <p className="text-emerald-400 text-[11px] font-semibold">Terdaftar di buletin rilis resmi.</p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail.trim()) setNewsletterDone(true);
                }}
                className="flex gap-1.5 pt-1"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Email Anda..."
                  className="flex-1 min-w-0 rounded border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white"
                />
                <button
                  type="submit"
                  className="rounded bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                >
                  Kirim
                </button>
              </form>
            )}
          </div>
          <div className="space-y-1.5 col-span-2 md:col-span-1">
            <h4 className="font-bold text-white">PT GENVAR WORLD</h4>
            <p className="text-[11px] text-slate-400">GJTV TELEVISIÓN HD Global Studio</p>
            <p className="text-[11px] text-slate-400">Jakarta · International Ecosystem</p>
            <p className="text-[11px] text-slate-500 pt-1">© 2026 PT GENVAR WORLD. All Rights Reserved.</p>
          </div>
        </footer>
      </div>

      {/* DETAIL MODAL + STREAMING VIDEO PLAYER + EPISODES + REVIEWS */}
      {detailKind && (detailDrama || detailMovie) && (
        <div className="fixed inset-0 z-40 bg-black/90 backdrop-blur-md overflow-y-auto p-3 sm:p-6">
          <div className="max-w-5xl mx-auto rounded-2xl border border-slate-800 bg-[#080A12] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0B0E1A]">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-4 h-4 text-red-500 shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                  {detailKind === 'drama' ? detailDrama?.title : detailMovie?.title}
                </span>
                {(detailDrama?.isDemo || detailMovie?.isDemo) && (
                  <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    DEMO
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  setDetailKind(null);
                  setPlayback(null);
                }}
                aria-label="Tutup Detail"
                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-6">
              {/* Video Player Stage if Active */}
              {playback && (
                <EntertainmentVideoPlayer
                  title={playback.title}
                  posterUrl={playback.posterUrl}
                  videoUrl={playback.videoUrl}
                  hlsUrl={playback.hlsUrl}
                  dashUrl={playback.dashUrl}
                  qualityUrls={playback.qualityUrls}
                  audioLanguages={playback.audioLanguages}
                  subtitles={playback.subtitles}
                  introEndSec={playback.introEndSec}
                  initialPositionSec={resumeSec}
                  isDemo={playback.isDemo}
                  licenseOwner={playback.licenseOwner}
                  hasPreviousEpisode={detailKind === 'drama' && activeEpisodeIndex > 0}
                  hasNextEpisode={
                    detailKind === 'drama' &&
                    activeEpisodeIndex >= 0 &&
                    activeEpisodeIndex < detailEpisodes.length - 1
                  }
                  onPreviousEpisode={() => {
                    const prev = detailEpisodes[activeEpisodeIndex - 1];
                    if (prev) startPlay('episode', prev.id, 0);
                  }}
                  onNextEpisode={() => {
                    const next = detailEpisodes[activeEpisodeIndex + 1];
                    if (next) startPlay('episode', next.id, 0);
                  }}
                  onSaveProgress={handleSaveWatchProgress}
                />
              )}

              {playbackNotice && (
                <div className="rounded-xl border border-amber-600/70 bg-amber-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-amber-200">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{playbackNotice}</span>
                  </div>
                  <button
                    onClick={() => {
                      setDetailKind(null);
                      setActiveTab('packages');
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black cursor-pointer"
                  >
                    Lihat Paket VIP & Premium
                  </button>
                </div>
              )}

              {/* Metadata Header */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-3">
                  <img
                    src={detailDrama?.posterUrl || detailMovie?.posterUrl}
                    alt={detailDrama?.title || detailMovie?.title}
                    className="w-full aspect-[2/3] object-cover rounded-xl border border-slate-800"
                  />
                </div>
                <div className="md:col-span-9 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="font-bold text-amber-400 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {Number(detailDrama?.ratingAvg ?? detailMovie?.ratingAvg ?? 8.8).toFixed(1)}
                    </span>
                    <span>·</span>
                    <span>{detailDrama?.country || detailMovie?.country}</span>
                    <span>·</span>
                    <span>{detailDrama?.releaseYear || detailMovie?.releaseYear}</span>
                    <span>·</span>
                    <span className="uppercase font-bold text-blue-300">
                      {detailDrama?.accessTier || detailMovie?.accessTier}
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-white">
                    {detailDrama?.title || detailMovie?.title}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {detailDrama?.synopsis || detailMovie?.synopsis}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-400 pt-1">
                    <p>
                      <strong className="text-slate-200">Sutradara:</strong>{' '}
                      {detailDrama?.director || detailMovie?.director || 'PT GENVAR Studio'}
                    </p>
                    <p>
                      <strong className="text-slate-200">Pemeran:</strong>{' '}
                      {(detailDrama?.castJson || detailMovie?.castJson || []).join(', ') || '-'}
                    </p>
                    <p>
                      <strong className="text-slate-200">Genre:</strong>{' '}
                      {(detailDrama?.genresJson || detailMovie?.genresJson || []).join(', ')}
                    </p>
                    <p className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <strong className="text-slate-200">Lisensi:</strong>{' '}
                      {detailDrama?.licenseOwner || detailMovie?.licenseOwner}
                    </p>
                  </div>

                  {/* Primary Action Buttons */}
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    {detailKind === 'movie' && detailMovie && (
                      <>
                        <button
                          onClick={() => startPlay('movie', detailMovie.id, 0)}
                          className="inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          Mulai Menonton
                        </button>
                        {detailMovie.allowOfflineDownload && (
                          <button
                            disabled={downloadBusy}
                            onClick={() => handleOfflineDownload('movie', detailMovie.id)}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-blue-400" />
                            {downloadBusy ? 'Mengunduh...' : 'Download Offline'}
                          </button>
                        )}
                      </>
                    )}
                    {detailKind === 'drama' && detailDrama && detailEpisodes.length > 0 && (
                      <button
                        onClick={() => startPlay('episode', detailEpisodes[0].id, 0)}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        Mulai Menonton (Episode 1)
                      </button>
                    )}

                    <button
                      onClick={() =>
                        handleToggleList(
                          'watchlist',
                          detailKind,
                          (detailKind === 'drama' ? detailDrama?.id : detailMovie?.id) || 1
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-blue-400" />
                      My List
                    </button>
                    <button
                      onClick={() =>
                        handleToggleList(
                          'favorite',
                          detailKind,
                          (detailKind === 'drama' ? detailDrama?.id : detailMovie?.id) || 1
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-400" />
                      Favorit
                    </button>
                  </div>
                </div>
              </div>

              {/* Seasons & Episode List for Drama */}
              {detailKind === 'drama' && (
                <div className="space-y-3 border-t border-slate-800 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-extrabold text-white">
                      Daftar Season & Episode ({detailEpisodes.length} Episode)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {detailSeasons.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setSelectedSeasonId(s.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            selectedSeasonId === s.id
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-900 text-slate-300 border border-slate-800'
                          }`}
                        >
                          {s.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentDramaEpisodesForSeason.map((ep) => (
                      <div
                        key={ep.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                          playback?.kind === 'episode' && playback.id === ep.id
                            ? 'border-red-600 bg-red-950/20'
                            : 'border-slate-800 bg-[#0C101E]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            Episode {ep.episodeNumber}: {ep.title}
                          </p>
                          <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{ep.synopsis}</p>
                          <p className="text-[10px] text-blue-300 mt-1">
                            {ep.durationMin} menit · {(ep.subtitles || []).map((s) => s.languageCode.toUpperCase()).join('/') || 'ID/EN'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => startPlay('episode', ep.id, 0)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-white" />
                            Putar
                          </button>
                          {ep.allowOfflineDownload && (
                            <button
                              disabled={downloadBusy}
                              onClick={() => handleOfflineDownload('episode', ep.id)}
                              title="Unduh Episode Offline"
                              className="p-2 rounded-lg border border-slate-700 bg-slate-900 text-blue-300 hover:bg-slate-800 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Ratings & User Reviews */}
              <div className="border-t border-slate-800 pt-5 space-y-4">
                <h3 className="text-sm font-extrabold text-white">
                  Rating & Ulasan Penonton ({detailReviews.length})
                </h3>
                <form onSubmit={handleSubmitReview} className="flex flex-col sm:flex-row gap-2.5">
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-amber-400 font-bold"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        ★ {n} Bintang
                      </option>
                    ))}
                  </select>
                  <input
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Tulis ulasan jujur Anda tentang alur cerita atau sinematografi..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    disabled={reviewBusy}
                    type="submit"
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    {reviewBusy ? 'Mengirim...' : 'Kirim Ulasan'}
                  </button>
                </form>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {detailReviews.map((rv) => (
                    <div key={rv.id} className="rounded-xl border border-slate-800 bg-[#0C101E] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{rv.authorName}</span>
                        <span className="text-amber-400 font-bold">{'★'.repeat(rv.rating)}</span>
                      </div>
                      <p className="text-slate-300 mt-1">{rv.comment}</p>
                    </div>
                  ))}
                  {detailReviews.length === 0 && (
                    <p className="text-xs text-slate-500">Jadilah yang pertama memberikan ulasan.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN MANAGEMENT CONSOLE MODAL */}
      <EntertainmentAdminModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onRefreshCatalog={loadBootstrap}
        categories={categories}
        genres={genres}
      />
    </div>
  );
};
