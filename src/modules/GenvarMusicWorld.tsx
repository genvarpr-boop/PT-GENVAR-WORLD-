import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Disc3,
  Download,
  Flame,
  Heart,
  History,
  ListPlus,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  ThumbsUp,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { musicAudioEngine, type EqBands } from '../lib/music-audio-engine.ts';
import {
  clearAllOfflineTracks,
  getOfflineTracks,
  removeOfflineTrack,
  saveTrackOffline,
  type OfflineTrackRecord,
} from '../lib/music-offline-db.ts';
import type {
  MusicAlbumItem,
  MusicArtistItem,
  MusicCategoryItem,
  MusicCountryItem,
  MusicIconKey,
  MusicInstrumentItem,
  MusicLanguage,
  MusicPlaylistItem,
  MusicRecordingItem,
  MusicKaraokeRoomItem,
  MusicSiteSettingsItem,
  MusicTrackItem,
  MusicUserPreferencesItem,
} from '../types/ecosystem.ts';
import {
  GenvarDiscoLight,
  PersistentMusicPlayer,
} from '../components/music/MusicDiscoAndPlayer.tsx';
import {
  GenvarKaraokeStudio,
  GenvarMusicRecorder,
} from '../components/music/MusicKaraokeAndRecorder.tsx';
import {
  GenvarDjStudio,
  GenvarInstrumentsStudio,
} from '../components/music/MusicDjAndInstruments.tsx';
import {
  GenvarMusicAdminTab,
  GenvarMusicCommunityTab,
  GenvarMusicSettingsTab,
  GenvarOfflineDownloadsTab,
  GenvarWorldMusicTab,
} from '../components/music/MusicCommunityAndAdmin.tsx';
import { MUSIC_I18N, MusicCustomIcon } from '../components/music/MusicIconsAndI18n.tsx';

type MusicTab =
  | 'home'
  | 'genres'
  | 'gallery'
  | 'karaoke'
  | 'dj'
  | 'instruments'
  | 'disco'
  | 'recorder'
  | 'world'
  | 'community'
  | 'offline'
  | 'settings'
  | 'admin';

const DEFAULT_PREFS: MusicUserPreferencesItem = {
  id: 0,
  userId: 0,
  themeMode: 'dark',
  accentColor: '#D97706',
  bgStyle: 'concert',
  audioQuality: 'high',
  language: 'id',
  eqPresetJson: { bass: 2, lowMid: 0, mid: 0, highMid: 1, treble: 2 },
  notificationsEnabled: true,
  isProfilePublic: true,
  micGain: 100,
  cameraAllowed: false,
};

