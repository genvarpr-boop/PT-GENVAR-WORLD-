import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cast,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Heart,
  History,
  Maximize2,
  Minimize2,
  Monitor,
  Newspaper,
  PictureInPicture2,
  Play,
  Radio,
  RefreshCw,
  Sliders,
  Trash2,
  Trophy,
  Tv,
} from 'lucide-react';
import { DivisionEmblem } from '../../components/BrandLogos.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  ModuleId,
  SportsChannelItem,
  SportsClubItem,
  SportsCompetitionItem,
  SportsMatchItem,
  SportsNetworkSettingsItem,
  SportsNewsItem,
  SportsUserLibraryItem,
  SportsVideoItem,
} from '../../types/ecosystem.ts';

interface Props {
  onBackHome: () => void;
  onNavigateEcosystem?: (moduleId: ModuleId) => void;
}

type SportsTabId = 'tv' | 'football' | 'matches' | 'news' | 'videos' | 'admin';

const HERO_FALLBACK = '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg';
const QUALITY_CHOICES = ['HD', 'Full HD', '4K', '8K'] as const;

function toSafeMediaSrc(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // ignore
  }
  return '';
}

function toYoutubeEmbedUrl(raw: string): string {
  const safe = toSafeMediaSrc(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=0&rel=0` : '';
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) return safe;
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}?autoplay=0&rel=0`;
    }
  } catch {
    // ignore
  }
  return safe;
}

