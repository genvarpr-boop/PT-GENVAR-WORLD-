import { Router } from 'express';
import crypto from 'crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  creatorTransactions,
  entertainmentCategories,
  entertainmentDramas,
  entertainmentEpisodes,
  entertainmentFavorites,
  entertainmentGenres,
  entertainmentLiveChannels,
  entertainmentMovies,
  entertainmentReviews,
  entertainmentSeasons,
  entertainmentSubtitles,
  entertainmentWatchHistory,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  canAccessEntertainmentTier,
  ensureEntertainmentBootstrap,
  recomputeContentRating,
  redactLockedMovie,
  resolveUserEntertainmentTier,
  signStreamAccessToken,
  validateSafeEntertainmentUrl,
} from '../lib/entertainment-engine.ts';

export const entertainmentRouter = Router();

function makeSlug(text: string, prefix = 'ent'): string {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || prefix}-${Date.now().toString(36)}`;
}

function getPaymentGatewayInfo() {
  const providers: string[] = [];
  if (process.env.MIDTRANS_SERVER_KEY) providers.push('Midtrans');
  if (process.env.XENDIT_SECRET_KEY) providers.push('Xendit');
  if (process.env.STRIPE_SECRET_KEY) providers.push('Stripe');
  if (process.env.PAYMENT_GATEWAY_SERVER_KEY) providers.push('PT GENVAR Gateway');
  return {
    onlineGatewayConfigured: providers.length > 0,
    configuredProviders: providers,
    gatewayStatusLabel: providers.length > 0 ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
  };
}

// 1. BOOTSTRAP: Categories, 17 Genres, Dramas, Movies, Live, Recommendations, User State
entertainmentRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const userId = req.dbUser?.id || null;
    const userTier = resolveUserEntertainmentTier(req.dbUser);
    const isAdmin = isMegaAdminRole(req);

    const [categories, genres, dramasRows, moviesRows, liveRows, historyRows, favRows] =
      await Promise.all([
        db
          .select()
          .from(entertainmentCategories)
          .where(eq(entertainmentCategories.isActive, true))
          .orderBy(entertainmentCategories.sortOrder, entertainmentCategories.id),
        db
          .select()
          .from(entertainmentGenres)
          .where(eq(entertainmentGenres.isActive, true))
          .orderBy(entertainmentGenres.sortOrder, entertainmentGenres.id),
        db
          .select()
          .from(entertainmentDramas)
          .where(
            isAdmin
              ? sql`true`
              : eq(entertainmentDramas.status, 'published')
          )
          .orderBy(desc(entertainmentDramas.isFeatured), desc(entertainmentDramas.viewsCount)),
        db
          .select()
          .from(entertainmentMovies)
          .where(
            isAdmin
              ? sql`true`
              : eq(entertainmentMovies.status, 'published')
          )
          .orderBy(desc(entertainmentMovies.isFeatured), desc(entertainmentMovies.releaseYear)),
        db
          .select()
          .from(entertainmentLiveChannels)
          .where(eq(entertainmentLiveChannels.status, 'active'))
          .orderBy(desc(entertainmentLiveChannels.isLive), entertainmentLiveChannels.id),
        userId
          ? db
              .select()
              .from(entertainmentWatchHistory)
              .where(eq(entertainmentWatchHistory.userId, userId))
              .orderBy(desc(entertainmentWatchHistory.watchedAt))
              .limit(30)
          : Promise.resolve([]),
        userId
          ? db
              .select()
              .from(entertainmentFavorites)
              .where(eq(entertainmentFavorites.userId, userId))
              .orderBy(desc(entertainmentFavorites.createdAt))
          : Promise.resolve([]),
      ]);

    const safeMovies = moviesRows.map((m) => redactLockedMovie(m, userTier));
    const safeLive = liveRows.map((ch) => {
      const allowed = canAccessEntertainmentTier(userTier, ch.accessTier);
      return allowed
        ? { ...ch, isLocked: false }
        : { ...ch, streamUrl: '', hlsUrl: '', isLocked: true };
    });

    // Build Automatic Recommendation Rows from real database records
    const popularDramas = [...dramasRows].sort((a, b) => b.viewsCount - a.viewsCount).slice(0, 10);
    const latestMovies = [...safeMovies].sort((a, b) => b.releaseYear - a.releaseYear || b.id - a.id).slice(0, 10);
    const allCombined = [
      ...dramasRows.map((d) => ({ ...d, contentType: 'drama' as const })),
      ...safeMovies.map((m) => ({ ...m, contentType: 'movie' as const })),
    ];
    const mostWatched = [...allCombined].sort((a, b) => b.viewsCount - a.viewsCount).slice(0, 12);
    const topRated = [...allCombined].sort((a, b) => b.ratingAvg - a.ratingAvg).slice(0, 12);
    const romancePicks = dramasRows
      .filter((d) => d.genresJson.some((g) => g.toLowerCase().includes('romanc')))
      .slice(0, 10);
    const weeklyPicks = safeMovies
      .filter((m) => m.isTrending || m.isOriginal)
      .slice(0, 10);

    // Personalized For You based on user watch history genres/favorites
    const userGenres = new Set<string>();
    for (const f of favRows) {
      for (const g of f.genresJson || []) userGenres.add(g.toLowerCase());
    }
    const forYou =
      userGenres.size > 0
        ? allCombined
            .filter((item) => item.genresJson.some((g) => userGenres.has(g.toLowerCase())))
            .slice(0, 10)
        : allCombined.filter((item) => item.isFeatured || item.isOriginal).slice(0, 10);

    res.json({
      categories,
      genres,
      dramas: dramasRows,
      movies: safeMovies,
      liveChannels: safeLive,
      history: historyRows,
      favorites: favRows,
      userTier,
      isAdmin,
      paymentGateway: getPaymentGatewayInfo(),
      recommendations: {
        popularDramas,
        latestMovies,
        mostWatched,
        topRated,
        romancePicks,
        weeklyPicks,
        forYou,
      },
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat GENVAR WORLD DRAMA & MOVIE CENTER.' });
  }
});

// 2. SMART SEARCH ENGINE (Title, Cast, Country, Genre, Year, Episode)
entertainmentRouter.get('/search', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const userTier = resolveUserEntertainmentTier(req.dbUser);
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const genre = String(req.query.genre || '').trim().toLowerCase();
    const country = String(req.query.country || '').trim().toLowerCase();
    const yearStr = String(req.query.year || '').trim();
    const minRating = Number(req.query.minRating || 0) || 0;
    const mediaKind = String(req.query.mediaKind || 'all').toLowerCase();
    const sortBy = String(req.query.sortBy || 'latest').toLowerCase();

    const [dramasRows, moviesRows, episodesRows] = await Promise.all([
      db.select().from(entertainmentDramas).where(eq(entertainmentDramas.status, 'published')),
      db.select().from(entertainmentMovies).where(eq(entertainmentMovies.status, 'published')),
      q
        ? db.select().from(entertainmentEpisodes).where(eq(entertainmentEpisodes.status, 'published'))
        : Promise.resolve([]),
    ]);

    const matchingDramaIdsFromEp = new Set<number>();
    if (q) {
      for (const ep of episodesRows) {
        if (
          ep.title.toLowerCase().includes(q) ||
          ep.synopsis.toLowerCase().includes(q) ||
          `episode ${ep.episodeNumber}` === q ||
          String(ep.episodeNumber) === q
        ) {
          matchingDramaIdsFromEp.add(ep.dramaId);
        }
      }
    }

    let filteredDramas =
      mediaKind === 'movie'
        ? []
        : dramasRows.filter((d) => {
            if (category && d.categorySlug.toLowerCase() !== category) return false;
            if (country && !d.country.toLowerCase().includes(country)) return false;
            if (yearStr && String(d.releaseYear) !== yearStr) return false;
            if (minRating > 0 && d.ratingAvg < minRating) return false;
            if (
              genre &&
              !d.genresJson.some((g) => g.toLowerCase() === genre) &&
              d.subcategory.toLowerCase() !== genre
            ) {
              return false;
            }
            if (q) {
              const hay = [
                d.title,
                d.subtitle,
                d.synopsis,
                d.country,
                d.director,
                d.subcategory,
                String(d.releaseYear),
                ...d.castJson,
                ...d.genresJson,
              ]
                .join(' ')
                .toLowerCase();
              if (!hay.includes(q) && !matchingDramaIdsFromEp.has(d.id)) return false;
            }
            return true;
          });

    let filteredMovies =
      mediaKind === 'drama'
        ? []
        : moviesRows
            .map((m) => redactLockedMovie(m, userTier))
            .filter((m) => {
              if (category && m.categorySlug.toLowerCase() !== category) return false;
              if (country && !m.country.toLowerCase().includes(country)) return false;
              if (yearStr && String(m.releaseYear) !== yearStr) return false;
              if (minRating > 0 && m.ratingAvg < minRating) return false;
              if (genre && !m.genresJson.some((g) => g.toLowerCase() === genre)) return false;
              if (q) {
                const hay = [
                  m.title,
                  m.subtitle,
                  m.synopsis,
                  m.country,
                  m.director,
                  String(m.releaseYear),
                  ...m.castJson,
                  ...m.genresJson,
                ]
                  .join(' ')
                  .toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            });

    const sortFn = <T extends { title: string; releaseYear: number; ratingAvg: number; viewsCount: number; id: number }>(
      arr: T[]
    ) => {
      return [...arr].sort((a, b) => {
        if (sortBy === 'az') return a.title.localeCompare(b.title);
        if (sortBy === 'year') return b.releaseYear - a.releaseYear;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        if (sortBy === 'popular') return b.viewsCount - a.viewsCount;
        return b.id - a.id;
      });
    };

    filteredDramas = sortFn(filteredDramas);
    filteredMovies = sortFn(filteredMovies);

    res.json({
      dramas: filteredDramas,
      movies: filteredMovies,
      total: filteredDramas.length + filteredMovies.length,
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] search error:', error);
    res.status(500).json({ error: 'Pencarian gagal.' });
  }
});

// 3. DRAMA DETAIL (Seasons, Episodes, Subtitles, Reviews, User Progress)
entertainmentRouter.get('/dramas/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const dramaId = Number(req.params.id);
    if (!dramaId) return res.status(400).json({ error: 'ID drama tidak valid.' });

    const [drama] = await db
      .select()
      .from(entertainmentDramas)
      .where(eq(entertainmentDramas.id, dramaId))
      .limit(1);
    if (!drama) return res.status(404).json({ error: 'Drama tidak ditemukan.' });

    const userTier = resolveUserEntertainmentTier(req.dbUser);
    const allowed = canAccessEntertainmentTier(userTier, drama.accessTier);

    const [seasons, episodesRows, reviews, userHist, userFavs] = await Promise.all([
      db
        .select()
        .from(entertainmentSeasons)
        .where(eq(entertainmentSeasons.dramaId, dramaId))
        .orderBy(entertainmentSeasons.seasonNumber),
      db
        .select()
        .from(entertainmentEpisodes)
        .where(eq(entertainmentEpisodes.dramaId, dramaId))
        .orderBy(entertainmentEpisodes.seasonId, entertainmentEpisodes.episodeNumber),
      db
        .select()
        .from(entertainmentReviews)
        .where(and(eq(entertainmentReviews.dramaId, dramaId), eq(entertainmentReviews.isPublished, true)))
        .orderBy(desc(entertainmentReviews.createdAt)),
      req.dbUser
        ? db
            .select()
            .from(entertainmentWatchHistory)
            .where(
              and(
                eq(entertainmentWatchHistory.userId, req.dbUser.id),
                eq(entertainmentWatchHistory.dramaId, dramaId)
              )
            )
            .orderBy(desc(entertainmentWatchHistory.watchedAt))
        : Promise.resolve([]),
      req.dbUser
        ? db
            .select()
            .from(entertainmentFavorites)
            .where(
              and(
                eq(entertainmentFavorites.userId, req.dbUser.id),
                eq(entertainmentFavorites.dramaId, dramaId)
              )
            )
        : Promise.resolve([]),
    ]);

    const epIds = episodesRows.map((e) => e.id);
    const subtitlesRows = epIds.length
      ? await db
          .select()
          .from(entertainmentSubtitles)
          .where(eq(entertainmentSubtitles.targetType, 'episode'))
      : [];

    const episodes = episodesRows.map((ep) => {
      const subs = subtitlesRows.filter((s) => s.episodeId === ep.id);
      if (!allowed) {
        return {
          ...ep,
          videoUrl: '',
          hlsUrl: '',
          dashUrl: '',
          qualityUrlsJson: {},
          subtitles: subs,
          isLocked: true,
        };
      }
      return { ...ep, subtitles: subs, isLocked: false };
    });

    res.json({
      drama: { ...drama, isLocked: !allowed },
      seasons,
      episodes,
      reviews,
      history: userHist,
      favorites: userFavs,
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] drama detail error:', error);
    res.status(500).json({ error: 'Gagal memuat detail drama.' });
  }
});

// 4. MOVIE DETAIL
entertainmentRouter.get('/movies/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const movieId = Number(req.params.id);
    if (!movieId) return res.status(400).json({ error: 'ID film tidak valid.' });

    const [movie] = await db
      .select()
      .from(entertainmentMovies)
      .where(eq(entertainmentMovies.id, movieId))
      .limit(1);
    if (!movie) return res.status(404).json({ error: 'Film tidak ditemukan.' });

    const userTier = resolveUserEntertainmentTier(req.dbUser);
    const safeMovie = redactLockedMovie(movie, userTier);

    const [subtitles, reviews, userHist, userFavs] = await Promise.all([
      db
        .select()
        .from(entertainmentSubtitles)
        .where(eq(entertainmentSubtitles.movieId, movieId)),
      db
        .select()
        .from(entertainmentReviews)
        .where(and(eq(entertainmentReviews.movieId, movieId), eq(entertainmentReviews.isPublished, true)))
        .orderBy(desc(entertainmentReviews.createdAt)),
      req.dbUser
        ? db
            .select()
            .from(entertainmentWatchHistory)
            .where(
              and(
                eq(entertainmentWatchHistory.userId, req.dbUser.id),
                eq(entertainmentWatchHistory.movieId, movieId)
              )
            )
            .orderBy(desc(entertainmentWatchHistory.watchedAt))
            .limit(1)
        : Promise.resolve([]),
      req.dbUser
        ? db
            .select()
            .from(entertainmentFavorites)
            .where(
              and(
                eq(entertainmentFavorites.userId, req.dbUser.id),
                eq(entertainmentFavorites.movieId, movieId)
              )
            )
        : Promise.resolve([]),
    ]);

    res.json({
      movie: { ...safeMovie, subtitles },
      reviews,
      history: userHist[0] || null,
      favorites: userFavs,
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] movie detail error:', error);
    res.status(500).json({ error: 'Gagal memuat detail film.' });
  }
});

// 5. AUTHORIZED STREAM PLAYBACK ENDPOINT (Protects Premium/VIP URLs + Records Views)
entertainmentRouter.get('/play', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const kind = String(req.query.kind || '').toLowerCase() as 'episode' | 'movie' | 'live';
    const id = Number(req.query.id);
    if (!['episode', 'movie', 'live'].includes(kind) || !id) {
      return res.status(400).json({ error: 'Parameter pemutaran tidak valid.' });
    }
    const userTier = resolveUserEntertainmentTier(req.dbUser);

    if (kind === 'movie') {
      const [movie] = await db
        .select()
        .from(entertainmentMovies)
        .where(eq(entertainmentMovies.id, id))
        .limit(1);
      if (!movie) return res.status(404).json({ error: 'Film tidak ditemukan.' });

      if (!canAccessEntertainmentTier(userTier, movie.accessTier)) {
        return res.status(403).json({
          error: `Konten ini memerlukan paket ${movie.accessTier.toUpperCase()}. Upgrade akun Anda untuk menonton.`,
          requiredTier: movie.accessTier,
        });
      }

      await db
        .update(entertainmentMovies)
        .set({ viewsCount: movie.viewsCount + 1 })
        .where(eq(entertainmentMovies.id, movie.id));

      const subs = await db
        .select()
        .from(entertainmentSubtitles)
        .where(eq(entertainmentSubtitles.movieId, movie.id));

      return res.json({
        kind: 'movie',
        id: movie.id,
        title: movie.title,
        posterUrl: movie.bannerUrl || movie.posterUrl,
        videoUrl: movie.videoUrl,
        hlsUrl: movie.hlsUrl,
        dashUrl: movie.dashUrl,
        qualityUrls: movie.qualityUrlsJson,
        audioLanguages: movie.audioLanguagesJson,
        allowOfflineDownload: movie.allowOfflineDownload,
        isDemo: movie.isDemo,
        licenseOwner: movie.licenseOwner,
        introEndSec: 0,
        subtitles: subs,
        streamToken: signStreamAccessToken('movie', movie.id, req.dbUser?.id || null),
      });
    }

    if (kind === 'episode') {
      const [ep] = await db
        .select()
        .from(entertainmentEpisodes)
        .where(eq(entertainmentEpisodes.id, id))
        .limit(1);
      if (!ep) return res.status(404).json({ error: 'Episode tidak ditemukan.' });

      const [drama] = await db
        .select()
        .from(entertainmentDramas)
        .where(eq(entertainmentDramas.id, ep.dramaId))
        .limit(1);
      if (!drama) return res.status(404).json({ error: 'Drama tidak ditemukan.' });

      if (!canAccessEntertainmentTier(userTier, drama.accessTier)) {
        return res.status(403).json({
          error: `Serial ini memerlukan paket ${drama.accessTier.toUpperCase()}.`,
          requiredTier: drama.accessTier,
        });
      }

      await db
        .update(entertainmentDramas)
        .set({ viewsCount: drama.viewsCount + 1 })
        .where(eq(entertainmentDramas.id, drama.id));

      const subs = await db
        .select()
        .from(entertainmentSubtitles)
        .where(eq(entertainmentSubtitles.episodeId, ep.id));

      return res.json({
        kind: 'episode',
        id: ep.id,
        dramaId: drama.id,
        seasonId: ep.seasonId,
        episodeNumber: ep.episodeNumber,
        title: `${drama.title} — ${ep.title}`,
        posterUrl: ep.thumbnailUrl || drama.bannerUrl || drama.posterUrl,
        videoUrl: ep.videoUrl,
        hlsUrl: ep.hlsUrl,
        dashUrl: ep.dashUrl,
        qualityUrls: ep.qualityUrlsJson,
        audioLanguages: ep.audioLanguagesJson,
        allowOfflineDownload: ep.allowOfflineDownload,
        isDemo: ep.isDemo,
        licenseOwner: drama.licenseOwner,
        introEndSec: ep.introEndSec,
        subtitles: subs,
        streamToken: signStreamAccessToken('episode', ep.id, req.dbUser?.id || null),
      });
    }

    // Live Channel
    const [ch] = await db
      .select()
      .from(entertainmentLiveChannels)
      .where(eq(entertainmentLiveChannels.id, id))
      .limit(1);
    if (!ch) return res.status(404).json({ error: 'Kanal live tidak ditemukan.' });
    if (!canAccessEntertainmentTier(userTier, ch.accessTier)) {
      return res.status(403).json({
        error: `Siaran langsung ini memerlukan paket ${ch.accessTier.toUpperCase()}.`,
        requiredTier: ch.accessTier,
      });
    }
    return res.json({
      kind: 'live',
      id: ch.id,
      title: ch.title,
      posterUrl: ch.posterUrl,
      videoUrl: ch.streamUrl,
      hlsUrl: ch.hlsUrl,
      dashUrl: '',
      qualityUrls: {},
      audioLanguages: ['Indonesia'],
      allowOfflineDownload: false,
      isDemo: false,
      isLive: ch.isLive,
      licenseOwner: ch.licenseOwner,
      introEndSec: 0,
      subtitles: [],
      streamToken: signStreamAccessToken('live', ch.id, req.dbUser?.id || null),
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] play error:', error);
    res.status(500).json({ error: 'Gagal membuka pemutar streaming.' });
  }
});

// 6. AUTHORIZED OFFLINE DOWNLOAD MANIFEST (Only if permitted + licensed + user authenticated)
entertainmentRouter.get('/offline-manifest', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Silakan masuk akun PT GENVAR WORLD untuk mengunduh offline.' });
    const kind = String(req.query.kind || '').toLowerCase() as 'movie' | 'episode';
    const id = Number(req.query.id);
    const userTier = resolveUserEntertainmentTier(req.dbUser);

    if (kind === 'movie') {
      const [movie] = await db.select().from(entertainmentMovies).where(eq(entertainmentMovies.id, id)).limit(1);
      if (!movie) return res.status(404).json({ error: 'Film tidak ditemukan.' });
      if (!movie.allowOfflineDownload) {
        return res.status(403).json({ error: 'Konten ini tidak mengizinkan unduhan offline oleh pemilik hak cipta.' });
      }
      if (!canAccessEntertainmentTier(userTier, movie.accessTier)) {
        return res.status(403).json({ error: `Unduhan offline memerlukan paket ${movie.accessTier.toUpperCase()}.` });
      }
      const downloadUrl = movie.qualityUrlsJson?.['720p'] || movie.videoUrl;
      if (!downloadUrl) {
        return res.status(400).json({ error: 'Berkas video belum tersedia untuk diunduh.' });
      }
      return res.json({
        allowed: true,
        kind: 'movie',
        id: movie.id,
        title: movie.title,
        posterUrl: movie.posterUrl,
        downloadUrl,
        licenseOwner: movie.licenseOwner,
        checksumToken: crypto.createHash('sha256').update(`movie:${movie.id}:${req.dbUser.id}`).digest('hex').slice(0, 16),
      });
    }

    if (kind === 'episode') {
      const [ep] = await db.select().from(entertainmentEpisodes).where(eq(entertainmentEpisodes.id, id)).limit(1);
      if (!ep) return res.status(404).json({ error: 'Episode tidak ditemukan.' });
      const [drama] = await db.select().from(entertainmentDramas).where(eq(entertainmentDramas.id, ep.dramaId)).limit(1);
      if (!drama || !ep.allowOfflineDownload || !drama.allowOfflineDownload) {
        return res.status(403).json({ error: 'Episode ini tidak mengizinkan unduhan offline oleh pemilik lisensi.' });
      }
      if (!canAccessEntertainmentTier(userTier, drama.accessTier)) {
        return res.status(403).json({ error: `Unduhan offline memerlukan paket ${drama.accessTier.toUpperCase()}.` });
      }
      const downloadUrl = ep.qualityUrlsJson?.['720p'] || ep.videoUrl;
      if (!downloadUrl) {
        return res.status(400).json({ error: 'Berkas video episode belum tersedia untuk diunduh.' });
      }
      return res.json({
        allowed: true,
        kind: 'episode',
        id: ep.id,
        title: `${drama.title} - ${ep.title}`,
        posterUrl: ep.thumbnailUrl || drama.posterUrl,
        downloadUrl,
        licenseOwner: drama.licenseOwner,
        checksumToken: crypto.createHash('sha256').update(`ep:${ep.id}:${req.dbUser.id}`).digest('hex').slice(0, 16),
      });
    }

    res.status(400).json({ error: 'Tipe konten unduhan tidak valid.' });
  } catch (error) {
    console.error('[ENTERTAINMENT] offline manifest error:', error);
    res.status(500).json({ error: 'Gagal memverifikasi izin unduhan offline.' });
  }
});

// 7. WATCH HISTORY SAVE / RESUME (User-scoped RLS)
entertainmentRouter.post('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      contentType,
      dramaId,
      episodeId,
      movieId,
      title,
      posterUrl,
      seasonNumber,
      episodeNumber,
      lastPositionSec,
      durationSec,
      completed,
    } = req.body;

    if (!title || !['drama', 'movie', 'live'].includes(String(contentType))) {
      return res.status(400).json({ error: 'Data riwayat tontonan tidak lengkap.' });
    }

    const pos = Math.max(0, Math.round(Number(lastPositionSec) || 0));
    const dur = Math.max(0, Math.round(Number(durationSec) || 0));
    const isDone = Boolean(completed) || (dur > 0 && pos >= dur - 2);

    let existingId: number | null = null;
    if (contentType === 'drama' && episodeId) {
      const [found] = await db
        .select()
        .from(entertainmentWatchHistory)
        .where(
          and(
            eq(entertainmentWatchHistory.userId, req.dbUser.id),
            eq(entertainmentWatchHistory.episodeId, Number(episodeId))
          )
        )
        .limit(1);
      if (found) existingId = found.id;
    } else if (contentType === 'movie' && movieId) {
      const [found] = await db
        .select()
        .from(entertainmentWatchHistory)
        .where(
          and(
            eq(entertainmentWatchHistory.userId, req.dbUser.id),
            eq(entertainmentWatchHistory.movieId, Number(movieId))
          )
        )
        .limit(1);
      if (found) existingId = found.id;
    }

    let saved;
    if (existingId) {
      [saved] = await db
        .update(entertainmentWatchHistory)
        .set({
          lastPositionSec: pos,
          durationSec: dur,
          completed: isDone,
          watchedAt: new Date(),
        })
        .where(eq(entertainmentWatchHistory.id, existingId))
        .returning();
    } else {
      [saved] = await db
        .insert(entertainmentWatchHistory)
        .values({
          userId: req.dbUser.id,
          contentType: String(contentType),
          dramaId: dramaId ? Number(dramaId) : null,
          episodeId: episodeId ? Number(episodeId) : null,
          movieId: movieId ? Number(movieId) : null,
          title: String(title).trim(),
          posterUrl: String(posterUrl || ''),
          seasonNumber: Number(seasonNumber) || 1,
          episodeNumber: Number(episodeNumber) || 1,
          lastPositionSec: pos,
          durationSec: dur,
          completed: isDone,
        })
        .returning();
    }

    res.json({ history: saved });
  } catch (error) {
    console.error('[ENTERTAINMENT] save history error:', error);
    res.status(500).json({ error: 'Gagal menyimpan posisi tontonan.' });
  }
});

// 8. FAVORITES & WATCHLIST TOGGLE
entertainmentRouter.post('/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { listType, contentType, dramaId, movieId } = req.body;
    const cleanListType = listType === 'watchlist' ? 'watchlist' : 'favorite';
    const cleanContentType = contentType === 'movie' ? 'movie' : 'drama';

    if (cleanContentType === 'drama' && dramaId) {
      const dId = Number(dramaId);
      const [existing] = await db
        .select()
        .from(entertainmentFavorites)
        .where(
          and(
            eq(entertainmentFavorites.userId, req.dbUser.id),
            eq(entertainmentFavorites.listType, cleanListType),
            eq(entertainmentFavorites.dramaId, dId)
          )
        )
        .limit(1);
      if (existing) {
        await db.delete(entertainmentFavorites).where(eq(entertainmentFavorites.id, existing.id));
        return res.json({ active: false, removedId: existing.id });
      }
      const [drama] = await db.select().from(entertainmentDramas).where(eq(entertainmentDramas.id, dId)).limit(1);
      if (!drama) return res.status(404).json({ error: 'Drama tidak ditemukan.' });
      const [inserted] = await db
        .insert(entertainmentFavorites)
        .values({
          userId: req.dbUser.id,
          listType: cleanListType,
          contentType: 'drama',
          dramaId: drama.id,
          movieId: null,
          title: drama.title,
          posterUrl: drama.posterUrl,
          genresJson: drama.genresJson,
          releaseYear: drama.releaseYear,
        })
        .returning();
      return res.json({ active: true, item: inserted });
    }

    if (cleanContentType === 'movie' && movieId) {
      const mId = Number(movieId);
      const [existing] = await db
        .select()
        .from(entertainmentFavorites)
        .where(
          and(
            eq(entertainmentFavorites.userId, req.dbUser.id),
            eq(entertainmentFavorites.listType, cleanListType),
            eq(entertainmentFavorites.movieId, mId)
          )
        )
        .limit(1);
      if (existing) {
        await db.delete(entertainmentFavorites).where(eq(entertainmentFavorites.id, existing.id));
        return res.json({ active: false, removedId: existing.id });
      }
      const [movie] = await db.select().from(entertainmentMovies).where(eq(entertainmentMovies.id, mId)).limit(1);
      if (!movie) return res.status(404).json({ error: 'Film tidak ditemukan.' });
      const [inserted] = await db
        .insert(entertainmentFavorites)
        .values({
          userId: req.dbUser.id,
          listType: cleanListType,
          contentType: 'movie',
          dramaId: null,
          movieId: movie.id,
          title: movie.title,
          posterUrl: movie.posterUrl,
          genresJson: movie.genresJson,
          releaseYear: movie.releaseYear,
        })
        .returning();
      return res.json({ active: true, item: inserted });
    }

    res.status(400).json({ error: 'Parameter favorit tidak valid.' });
  } catch (error) {
    console.error('[ENTERTAINMENT] toggle favorite error:', error);
    res.status(500).json({ error: 'Gagal memperbarui daftar tontonan.' });
  }
});

// 9. RATING & REVIEWS
entertainmentRouter.post('/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { contentType, dramaId, movieId, rating, comment } = req.body;
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const cleanComment = String(comment || '').trim();
    if (!cleanComment) return res.status(400).json({ error: 'Komentar ulasan wajib diisi.' });

    const cleanType = contentType === 'movie' ? 'movie' : 'drama';
    const targetId = cleanType === 'movie' ? Number(movieId) : Number(dramaId);
    if (!targetId) return res.status(400).json({ error: 'Target konten tidak valid.' });

    const [inserted] = await db
      .insert(entertainmentReviews)
      .values({
        userId: req.dbUser.id,
        authorName: req.dbUser.displayName || req.dbUser.email,
        contentType: cleanType,
        dramaId: cleanType === 'drama' ? targetId : null,
        movieId: cleanType === 'movie' ? targetId : null,
        rating: cleanRating,
        comment: cleanComment,
        isPublished: true,
      })
      .returning();

    await recomputeContentRating(cleanType, targetId);
    res.status(201).json({ review: inserted });
  } catch (error) {
    console.error('[ENTERTAINMENT] review error:', error);
    res.status(500).json({ error: 'Gagal mengirim ulasan.' });
  }
});

// 10. PREMIUM MONETIZATION & BILLING (Integrated with PT GENVAR WORLD creator_transactions)
entertainmentRouter.get('/billing', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const txs = await db
      .select()
      .from(creatorTransactions)
      .where(
        and(
          eq(creatorTransactions.creatorId, req.dbUser.id),
          eq(creatorTransactions.type, 'entertainment_subscription')
        )
      )
      .orderBy(desc(creatorTransactions.createdAt))
      .limit(20);
    res.json({
      currentTier: resolveUserEntertainmentTier(req.dbUser),
      transactions: txs,
      paymentGateway: getPaymentGatewayInfo(),
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] billing fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat paket.' });
  }
});

entertainmentRouter.post('/subscribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { plan, paymentMethod } = req.body;
    const cleanPlan = String(plan || 'free').toLowerCase();
    if (!['free', 'premium', 'vip'].includes(cleanPlan)) {
      return res.status(400).json({ error: 'Paket tidak dikenal.' });
    }

    const amountMap: Record<string, number> = { free: 0, premium: 49000, vip: 99000 };
    const amountIdr = amountMap[cleanPlan];
    const refCode = `GENT-${Date.now().toString(36).toUpperCase()}`;
    const isFree = cleanPlan === 'free';

    const [tx] = await db
      .insert(creatorTransactions)
      .values({
        creatorId: req.dbUser.id,
        type: 'entertainment_subscription',
        description: `Paket GENVAR ${cleanPlan.toUpperCase()} — GENVAR WORLD DRAMA & MOVIE CENTER`,
        amountIdr,
        paymentMethod: isFree ? 'Aktivasi Gratis' : String(paymentMethod || 'Transfer Bank Resmi PT GENVAR WORLD'),
        referenceCode: refCode,
        status: isFree ? 'completed' : 'pending',
      })
      .returning();

    if (isFree) {
      await db
        .update(users)
        .set({ creatorTier: 'free', updatedAt: new Date() })
        .where(eq(users.id, req.dbUser.id));
    }

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ENTERTAINMENT_SUBSCRIBE',
      'genvar_drama_movie',
      `Requested plan=${cleanPlan} ref=${refCode}`
    );

    res.status(201).json({
      transaction: tx,
      activatedImmediately: isFree,
      message: isFree
        ? 'Paket GENVAR FREE aktif.'
        : 'Permintaan paket tersimpan dengan status MENUNGGU VERIFIKASI ADMIN / PEMBAYARAN RESMI PT GENVAR WORLD.',
    });
  } catch (error) {
    console.error('[ENTERTAINMENT] subscribe error:', error);
    res.status(500).json({ error: 'Gagal memproses paket langganan.' });
  }
});

// ========================
// 11. ADMIN DASHBOARD CRUD (Protected by requireAuth + requireOwnerOrAdmin)
// ========================
entertainmentRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureEntertainmentBootstrap();
    const [dramas, movies, liveChannels, pendingSubs, categories, genres] = await Promise.all([
      db.select().from(entertainmentDramas).orderBy(desc(entertainmentDramas.id)),
      db.select().from(entertainmentMovies).orderBy(desc(entertainmentMovies.id)),
      db.select().from(entertainmentLiveChannels).orderBy(entertainmentLiveChannels.id),
      db
        .select()
        .from(creatorTransactions)
        .where(eq(creatorTransactions.type, 'entertainment_subscription'))
        .orderBy(desc(creatorTransactions.createdAt))
        .limit(40),
      db.select().from(entertainmentCategories).orderBy(entertainmentCategories.sortOrder),
      db.select().from(entertainmentGenres).orderBy(entertainmentGenres.sortOrder),
    ]);
    res.json({ dramas, movies, liveChannels, subscriptions: pendingSubs, categories, genres });
  } catch (error) {
    console.error('[ENTERTAINMENT] admin overview error:', error);
    res.status(500).json({ error: 'Gagal memuat panel admin hiburan.' });
  }
});

entertainmentRouter.post('/admin/dramas', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    if (!b.title || !b.categorySlug) {
      return res.status(400).json({ error: 'Judul dan kategori drama wajib diisi.' });
    }
    const safePoster = validateSafeEntertainmentUrl(b.posterUrl || '', { allowDataMedia: true });
    const safeBanner = validateSafeEntertainmentUrl(b.bannerUrl || safePoster, { allowDataMedia: true });
    const safeTrailer = validateSafeEntertainmentUrl(b.trailerUrl || '', { allowDataMedia: true });

    const [created] = await db
      .insert(entertainmentDramas)
      .values({
        slug: makeSlug(b.title, 'drama'),
        title: String(b.title).trim(),
        subtitle: String(b.subtitle || '').trim(),
        synopsis: String(b.synopsis || '').trim(),
        categorySlug: String(b.categorySlug).trim(),
        subcategory: String(b.subcategory || '').trim(),
        country: String(b.country || 'Indonesia').trim(),
        releaseYear: Number(b.releaseYear) || 2026,
        genresJson: Array.isArray(b.genresJson) ? b.genresJson : ['Drama'],
        castJson: Array.isArray(b.castJson) ? b.castJson : [],
        director: String(b.director || '').trim(),
        posterUrl: safePoster,
        bannerUrl: safeBanner,
        trailerUrl: safeTrailer,
        accessTier: ['free', 'premium', 'vip'].includes(b.accessTier) ? b.accessTier : 'free',
        isDemo: Boolean(b.isDemo),
        isFeatured: Boolean(b.isFeatured),
        isOriginal: Boolean(b.isOriginal),
        isTrending: Boolean(b.isTrending),
        allowOfflineDownload: Boolean(b.allowOfflineDownload),
        licenseOwner: String(b.licenseOwner || 'PT GENVAR WORLD Studio').trim(),
        status: 'published',
        createdByEmail: req.user?.email || '',
      })
      .returning();

    // Auto-create Season 1 and optional first episode if videoUrl provided
    const [season1] = await db
      .insert(entertainmentSeasons)
      .values({
        dramaId: created.id,
        seasonNumber: 1,
        title: 'Season 1',
        releaseYear: created.releaseYear,
        posterUrl: created.posterUrl,
        episodeCount: b.firstEpisodeVideoUrl ? 1 : 0,
      })
      .returning();

    if (b.firstEpisodeVideoUrl && season1) {
      const safeEpUrl = validateSafeEntertainmentUrl(b.firstEpisodeVideoUrl, { allowDataMedia: true });
      const safeHls = validateSafeEntertainmentUrl(b.firstEpisodeHlsUrl || '', { allowDataMedia: false });
      await db.insert(entertainmentEpisodes).values({
        dramaId: created.id,
        seasonId: season1.id,
        episodeNumber: 1,
        title: String(b.firstEpisodeTitle || 'Episode 1').trim(),
        synopsis: String(b.synopsis || '').trim(),
        durationMin: Number(b.firstEpisodeDurationMin) || 45,
        durationSec: (Number(b.firstEpisodeDurationMin) || 45) * 60,
        thumbnailUrl: created.bannerUrl || created.posterUrl,
        videoUrl: safeEpUrl,
        hlsUrl: safeHls,
        allowOfflineDownload: created.allowOfflineDownload,
        isDemo: created.isDemo,
      });
      await db.update(entertainmentDramas).set({ totalEpisodes: 1 }).where(eq(entertainmentDramas.id, created.id));
    }

    await logActivity(req.user!.uid, req.user!.email || '', 'ADD_DRAMA', 'genvar_drama_movie', created.title);
    res.status(201).json({ drama: created });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah drama.';
    res.status(400).json({ error: msg });
  }
});

entertainmentRouter.patch('/admin/dramas/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(entertainmentDramas).where(eq(entertainmentDramas.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Drama tidak ditemukan.' });

    const [updated] = await db
      .update(entertainmentDramas)
      .set({
        title: b.title !== undefined ? String(b.title).trim() : existing.title,
        synopsis: b.synopsis !== undefined ? String(b.synopsis).trim() : existing.synopsis,
        categorySlug: b.categorySlug !== undefined ? String(b.categorySlug) : existing.categorySlug,
        accessTier: b.accessTier !== undefined ? String(b.accessTier) : existing.accessTier,
        isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : existing.isFeatured,
        isTrending: b.isTrending !== undefined ? Boolean(b.isTrending) : existing.isTrending,
        allowOfflineDownload:
          b.allowOfflineDownload !== undefined ? Boolean(b.allowOfflineDownload) : existing.allowOfflineDownload,
        posterUrl:
          b.posterUrl !== undefined
            ? validateSafeEntertainmentUrl(b.posterUrl, { allowDataMedia: true })
            : existing.posterUrl,
        updatedAt: new Date(),
      })
      .where(eq(entertainmentDramas.id, id))
      .returning();

    res.json({ drama: updated });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal memperbarui drama.' });
  }
});

entertainmentRouter.delete('/admin/dramas/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(entertainmentDramas).where(eq(entertainmentDramas.id, id));
    await logActivity(req.user!.uid, req.user!.email || '', 'DELETE_DRAMA', 'genvar_drama_movie', `Deleted drama #${id}`);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus drama.' });
  }
});