export const GenvarMusicWorld: React.FC<{ onBackHome?: () => void }> = ({ onBackHome }) => {
  const { firebaseUser, dbUser, isOwner, isAdmin, authFetch } = useAuth();
  const isSignedIn = Boolean(firebaseUser && dbUser);

  const [activeTab, setActiveTab] = useState<MusicTab>('home');
  const [loading, setLoading] = useState(true);
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Server data
  const [settings, setSettings] = useState<MusicSiteSettingsItem>({
    id: 1,
    brandName: 'GENVAR MUSIC WORLD',
    slogan: 'Satu Dunia, Sejuta Musik, Satu Panggung Hiburan.',
    parentCompany: 'PT GENVAR WORLD',
    primaryColor: '#D97706',
    accentColor: '#0284C7',
    heroBannerUrl: '/src/assets/images/music_world_hero_1795423641072.jpg',
    logoUrl: '',
    defaultAudioQuality: 'high',
    customIconsJson: {},
    updatedByEmail: '',
    updatedAt: '',
  });
  const [categories, setCategories] = useState<MusicCategoryItem[]>([]);
  const [countries, setCountries] = useState<MusicCountryItem[]>([]);
  const [artists, setArtists] = useState<MusicArtistItem[]>([]);
  const [albums, setAlbums] = useState<MusicAlbumItem[]>([]);
  const [tracks, setTracks] = useState<MusicTrackItem[]>([]);
  const [playlists, setPlaylists] = useState<MusicPlaylistItem[]>([]);
  const [instruments, setInstruments] = useState<MusicInstrumentItem[]>([]);
  const [publicRecordings, setPublicRecordings] = useState<MusicRecordingItem[]>([]);
  const [myRecordings, setMyRecordings] = useState<MusicRecordingItem[]>([]);
  const [karaokeRooms, setKaraokeRooms] = useState<MusicKaraokeRoomItem[]>([]);

  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [likedIds, setLikedIds] = useState<number[]>([]);
  const [followedArtistIds, setFollowedArtistIds] = useState<number[]>([]);
  const [historyIds, setHistoryIds] = useState<number[]>([]);
  const [prefs, setPrefs] = useState<MusicUserPreferencesItem>(DEFAULT_PREFS);
  const [offlineRecords, setOfflineRecords] = useState<OfflineTrackRecord[]>([]);

  // Filters & Gallery search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenreSlug, setSelectedGenreSlug] = useState<string>('all');
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<string>('all');
  const [galleryView, setGalleryView] = useState<'songs' | 'albums' | 'artists' | 'playlists' | 'editors'>('songs');

  // Playlist Creator
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [showNewPlaylistBox, setShowNewPlaylistBox] = useState(false);

  // Audio player synced state
  const [playerState, setPlayerState] = useState(() => musicAudioEngine.getState());
  const [repeatMode, setRepeatMode] = useState<'off' | 'one' | 'all'>('all');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 3200);
  };

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await authFetch('/api/music/bootstrap');
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings(data.settings);
        setCategories(data.categories || []);
        setCountries(data.countries || []);
        setArtists(data.artists || []);
        setAlbums(data.albums || []);
        setTracks(data.tracks || []);
        setPlaylists(data.playlists || []);
        setInstruments(data.instruments || []);
        setPublicRecordings(data.publicRecordings || []);
        setMyRecordings(data.myRecordings || []);
        setKaraokeRooms(data.karaokeRooms || []);
        if (data.userState) {
          setFavoriteIds(data.userState.favoriteTrackIds || []);
          setLikedIds(data.userState.likedTrackIds || []);
          setFollowedArtistIds(data.userState.followedArtistIds || []);
          setHistoryIds(data.userState.historyTrackIds || []);
          if (data.userState.preferences) {
            setPrefs(data.userState.preferences);
            musicAudioEngine.setEqualizer(data.userState.preferences.eqPresetJson);
          }
        }
      }
    } catch {
      // Offline fallback from IndexedDB below
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  const refreshOfflineList = useCallback(async () => {
    const list = await getOfflineTracks();
    setOfflineRecords(list);
  }, []);

  useEffect(() => {
    void loadBootstrap();
    void refreshOfflineList();
    const unsub = musicAudioEngine.subscribe(() => setPlayerState(musicAudioEngine.getState()));

    const onOn = () => setIsBrowserOffline(false);
    const onOff = () => setIsBrowserOffline(true);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);

    return () => {
      unsub();
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, [loadBootstrap, refreshOfflineList]);

  const activeQueue = useMemo(() => {
    if (tracks.length > 0) return tracks;
    return offlineRecords.map((r) => r.track);
  }, [tracks, offlineRecords]);

  const handlePlayTrack = useCallback(
    async (track: MusicTrackItem) => {
      const offlineHit = offlineRecords.find((r) => r.trackId === track.id);
      const blobUrl = offlineHit?.audioBlob ? URL.createObjectURL(offlineHit.audioBlob) : undefined;
      await musicAudioEngine.playTrack(track, blobUrl);
      if (!isBrowserOffline) {
        void authFetch(`/api/music/tracks/${track.id}/play`, { method: 'POST' });
        setHistoryIds((prev) => [track.id, ...prev.filter((x) => x !== track.id)].slice(0, 30));
      }
    },
    [authFetch, isBrowserOffline, offlineRecords]
  );

  const handleNextTrack = useCallback(() => {
    if (activeQueue.length === 0) return;
    if (repeatMode === 'one' && playerState.track) {
      void handlePlayTrack(playerState.track);
      return;
    }
    if (shuffleOn) {
      const rnd = activeQueue[Math.floor(Math.random() * activeQueue.length)];
      void handlePlayTrack(rnd);
      return;
    }
    const curIdx = activeQueue.findIndex((t) => t.id === playerState.track?.id);
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % activeQueue.length : 0;
    void handlePlayTrack(activeQueue[nextIdx]);
  }, [activeQueue, handlePlayTrack, playerState.track, repeatMode, shuffleOn]);

  const handlePrevTrack = useCallback(() => {
    if (activeQueue.length === 0) return;
    const curIdx = activeQueue.findIndex((t) => t.id === playerState.track?.id);
    const prevIdx = curIdx > 0 ? curIdx - 1 : activeQueue.length - 1;
    void handlePlayTrack(activeQueue[prevIdx]);
  }, [activeQueue, handlePlayTrack, playerState.track]);

  useEffect(() => {
    musicAudioEngine.setOnTrackEnded(() => {
      if (repeatMode !== 'off' || shuffleOn) {
        handleNextTrack();
      }
    });
  }, [handleNextTrack, repeatMode, shuffleOn]);

  const handleToggleFavorite = async (trackId: number) => {
    if (!isSignedIn) {
      notify('Masuk GENVAR ACCOUNT terlebih dahulu untuk menyimpan musik favorit.');
      return;
    }
    const res = await authFetch(`/api/music/tracks/${trackId}/favorite`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setFavoriteIds((prev) =>
        data.favorited ? [...prev, trackId] : prev.filter((id) => id !== trackId)
      );
    }
  };

  const handleToggleLike = async (trackId: number) => {
    if (!isSignedIn) {
      notify('Masuk GENVAR ACCOUNT untuk menyukai lagu.');
      return;
    }
    const res = await authFetch(`/api/music/tracks/${trackId}/like`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setLikedIds((prev) => (data.liked ? [...prev, trackId] : prev.filter((id) => id !== trackId)));
      setTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, likesCount: data.likesCount } : t))
      );
    }
  };

  const handleSaveOffline = async (track: MusicTrackItem) => {
    try {
      await saveTrackOffline(track);
      await refreshOfflineList();
      notify(`"${track.title}" berhasil disimpan untuk Mode Offline!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan offline.');
    }
  };

  const lang = (prefs.language || 'id') as MusicLanguage;
  const dict = MUSIC_I18N[lang] || MUSIC_I18N.id;
  const isDark = prefs.themeMode !== 'light';

  const filteredTracks = useMemo(() => {
    return activeQueue.filter((t) => {
      if (selectedGenreSlug !== 'all' && t.categorySlug !== selectedGenreSlug) return false;
      if (selectedCountryFilter !== 'all' && t.countryCode !== selectedCountryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.artistName.toLowerCase().includes(q) ||
          t.categorySlug.toLowerCase().includes(q) ||
          t.countryCode.toLowerCase().includes(q) ||
          t.regionLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeQueue, searchQuery, selectedCountryFilter, selectedGenreSlug]);

  const featuredToday = tracks.filter((t) => t.isFeaturedToday);
  const trendingTracks = tracks.filter((t) => t.isTrending);
  const newestTracks = [...tracks].sort((a, b) => b.id - a.id);
  const popularTracks = [...tracks].sort((a, b) => b.playsCount - a.playsCount);
  const favoriteTracks = tracks.filter((t) => favoriteIds.includes(t.id));
  const historyTracks = historyIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is MusicTrackItem => Boolean(t));
  const recommendedTracks = useMemo(() => {
    const favGenres = new Set(favoriteTracks.map((f) => f.categorySlug));
    const list = tracks.filter((t) => favGenres.has(t.categorySlug) && !favoriteIds.includes(t.id));
    return list.length > 0 ? list : tracks.filter((t) => t.isEditorPick);
  }, [favoriteIds, favoriteTracks, tracks]);

  const offlineIds = offlineRecords.map((r) => r.trackId);

  const navTabs: Array<{ id: MusicTab; label: string; iconKey: MusicIconKey; adminOnly?: boolean }> = [
    { id: 'home', label: dict.tabs.home, iconKey: 'music_home' },
    { id: 'genres', label: dict.tabs.genres, iconKey: 'music_genres' },
    { id: 'gallery', label: dict.tabs.gallery, iconKey: 'music_gallery' },
    { id: 'karaoke', label: dict.tabs.karaoke, iconKey: 'music_karaoke' },
    { id: 'dj', label: dict.tabs.dj, iconKey: 'music_dj' },
    { id: 'instruments', label: dict.tabs.instruments, iconKey: 'music_instruments' },
    { id: 'disco', label: dict.tabs.disco, iconKey: 'music_disco' },
    { id: 'recorder', label: dict.tabs.recorder, iconKey: 'music_recorder' },
    { id: 'world', label: dict.tabs.world, iconKey: 'music_world' },
    { id: 'community', label: dict.tabs.community, iconKey: 'music_community' },
    { id: 'offline', label: dict.tabs.offline, iconKey: 'music_gallery' },
    { id: 'settings', label: dict.tabs.settings, iconKey: 'music_logo' },
    { id: 'admin', label: dict.tabs.admin, iconKey: 'music_admin', adminOnly: true },
  ];

  const renderTrackRow = (t: MusicTrackItem) => {
    const isCur = playerState.track?.id === t.id;
    const isFav = favoriteIds.includes(t.id);
    const isLiked = likedIds.includes(t.id);
    const isOffline = offlineIds.includes(t.id);

    return (
      <div
        key={t.id}
        className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors ${
          isCur
            ? 'border-amber-500 bg-amber-500/10'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] hover:border-amber-400/60'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => {
              if (isCur) musicAudioEngine.togglePlayPause();
              else void handlePlayTrack(t);
            }}
            className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-slate-700 group cursor-pointer"
          >
            <img src={t.coverUrl} alt={t.title} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/45 flex items-center justify-center text-white">
              {isCur && playerState.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </div>
          </button>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate">{t.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {t.artistName} · {t.categorySlug} · {t.countryCode} · {t.bpm} BPM
            </p>
            <p className="text-[11px] text-slate-400 font-mono-tabular truncate">
              {t.playsCount.toLocaleString('id-ID')} putar · {t.licenseOwner}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => void handleToggleLike(t.id)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-mono-tabular cursor-pointer ${
              isLiked
                ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-400'
            }`}
            title="Suka"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            {t.likesCount}
          </button>
          <button
            onClick={() => void handleToggleFavorite(t.id)}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              isFav
                ? 'border-rose-500 bg-rose-500/15 text-rose-500'
                : 'border-slate-300 dark:border-slate-700 text-slate-400'
            }`}
            title="Favorit"
          >
            <Heart className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => void handleSaveOffline(t)}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              isOffline
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                : 'border-slate-300 dark:border-slate-700 text-slate-400 hover:border-amber-400'
            }`}
            title={dict.offlineReady}
          >
            {isOffline ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => {
              void handlePlayTrack(t);
              setActiveTab('karaoke');
            }}
            className="hidden sm:inline-flex rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-500 px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap cursor-pointer"
          >
            Karaoke
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={isDark ? 'dark' : ''}>
      <div
        className={`rounded-3xl border min-h-[80vh] p-4 sm:p-6 space-y-6 transition-colors ${
          isDark
            ? 'border-slate-800 bg-[#080B14] text-slate-100'
            : 'border-slate-200 bg-slate-50 text-slate-900'
        }`}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        {/* Top Brand Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            {onBackHome && (
              <button
                onClick={onBackHome}
                className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-amber-500 cursor-pointer"
                title="Kembali ke Dashboard PT GENVAR WORLD"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg"
              style={{ backgroundColor: prefs.accentColor || settings.primaryColor }}
            >
              <MusicCustomIcon
                iconKey="music_logo"
                customUrl={settings.customIconsJson?.music_logo || settings.logoUrl}
                size={24}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold font-display tracking-tight truncate">
                  {settings.brandName}
                </h1>
                {isBrowserOffline && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-500">
                    <WifiOff className="w-3.5 h-3.5" /> OFFLINE
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {settings.parentCompany} · {dict.slogan}
              </p>
            </div>
          </div>

          {/* Global Quick Search */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab === 'home' && e.target.value.trim()) {
                    setActiveTab('gallery');
                  }
                }}
                placeholder={dict.searchPlaceholder}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1525] pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {navTabs
            .filter((tab) => !tab.adminOnly || isOwner || isAdmin)
            .map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] hover:border-amber-400'
                  }`}
                >
                  <MusicCustomIcon
                    iconKey={tab.iconKey}
                    customUrl={settings.customIconsJson?.[tab.iconKey]}
                    size={15}
                  />
                  {tab.label}
                </button>
              );
            })}
        </div>

        {toastMsg && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-500">
            {toastMsg}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Memuat katalog & studio musik PT GENVAR WORLD...
          </div>
        ) : (
          <>
            {/* 1. BERANDA MUSIK */}
            {activeTab === 'home' && (
              <div className="space-y-8">
                {/* Hero Stage Banner */}
                <section className="relative rounded-2xl border border-slate-800 overflow-hidden bg-[#0E1525] text-white">
                  <img
                    src={settings.heroBannerUrl}
                    alt="GENVAR MUSIC WORLD Concert Stage"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                  />
                  <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="max-w-2xl space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                        PT GENVAR WORLD · PUSAT HIBURAN MUSIK INTERNASIONAL
                      </p>
                      <h2 className="text-2xl sm:text-4xl font-extrabold font-display tracking-tight">
                        {settings.slogan}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Nikmati musik Nusantara & dunia, panggung karaoke lirik otomatis, studio DJ dual-deck, 16 alat musik virtual interaktif, disco light panggung, rekaman suara & video, hingga pemutar offline.
                      </p>
                      <div className="flex flex-wrap gap-2.5 pt-2">
                        <button
                          onClick={() => tracks[0] && void handlePlayTrack(tracks[0])}
                          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-5 py-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          {dict.playNow}
                        </button>
                        <button
                          onClick={() => setActiveTab('karaoke')}
                          className="rounded-xl border border-white/30 bg-black/40 hover:bg-white/10 px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                        >
                          Buka Karaoke
                        </button>
                        <button
                          onClick={() => setActiveTab('dj')}
                          className="rounded-xl border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 px-4 py-2.5 text-xs font-bold text-sky-200 whitespace-nowrap cursor-pointer"
                        >
                          Buka DJ Studio
                        </button>
                        <button
                          onClick={() => setActiveTab('instruments')}
                          className="rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-4 py-2.5 text-xs font-bold text-amber-200 whitespace-nowrap cursor-pointer"
                        >
                          16 Alat Musik
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
                      <div className="rounded-xl border border-white/15 bg-black/45 p-3.5">
                        <p className="text-slate-400">Katalog Berlisensi</p>
                        <p className="text-xl font-extrabold font-mono-tabular text-amber-400">
                          {tracks.length} Lagu
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/15 bg-black/45 p-3.5">
                        <p className="text-slate-400">Genre & Daerah</p>
                        <p className="text-xl font-extrabold font-mono-tabular text-sky-400">
                          {categories.length} Kategori
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/15 bg-black/45 p-3.5">
                        <p className="text-slate-400">Alat Musik Virtual</p>
                        <p className="text-xl font-extrabold font-mono-tabular text-emerald-400">
                          {instruments.length} Studio
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/15 bg-black/45 p-3.5">
                        <p className="text-slate-400">Negara & Bahasa</p>
                        <p className="text-xl font-extrabold font-mono-tabular text-white">
                          {countries.length} Negara
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Pilihan Hari Ini & Sedang Ramai */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold font-display flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        {dict.featuredToday}
                      </h3>
                      <button
                        onClick={() => setActiveTab('gallery')}
                        className="text-xs font-semibold text-amber-500 hover:underline cursor-pointer"
                      >
                        Lihat Galeri
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {(featuredToday.length > 0 ? featuredToday : tracks).slice(0, 4).map(renderTrackRow)}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold font-display flex items-center gap-2">
                        <Flame className="w-4 h-4 text-rose-500" />
                        Musik yang Sedang Ramai & Populer
                      </h3>
                      <button
                        onClick={() => setActiveTab('disco')}
                        className="text-xs font-semibold text-sky-500 hover:underline cursor-pointer"
                      >
                        Nyalakan Disco Light
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {(trendingTracks.length > 0 ? trendingTracks : popularTracks).slice(0, 4).map(renderTrackRow)}
                    </div>
                  </div>
                </section>

                {/* Playlist Pribadi & Publik + Favorit + Riwayat + Rekomendasi */}
                <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Playlists */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <ListPlus className="w-4 h-4 text-amber-500" />
                        Playlist Resmi & Pribadi
                      </h3>
                      {isSignedIn && (
                        <button
                          onClick={() => setShowNewPlaylistBox((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 text-slate-950 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Baru
                        </button>
                      )}
                    </div>
                    {showNewPlaylistBox && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!newPlaylistTitle.trim()) return;
                          const res = await authFetch('/api/music/playlists', {
                            method: 'POST',
                            body: JSON.stringify({
                              title: newPlaylistTitle.trim(),
                              isPublic: true,
                              trackIds: tracks.slice(0, 3).map((x) => x.id),
                            }),
                          });
                          if (res.ok) {
                            setNewPlaylistTitle('');
                            setShowNewPlaylistBox(false);
                            await loadBootstrap();
                          }
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={newPlaylistTitle}
                          onChange={(e) => setNewPlaylistTitle(e.target.value)}
                          placeholder="Nama playlist baru..."
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
                        />
                        <button type="submit" className="rounded-lg bg-sky-600 text-white px-3 text-xs font-bold cursor-pointer">
                          Buat
                        </button>
                      </form>
                    )}
                    <div className="space-y-2">
                      {playlists.map((pl) => (
                        <button
                          key={pl.id}
                          onClick={() => {
                            const firstId = pl.trackIdsJson[0];
                            const tr = tracks.find((x) => x.id === firstId) || tracks[0];
                            if (tr) void handlePlayTrack(tr);
                          }}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left text-xs hover:border-amber-400 cursor-pointer"
                        >
                          <p className="font-bold truncate">{pl.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {pl.ownerName} · {pl.trackIdsJson.length} lagu
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Favorit & Rekomendasi Otomatis */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <Heart className="w-4 h-4 text-rose-500" />
                      Musik Favorit & Rekomendasi
                    </h3>
                    {favoriteTracks.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Klik ikon hati pada lagu untuk membangun favorit Anda. Berikut rekomendasi otomatis untuk Anda:
                      </p>
                    ) : null}
                    <div className="space-y-2">
                      {(favoriteTracks.length > 0 ? favoriteTracks : recommendedTracks).slice(0, 4).map((t) => (
                        <button
                          key={t.id}
                          onClick={() => void handlePlayTrack(t)}
                          className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-left text-xs hover:border-amber-400 cursor-pointer"
                        >
                          <span className="font-bold truncate">{t.title}</span>
                          <span className="text-amber-500 font-semibold shrink-0 ml-2">Putar</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Terbaru & Riwayat Pemutaran */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <History className="w-4 h-4 text-sky-500" />
                      {historyTracks.length > 0 ? 'Riwayat Pemutaran Terbaru' : dict.newest}
                    </h3>
                    <div className="space-y-2">
                      {(historyTracks.length > 0 ? historyTracks : newestTracks).slice(0, 4).map((t) => (
                        <button
                          key={t.id}
                          onClick={() => void handlePlayTrack(t)}
                          className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-left text-xs hover:border-sky-400 cursor-pointer"
                        >
                          <span className="truncate font-semibold">{t.title}</span>
                          <span className="text-[11px] text-slate-500 shrink-0 ml-2">{t.categorySlug}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* 2. PUSAT JENIS MUSIK (24 Genre + 8 Daerah Nusantara) */}
            {activeTab === 'genres' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold font-display">Pusat Jenis Musik & Musik Daerah Nusantara</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pilih genre atau kategori musik daerah untuk mendengarkan lagu sesuai selera Anda.
                  </p>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-amber-500 uppercase tracking-wider">
                    Kategori Genre Lengkap ({categories.filter((c) => c.groupType === 'genre').length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                    {categories
                      .filter((c) => c.groupType === 'genre')
                      .map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setSelectedGenreSlug(c.slug);
                            setActiveTab('gallery');
                          }}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] hover:border-amber-500 p-3 text-left text-xs transition-colors cursor-pointer"
                        >
                          <p className="font-bold truncate">{c.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                            {c.description}
                          </p>
                        </button>
                      ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-sky-500 uppercase tracking-wider">
                    Kategori Khusus Musik Daerah Nusantara ({categories.filter((c) => c.groupType === 'regional').length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {categories
                      .filter((c) => c.groupType === 'regional')
                      .map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setSelectedGenreSlug(c.slug);
                            setActiveTab('gallery');
                          }}
                          className="rounded-xl border border-sky-500/30 bg-sky-500/5 hover:border-sky-400 p-4 text-left text-xs transition-colors cursor-pointer"
                        >
                          <p className="font-bold text-sm">{c.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{c.description}</p>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. GENVAR MUSIC GALLERY */}
            {activeTab === 'gallery' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold font-display">GENVAR MUSIC GALLERY</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Koleksi resmi PT GENVAR WORLD: Lagu Studio & Kreator, Album, Artis/Band/DJ, Playlist & Pilihan Editor.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {(
                      [
                        ['songs', `Lagu (${filteredTracks.length})`],
                        ['albums', `Album (${albums.length})`],
                        ['artists', `Artis & DJ (${artists.length})`],
                        ['playlists', `Playlist (${playlists.length})`],
                        ['editors', 'Pilihan Editor'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        onClick={() => setGalleryView(k)}
                        className={`rounded-xl px-3 py-1.5 font-bold border whitespace-nowrap cursor-pointer ${
                          galleryView === k
                            ? 'border-amber-500 bg-amber-500 text-slate-950'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <select
                    value={selectedGenreSlug}
                    onChange={(e) => setSelectedGenreSlug(e.target.value)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1525] px-3 py-2"
                  >
                    <option value="all">Semua Genre & Daerah</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedCountryFilter}
                    onChange={(e) => setSelectedCountryFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1525] px-3 py-2"
                  >
                    <option value="all">Semua Negara</option>
                    {countries.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  {(selectedGenreSlug !== 'all' || selectedCountryFilter !== 'all' || searchQuery) && (
                    <button
                      onClick={() => {
                        setSelectedGenreSlug('all');
                        setSelectedCountryFilter('all');
                        setSearchQuery('');
                      }}
                      className="text-amber-500 font-semibold hover:underline cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>

                {galleryView === 'songs' && (
                  <div className="space-y-2.5">
                    {filteredTracks.length === 0 ? (
                      <p className="text-xs text-slate-500 py-8 text-center">
                        Tidak ditemukan lagu yang cocok dengan filter tersebut.
                      </p>
                    ) : (
                      filteredTracks.map(renderTrackRow)
                    )}
                  </div>
                )}

                {galleryView === 'editors' && (
                  <div className="space-y-2.5">
                    {tracks.filter((t) => t.isEditorPick).map(renderTrackRow)}
                  </div>
                )}

                {galleryView === 'albums' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {albums.map((alb) => (
                      <div
                        key={alb.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden"
                      >
                        <img src={alb.coverUrl} alt={alb.title} className="w-full h-36 object-cover" />
                        <div className="p-4 text-xs space-y-1">
                          <p className="font-bold text-sm">{alb.title}</p>
                          <p className="text-slate-500">{alb.artistName} · {alb.releaseYear}</p>
                          <p className="text-[11px] text-amber-500">{alb.licenseType}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {galleryView === 'artists' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {artists.map((art) => (
                      <div
                        key={art.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 text-xs space-y-2"
                      >
                        <div className="flex items-center gap-3">
                          <img src={art.avatarUrl} alt={art.name} className="w-12 h-12 rounded-xl object-cover" />
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate">{art.name}</p>
                            <p className="text-slate-500 uppercase text-[10px]">
                              {art.artistType} · {art.countryCode} · {art.followerCount.toLocaleString('id-ID')} pengikut
                            </p>
                          </div>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">{art.bio}</p>
                      </div>
                    ))}
                  </div>
                )}

                {galleryView === 'playlists' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {playlists.map((pl) => (
                      <div
                        key={pl.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 text-xs space-y-2"
                      >
                        <p className="font-bold text-sm">{pl.title}</p>
                        <p className="text-slate-500">{pl.description}</p>
                        <button
                          onClick={() => {
                            const firstId = pl.trackIdsJson[0];
                            const tr = tracks.find((t) => t.id === firstId) || tracks[0];
                            if (tr) void handlePlayTrack(tr);
                          }}
                          className="rounded-lg bg-amber-500 text-slate-950 px-3 py-1.5 font-bold cursor-pointer"
                        >
                          Putar Playlist ({pl.trackIdsJson.length} lagu)
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4. GENVAR KARAOKE */}
            {activeTab === 'karaoke' && (
              <GenvarKaraokeStudio
                tracks={tracks}
                currentTrack={playerState.track}
                isPlaying={playerState.isPlaying}
                currentTimeSec={playerState.currentTimeSec}
                karaokeRooms={karaokeRooms}
                isSignedIn={isSignedIn}
                onSelectTrack={(t) => void handlePlayTrack(t)}
                onTogglePlay={() => musicAudioEngine.togglePlayPause()}
                onCreateRoom={async (payload) => {
                  const res = await authFetch('/api/music/karaoke-rooms', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (res.ok) await loadBootstrap();
                }}
                onJoinRoom={async (roomId, score) => {
                  const res = await authFetch(`/api/music/karaoke-rooms/${roomId}/join`, {
                    method: 'POST',
                    body: JSON.stringify({ score }),
                  });
                  if (res.ok) {
                    notify('Berhasil bergabung & skor tercatat!');
                    await loadBootstrap();
                  }
                }}
                onSaveRecording={async (payload) => {
                  const res = await authFetch('/api/music/recordings', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (res.ok) await loadBootstrap();
                }}
              />
            )}

            {/* 5. GENVAR DJ STUDIO */}
            {activeTab === 'dj' && (
              <GenvarDjStudio
                tracks={tracks}
                isSignedIn={isSignedIn}
                onSaveMix={async (payload) => {
                  const res = await authFetch('/api/music/recordings', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (res.ok) {
                    notify('Rekaman Live Mix DJ berhasil disimpan ke Koleksi & Komunitas!');
                    await loadBootstrap();
                  }
                }}
              />
            )}

            {/* 6. 16 ALAT MUSIK VIRTUAL */}
            {activeTab === 'instruments' && (
              <GenvarInstrumentsStudio
                instruments={instruments}
                isSignedIn={isSignedIn}
                onSaveRecording={async (payload) => {
                  const res = await authFetch('/api/music/recordings', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (res.ok) {
                    notify('Rekaman Alat Musik Virtual berhasil disimpan!');
                    await loadBootstrap();
                  }
                }}
              />
            )}

            {/* 7. GENVAR DISCO LIGHT */}
            {activeTab === 'disco' && <GenvarDiscoLight isPlaying={playerState.isPlaying} />}

            {/* 8. GENVAR MUSIC RECORDER */}
            {activeTab === 'recorder' && (
              <GenvarMusicRecorder
                recordings={myRecordings}
                isSignedIn={isSignedIn}
                onSaveRecording={async (payload) => {
                  const res = await authFetch('/api/music/recordings', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                  });
                  if (res.ok) {
                    notify('Rekaman berhasil disimpan ke cloud!');
                    await loadBootstrap();
                  }
                }}
                onRenameRecording={async (id, title, isPublic) => {
                  const res = await authFetch(`/api/music/recordings/${id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ title, isPublic }),
                  });
                  if (res.ok) await loadBootstrap();
                }}
                onDeleteRecording={async (id) => {
                  const res = await authFetch(`/api/music/recordings/${id}`, { method: 'DELETE' });
                  if (res.ok) await loadBootstrap();
                }}
              />
            )}

            {/* 9. GENVAR MUSIC WORLD INTERNASIONAL */}
            {activeTab === 'world' && (
              <GenvarWorldMusicTab
                countries={countries}
                tracks={tracks}
                artists={artists}
                playlists={playlists}
                language={lang}
                onChangeLanguage={(nextLang) => {
                  const updated = { ...prefs, language: nextLang };
                  setPrefs(updated);
                  if (isSignedIn) {
                    void authFetch('/api/music/preferences', {
                      method: 'PUT',
                      body: JSON.stringify(updated),
                    });
                  }
                }}
                onPlayTrack={(t) => void handlePlayTrack(t)}
              />
            )}

            {/* 10. KOMUNITAS MUSIK */}
            {activeTab === 'community' && (
              <GenvarMusicCommunityTab
                tracks={tracks}
                artists={artists}
                categories={categories}
                publicRecordings={publicRecordings}
                followedArtistIds={followedArtistIds}
                isSignedIn={isSignedIn}
                authFetch={authFetch}
                onFollowArtist={async (artistId) => {
                  const res = await authFetch(`/api/music/artists/${artistId}/follow`, { method: 'POST' });
                  if (res.ok) {
                    const data = await res.json();
                    setFollowedArtistIds((prev) =>
                      data.following ? [...prev, artistId] : prev.filter((id) => id !== artistId)
                    );
                    await loadBootstrap();
                  }
                }}
                onPlayTrack={(t) => void handlePlayTrack(t)}
                onRefreshBootstrap={loadBootstrap}
              />
            )}

            {/* 11. PENGELOLA UNDUHAN OFFLINE */}
            {activeTab === 'offline' && (
              <GenvarOfflineDownloadsTab
                offlineRecords={offlineRecords}
                isBrowserOffline={isBrowserOffline}
                onPlayOfflineTrack={(rec) => void handlePlayTrack(rec.track)}
                onRemoveOffline={async (id) => {
                  await removeOfflineTrack(id);
                  await refreshOfflineList();
                }}
                onClearAllOffline={async () => {
                  await clearAllOfflineTracks();
                  await refreshOfflineList();
                }}
              />
            )}

            {/* 12. PENGATURAN LENGKAP */}
            {activeTab === 'settings' && (
              <GenvarMusicSettingsTab
                prefs={prefs}
                dbUser={dbUser}
                isSignedIn={isSignedIn}
                onSavePrefs={async (next) => {
                  setPrefs(next);
                  musicAudioEngine.setEqualizer(next.eqPresetJson);
                  if (isSignedIn) {
                    await authFetch('/api/music/preferences', {
                      method: 'PUT',
                      body: JSON.stringify(next),
                    });
                  }
                }}
              />
            )}

            {/* 13. ADMIN PT GENVAR WORLD */}
            {activeTab === 'admin' && (isOwner || isAdmin) && (
              <GenvarMusicAdminTab
                settings={settings}
                categories={categories}
                countries={countries}
                tracks={tracks}
                instruments={instruments}
                authFetch={authFetch}
                onRefreshBootstrap={loadBootstrap}
              />
            )}
          </>
        )}

        {/* Persistent Mini-Player Active Across All Pages */}
        <PersistentMusicPlayer
          currentTrack={playerState.track}
          queue={activeQueue}
          isPlaying={playerState.isPlaying}
          currentTimeSec={playerState.currentTimeSec}
          durationSec={playerState.durationSec}
          repeatMode={repeatMode}
          shuffleOn={shuffleOn}
          favoriteIds={favoriteIds}
          offlineSavedIds={offlineIds}
          eqBands={prefs.eqPresetJson}
          onTogglePlay={() => musicAudioEngine.togglePlayPause()}
          onNext={handleNextTrack}
          onPrev={handlePrevTrack}
          onToggleRepeat={() =>
            setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
          }
          onToggleShuffle={() => setShuffleOn((s) => !s)}
          onSelectTrack={(t) => void handlePlayTrack(t)}
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
          onSaveOffline={(t) => void handleSaveOffline(t)}
          onUpdateEq={(eq: EqBands) => setPrefs((p) => ({ ...p, eqPresetJson: eq }))}
        />
      </div>
    </div>
  );
};
