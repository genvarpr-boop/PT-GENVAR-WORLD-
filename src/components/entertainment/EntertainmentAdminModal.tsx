import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Film,
  Layers,
  Plus,
  Radio,
  ShieldCheck,
  Subtitles,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { megaApiFetch, formatIdr } from '../mega/mega-types.ts';
import type {
  EntertainmentCategoryItem,
  EntertainmentDramaItem,
  EntertainmentEpisodeItem,
  EntertainmentGenreItem,
  EntertainmentLiveChannelItem,
  EntertainmentMovieItem,
  EntertainmentSeasonItem,
} from '../../types/ecosystem.ts';

interface SubscriptionTx {
  id: number;
  creatorId: number;
  description: string;
  amountIdr: number;
  paymentMethod: string;
  referenceCode: string;
  status: string;
  createdAt: string;
}

interface EntertainmentAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshCatalog: () => Promise<void>;
  categories: EntertainmentCategoryItem[];
  genres: EntertainmentGenreItem[];
}

type AdminTab = 'drama' | 'episode' | 'movie' | 'subtitle' | 'category' | 'live' | 'subscriptions';

export const EntertainmentAdminModal: React.FC<EntertainmentAdminModalProps> = ({
  isOpen,
  onClose,
  onRefreshCatalog,
  categories,
  genres,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('drama');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [dramas, setDramas] = useState<EntertainmentDramaItem[]>([]);
  const [movies, setMovies] = useState<EntertainmentMovieItem[]>([]);
  const [liveChannels, setLiveChannels] = useState<EntertainmentLiveChannelItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionTx[]>([]);
  const [selectedDramaSeasons, setSelectedDramaSeasons] = useState<EntertainmentSeasonItem[]>([]);
  const [selectedDramaEpisodes, setSelectedDramaEpisodes] = useState<EntertainmentEpisodeItem[]>([]);

  // Drama Form
  const [dramaTitle, setDramaTitle] = useState('');
  const [dramaCategorySlug, setDramaCategorySlug] = useState('drama-korea');
  const [dramaSubcategory, setDramaSubcategory] = useState('Romance');
  const [dramaCountry, setDramaCountry] = useState('Korea Selatan');
  const [dramaYear, setDramaYear] = useState(2026);
  const [dramaDirector, setDramaDirector] = useState('');
  const [dramaCastText, setDramaCastText] = useState('');
  const [dramaGenres, setDramaGenres] = useState<string[]>(['Drama', 'Romance']);
  const [dramaSynopsis, setDramaSynopsis] = useState('');
  const [dramaPosterUrl, setDramaPosterUrl] = useState('/src/assets/images/drama_romance_poster_1795594307742.jpg');
  const [dramaBannerUrl, setDramaBannerUrl] = useState('/src/assets/images/entertainment_hero_backdrop_1795594307012.jpg');
  const [dramaAccessTier, setDramaAccessTier] = useState<'free' | 'premium' | 'vip'>('free');
  const [dramaIsDemo, setDramaIsDemo] = useState(false);
  const [dramaIsFeatured, setDramaIsFeatured] = useState(false);
  const [dramaIsTrending, setDramaIsTrending] = useState(true);
  const [dramaIsOriginal, setDramaIsOriginal] = useState(true);
  const [dramaAllowOffline, setDramaAllowOffline] = useState(true);
  const [dramaLicenseOwner, setDramaLicenseOwner] = useState('PT GENVAR WORLD Studio');
  const [dramaEp1Title, setDramaEp1Title] = useState('Episode 1');
  const [dramaEp1VideoUrl, setDramaEp1VideoUrl] = useState('/media/demo/gjtv_demo_720p.mp4');

  // Episode / Season Form
  const [epDramaId, setEpDramaId] = useState<number>(0);
  const [epSeasonId, setEpSeasonId] = useState<number>(0);
  const [newSeasonNum, setNewSeasonNum] = useState(2);
  const [newSeasonTitle, setNewSeasonTitle] = useState('Season 2');
  const [epNumber, setEpNumber] = useState(1);
  const [epTitle, setEpTitle] = useState('');
  const [epSynopsis, setEpSynopsis] = useState('');
  const [epDurationMin, setEpDurationMin] = useState(45);
  const [epIntroEndSec, setEpIntroEndSec] = useState(8);
  const [epVideoUrl, setEpVideoUrl] = useState('/media/demo/gjtv_demo_720p.mp4');
  const [epHlsUrl, setEpHlsUrl] = useState('/media/demo/hls/stream.m3u8');
  const [epAllowOffline, setEpAllowOffline] = useState(true);
  const [epIsDemo, setEpIsDemo] = useState(false);

  // Movie Form
  const [movTitle, setMovTitle] = useState('');
  const [movCategorySlug, setMovCategorySlug] = useState('film-indonesia');
  const [movCountry, setMovCountry] = useState('Indonesia');
  const [movYear, setMovYear] = useState(2026);
  const [movDurationMin, setMovDurationMin] = useState(110);
  const [movDirector, setMovDirector] = useState('');
  const [movCastText, setMovCastText] = useState('');
  const [movGenres, setMovGenres] = useState<string[]>(['Action', 'Drama']);
  const [movSynopsis, setMovSynopsis] = useState('');
  const [movPosterUrl, setMovPosterUrl] = useState('/src/assets/images/movie_scifi_poster_1795594308428.jpg');
  const [movBannerUrl, setMovBannerUrl] = useState('/src/assets/images/entertainment_hero_backdrop_1795594307012.jpg');
  const [movVideoUrl, setMovVideoUrl] = useState('/media/demo/gjtv_demo_1080p.mp4');
  const [movHlsUrl, setMovHlsUrl] = useState('/media/demo/hls/stream.m3u8');
  const [movAccessTier, setMovAccessTier] = useState<'free' | 'premium' | 'vip'>('free');
  const [movIsDemo, setMovIsDemo] = useState(false);
  const [movIsFeatured, setMovIsFeatured] = useState(false);
  const [movIsOriginal, setMovIsOriginal] = useState(true);
  const [movIsTrending, setMovIsTrending] = useState(true);
  const [movAllowOffline, setMovAllowOffline] = useState(true);
  const [movLicenseOwner, setMovLicenseOwner] = useState('PT GENVAR WORLD Studio');

  // Subtitle Form
  const [subTargetType, setSubTargetType] = useState<'movie' | 'episode'>('movie');
  const [subTargetId, setSubTargetId] = useState<number>(0);
  const [subLangCode, setSubLangCode] = useState('id');
  const [subLangLabel, setSubLangLabel] = useState('Bahasa Indonesia');
  const [subVttContent, setSubVttContent] = useState(
    'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\nSelamat menyaksikan di GENVAR WORLD Entertainment.'
  );
  const [subIsDefault, setSubIsDefault] = useState(true);

  // Category Form
  const [catName, setCatName] = useState('');
  const [catKind, setCatKind] = useState<'drama' | 'movie' | 'live'>('drama');
  const [catCountry, setCatCountry] = useState('INTL');
  const [catSubcategories, setCatSubcategories] = useState('');
  const [catDescription, setCatDescription] = useState('');

  // Live Channel Form
  const [liveTitle, setLiveTitle] = useState('');
  const [liveCat, setLiveCat] = useState('Live TV');
  const [liveDesc, setLiveDesc] = useState('');
  const [livePosterUrl, setLivePosterUrl] = useState('/src/assets/images/live_stage_concert_1795594308822.jpg');
  const [liveStreamUrl, setLiveStreamUrl] = useState('');
  const [liveHlsUrl, setLiveHlsUrl] = useState('');
  const [liveSchedule, setLiveSchedule] = useState('Setiap Hari 19:00 WIB');
  const [liveIsLive, setLiveIsLive] = useState(false);
  const [liveAccessTier, setLiveAccessTier] = useState<'free' | 'premium' | 'vip'>('free');

  const loadAdminOverview = async () => {
    try {
      const data = await megaApiFetch<{
        dramas: EntertainmentDramaItem[];
        movies: EntertainmentMovieItem[];
        liveChannels: EntertainmentLiveChannelItem[];
        subscriptions: SubscriptionTx[];
      }>('/api/entertainment/admin/overview');
      setDramas(data.dramas || []);
      setMovies(data.movies || []);
      setLiveChannels(data.liveChannels || []);
      setSubscriptions(data.subscriptions || []);
      if (data.dramas?.length && !epDramaId) {
        setEpDramaId(data.dramas[0].id);
      }
      if (data.movies?.length && !subTargetId) {
        setSubTargetId(data.movies[0].id);
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Gagal memuat konsol admin.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAdminOverview();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!epDramaId || !isOpen) return;
    megaApiFetch<{
      seasons: EntertainmentSeasonItem[];
      episodes: EntertainmentEpisodeItem[];
    }>(`/api/entertainment/dramas/${epDramaId}`)
      .then((res) => {
        setSelectedDramaSeasons(res.seasons || []);
        setSelectedDramaEpisodes(res.episodes || []);
        if (res.seasons?.length) {
          setEpSeasonId(res.seasons[0].id);
        } else {
          setEpSeasonId(0);
        }
        setEpNumber((res.episodes?.length || 0) + 1);
      })
      .catch(() => {});
  }, [epDramaId, isOpen]);

  if (!isOpen) return null;

  const readFileAsDataUrl = (file: File, onResult: (val: string) => void) => {
    if (file.size > 8 * 1024 * 1024) {
      setErrMsg('Ukuran file maksimal 8 MB untuk unggahan langsung browser.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onResult(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const readTextFile = (file: File, onResult: (val: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onResult(reader.result);
    };
    reader.readAsText(file);
  };

  const handleAddDrama = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    setNotice(null);
    try {
      await megaApiFetch('/api/entertainment/admin/dramas', {
        method: 'POST',
        body: JSON.stringify({
          title: dramaTitle,
          categorySlug: dramaCategorySlug,
          subcategory: dramaSubcategory,
          country: dramaCountry,
          releaseYear: dramaYear,
          director: dramaDirector,
          castJson: dramaCastText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          genresJson: dramaGenres,
          synopsis: dramaSynopsis,
          posterUrl: dramaPosterUrl,
          bannerUrl: dramaBannerUrl,
          accessTier: dramaAccessTier,
          isDemo: dramaIsDemo,
          isFeatured: dramaIsFeatured,
          isTrending: dramaIsTrending,
          isOriginal: dramaIsOriginal,
          allowOfflineDownload: dramaAllowOffline,
          licenseOwner: dramaLicenseOwner,
          firstEpisodeTitle: dramaEp1Title,
          firstEpisodeVideoUrl: dramaEp1VideoUrl,
        }),
      });
      setDramaTitle('');
      setDramaSynopsis('');
      setNotice('Serial drama berhasil ditambahkan ke katalog resmi PT GENVAR WORLD.');
      await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah drama.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSeason = async () => {
    if (!epDramaId) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await megaApiFetch<{ season: EntertainmentSeasonItem }>('/api/entertainment/admin/seasons', {
        method: 'POST',
        body: JSON.stringify({
          dramaId: epDramaId,
          seasonNumber: newSeasonNum,
          title: newSeasonTitle,
          releaseYear: 2026,
        }),
      });
      setSelectedDramaSeasons((prev) => [...prev, res.season]);
      setEpSeasonId(res.season.id);
      setNotice(`Season ${newSeasonNum} berhasil ditambahkan.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah season.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!epDramaId || !epSeasonId) {
      setErrMsg('Pilih drama dan season terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrMsg(null);
    try {
      await megaApiFetch('/api/entertainment/admin/episodes', {
        method: 'POST',
        body: JSON.stringify({
          dramaId: epDramaId,
          seasonId: epSeasonId,
          episodeNumber: epNumber,
          title: epTitle || `Episode ${epNumber}`,
          synopsis: epSynopsis,
          durationMin: epDurationMin,
          introEndSec: epIntroEndSec,
          videoUrl: epVideoUrl,
          hlsUrl: epHlsUrl,
          qualityUrlsJson: { '720p': epVideoUrl },
          allowOfflineDownload: epAllowOffline,
          isDemo: epIsDemo,
        }),
      });
      setEpTitle('');
      setEpSynopsis('');
      setNotice('Episode baru berhasil diterbitkan.');
      const detail = await megaApiFetch<{
        seasons: EntertainmentSeasonItem[];
        episodes: EntertainmentEpisodeItem[];
      }>(`/api/entertainment/dramas/${epDramaId}`);
      setSelectedDramaEpisodes(detail.episodes || []);
      setEpNumber((detail.episodes?.length || 0) + 1);
      await onRefreshCatalog();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah episode.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      await megaApiFetch('/api/entertainment/admin/movies', {
        method: 'POST',
        body: JSON.stringify({
          title: movTitle,
          categorySlug: movCategorySlug,
          country: movCountry,
          releaseYear: movYear,
          durationMin: movDurationMin,
          director: movDirector,
          castJson: movCastText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          genresJson: movGenres,
          synopsis: movSynopsis,
          posterUrl: movPosterUrl,
          bannerUrl: movBannerUrl,
          videoUrl: movVideoUrl,
          hlsUrl: movHlsUrl,
          qualityUrlsJson: { '720p': movVideoUrl, '1080p': movVideoUrl },
          accessTier: movAccessTier,
          isDemo: movIsDemo,
          isFeatured: movIsFeatured,
          isOriginal: movIsOriginal,
          isTrending: movIsTrending,
          allowOfflineDownload: movAllowOffline,
          licenseOwner: movLicenseOwner,
        }),
      });
      setMovTitle('');
      setMovSynopsis('');
      setNotice('Film berhasil ditambahkan ke katalog resmi.');
      await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah film.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubtitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTargetId) {
      setErrMsg('Pilih film atau episode target terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrMsg(null);
    try {
      await megaApiFetch('/api/entertainment/admin/subtitles', {
        method: 'POST',
        body: JSON.stringify({
          targetType: subTargetType,
          movieId: subTargetType === 'movie' ? subTargetId : null,
          episodeId: subTargetType === 'episode' ? subTargetId : null,
          languageCode: subLangCode,
          languageLabel: subLangLabel,
          vttContent: subVttContent,
          isDefault: subIsDefault,
        }),
      });
      setNotice(`Subtitle ${subLangLabel} berhasil disimpan.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah subtitle.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      await megaApiFetch('/api/entertainment/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catName,
          mediaKind: catKind,
          countryCode: catCountry,
          description: catDescription,
          subcategoriesJson: catSubcategories
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setCatName('');
      setCatSubcategories('');
      setNotice('Kategori baru ditambahkan.');
      await onRefreshCatalog();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddLive = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      await megaApiFetch('/api/entertainment/admin/live', {
        method: 'POST',
        body: JSON.stringify({
          title: liveTitle,
          category: liveCat,
          description: liveDesc,
          posterUrl: livePosterUrl,
          streamUrl: liveStreamUrl,
          hlsUrl: liveHlsUrl,
          scheduleTime: liveSchedule,
          isLive: liveIsLive,
          accessTier: liveAccessTier,
        }),
      });
      setLiveTitle('');
      setLiveDesc('');
      setNotice('Kanal Live Entertainment berhasil ditambahkan.');
      await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal menambah kanal live.');
    } finally {
      setBusy(false);
    }
  };

  const toggleLiveState = async (ch: EntertainmentLiveChannelItem) => {
    try {
      await megaApiFetch(`/api/entertainment/admin/live/${ch.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isLive: !ch.isLive }),
      });
      await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal ubah status live.');
    }
  };

  const deleteDrama = async (id: number) => {
    await megaApiFetch(`/api/entertainment/admin/dramas/${id}`, { method: 'DELETE' });
    await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
  };

  const deleteMovie = async (id: number) => {
    await megaApiFetch(`/api/entertainment/admin/movies/${id}`, { method: 'DELETE' });
    await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
  };

  const deleteLive = async (id: number) => {
    await megaApiFetch(`/api/entertainment/admin/live/${id}`, { method: 'DELETE' });
    await Promise.all([loadAdminOverview(), onRefreshCatalog()]);
  };

  const approveSubscription = async (txId: number) => {
    await megaApiFetch(`/api/entertainment/admin/subscriptions/${txId}/approve`, { method: 'POST' });
    setNotice('Paket langganan pengguna disetujui & langsung diaktifkan.');
    await loadAdminOverview();
  };

  const dramaCategories = categories.filter((c) => c.mediaKind === 'drama');
  const movieCategories = categories.filter((c) => c.mediaKind === 'movie');

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-slate-700 bg-[#080A12] text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0C1020]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                ADMIN CONSOLE — GENVAR WORLD DRAMA & MOVIE CENTER
              </h3>
              <p className="text-[11px] text-slate-400">
                Kelola Drama, Episode, Film, Subtitle WebVTT, Kategori, Live Siaran & Aktivasi Paket
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup Panel Admin"
            className="p-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 px-5 py-3 border-b border-slate-800 bg-[#090C18]">
          {[
            { id: 'drama', label: 'Tambah / Kelola Drama', icon: Tv },
            { id: 'episode', label: 'Season & Episode', icon: Layers },
            { id: 'movie', label: 'Tambah / Kelola Film', icon: Film },
            { id: 'subtitle', label: 'Upload Subtitle (.vtt)', icon: Subtitles },
            { id: 'category', label: 'Kategori', icon: Plus },
            { id: 'live', label: 'Live Channels', icon: Radio },
            { id: 'subscriptions', label: 'Approval Paket', icon: CheckCircle2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Alerts */}
        {(notice || errMsg) && (
          <div className="px-5 pt-3">
            {notice && (
              <div className="rounded-lg border border-emerald-700/70 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
                {notice}
              </div>
            )}
            {errMsg && (
              <div className="rounded-lg border border-red-700/70 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {errMsg}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'drama' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddDrama} className="lg:col-span-7 space-y-3 bg-[#0C101E] border border-slate-800 rounded-xl p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Tambah Serial Drama Baru
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={dramaTitle}
                    onChange={(e) => setDramaTitle(e.target.value)}
                    placeholder="Judul Drama *"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={dramaCategorySlug}
                    onChange={(e) => setDramaCategorySlug(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {dramaCategories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={dramaSubcategory}
                    onChange={(e) => setDramaSubcategory(e.target.value)}
                    placeholder="Subkategori (mis. Romance / Wuxia)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={dramaCountry}
                    onChange={(e) => setDramaCountry(e.target.value)}
                    placeholder="Negara"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={dramaYear}
                    onChange={(e) => setDramaYear(Number(e.target.value))}
                    placeholder="Tahun Rilis"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={dramaDirector}
                    onChange={(e) => setDramaDirector(e.target.value)}
                    placeholder="Sutradara"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <input
                  value={dramaCastText}
                  onChange={(e) => setDramaCastText(e.target.value)}
                  placeholder="Pemeran Utama (pisahkan dengan koma)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {genres.map((g) => {
                    const picked = dramaGenres.includes(g.name);
                    return (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() =>
                          setDramaGenres((prev) =>
                            picked ? prev.filter((x) => x !== g.name) : [...prev, g.name]
                          )
                        }
                        className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          picked ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={3}
                  value={dramaSynopsis}
                  onChange={(e) => setDramaSynopsis(e.target.value)}
                  placeholder="Sinopsis lengkap..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      value={dramaPosterUrl}
                      onChange={(e) => setDramaPosterUrl(e.target.value)}
                      placeholder="URL Poster Drama"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <label className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-300 cursor-pointer">
                      <Upload className="w-3 h-3" /> Upload Poster File
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && readFileAsDataUrl(e.target.files[0], setDramaPosterUrl)}
                      />
                    </label>
                  </div>
                  <div>
                    <input
                      value={dramaBannerUrl}
                      onChange={(e) => setDramaBannerUrl(e.target.value)}
                      placeholder="URL Banner Backdrop"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <input
                      value={dramaLicenseOwner}
                      onChange={(e) => setDramaLicenseOwner(e.target.value)}
                      placeholder="Pemilik Lisensi Resmi"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={dramaAccessTier}
                    onChange={(e) => setDramaAccessTier(e.target.value as 'free' | 'premium' | 'vip')}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="free">GENVAR FREE</option>
                    <option value="premium">GENVAR PREMIUM</option>
                    <option value="vip">GENVAR VIP</option>
                  </select>
                  <input
                    value={dramaEp1Title}
                    onChange={(e) => setDramaEp1Title(e.target.value)}
                    placeholder="Judul Episode 1"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={dramaEp1VideoUrl}
                    onChange={(e) => setDramaEp1VideoUrl(e.target.value)}
                    placeholder="Video URL Episode 1"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={dramaIsFeatured} onChange={(e) => setDramaIsFeatured(e.target.checked)} />
                    Featured Hero
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={dramaIsTrending} onChange={(e) => setDramaIsTrending(e.target.checked)} />
                    Trending
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={dramaIsOriginal} onChange={(e) => setDramaIsOriginal(e.target.checked)} />
                    Original Series
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={dramaAllowOffline} onChange={(e) => setDramaAllowOffline(e.target.checked)} />
                    Izinkan Download Offline
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={dramaIsDemo} onChange={(e) => setDramaIsDemo(e.target.checked)} />
                    Tandai DEMO
                  </label>
                </div>
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full rounded-lg bg-red-600 hover:bg-red-500 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Menyimpan...' : 'Terbitkan Drama ke Katalog Resmi'}
                </button>
              </form>

              <div className="lg:col-span-5 space-y-2 max-h-[540px] overflow-y-auto">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Daftar Drama Terdaftar ({dramas.length})
                </h4>
                {dramas.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0C101E] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={d.posterUrl} alt={d.title} className="w-10 h-14 object-cover rounded" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{d.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {d.country} · {d.releaseYear} · {d.accessTier.toUpperCase()} · {d.totalEpisodes} Ep
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteDrama(d.id)}
                      title="Hapus Drama"
                      className="p-2 rounded-lg border border-red-900/60 bg-red-950/40 text-red-300 hover:bg-red-900 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'episode' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-[#0C101E] border border-slate-800 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                    Pilih Drama & Kelola Season
                  </h4>
                  <select
                    value={epDramaId}
                    onChange={(e) => setEpDramaId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {dramas.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} ({d.country})
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      value={newSeasonNum}
                      onChange={(e) => setNewSeasonNum(Number(e.target.value))}
                      className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      placeholder="Season #"
                    />
                    <input
                      value={newSeasonTitle}
                      onChange={(e) => setNewSeasonTitle(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      placeholder="Judul Season"
                    />
                    <button
                      type="button"
                      onClick={handleAddSeason}
                      className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      + Tambah Season
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAddEpisode} className="bg-[#0C101E] border border-slate-800 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                    Tambah Episode Baru
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={epSeasonId}
                      onChange={(e) => setEpSeasonId(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      {selectedDramaSeasons.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={epNumber}
                      onChange={(e) => setEpNumber(Number(e.target.value))}
                      placeholder="Nomor Episode"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="number"
                      value={epDurationMin}
                      onChange={(e) => setEpDurationMin(Number(e.target.value))}
                      placeholder="Durasi (Menit)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <input
                    required
                    value={epTitle}
                    onChange={(e) => setEpTitle(e.target.value)}
                    placeholder="Judul Episode *"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={epSynopsis}
                    onChange={(e) => setEpSynopsis(e.target.value)}
                    placeholder="Ringkasan episode..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={epVideoUrl}
                      onChange={(e) => setEpVideoUrl(e.target.value)}
                      placeholder="Video URL (.mp4 / /media/...)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <input
                      value={epHlsUrl}
                      onChange={(e) => setEpHlsUrl(e.target.value)}
                      placeholder="HLS Stream (.m3u8)"
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    <label className="flex items-center gap-1.5">
                      Skip Intro (dtk):
                      <input
                        type="number"
                        value={epIntroEndSec}
                        onChange={(e) => setEpIntroEndSec(Number(e.target.value))}
                        className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={epAllowOffline} onChange={(e) => setEpAllowOffline(e.target.checked)} />
                      Izinkan Offline
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={epIsDemo} onChange={(e) => setEpIsDemo(e.target.checked)} />
                      DEMO
                    </label>
                  </div>
                  <button
                    disabled={busy}
                    type="submit"
                    className="w-full rounded-lg bg-red-600 hover:bg-red-500 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Simpan Episode
                  </button>
                </form>
              </div>

              <div className="lg:col-span-5 space-y-2 max-h-[500px] overflow-y-auto">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Episode Terdaftar ({selectedDramaEpisodes.length})
                </h4>
                {selectedDramaEpisodes.map((ep) => (
                  <div
                    key={ep.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0C101E] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        Ep {ep.episodeNumber}: {ep.title}
                      </p>
                      <p className="text-[11px] text-slate-400">{ep.durationMin} menit</p>
                    </div>
                    <button
                      onClick={async () => {
                        await megaApiFetch(`/api/entertainment/admin/episodes/${ep.id}`, { method: 'DELETE' });
                        setSelectedDramaEpisodes((prev) => prev.filter((x) => x.id !== ep.id));
                      }}
                      className="p-2 rounded-lg border border-red-900/60 text-red-300 hover:bg-red-900 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'movie' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddMovie} className="lg:col-span-7 space-y-3 bg-[#0C101E] border border-slate-800 rounded-xl p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Tambah Film Baru (13 Kategori Internasional)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={movTitle}
                    onChange={(e) => setMovTitle(e.target.value)}
                    placeholder="Judul Film *"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={movCategorySlug}
                    onChange={(e) => setMovCategorySlug(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {movieCategories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={movCountry}
                    onChange={(e) => setMovCountry(e.target.value)}
                    placeholder="Negara"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={movYear}
                    onChange={(e) => setMovYear(Number(e.target.value))}
                    placeholder="Tahun"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    value={movDurationMin}
                    onChange={(e) => setMovDurationMin(Number(e.target.value))}
                    placeholder="Durasi (Menit)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={movDirector}
                    onChange={(e) => setMovDirector(e.target.value)}
                    placeholder="Sutradara"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <input
                  value={movCastText}
                  onChange={(e) => setMovCastText(e.target.value)}
                  placeholder="Pemeran Utama (pisahkan koma)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {genres.map((g) => {
                    const picked = movGenres.includes(g.name);
                    return (
                      <button
                        type="button"
                        key={g.id}
                        onClick={() =>
                          setMovGenres((prev) =>
                            picked ? prev.filter((x) => x !== g.name) : [...prev, g.name]
                          )
                        }
                        className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          picked ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  rows={2}
                  value={movSynopsis}
                  onChange={(e) => setMovSynopsis(e.target.value)}
                  placeholder="Sinopsis film..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      value={movPosterUrl}
                      onChange={(e) => setMovPosterUrl(e.target.value)}
                      placeholder="URL Poster Film"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <label className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-300 cursor-pointer">
                      <Upload className="w-3 h-3" /> Upload Poster
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && readFileAsDataUrl(e.target.files[0], setMovPosterUrl)}
                      />
                    </label>
                  </div>
                  <input
                    value={movBannerUrl}
                    onChange={(e) => setMovBannerUrl(e.target.value)}
                    placeholder="URL Banner Backdrop"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={movVideoUrl}
                    onChange={(e) => setMovVideoUrl(e.target.value)}
                    placeholder="URL Video MP4 / Stream Resmi"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={movHlsUrl}
                    onChange={(e) => setMovHlsUrl(e.target.value)}
                    placeholder="URL HLS (.m3u8)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={movAccessTier}
                    onChange={(e) => setMovAccessTier(e.target.value as 'free' | 'premium' | 'vip')}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="free">GENVAR FREE</option>
                    <option value="premium">GENVAR PREMIUM</option>
                    <option value="vip">GENVAR VIP</option>
                  </select>
                  <input
                    value={movLicenseOwner}
                    onChange={(e) => setMovLicenseOwner(e.target.value)}
                    placeholder="Pemilik Lisensi Resmi"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={movIsFeatured} onChange={(e) => setMovIsFeatured(e.target.checked)} />
                    Featured
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={movIsTrending} onChange={(e) => setMovIsTrending(e.target.checked)} />
                    Trending
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={movIsOriginal} onChange={(e) => setMovIsOriginal(e.target.checked)} />
                    Original
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={movAllowOffline} onChange={(e) => setMovAllowOffline(e.target.checked)} />
                    Offline Download
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={movIsDemo} onChange={(e) => setMovIsDemo(e.target.checked)} />
                    DEMO
                  </label>
                </div>
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full rounded-lg bg-red-600 hover:bg-red-500 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Terbitkan Film Baru'}
                </button>
              </form>

              <div className="lg:col-span-5 space-y-2 max-h-[540px] overflow-y-auto">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Daftar Film Terdaftar ({movies.length})
                </h4>
                {movies.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0C101E] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={m.posterUrl} alt={m.title} className="w-10 h-14 object-cover rounded" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{m.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {m.country} · {m.releaseYear} · {m.accessTier.toUpperCase()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteMovie(m.id)}
                      title="Hapus Film"
                      className="p-2 rounded-lg border border-red-900/60 bg-red-950/40 text-red-300 hover:bg-red-900 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'subtitle' && (
            <form onSubmit={handleAddSubtitle} className="max-w-2xl bg-[#0C101E] border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Upload / Tambah Subtitle Multi-Bahasa (WebVTT)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={subTargetType}
                  onChange={(e) => setSubTargetType(e.target.value as 'movie' | 'episode')}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="movie">Target: Film</option>
                  <option value="episode">Target: Episode Drama</option>
                </select>
                {subTargetType === 'movie' ? (
                  <select
                    value={subTargetId}
                    onChange={(e) => setSubTargetId(Number(e.target.value))}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {movies.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    value={subTargetId}
                    onChange={(e) => setSubTargetId(Number(e.target.value))}
                    placeholder="ID Episode (lihat tab Season & Episode)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                )}
                <input
                  value={subLangCode}
                  onChange={(e) => setSubLangCode(e.target.value)}
                  placeholder="Kode Bahasa (id, en, ko, ja)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  value={subLangLabel}
                  onChange={(e) => setSubLangLabel(e.target.value)}
                  placeholder="Label Bahasa (Bahasa Indonesia)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-blue-300 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Muat berkas .vtt / .srt dari perangkat
                <input
                  type="file"
                  accept=".vtt,.srt,.txt"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && readTextFile(e.target.files[0], setSubVttContent)}
                />
              </label>
              <textarea
                rows={6}
                value={subVttContent}
                onChange={(e) => setSubVttContent(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input type="checkbox" checked={subIsDefault} onChange={(e) => setSubIsDefault(e.target.checked)} />
                Jadikan subtitle bawaan (default)
              </label>
              <button
                disabled={busy}
                type="submit"
                className="rounded-lg bg-red-600 hover:bg-red-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Simpan Subtitle WebVTT
              </button>
            </form>
          )}

          {activeTab === 'category' && (
            <form onSubmit={handleAddCategory} className="max-w-xl bg-[#0C101E] border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Tambah Kategori / Wilayah Baru
              </h4>
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Nama Kategori (mis. Drama Eropa)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={catKind}
                  onChange={(e) => setCatKind(e.target.value as 'drama' | 'movie' | 'live')}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="drama">Drama Series</option>
                  <option value="movie">Film / Movie</option>
                  <option value="live">Live Channel</option>
                </select>
                <input
                  value={catCountry}
                  onChange={(e) => setCatCountry(e.target.value)}
                  placeholder="Kode Negara (ID, KR, US)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                value={catSubcategories}
                onChange={(e) => setCatSubcategories(e.target.value)}
                placeholder="Subkategori (pisahkan koma)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="Deskripsi kategori..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                disabled={busy}
                type="submit"
                className="rounded-lg bg-red-600 hover:bg-red-500 px-5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Simpan Kategori
              </button>
            </form>
          )}

          {activeTab === 'live' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddLive} className="lg:col-span-6 bg-[#0C101E] border border-slate-800 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Tambah Kanal Siaran Live Entertainment
                </h4>
                <input
                  required
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  placeholder="Nama Kanal / Acara Live *"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={liveCat}
                    onChange={(e) => setLiveCat(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="Live TV">Live TV</option>
                    <option value="Live Entertainment">Live Entertainment</option>
                    <option value="Live Music">Live Music</option>
                    <option value="Live Event">Live Event</option>
                    <option value="Live Streaming">Live Streaming</option>
                    <option value="Siaran Khusus PT GENVAR WORLD">Siaran Khusus PT GENVAR WORLD</option>
                  </select>
                  <select
                    value={liveAccessTier}
                    onChange={(e) => setLiveAccessTier(e.target.value as 'free' | 'premium' | 'vip')}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="free">GENVAR FREE</option>
                    <option value="premium">GENVAR PREMIUM</option>
                    <option value="vip">GENVAR VIP</option>
                  </select>
                </div>
                <input
                  value={livePosterUrl}
                  onChange={(e) => setLivePosterUrl(e.target.value)}
                  placeholder="Poster URL"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  value={liveStreamUrl}
                  onChange={(e) => setLiveStreamUrl(e.target.value)}
                  placeholder="Stream MP4 URL (kosongkan jika menunggu stream)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  value={liveHlsUrl}
                  onChange={(e) => setLiveHlsUrl(e.target.value)}
                  placeholder="HLS Live URL (.m3u8)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  value={liveSchedule}
                  onChange={(e) => setLiveSchedule(e.target.value)}
                  placeholder="Jadwal Tayang"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={liveDesc}
                  onChange={(e) => setLiveDesc(e.target.value)}
                  placeholder="Deskripsi acara..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={liveIsLive} onChange={(e) => setLiveIsLive(e.target.checked)} />
                  Tandai sedang LIVE sekarang (tampilkan indikator merah LIVE)
                </label>
                <button
                  disabled={busy}
                  type="submit"
                  className="w-full rounded-lg bg-red-600 hover:bg-red-500 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Simpan Kanal Live
                </button>
              </form>

              <div className="lg:col-span-6 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Kanal Live Terdaftar ({liveChannels.length})
                </h4>
                {liveChannels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0C101E] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            ch.isLive ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {ch.isLive ? 'LIVE' : 'STANDBY'}
                        </span>
                        <p className="text-xs font-bold text-white truncate">{ch.title}</p>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{ch.scheduleTime}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => toggleLiveState(ch)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        {ch.isLive ? 'Set Off' : 'Set LIVE'}
                      </button>
                      <button
                        onClick={() => deleteLive(ch.id)}
                        className="p-1.5 rounded-lg border border-red-900/60 text-red-300 hover:bg-red-900 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'subscriptions' && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Permintaan Paket GENVAR PREMIUM & VIP ({subscriptions.length})
              </h4>
              {subscriptions.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada permintaan langganan baru.</p>
              ) : (
                <div className="space-y-2">
                  {subscriptions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0C101E] p-3.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{tx.description}</p>
                        <p className="text-[11px] text-slate-400">
                          Ref: {tx.referenceCode} · {formatIdr(tx.amountIdr)} · {tx.paymentMethod}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded ${
                            tx.status === 'completed'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                              : 'bg-amber-950 text-amber-300 border border-amber-700/60'
                          }`}
                        >
                          {tx.status.toUpperCase()}
                        </span>
                        {tx.status !== 'completed' && (
                          <button
                            onClick={() => approveSubscription(tx.id)}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            Setujui & Aktifkan
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