entertainmentRouter.post('/admin/movies', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    if (!b.title || !b.categorySlug) {
      return res.status(400).json({ error: 'Judul dan kategori film wajib diisi.' });
    }
    const safePoster = validateSafeEntertainmentUrl(b.posterUrl || '', { allowDataMedia: true });
    const safeBanner = validateSafeEntertainmentUrl(b.bannerUrl || safePoster, { allowDataMedia: true });
    const safeTrailer = validateSafeEntertainmentUrl(b.trailerUrl || '', { allowDataMedia: true });
    const safeVideo = validateSafeEntertainmentUrl(b.videoUrl || '', { allowDataMedia: true });
    const safeHls = validateSafeEntertainmentUrl(b.hlsUrl || '', { allowDataMedia: false });

    const qualityMap: Record<string, string> = {};
    if (b.qualityUrlsJson && typeof b.qualityUrlsJson === 'object') {
      for (const [k, v] of Object.entries(b.qualityUrlsJson as Record<string, string>)) {
        if (v) qualityMap[k] = validateSafeEntertainmentUrl(v, { allowDataMedia: true });
      }
    }

    const [created] = await db
      .insert(entertainmentMovies)
      .values({
        slug: makeSlug(b.title, 'movie'),
        title: String(b.title).trim(),
        subtitle: String(b.subtitle || '').trim(),
        synopsis: String(b.synopsis || '').trim(),
        categorySlug: String(b.categorySlug).trim(),
        country: String(b.country || 'Indonesia').trim(),
        releaseYear: Number(b.releaseYear) || 2026,
        durationMin: Number(b.durationMin) || 95,
        genresJson: Array.isArray(b.genresJson) ? b.genresJson : ['Drama'],
        castJson: Array.isArray(b.castJson) ? b.castJson : [],
        director: String(b.director || '').trim(),
        posterUrl: safePoster,
        bannerUrl: safeBanner,
        trailerUrl: safeTrailer,
        videoUrl: safeVideo,
        hlsUrl: safeHls,
        dashUrl: validateSafeEntertainmentUrl(b.dashUrl || '', { allowDataMedia: false }),
        qualityUrlsJson: qualityMap,
        audioLanguagesJson: Array.isArray(b.audioLanguagesJson) ? b.audioLanguagesJson : ['Indonesia'],
        accessTier: ['free', 'premium', 'vip'].includes(b.accessTier) ? b.accessTier : 'free',
        isDemo: Boolean(b.isDemo),
        isFeatured: Boolean(b.isFeatured),
        isOriginal: Boolean(b.isOriginal),
        isTrending: Boolean(b.isTrending),
        allowOfflineDownload: Boolean(b.allowOfflineDownload),
        licenseOwner: String(b.licenseOwner || 'PT GENVAR WORLD Studio').trim(),
        status: 'published',
        createdByEmail: req.user?.email || '',
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'ADD_MOVIE', 'genvar_drama_movie', created.title);
    res.status(201).json({ movie: created });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal menambah film.' });
  }
});