export const GjtvSportsNetworkPage: React.FC<Props> = ({ onBackHome }) => {
  const { firebaseUser, isOwner, isAdmin, authFetch, signInWithGoogle } = useAuth();
  const canManage = isOwner || isAdmin;

  const [activeTab, setActiveTab] = useState<SportsTabId>('tv');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');

  const [settings, setSettings] = useState<SportsNetworkSettingsItem | null>(null);
  const [channels, setChannels] = useState<SportsChannelItem[]>([]);
  const [competitions, setCompetitions] = useState<SportsCompetitionItem[]>([]);
  const [clubs, setClubs] = useState<SportsClubItem[]>([]);
  const [matches, setMatches] = useState<SportsMatchItem[]>([]);
  const [news, setNews] = useState<SportsNewsItem[]>([]);
  const [videos, setVideos] = useState<SportsVideoItem[]>([]);
  const [userLibrary, setUserLibrary] = useState<SportsUserLibraryItem[]>([]);

  // Live TV & Smart TV state
  const [selectedChannelId, setSelectedChannelId] = useState<number | null>(null);
  const [selectedQuality, setSelectedQuality] = useState<string>('Full HD');
  const [smartTvMode, setSmartTvMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Football Center state
  const [selectedCompSlug, setSelectedCompSlug] = useState<string>('liga-indonesia');

  // Match Center state
  const [matchStatusFilter, setMatchStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FT'>('ALL');
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  // News state
  const [newsCategoryFilter, setNewsCategoryFilter] = useState<string>('All');
  const [selectedArticle, setSelectedArticle] = useState<SportsNewsItem | null>(null);

  // Video state
  const [videoTypeFilter, setVideoTypeFilter] = useState<string>('All');
  const [activeVideo, setActiveVideo] = useState<SportsVideoItem | null>(null);

  // Admin state
  const [adminChannelId, setAdminChannelId] = useState<number | null>(null);
  const [adminChannelsAll, setAdminChannelsAll] = useState<SportsChannelItem[]>([]);
  const [adminSaving, setAdminSaving] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({
    brandName: 'GJTV SPORTS NETWORK',
    subtitle: 'INTERNATIONAL SPORTS BROADCASTING',
    tagline: 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.',
    logoUrl: '',
    heroBannerUrl: HERO_FALLBACK,
    smartTvEnabled: true,
    chromecastEnabled: true,
  });
  const [channelDraft, setChannelDraft] = useState({
    name: '',
    sportCategory: 'Football',
    channelNumber: 'CH 01',
    streamUrl: '',
    streamType: 'unconnected' as SportsChannelItem['streamType'],
    licenseNote: '',
    qualityOptionsJson: ['HD', 'Full HD', '4K'] as string[],
    isLive: false,
    isEnabled: true,
    currentProgram: '',
    nextProgram: '',
  });
  const [matchEditDraft, setMatchEditDraft] = useState({
    matchId: 0,
    homeScore: '',
    awayScore: '',
    matchStatus: 'SCHEDULED' as SportsMatchItem['matchStatus'],
    kickoffAt: '',
    venue: '',
  });
  const [newNewsDraft, setNewNewsDraft] = useState({
    title: '',
    category: 'Latest' as SportsNewsItem['category'],
    competitionSlug: 'liga-indonesia',
    summary: '',
    body: '',
    sourceName: 'Redaksi GJTV Sports',
    sourceUrl: 'https://ligaindonesiabaru.com',
    publishedAt: new Date().toISOString().slice(0, 10),
  });
  const [newVideoDraft, setNewVideoDraft] = useState({
    title: '',
    videoType: 'Highlight' as SportsVideoItem['videoType'],
    sportCategory: 'Football',
    competitionSlug: 'liga-indonesia',
    description: '',
    videoUrl: '',
    durationLabel: '05:00',
    qualityLabel: 'Full HD',
    isLicensed: false,
    allowDownload: false,
    licenseNote: '',
  });

  const playerWrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/sports-network/bootstrap');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSettings(data.settings || null);
      const loadedChannels: SportsChannelItem[] = data.channels || [];
      setChannels(loadedChannels);
      setCompetitions(data.competitions || []);
      setClubs(data.clubs || []);
      const loadedMatches: SportsMatchItem[] = data.matches || [];
      setMatches(loadedMatches);
      setNews(data.news || []);
      const loadedVideos: SportsVideoItem[] = data.videos || [];
      setVideos(loadedVideos);
      setUserLibrary(data.userLibrary || []);

      if (loadedChannels.length > 0 && selectedChannelId === null) {
        setSelectedChannelId(loadedChannels[0].id);
        const qOpts = loadedChannels[0].qualityOptionsJson || ['HD', 'Full HD'];
        setSelectedQuality(qOpts[qOpts.length - 1] || 'Full HD');
      }
      if (loadedMatches.length > 0 && selectedMatchId === null) {
        setSelectedMatchId(loadedMatches[0].id);
      }
      if (loadedVideos.length > 0 && !activeVideo) {
        setActiveVideo(loadedVideos[0]);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat data GJTV Sports Network.'
      );
    } finally {
      setLoading(false);
    }
  }, [authFetch, selectedChannelId, selectedMatchId, activeVideo]);

  const loadAdminOverview = useCallback(async () => {
    if (!canManage) return;
    try {
      const res = await authFetch('/api/sports-network/admin/overview');
      if (!res.ok) return;
      const data = await res.json();
      if (data.settings) {
        setSettingsDraft({
          brandName: data.settings.brandName || 'GJTV SPORTS NETWORK',
          subtitle: data.settings.subtitle || 'INTERNATIONAL SPORTS BROADCASTING',
          tagline:
            data.settings.tagline ||
            'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.',
          logoUrl: data.settings.logoUrl || '',
          heroBannerUrl: data.settings.heroBannerUrl || HERO_FALLBACK,
          smartTvEnabled: Boolean(data.settings.smartTvEnabled),
          chromecastEnabled: Boolean(data.settings.chromecastEnabled),
        });
      }
      const chAll: SportsChannelItem[] = data.channels || [];
      setAdminChannelsAll(chAll);
      if (chAll.length > 0 && adminChannelId === null) {
        const first = chAll[0];
        setAdminChannelId(first.id);
        setChannelDraft({
          name: first.name,
          sportCategory: first.sportCategory,
          channelNumber: first.channelNumber,
          streamUrl: first.streamUrl,
          streamType: first.streamType,
          licenseNote: first.licenseNote,
          qualityOptionsJson: first.qualityOptionsJson || ['HD', 'Full HD'],
          isLive: first.isLive,
          isEnabled: first.isEnabled,
          currentProgram: first.currentProgram,
          nextProgram: first.nextProgram,
        });
      }
      if ((data.matches || []).length > 0 && matchEditDraft.matchId === 0) {
        const firstM: SportsMatchItem = data.matches[0];
        setMatchEditDraft({
          matchId: firstM.id,
          homeScore: firstM.homeScore === null ? '' : String(firstM.homeScore),
          awayScore: firstM.awayScore === null ? '' : String(firstM.awayScore),
          matchStatus: firstM.matchStatus,
          kickoffAt: firstM.kickoffAt,
          venue: firstM.venue,
        });
      }
    } catch {
      // ignore background overview error
    }
  }, [canManage, authFetch, adminChannelId, matchEditDraft.matchId]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (activeTab === 'admin' && canManage) {
      loadAdminOverview();
    }
  }, [activeTab, canManage, loadAdminOverview]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId) || channels[0] || null,
    [channels, selectedChannelId]
  );

  // Sync quality selector when active channel changes
  useEffect(() => {
    if (!activeChannel) return;
    const opts = activeChannel.qualityOptionsJson || ['HD', 'Full HD'];
    if (!opts.includes(selectedQuality)) {
      setSelectedQuality(opts[opts.length - 1] || 'Full HD');
    }
  }, [activeChannel, selectedQuality]);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Smart TV D-pad / Keyboard Remote Navigation
  useEffect(() => {
    if (!smartTvMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setSmartTvMode(false);
        return;
      }

      if (
        ['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) &&
        channels.length > 0
      ) {
        e.preventDefault();
        const idx = channels.findIndex((c) => c.id === activeChannel?.id);
        const next = channels[(idx + 1) % channels.length];
        if (next) {
          setSelectedChannelId(next.id);
          setStatusFeedback(`Smart TV: Beralih ke ${next.channelNumber} · ${next.name}`);
        }
      } else if (
        ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key) &&
        channels.length > 0
      ) {
        e.preventDefault();
        const idx = channels.findIndex((c) => c.id === activeChannel?.id);
        const prev = channels[(idx - 1 + channels.length) % channels.length];
        if (prev) {
          setSelectedChannelId(prev.id);
          setStatusFeedback(`Smart TV: Beralih ke ${prev.channelNumber} · ${prev.name}`);
        }
      } else if (e.key === 'Enter' && playerWrapRef.current && !document.fullscreenElement) {
        playerWrapRef.current.requestFullscreen?.().catch(() => {});
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [smartTvMode, channels, activeChannel]);

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (playerWrapRef.current?.requestFullscreen) {
        await playerWrapRef.current.requestFullscreen();
      } else {
        setStatusFeedback('Browser ini tidak mengizinkan Fullscreen otomatis.');
      }
    } catch {
      setStatusFeedback('Tidak dapat mengaktifkan layar penuh pada perangkat ini.');
    }
  };

  const handlePictureInPicture = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      if (!videoRef.current || activeChannel?.streamType === 'youtube_official') {
        setStatusFeedback(
          'Picture-in-Picture mendukung pemutar video langsung (MP4/HLS). Untuk pemutar embed resmi, gunakan kontrol PiP bawaan video.'
        );
        return;
      }
      if (!document.pictureInPictureEnabled || !videoRef.current.requestPictureInPicture) {
        setStatusFeedback('Browser saat ini tidak mendukung Picture-in-Picture.');
        return;
      }
      await videoRef.current.requestPictureInPicture();
    } catch {
      setStatusFeedback('Picture-in-Picture memerlukan pemutaran media aktif terlebih dahulu.');
    }
  };

  const handleSmartTvCast = async () => {
    const vid = videoRef.current as
      | (HTMLVideoElement & { remote?: { prompt: () => Promise<void> } })
      | null;
    if (vid?.remote && typeof vid.remote.prompt === 'function') {
      try {
        await vid.remote.prompt();
        setStatusFeedback('Memilih perangkat Smart TV / Chromecast melalui browser.');
        return;
      } catch {
        // fallback message below
      }
    }
    setSmartTvMode(true);
    setStatusFeedback(
      'Mode Smart TV Leanback diaktifkan. Gunakan fitur Cast pada Chrome/Android TV untuk menayangkan ke layar televisi.'
    );
  };

  const isFavorited = useCallback(
    (itemType: SportsUserLibraryItem['itemType'], itemId: number) =>
      userLibrary.some(
        (row) => row.itemType === itemType && row.itemId === itemId && row.isFavorite
      ),
    [userLibrary]
  );

  const handleToggleFavorite = async (
    itemType: SportsUserLibraryItem['itemType'],
    itemId: number
  ) => {
    if (!firebaseUser) {
      setStatusFeedback('Masuk dengan akun PT GENVAR WORLD untuk menyimpan favorit & riwayat tontonan.');
      return;
    }
    try {
      const res = await authFetch('/api/sports-network/library/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType, itemId }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan favorit.');
      const data = await res.json();
      if (data.item) {
        setUserLibrary((prev) => {
          const rest = prev.filter(
            (r) => !(r.itemType === itemType && r.itemId === itemId)
          );
          return [data.item, ...rest];
        });
      }
    } catch {
      setStatusFeedback('Tidak dapat memperbarui daftar favorit saat ini.');
    }
  };

  const handleWatchVideo = async (video: SportsVideoItem) => {
    setActiveVideo(video);
    try {
      const res = await fetch(`/api/sports-network/videos/${video.id}/view`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setVideos((prev) =>
          prev.map((v) =>
            v.id === video.id ? { ...v, viewsCount: data.video?.viewsCount ?? v.viewsCount + 1 } : v
          )
        );
      }
    } catch {
      // ignore view count failure
    }
    if (firebaseUser) {
      authFetch('/api/sports-network/library/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType: 'video', itemId: video.id, recordWatch: true }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.item) {
            setUserLibrary((prev) => {
              const rest = prev.filter(
                (r) => !(r.itemType === 'video' && r.itemId === video.id)
              );
              return [data.item, ...rest];
            });
          }
        })
        .catch(() => {});
    }
  };

  // Admin handlers
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSaving(true);
    setStatusFeedback('');
    try {
      const res = await authFetch('/api/sports-network/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan.');
      setSettings(data.settings);
      setStatusFeedback('Pengaturan brand, logo, banner & Smart TV GJTV Sports tersimpan.');
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminChannelId) return;
    setAdminSaving(true);
    setStatusFeedback('');
    try {
      const res = await authFetch(`/api/sports-network/admin/channels/${adminChannelId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(channelDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kanal.');
      setStatusFeedback(`Kanal ${data.channel?.name || ''} berhasil diperbarui.`);
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal memperbarui kanal.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleSaveMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchEditDraft.matchId) return;
    setAdminSaving(true);
    setStatusFeedback('');
    try {
      const res = await authFetch(`/api/sports-network/admin/matches/${matchEditDraft.matchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          homeScore: matchEditDraft.homeScore === '' ? null : Number(matchEditDraft.homeScore),
          awayScore: matchEditDraft.awayScore === '' ? null : Number(matchEditDraft.awayScore),
          matchStatus: matchEditDraft.matchStatus,
          kickoffAt: matchEditDraft.kickoffAt,
          venue: matchEditDraft.venue,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui pertandingan.');
      setStatusFeedback('Skor & jadwal pertandingan diperbarui.');
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal memperbarui pertandingan.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handlePublishNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSaving(true);
    setStatusFeedback('');
    try {
      const res = await authFetch('/api/sports-network/admin/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newNewsDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan berita.');
      setNewNewsDraft({
        title: '',
        category: 'Latest',
        competitionSlug: 'liga-indonesia',
        summary: '',
        body: '',
        sourceName: 'Redaksi GJTV Sports',
        sourceUrl: 'https://ligaindonesiabaru.com',
        publishedAt: new Date().toISOString().slice(0, 10),
      });
      setStatusFeedback('Berita olahraga baru berhasil diterbitkan.');
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal menerbitkan berita.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleDeleteNews = async (id: number) => {
    try {
      const res = await authFetch(`/api/sports-network/admin/news/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus berita.');
      setStatusFeedback('Berita olahraga dihapus.');
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal menghapus berita.');
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSaving(true);
    setStatusFeedback('');
    try {
      const res = await authFetch('/api/sports-network/admin/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newVideoDraft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambahkan video VOD.');
      setNewVideoDraft({
        title: '',
        videoType: 'Highlight',
        sportCategory: 'Football',
        competitionSlug: 'liga-indonesia',
        description: '',
        videoUrl: '',
        durationLabel: '05:00',
        qualityLabel: 'Full HD',
        isLicensed: false,
        allowDownload: false,
        licenseNote: '',
      });
      setStatusFeedback('Video VOD olahraga berhasil ditambahkan.');
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal menambahkan video.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleDeleteVideo = async (id: number) => {
    try {
      const res = await authFetch(`/api/sports-network/admin/videos/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus video.');
      setStatusFeedback('Video VOD dihapus.');
      await Promise.all([loadBootstrap(), loadAdminOverview()]);
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Gagal menghapus video.');
    }
  };

  const selectedCompetition = useMemo(
    () =>
      competitions.find((c) => c.slug === selectedCompSlug) || competitions[0] || null,
    [competitions, selectedCompSlug]
  );

  const competitionClubs = useMemo(() => {
    if (!selectedCompetition) return clubs;
    if (selectedCompetition.slug === 'liga-indonesia') {
      return clubs.filter(
        (c) =>
          c.competitionSlug === 'persib-bandung-hub' ||
          c.competitionSlug === 'persija-jakarta-hub' ||
          c.competitionSlug === 'liga-indonesia'
      );
    }
    const matched = clubs.filter((c) => c.competitionSlug === selectedCompetition.slug);
    return matched.length ? matched : clubs;
  }, [clubs, selectedCompetition]);

  const filteredMatches = useMemo(() => {
    if (matchStatusFilter === 'ALL') return matches;
    return matches.filter((m) => m.matchStatus === matchStatusFilter);
  }, [matches, matchStatusFilter]);

  const selectedMatch = useMemo(
    () =>
      filteredMatches.find((m) => m.id === selectedMatchId) ||
      filteredMatches[0] ||
      matches[0] ||
      null,
    [filteredMatches, matches, selectedMatchId]
  );

  const filteredNews = useMemo(() => {
    if (newsCategoryFilter === 'All') return news;
    return news.filter((n) => n.category === newsCategoryFilter);
  }, [news, newsCategoryFilter]);

  const filteredVideos = useMemo(() => {
    if (videoTypeFilter === 'All') return videos;
    return videos.filter((v) => v.videoType === videoTypeFilter);
  }, [videos, videoTypeFilter]);

  const watchHistoryVideos = useMemo(() => {
    const ids = userLibrary
      .filter((l) => l.itemType === 'video')
      .map((l) => l.itemId);
    return videos.filter((v) => ids.includes(v.id));
  }, [userLibrary, videos]);

  const heroBanner = toSafeMediaSrc(settings?.heroBannerUrl || HERO_FALLBACK) || HERO_FALLBACK;
  const customLogo = toSafeMediaSrc(settings?.logoUrl || '');
  const activeStreamUrl = toSafeMediaSrc(activeChannel?.streamUrl || '');

  return (
    <div
      className={`min-h-screen bg-[#040812] text-slate-100 ${
        smartTvMode ? 'selection:bg-emerald-500 selection:text-slate-950' : ''
      }`}
    >
      {/* Clean Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#040812]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-500/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Beranda
            </button>
            <DivisionEmblem
              divisionId="gjtv_sports"
              size={34}
              customUrl={customLogo || undefined}
            />
            <span className="truncate text-sm font-bold tracking-wide text-white whitespace-nowrap">
              {settings?.brandName || 'GJTV SPORTS NETWORK'}
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-medium text-slate-300">
            {(
              [
                ['tv', 'Sports Live TV'],
                ['football', 'Football Center'],
                ['matches', 'Live Match Center'],
                ['news', 'Sports News'],
                ['videos', 'Sports Video'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`border-b-2 pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === id
                    ? 'border-emerald-400 text-white font-semibold'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setSmartTvMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                smartTvMode
                  ? 'border-emerald-400 bg-emerald-600 text-white'
                  : 'border-blue-500/50 bg-blue-950/60 text-blue-200 hover:bg-blue-900/60'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              {smartTvMode ? 'Exit Smart TV' : 'Smart TV Mode'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Hero Broadcast Banner (hidden during full Smart TV leanback focus unless user scrolls or exits) */}
        {!smartTvMode && (
          <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#081226]">
            <div className="absolute inset-0">
              <img
                src={heroBanner}
                alt="GJTV Sports Network Stadium"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#040812] via-[#040812]/85 to-transparent" />
            </div>

            <div className="relative z-10 grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.35fr_1fr] lg:items-center">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <DivisionEmblem divisionId="pt_genvar_world" size={38} />
                  <DivisionEmblem
                    divisionId="gjtv_sports"
                    size={38}
                    customUrl={customLogo || undefined}
                  />
                  <span className="text-xs font-semibold tracking-wider text-emerald-300">
                    PT GENVAR WORLD · {settings?.subtitle || 'INTERNATIONAL SPORTS BROADCASTING'}
                  </span>
                </div>

                <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {settings?.brandName || 'GJTV SPORTS NETWORK'}
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-slate-300">
                  {settings?.tagline || 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.'} — Pusat penyiaran olahraga internasional, Football Center Liga Indonesia & Eropa, Live Match Center, Berita Terpercaya, VOD, dan pengalaman Smart TV 4K/8K.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    onClick={() => setActiveTab('tv')}
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                    Buka Sports Live TV
                  </button>
                  <button
                    onClick={() => setActiveTab('football')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-blue-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trophy className="h-4 w-4 text-emerald-400" />
                    Football Center & Persib / Persija
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800/90 bg-[#040812]/80 p-4">
                <div>
                  <p className="text-xs text-slate-400">Sports Channels</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {channels.length}
                  </p>
                  <p className="text-xs text-slate-400">Football hingga Athletics</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Football Hubs</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                    {competitions.length}
                  </p>
                  <p className="text-xs text-slate-400">Indonesia, Eropa & FIFA</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Match Center</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-400">
                    {matches.length}
                  </p>
                  <p className="text-xs text-slate-400">Jadwal, Statistik & XI</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Smart TV & Cast</p>
                  <p className="mt-1 text-sm font-bold text-slate-100">
                    {settings?.smartTvEnabled ? 'Leanback Aktif' : 'Standar Web'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {settings?.chromecastEnabled ? 'Remote Playback Siap' : 'Web Player'}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section Tabs Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['tv', '1. Live TV & 9 Channels', Tv],
                ['football', '2. Football Center', Trophy],
                ['matches', '3. Live Match Center', Radio],
                ['news', '4. Sports News', Newspaper],
                ['videos', '5. Sports Video & Library', Film],
                ['admin', '6. Admin Control Center', Sliders],
              ] as const
            ).map(([id, label, Icon]) => {
              if (id === 'admin' && !canManage) return null;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {!firebaseUser && (
              <button
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Masuk untuk Simpan Favorit
              </button>
            )}
            <button
              onClick={loadBootstrap}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
          </div>
        </div>

        {/* Inline Feedback / Error Banner */}
        {(statusFeedback || errorMsg) && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              errorMsg
                ? 'border-rose-700/60 bg-rose-950/40 text-rose-200'
                : 'border-emerald-700/60 bg-emerald-950/40 text-emerald-200'
            }`}
          >
            {errorMsg || statusFeedback}
          </div>
        )}

        {/* Smart TV Helper Banner */}
        {smartTvMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/50 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-emerald-400" />
              <span>
                Mode Smart TV Leanback aktif · Gunakan tombol panah Atas/Bawah atau PageUp/PageDown untuk berpindah channel, Enter untuk Layar Penuh, Escape untuk keluar.
              </span>
            </div>
            <button
              onClick={() => setSmartTvMode(false)}
              className="rounded-lg border border-emerald-500/50 bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Keluar Smart TV
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: SPORTS LIVE TV + 9 SPORTS CHANNELS                   */}
        {/* ============================================================ */}
        {activeTab === 'tv' && (
          <div className={`grid gap-6 ${smartTvMode ? 'lg:grid-cols-[1.8fr_1fr]' : 'lg:grid-cols-[1.65fr_1fr]'}`}>
            {/* Primary Broadcast Screen */}
            <div className="space-y-4">
              <div
                ref={playerWrapRef}
                className="relative overflow-hidden rounded-2xl border border-slate-800 bg-black"
              >
                <div className="aspect-video w-full bg-[#02050B]">
                  {activeStreamUrl && activeChannel?.streamType === 'youtube_official' ? (
                    <iframe
                      title={activeChannel.name}
                      src={toYoutubeEmbedUrl(activeStreamUrl)}
                      className="h-full w-full border-0"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  ) : activeStreamUrl ? (
                    <video
                      ref={videoRef}
                      src={activeStreamUrl}
                      controls
                      playsInline
                      poster={toSafeMediaSrc(activeChannel?.thumbnailUrl || '') || HERO_FALLBACK}
                      className="h-full w-full bg-black object-contain"
                    />
                  ) : (
                    <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      <img
                        src={toSafeMediaSrc(activeChannel?.thumbnailUrl || '') || HERO_FALLBACK}
                        alt={activeChannel?.name || 'GJTV Sports Channel'}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover opacity-20"
                      />
                      <div className="relative z-10 max-w-lg space-y-3 rounded-xl border border-slate-700/80 bg-[#040812]/90 p-6">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-950/60 text-blue-300">
                          <Tv className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold tracking-wide text-emerald-300">
                          {activeChannel?.channelNumber || 'CH 01'} · {activeChannel?.sportCategory || 'Football'}
                        </p>
                        <h3 className="text-lg font-bold text-white">
                          Siaran Langsung Belum Terhubung
                        </h3>
                        <p className="text-xs leading-relaxed text-slate-300">
                          {activeChannel?.licenseNote ||
                            'GJTV Sports Network hanya menayangkan sumber siaran resmi dan berlisensi. Hubungkan URL stream berlisensi (HLS, MP4, atau siaran resmi) melalui Admin Control Center.'}
                        </p>
                        {canManage && (
                          <button
                            onClick={() => setActiveTab('admin')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                          >
                            <Sliders className="h-3.5 w-3.5" />
                            Hubungkan Stream di Admin Center
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Broadcast Player Control Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#070E1D] px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold text-emerald-400">
                        {activeChannel?.channelNumber || 'CH 01'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeChannel?.sportCategory || 'Football'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeChannel?.isLive && activeStreamUrl
                          ? 'LIVE RESMI'
                          : 'SIARAN TERJADWAL / STANDBY'}
                      </span>
                    </div>
                    <p className="truncate text-sm font-bold text-white">
                      {activeChannel?.name || 'GJTV Football HD'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Quality Selector */}
                    <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                      {(activeChannel?.qualityOptionsJson || ['HD', 'Full HD', '4K']).map((q) => (
                        <button
                          key={q}
                          onClick={() => {
                            setSelectedQuality(q);
                            setStatusFeedback(
                              `Preferensi resolusi disetel ke ${q} (menyesuaikan kapabilitas sumber siaran).`
                            );
                          }}
                          className={`rounded px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            selectedQuality === q
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handlePictureInPicture}
                      title="Picture in Picture"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <PictureInPicture2 className="h-3.5 w-3.5" />
                      PiP
                    </button>

                    <button
                      onClick={handleSmartTvCast}
                      title="Smart TV / Chromecast"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Cast className="h-3.5 w-3.5 text-emerald-400" />
                      Cast TV
                    </button>

                    <button
                      onClick={handleToggleFullscreen}
                      title="Fullscreen"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/60 bg-blue-950/70 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                      {isFullscreen ? 'Keluar' : 'Fullscreen'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Channel Program Info (EPG) */}
              {activeChannel && (
                <div className="grid gap-4 rounded-xl border border-slate-800 bg-[#081226] p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-emerald-400">Tayangan Saat Ini</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {activeChannel.currentProgram || activeChannel.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{activeChannel.description}</p>
                  </div>
                  <div className="flex flex-col justify-between gap-2 sm:border-l sm:border-slate-800 sm:pl-4">
                    <div>
                      <p className="text-xs font-medium text-blue-300">Program Berikutnya</p>
                      <p className="mt-1 text-sm font-semibold text-slate-200">
                        {activeChannel.nextProgram || 'Menunggu pembaruan jadwal siaran'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-400">
                        Resolusi siap: {activeChannel.qualityOptionsJson.join(' / ')}
                      </span>
                      <button
                        onClick={() => handleToggleFavorite('channel', activeChannel.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          isFavorited('channel', activeChannel.id)
                            ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Heart className="h-3.5 w-3.5" />
                        {isFavorited('channel', activeChannel.id) ? 'Difavoritkan' : 'Favoritkan'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 9 Sports Channels Selector */}
            <aside className="space-y-3 rounded-2xl border border-slate-800 bg-[#081226] p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">9 Sports Channels</h2>
                  <p className="text-xs text-slate-400">
                    Pilih saluran olahraga khusus atau navigasi dengan Smart TV remote
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                  {channels.length} CH
                </span>
              </div>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {channels.map((ch) => {
                  const active = ch.id === activeChannel?.id;
                  const liveConnected = ch.isLive && ch.streamUrl.trim() !== '';
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setSelectedChannelId(ch.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-400 bg-blue-950/60 ring-1 ring-emerald-400/40'
                          : 'border-slate-800 bg-[#040812]/80 hover:border-blue-500/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs font-bold tabular-nums text-blue-300">
                            {ch.channelNumber}
                          </span>
                          <span className="truncate text-sm font-bold text-white">
                            {ch.name}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            liveConnected ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {liveConnected ? 'LIVE' : ch.sportCategory}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        {ch.currentProgram || ch.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: FOOTBALL CENTER (INDONESIA, PERSIB, PERSIJA, GLOBAL) */}
        {/* ============================================================ */}
        {activeTab === 'football' && (
          <div className="space-y-6">
            {/* Competition / Club Hub Selector */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Football Center — Kompetisi Nasional & Internasional
                  </h2>
                  <p className="text-xs text-slate-400">
                    Liga Indonesia, Persib Bandung, Persija Jakarta, Liga Inggris, Spanyol, Italia, Jerman, Liga Champions & Piala Dunia
                  </p>
                </div>
                <span className="text-xs text-slate-400">
                  {selectedCompetition?.dataSourceLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {competitions.map((comp) => {
                  const active = comp.slug === selectedCompetition?.slug;
                  return (
                    <button
                      key={comp.slug}
                      onClick={() => setSelectedCompSlug(comp.slug)}
                      className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-400 bg-blue-950/70 text-white'
                          : 'border-slate-800 bg-[#081226] text-slate-300 hover:border-blue-500/50 hover:text-white'
                      }`}
                    >
                      <p className="text-xs text-emerald-300">{comp.region}</p>
                      <p className="mt-0.5 truncate text-sm font-bold">{comp.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">Musim {comp.season}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedCompetition && (
              <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
                {/* Standings Table */}
                <div className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Klasemen & Peringkat — {selectedCompetition.name}
                      </h3>
                      <p className="text-xs text-slate-400">{selectedCompetition.summary}</p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-blue-300">
                      {selectedCompetition.season}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2 pr-3 font-semibold">#</th>
                          <th className="py-2 pr-3 font-semibold">Klub / Tim</th>
                          <th className="py-2 px-2 text-right font-semibold">Main</th>
                          <th className="py-2 px-2 text-right font-semibold">M</th>
                          <th className="py-2 px-2 text-right font-semibold">S</th>
                          <th className="py-2 px-2 text-right font-semibold">K</th>
                          <th className="py-2 px-2 text-right font-semibold">SG</th>
                          <th className="py-2 pl-2 text-right font-semibold">Poin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {selectedCompetition.standingsJson.map((row) => (
                          <tr key={row.team} className="hover:bg-slate-900/60">
                            <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-300">
                              {row.pos}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-white">{row.team}</td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {row.p}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-400">
                              {row.w}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {row.d}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                              {row.l}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                              {row.gd}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono font-bold tabular-nums text-white">
                              {row.pts}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Club Profiles & Key Squad Info */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-4">
                    <h3 className="text-base font-bold text-white">
                      Informasi Klub & Skuad Unggulan
                    </h3>
                    <div className="space-y-3">
                      {competitionClubs.map((club) => (
                        <div
                          key={club.id}
                          className="rounded-xl border border-slate-800 bg-[#040812]/80 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[10px] font-bold text-white"
                                style={{ backgroundColor: club.primaryColor || '#1D4ED8' }}
                              >
                                {club.shortName.slice(0, 4)}
                              </span>
                              <div>
                                <p className="text-sm font-bold text-white">{club.name}</p>
                                <p className="text-xs text-slate-400">
                                  Berdiri {club.foundedYear} · Pelatih: {club.coachName}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleToggleFavorite('club', club.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                isFavorited('club', club.id)
                                  ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300'
                                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                              }`}
                            >
                              {isFavorited('club', club.id) ? 'Diikuti' : 'Ikuti'}
                            </button>
                          </div>
                          <p className="text-xs text-slate-300">{club.clubHistory}</p>
                          <p className="text-xs text-blue-300">
                            Stadion: {club.stadiumName}
                          </p>
                          <div className="text-xs text-slate-400">
                            Pemain Kunci: {club.squadSummaryJson.join(' · ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: LIVE MATCH CENTER                                     */}
        {/* ============================================================ */}
        {activeTab === 'matches' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Live Match Center — Skor, Jadwal, Statistik & Susunan Pemain
                </h2>
                <p className="text-xs text-slate-400">
                  Data pertandingan tersinkronisasi dari database GJTV Sports dan pembaruan resmi admin
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                {(['ALL', 'LIVE', 'SCHEDULED', 'FT'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => setMatchStatusFilter(status)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      matchStatusFilter === status
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {status === 'ALL'
                      ? 'Semua'
                      : status === 'LIVE'
                      ? 'Live'
                      : status === 'SCHEDULED'
                      ? 'Jadwal'
                      : 'Hasil'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
              {/* Matches List */}
              <div className="space-y-3">
                {filteredMatches.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#081226] p-6 text-center text-xs text-slate-400">
                    Belum ada pertandingan pada kategori status ini.
                  </div>
                ) : (
                  filteredMatches.map((m) => {
                    const selected = m.id === selectedMatch?.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedMatchId(m.id)}
                        className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-400 bg-blue-950/60'
                            : 'border-slate-800 bg-[#081226] hover:border-blue-500/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span>
                            {m.competitionSlug} · {m.venue}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              m.matchStatus === 'LIVE'
                                ? 'text-emerald-400'
                                : m.matchStatus === 'FT'
                                ? 'text-blue-300'
                                : 'text-slate-300'
                            }`}
                          >
                            {m.matchStatus} · {m.kickoffAt}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-4">
                          <span className="text-sm font-bold text-white">{m.homeTeam}</span>
                          <span className="rounded-lg border border-slate-700 bg-[#040812] px-3 py-1 font-mono text-base font-bold tabular-nums text-white">
                            {m.homeScore === null ? 'vs' : `${m.homeScore} : ${m.awayScore}`}
                          </span>
                          <span className="text-right text-sm font-bold text-white">
                            {m.awayTeam}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Match Detail: Stats & Lineups */}
              {selectedMatch && (
                <div className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-5">
                  <div className="border-b border-slate-800 pb-4">
                    <p className="text-xs text-emerald-300">
                      {selectedMatch.matchStatus} · {selectedMatch.kickoffAt} · {selectedMatch.venue}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {selectedMatch.homeTeam}{' '}
                      <span className="font-mono tabular-nums text-blue-300">
                        {selectedMatch.homeScore !== null
                          ? `${selectedMatch.homeScore} - ${selectedMatch.awayScore}`
                          : 'vs'}
                      </span>{' '}
                      {selectedMatch.awayTeam}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Sumber data: {selectedMatch.dataSourceLabel}
                    </p>
                  </div>

                  {/* Stats */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Statistik Pertandingan
                    </h4>
                    {selectedMatch.statsJson?.possessionHome !== undefined ? (
                      <div className="space-y-3 text-xs">
                        <div>
                          <div className="flex justify-between font-mono tabular-nums text-slate-300">
                            <span>{selectedMatch.statsJson.possessionHome}%</span>
                            <span className="text-slate-400">Penguasaan Bola</span>
                            <span>{selectedMatch.statsJson.possessionAway}%</span>
                          </div>
                          <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="bg-blue-500"
                              style={{ width: `${selectedMatch.statsJson.possessionHome}%` }}
                            />
                            <div
                              className="bg-emerald-500"
                              style={{ width: `${selectedMatch.statsJson.possessionAway}%` }}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-3 border-t border-slate-800 pt-2 text-center font-mono tabular-nums">
                          <span className="font-bold text-white">
                            {selectedMatch.statsJson.shotsHome ?? '-'}
                          </span>
                          <span className="text-slate-400">Total Tembakan</span>
                          <span className="font-bold text-white">
                            {selectedMatch.statsJson.shotsAway ?? '-'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 border-t border-slate-800 pt-2 text-center font-mono tabular-nums">
                          <span className="font-bold text-white">
                            {selectedMatch.statsJson.cornersHome ?? '-'}
                          </span>
                          <span className="text-slate-400">Tendangan Sudut</span>
                          <span className="font-bold text-white">
                            {selectedMatch.statsJson.cornersAway ?? '-'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Statistik pertandingan akan diperbarui setelah peluit kick-off atau laporan resmi tersedia.
                      </p>
                    )}
                  </div>

                  {/* Lineups */}
                  <div className="grid gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold text-blue-300">
                        Susunan Pemain — {selectedMatch.homeTeam}
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-300">
                        {(selectedMatch.lineupsJson?.homeXI || []).map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-300">
                        Susunan Pemain — {selectedMatch.awayTeam}
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-300">
                        {(selectedMatch.lineupsJson?.awayXI || []).map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: SPORTS NEWS                                           */}
        {/* ============================================================ */}
        {activeTab === 'news' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Sports News — Berita Terkini, Transfer, Analisis & Wawancara
                </h2>
                <p className="text-xs text-slate-400">
                  Dilengkapi atribusi sumber berita terpercaya dan tanggal publikasi
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                {['All', 'Latest', 'Transfer', 'Analysis', 'Interview', 'International'].map(
                  (cat) => (
                    <button
                      key={cat}
                      onClick={() => setNewsCategoryFilter(cat)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        newsCategoryFilter === cat
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            {selectedArticle && (
              <article className="rounded-2xl border border-blue-500/40 bg-[#081226] p-6 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-emerald-300">
                    {selectedArticle.category} · {selectedArticle.publishedAt} ·{' '}
                    {selectedArticle.sourceName}
                  </div>
                  <button
                    onClick={() => setSelectedArticle(null)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                  >
                    Tutup Artikel
                  </button>
                </div>
                <h3 className="text-xl font-bold text-white">{selectedArticle.title}</h3>
                <p className="text-sm leading-relaxed text-slate-200">{selectedArticle.body}</p>
                {toSafeMediaSrc(selectedArticle.sourceUrl) && (
                  <a
                    href={toSafeMediaSrc(selectedArticle.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200"
                  >
                    Kunjungi Sumber Resmi ({selectedArticle.sourceName})
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </article>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredNews.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#081226] overflow-hidden"
                >
                  <div>
                    <img
                      src={toSafeMediaSrc(item.imageUrl) || HERO_FALLBACK}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-40 w-full object-cover"
                    />
                    <div className="p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-emerald-400">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.publishedAt}</span>
                      </div>
                      <h3 className="text-base font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-300 line-clamp-3">
                        {item.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs">
                    <span className="truncate text-slate-400 max-w-[180px]">
                      {item.sourceName}
                    </span>
                    <button
                      onClick={() => setSelectedArticle(item)}
                      className="inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-white cursor-pointer"
                    >
                      Baca Lengkap
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 5: SPORTS VIDEO (VOD, PERMITTED DOWNLOAD & LIBRARY)      */}
        {/* ============================================================ */}
        {activeTab === 'videos' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Sports Video — Highlight, Dokumenter, Rekaman Pertandingan & Favorit
                </h2>
                <p className="text-xs text-slate-400">
                  Unduhan hanya aktif untuk tayangan berlisensi dengan izin unduh resmi dari administrator
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                {['All', 'Highlight', 'Documentary', 'Full Match'].map((vt) => (
                  <button
                    key={vt}
                    onClick={() => setVideoTypeFilter(vt)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      videoTypeFilter === vt
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {vt === 'All' ? 'Semua' : vt}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Video Cinema Preview */}
            {activeVideo && (
              <div className="grid gap-5 rounded-2xl border border-slate-800 bg-[#081226] p-4 lg:grid-cols-[1.4fr_1fr]">
                <div className="aspect-video overflow-hidden rounded-xl bg-black">
                  {toSafeMediaSrc(activeVideo.videoUrl) && activeVideo.isLicensed ? (
                    <video
                      src={toSafeMediaSrc(activeVideo.videoUrl)}
                      controls
                      playsInline
                      poster={toSafeMediaSrc(activeVideo.thumbnailUrl) || HERO_FALLBACK}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-2">
                      <Film className="h-8 w-8 text-blue-400" />
                      <p className="text-sm font-bold text-white">{activeVideo.title}</p>
                      <p className="max-w-md text-xs text-slate-300">
                        {activeVideo.licenseNote ||
                          'Video VOD ini menunggu tautan media berlisensi resmi dari Admin Control Center.'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-semibold text-emerald-400">
                        {activeVideo.videoType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeVideo.sportCategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{activeVideo.durationLabel}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{activeVideo.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-300">
                      {activeVideo.description}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-slate-400">
                      Kualitas: {activeVideo.qualityLabel} · Tayangan: {activeVideo.viewsCount}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleToggleFavorite('video', activeVideo.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                        isFavorited('video', activeVideo.id)
                          ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      {isFavorited('video', activeVideo.id)
                        ? 'Tersimpan di Favorit'
                        : 'Simpan Favorit'}
                    </button>

                    {activeVideo.allowDownload &&
                    activeVideo.isLicensed &&
                    toSafeMediaSrc(activeVideo.videoUrl) ? (
                      <a
                        href={toSafeMediaSrc(activeVideo.videoUrl)}
                        download
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh Resmi
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Unduhan tersedia khusus konten berlisensi dengan izin unduh aktif.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {filteredVideos.map((vid) => (
                <div
                  key={vid.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#081226] overflow-hidden"
                >
                  <div>
                    <img
                      src={toSafeMediaSrc(vid.thumbnailUrl) || HERO_FALLBACK}
                      alt={vid.title}
                      referrerPolicy="no-referrer"
                      className="h-36 w-full object-cover"
                    />
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-semibold text-emerald-400">{vid.videoType}</span>
                        <span className="font-mono tabular-nums">{vid.durationLabel}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white line-clamp-2">{vid.title}</h4>
                      <p className="text-xs text-slate-400 line-clamp-2">{vid.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800 px-3.5 py-2.5">
                    <button
                      onClick={() => handleWatchVideo(vid)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-300 hover:text-white cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Putar Video
                    </button>
                    <button
                      onClick={() => handleToggleFavorite('video', vid.id)}
                      className="text-xs text-slate-400 hover:text-emerald-400 cursor-pointer"
                    >
                      {isFavorited('video', vid.id) ? 'Favorit' : '+ Favorit'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {firebaseUser && watchHistoryVideos.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-[#081226] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <History className="h-4 w-4 text-emerald-400" />
                  Riwayat Tontonan & Favorit Anda
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {watchHistoryVideos.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => handleWatchVideo(v)}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#040812] px-3 py-2 text-left text-xs hover:border-blue-500/60 cursor-pointer"
                    >
                      <span className="truncate font-semibold text-slate-200">{v.title}</span>
                      <span className="ml-2 font-mono text-slate-400">{v.durationLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 6: ADMIN CONTROL CENTER                                  */}
        {/* ============================================================ */}
        {activeTab === 'admin' && canManage && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-[#081226] p-4">
                <p className="text-xs text-slate-400">Total Sports Channels</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {adminChannelsAll.length || channels.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#081226] p-4">
                <p className="text-xs text-slate-400">Live Stream Terhubung</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                  {
                    (adminChannelsAll.length ? adminChannelsAll : channels).filter(
                      (c) => c.isLive && c.streamUrl.trim() !== ''
                    ).length
                  }
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#081226] p-4">
                <p className="text-xs text-slate-400">Pertandingan Terjadwal</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-400">
                  {matches.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#081226] p-4">
                <p className="text-xs text-slate-400">Berita & Video VOD</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {news.length} / {videos.length}
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Settings Form */}
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-3"
              >
                <h3 className="text-base font-bold text-white">
                  Pengaturan Brand, Logo & Banner GJTV Sports
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-400">Nama Jaringan</label>
                    <input
                      value={settingsDraft.brandName}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, brandName: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Subjudul</label>
                    <input
                      value={settingsDraft.subtitle}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, subtitle: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-400">Slogan</label>
                  <input
                    value={settingsDraft.tagline}
                    onChange={(e) =>
                      setSettingsDraft((p) => ({ ...p, tagline: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-400">URL Logo Kustom (Opsional)</label>
                    <input
                      value={settingsDraft.logoUrl}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, logoUrl: e.target.value }))
                      }
                      placeholder="https://... atau /..."
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">URL Banner Stadion</label>
                    <input
                      value={settingsDraft.heroBannerUrl}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, heroBannerUrl: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.smartTvEnabled}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, smartTvEnabled: e.target.checked }))
                      }
                    />
                    Aktifkan Smart TV Leanback
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.chromecastEnabled}
                      onChange={(e) =>
                        setSettingsDraft((p) => ({ ...p, chromecastEnabled: e.target.checked }))
                      }
                    />
                    Aktifkan Cast Control
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={adminSaving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                >
                  Simpan Pengaturan Jaringan
                </button>
              </form>

              {/* Channel Official Stream Editor */}
              <form
                onSubmit={handleSaveChannel}
                className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">
                    Hubungkan Siaran Resmi & Kelola Channel
                  </h3>
                  <select
                    value={adminChannelId || ''}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setAdminChannelId(id);
                      const found = (adminChannelsAll.length ? adminChannelsAll : channels).find(
                        (c) => c.id === id
                      );
                      if (found) {
                        setChannelDraft({
                          name: found.name,
                          sportCategory: found.sportCategory,
                          channelNumber: found.channelNumber,
                          streamUrl: found.streamUrl,
                          streamType: found.streamType,
                          licenseNote: found.licenseNote,
                          qualityOptionsJson: found.qualityOptionsJson,
                          isLive: found.isLive,
                          isEnabled: found.isEnabled,
                          currentProgram: found.currentProgram,
                          nextProgram: found.nextProgram,
                        });
                      }
                    }}
                    className="rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-1.5 text-xs text-white"
                  >
                    {(adminChannelsAll.length ? adminChannelsAll : channels).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.channelNumber} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-slate-400">Nama Saluran</label>
                    <input
                      value={channelDraft.name}
                      onChange={(e) =>
                        setChannelDraft((p) => ({ ...p, name: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">Tipe Sumber Resmi</label>
                    <select
                      value={channelDraft.streamType}
                      onChange={(e) =>
                        setChannelDraft((p) => ({
                          ...p,
                          streamType: e.target.value as SportsChannelItem['streamType'],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                    >
                      <option value="unconnected">Belum Terhubung (Standby)</option>
                      <option value="hls">HLS Stream Resmi (.m3u8)</option>
                      <option value="mp4">MP4 Broadcast Media</option>
                      <option value="youtube_official">YouTube Official Live Embed</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-400">
                    URL Siaran Berlisensi Resmi (Kosongkan jika belum ada)
                  </label>
                  <input
                    value={channelDraft.streamUrl}
                    onChange={(e) =>
                      setChannelDraft((p) => ({ ...p, streamUrl: e.target.value }))
                    }
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>Kualitas Tersedia:</span>
                  {QUALITY_CHOICES.map((q) => (
                    <label key={q} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={channelDraft.qualityOptionsJson.includes(q)}
                        onChange={(e) => {
                          setChannelDraft((p) => {
                            const next = e.target.checked
                              ? [...p.qualityOptionsJson, q]
                              : p.qualityOptionsJson.filter((item) => item !== q);
                            return {
                              ...p,
                              qualityOptionsJson: next.length ? next : ['HD'],
                            };
                          });
                        }}
                      />
                      {q}
                    </label>
                  ))}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={channelDraft.isLive}
                      onChange={(e) =>
                        setChannelDraft((p) => ({ ...p, isLive: e.target.checked }))
                      }
                    />
                    Tandai Sedang Live (memerlukan URL stream aktif)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={channelDraft.isEnabled}
                      onChange={(e) =>
                        setChannelDraft((p) => ({ ...p, isEnabled: e.target.checked }))
                      }
                    />
                    Tampilkan Channel
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={adminSaving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                >
                  Simpan Konfigurasi Channel
                </button>
              </form>
            </div>

            {/* Match Score & News & VOD Editors */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Match Score Editor */}
              <form
                onSubmit={handleSaveMatch}
                className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">
                  Perbarui Skor & Jadwal Pertandingan
                </h3>
                <select
                  value={matchEditDraft.matchId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const found = matches.find((m) => m.id === id);
                    if (found) {
                      setMatchEditDraft({
                        matchId: found.id,
                        homeScore: found.homeScore === null ? '' : String(found.homeScore),
                        awayScore: found.awayScore === null ? '' : String(found.awayScore),
                        matchStatus: found.matchStatus,
                        kickoffAt: found.kickoffAt,
                        venue: found.venue,
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.homeTeam} vs {m.awayTeam}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400">Skor Home</label>
                    <input
                      type="number"
                      min={0}
                      value={matchEditDraft.homeScore}
                      onChange={(e) =>
                        setMatchEditDraft((p) => ({ ...p, homeScore: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Skor Away</label>
                    <input
                      type="number"
                      min={0}
                      value={matchEditDraft.awayScore}
                      onChange={(e) =>
                        setMatchEditDraft((p) => ({ ...p, awayScore: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Status</label>
                    <select
                      value={matchEditDraft.matchStatus}
                      onChange={(e) =>
                        setMatchEditDraft((p) => ({
                          ...p,
                          matchStatus: e.target.value as SportsMatchItem['matchStatus'],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#040812] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="SCHEDULED">SCHEDULED</option>
                      <option value="LIVE">LIVE</option>
                      <option value="FT">FT</option>
                    </select>
                  </div>
                </div>
                <input
                  value={matchEditDraft.kickoffAt}
                  onChange={(e) =>
                    setMatchEditDraft((p) => ({ ...p, kickoffAt: e.target.value }))
                  }
                  placeholder="Jadwal Kickoff"
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={adminSaving}
                  className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  Simpan Skor & Jadwal
                </button>
              </form>

              {/* Publish News */}
              <form
                onSubmit={handlePublishNews}
                className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-2.5"
              >
                <h3 className="text-sm font-bold text-white">Terbitkan Berita Olahraga</h3>
                <input
                  required
                  value={newNewsDraft.title}
                  onChange={(e) =>
                    setNewNewsDraft((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Judul berita olahraga"
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newNewsDraft.category}
                    onChange={(e) =>
                      setNewNewsDraft((p) => ({
                        ...p,
                        category: e.target.value as SportsNewsItem['category'],
                      }))
                    }
                    className="rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-2 text-xs text-white"
                  >
                    {['Latest', 'Transfer', 'Analysis', 'Interview', 'International'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    value={newNewsDraft.sourceName}
                    onChange={(e) =>
                      setNewNewsDraft((p) => ({ ...p, sourceName: e.target.value }))
                    }
                    placeholder="Sumber Berita"
                    className="rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  value={newNewsDraft.body}
                  onChange={(e) =>
                    setNewNewsDraft((p) => ({ ...p, body: e.target.value }))
                  }
                  placeholder="Isi berita atau analisis pertandingan..."
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={adminSaving}
                  className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Terbitkan Berita
                </button>
                <div className="max-h-28 space-y-1 overflow-y-auto pt-1">
                  {news.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-300"
                    >
                      <span className="truncate">{n.title}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteNews(n.id)}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </form>

              {/* Add VOD Video */}
              <form
                onSubmit={handleCreateVideo}
                className="rounded-2xl border border-slate-800 bg-[#081226] p-5 space-y-2.5"
              >
                <h3 className="text-sm font-bold text-white">Tambah Video VOD Berlisensi</h3>
                <input
                  required
                  value={newVideoDraft.title}
                  onChange={(e) =>
                    setNewVideoDraft((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Judul highlight / dokumenter / full match"
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newVideoDraft.videoType}
                    onChange={(e) =>
                      setNewVideoDraft((p) => ({
                        ...p,
                        videoType: e.target.value as SportsVideoItem['videoType'],
                      }))
                    }
                    className="rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="Highlight">Highlight</option>
                    <option value="Documentary">Documentary</option>
                    <option value="Full Match">Full Match</option>
                  </select>
                  <input
                    value={newVideoDraft.durationLabel}
                    onChange={(e) =>
                      setNewVideoDraft((p) => ({ ...p, durationLabel: e.target.value }))
                    }
                    placeholder="Durasi (05:30)"
                    className="rounded-lg border border-slate-700 bg-[#040812] px-2.5 py-2 text-xs text-white"
                  />
                </div>
                <input
                  value={newVideoDraft.videoUrl}
                  onChange={(e) =>
                    setNewVideoDraft((p) => ({ ...p, videoUrl: e.target.value }))
                  }
                  placeholder="URL video resmi (.mp4)"
                  className="w-full rounded-lg border border-slate-700 bg-[#040812] px-3 py-2 text-xs text-white"
                />
                <div className="flex items-center gap-3 text-[11px] text-slate-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newVideoDraft.isLicensed}
                      onChange={(e) =>
                        setNewVideoDraft((p) => ({ ...p, isLicensed: e.target.checked }))
                      }
                    />
                    Berlisensi
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newVideoDraft.allowDownload}
                      onChange={(e) =>
                        setNewVideoDraft((p) => ({ ...p, allowDownload: e.target.checked }))
                      }
                    />
                    Izinkan Unduh
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={adminSaving}
                  className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  Simpan Video VOD
                </button>
                <div className="max-h-24 space-y-1 overflow-y-auto pt-1">
                  {videos.slice(0, 5).map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 text-[11px] text-slate-300"
                    >
                      <span className="truncate">{v.title}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteVideo(v.id)}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