entertainmentRouter.patch('/admin/movies/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(entertainmentMovies).where(eq(entertainmentMovies.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Film tidak ditemukan.' });

    const [updated] = await db
      .update(entertainmentMovies)
      .set({
        title: b.title !== undefined ? String(b.title).trim() : existing.title,
        synopsis: b.synopsis !== undefined ? String(b.synopsis).trim() : existing.synopsis,
        categorySlug: b.categorySlug !== undefined ? String(b.categorySlug) : existing.categorySlug,
        accessTier: b.accessTier !== undefined ? String(b.accessTier) : existing.accessTier,
        isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : existing.isFeatured,
        isTrending: b.isTrending !== undefined ? Boolean(b.isTrending) : existing.isTrending,
        allowOfflineDownload:
          b.allowOfflineDownload !== undefined ? Boolean(b.allowOfflineDownload) : existing.allowOfflineDownload,
        videoUrl:
          b.videoUrl !== undefined
            ? validateSafeEntertainmentUrl(b.videoUrl, { allowDataMedia: true })
            : existing.videoUrl,
        hlsUrl:
          b.hlsUrl !== undefined
            ? validateSafeEntertainmentUrl(b.hlsUrl, { allowDataMedia: false })
            : existing.hlsUrl,
        updatedAt: new Date(),
      })
      .where(eq(entertainmentMovies.id, id))
      .returning();

    res.json({ movie: updated });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal memperbarui film.' });
  }
});

entertainmentRouter.delete('/admin/movies/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(entertainmentMovies).where(eq(entertainmentMovies.id, id));
    await logActivity(req.user!.uid, req.user!.email || '', 'DELETE_MOVIE', 'genvar_drama_movie', `Deleted movie #${id}`);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus film.' });
  }
});

entertainmentRouter.post('/admin/seasons', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { dramaId, seasonNumber, title, synopsis, releaseYear } = req.body;
    if (!dramaId) return res.status(400).json({ error: 'Drama wajib dipilih.' });
    const [created] = await db
      .insert(entertainmentSeasons)
      .values({
        dramaId: Number(dramaId),
        seasonNumber: Number(seasonNumber) || 1,
        title: String(title || `Season ${seasonNumber || 1}`).trim(),
        synopsis: String(synopsis || '').trim(),
        releaseYear: Number(releaseYear) || 2026,
      })
      .returning();
    res.status(201).json({ season: created });
  } catch (error) {
    console.error('[ENTERTAINMENT] add season error:', error);
    res.status(500).json({ error: 'Gagal menambah season.' });
  }
});

entertainmentRouter.post('/admin/episodes', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    if (!b.dramaId || !b.seasonId || !b.title) {
      return res.status(400).json({ error: 'Drama, season, dan judul episode wajib diisi.' });
    }
    const safeVideo = validateSafeEntertainmentUrl(b.videoUrl || '', { allowDataMedia: true });
    const safeHls = validateSafeEntertainmentUrl(b.hlsUrl || '', { allowDataMedia: false });
    const qualityMap: Record<string, string> = {};
    if (b.qualityUrlsJson && typeof b.qualityUrlsJson === 'object') {
      for (const [k, v] of Object.entries(b.qualityUrlsJson as Record<string, string>)) {
        if (v) qualityMap[k] = validateSafeEntertainmentUrl(v, { allowDataMedia: true });
      }
    }

    const durMin = Number(b.durationMin) || 45;
    const [created] = await db
      .insert(entertainmentEpisodes)
      .values({
        dramaId: Number(b.dramaId),
        seasonId: Number(b.seasonId),
        episodeNumber: Number(b.episodeNumber) || 1,
        title: String(b.title).trim(),
        synopsis: String(b.synopsis || '').trim(),
        durationMin: durMin,
        durationSec: Number(b.durationSec) || durMin * 60,
        introEndSec: Number(b.introEndSec) || 8,
        thumbnailUrl: validateSafeEntertainmentUrl(b.thumbnailUrl || '', { allowDataMedia: true }),
        videoUrl: safeVideo,
        hlsUrl: safeHls,
        dashUrl: validateSafeEntertainmentUrl(b.dashUrl || '', { allowDataMedia: false }),
        qualityUrlsJson: qualityMap,
        audioLanguagesJson: Array.isArray(b.audioLanguagesJson) ? b.audioLanguagesJson : ['Indonesia'],
        allowOfflineDownload: Boolean(b.allowOfflineDownload),
        isDemo: Boolean(b.isDemo),
        status: 'published',
      })
      .returning();

    // Update counts
    const allDramaEps = await db
      .select()
      .from(entertainmentEpisodes)
      .where(eq(entertainmentEpisodes.dramaId, Number(b.dramaId)));
    const seasonEps = allDramaEps.filter((e) => e.seasonId === Number(b.seasonId));
    await Promise.all([
      db
        .update(entertainmentDramas)
        .set({ totalEpisodes: allDramaEps.length })
        .where(eq(entertainmentDramas.id, Number(b.dramaId))),
      db
        .update(entertainmentSeasons)
        .set({ episodeCount: seasonEps.length })
        .where(eq(entertainmentSeasons.id, Number(b.seasonId))),
    ]);

    res.status(201).json({ episode: created });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal menambah episode.' });
  }
});

entertainmentRouter.delete('/admin/episodes/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(entertainmentEpisodes).where(eq(entertainmentEpisodes.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus episode.' });
  }
});

entertainmentRouter.post('/admin/subtitles', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { targetType, movieId, episodeId, languageCode, languageLabel, vttContent, subtitleUrl, isDefault } =
      req.body;
    const cleanTarget = targetType === 'movie' ? 'movie' : 'episode';
    if (!languageCode || !languageLabel) {
      return res.status(400).json({ error: 'Kode & label bahasa subtitle wajib diisi.' });
    }
    const [created] = await db
      .insert(entertainmentSubtitles)
      .values({
        targetType: cleanTarget,
        movieId: cleanTarget === 'movie' && movieId ? Number(movieId) : null,
        episodeId: cleanTarget === 'episode' && episodeId ? Number(episodeId) : null,
        languageCode: String(languageCode).trim(),
        languageLabel: String(languageLabel).trim(),
        format: 'vtt',
        vttContent: String(vttContent || ''),
        subtitleUrl: validateSafeEntertainmentUrl(subtitleUrl || '', { allowDataMedia: true }),
        isDefault: Boolean(isDefault),
      })
      .returning();
    res.status(201).json({ subtitle: created });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal menambah subtitle.' });
  }
});

entertainmentRouter.post('/admin/categories', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, mediaKind, countryCode, description, subcategoriesJson } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    const [created] = await db
      .insert(entertainmentCategories)
      .values({
        slug: makeSlug(name, 'cat'),
        name: String(name).trim(),
        mediaKind: ['drama', 'movie', 'live'].includes(mediaKind) ? mediaKind : 'drama',
        countryCode: String(countryCode || 'INTL').trim(),
        description: String(description || '').trim(),
        subcategoriesJson: Array.isArray(subcategoriesJson) ? subcategoriesJson : [],
      })
      .returning();
    res.status(201).json({ category: created });
  } catch {
    res.status(500).json({ error: 'Gagal menambah kategori.' });
  }
});

entertainmentRouter.post('/admin/live', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    if (!b.title) return res.status(400).json({ error: 'Judul kanal live wajib diisi.' });
    const [created] = await db
      .insert(entertainmentLiveChannels)
      .values({
        slug: makeSlug(b.title, 'live'),
        title: String(b.title).trim(),
        category: String(b.category || 'Live TV').trim(),
        description: String(b.description || '').trim(),
        posterUrl: validateSafeEntertainmentUrl(b.posterUrl || '', { allowDataMedia: true }),
        streamUrl: validateSafeEntertainmentUrl(b.streamUrl || '', { allowDataMedia: true }),
        hlsUrl: validateSafeEntertainmentUrl(b.hlsUrl || '', { allowDataMedia: false }),
        scheduleTime: String(b.scheduleTime || 'Sesuai Jadwal Resmi').trim(),
        isLive: Boolean(b.isLive),
        isLicensed: true,
        licenseOwner: String(b.licenseOwner || 'PT GENVAR WORLD').trim(),
        accessTier: ['free', 'premium', 'vip'].includes(b.accessTier) ? b.accessTier : 'free',
      })
      .returning();
    res.status(201).json({ channel: created });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal menambah kanal live.' });
  }
});

entertainmentRouter.patch('/admin/live/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(entertainmentLiveChannels).where(eq(entertainmentLiveChannels.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Kanal live tidak ditemukan.' });
    const [updated] = await db
      .update(entertainmentLiveChannels)
      .set({
        isLive: b.isLive !== undefined ? Boolean(b.isLive) : existing.isLive,
        streamUrl:
          b.streamUrl !== undefined
            ? validateSafeEntertainmentUrl(b.streamUrl, { allowDataMedia: true })
            : existing.streamUrl,
        hlsUrl:
          b.hlsUrl !== undefined
            ? validateSafeEntertainmentUrl(b.hlsUrl, { allowDataMedia: false })
            : existing.hlsUrl,
        scheduleTime: b.scheduleTime !== undefined ? String(b.scheduleTime) : existing.scheduleTime,
      })
      .where(eq(entertainmentLiveChannels.id, id))
      .returning();
    res.json({ channel: updated });
  } catch (error: unknown) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Gagal update live channel.' });
  }
});

entertainmentRouter.delete('/admin/live/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(entertainmentLiveChannels).where(eq(entertainmentLiveChannels.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus kanal live.' });
  }
});

entertainmentRouter.post(
  '/admin/subscriptions/:txId/approve',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const txId = Number(req.params.txId);
      const [tx] = await db
        .select()
        .from(creatorTransactions)
        .where(eq(creatorTransactions.id, txId))
        .limit(1);
      if (!tx) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });

      const targetTier = tx.description.includes('VIP') ? 'vip' : 'premium';
      await Promise.all([
        db
          .update(creatorTransactions)
          .set({ status: 'completed' })
          .where(eq(creatorTransactions.id, tx.id)),
        db
          .update(users)
          .set({ creatorTier: targetTier, updatedAt: new Date() })
          .where(eq(users.id, tx.creatorId)),
      ]);
      res.json({ ok: true, activatedTier: targetTier });
    } catch {
      res.status(500).json({ error: 'Gagal menyetujui langganan.' });
    }
  }
);
