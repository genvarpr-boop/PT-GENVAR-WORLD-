import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { count, eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  entertainmentCategories,
  entertainmentDramas,
  entertainmentEpisodes,
  entertainmentGenres,
  entertainmentLiveChannels,
  entertainmentMovies,
  entertainmentSeasons,
  entertainmentSubtitles,
  megaModuleConfigs,
} from '../db/schema.ts';
import { OWNER_EMAILS } from '../middleware/auth.ts';
import {
  DEFAULT_DEMO_VTT_EN,
  DEFAULT_DEMO_VTT_ID,
  ENTERTAINMENT_SEED_CATEGORIES,
  ENTERTAINMENT_SEED_GENRES,
  SEED_DEMO_DRAMAS,
  SEED_DEMO_MOVIES,
  SEED_LIVE_CHANNELS,
} from './entertainment-seed-data.ts';
import type { EntertainmentAccessTier } from '../types/ecosystem.ts';

let entBootstrapPromise: Promise<void> | null = null;
const EPHEMERAL_STREAM_SECRET = crypto.randomBytes(32).toString('hex');

function getStreamSecret(): string {
  return (
    process.env.ENTERTAINMENT_STREAM_SECRET ||
    process.env.CONNECT_SESSION_SECRET ||
    EPHEMERAL_STREAM_SECRET
  );
}

export function validateSafeEntertainmentUrl(
  rawUrl: string,
  options: { allowDataMedia?: boolean; maxDataLength?: number } = {}
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/media/')
  ) {
    return trimmed;
  }

  const maxLen = options.maxDataLength ?? 8_000_000;
  if (
    options.allowDataMedia &&
    /^data:(image\/(png|jpeg|jpg|webp|gif|svg\+xml)|video\/(mp4|webm|ogg)|text\/(vtt|plain|srt));(base64|utf8|charset=utf-8),/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > maxLen) {
      throw new Error('Ukuran file media terlalu besar untuk penyimpanan langsung.');
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL media tidak valid.');
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Protokol URL harus HTTP atau HTTPS.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('URL host lokal atau jaringan privat tidak diizinkan.');
  }

  return parsed.toString();
}

export function resolveUserEntertainmentTier(
  dbUser?: { email?: string; role?: string; creatorTier?: string } | null
): EntertainmentAccessTier {
  if (!dbUser) return 'free';
  const email = (dbUser.email || '').toLowerCase();
  if (
    OWNER_EMAILS.includes(email) ||
    ['super_admin', 'direktur', 'admin_genvar_world', 'admin_gjtv'].includes(dbUser.role || '')
  ) {
    return 'vip';
  }
  const tier = (dbUser.creatorTier || '').toLowerCase();
  if (tier === 'vip') return 'vip';
  if (tier === 'premium') return 'premium';
  return 'free';
}

const TIER_RANK: Record<EntertainmentAccessTier, number> = {
  free: 0,
  premium: 1,
  vip: 2,
};

export function canAccessEntertainmentTier(
  userTier: EntertainmentAccessTier,
  requiredTier: string
): boolean {
  const reqKey = (['free', 'premium', 'vip'].includes(requiredTier)
    ? requiredTier
    : 'free') as EntertainmentAccessTier;
  return TIER_RANK[userTier] >= TIER_RANK[reqKey];
}

export function redactLockedMovie<T extends { accessTier: string; videoUrl: string; hlsUrl: string; dashUrl: string; qualityUrlsJson: Record<string, string> }>(
  movie: T,
  userTier: EntertainmentAccessTier
): T & { isLocked: boolean } {
  const allowed = canAccessEntertainmentTier(userTier, movie.accessTier);
  if (allowed) {
    return { ...movie, isLocked: false };
  }
  return {
    ...movie,
    videoUrl: '',
    hlsUrl: '',
    dashUrl: '',
    qualityUrlsJson: {},
    isLocked: true,
  };
}

export function signStreamAccessToken(
  kind: 'movie' | 'episode' | 'live',
  targetId: number,
  userId: number | null
): string {
  const exp = Date.now() + 2 * 60 * 60 * 1000;
  const payload = `${kind}:${targetId}:${userId || 0}:${exp}`;
  const sig = crypto
    .createHmac('sha256', getStreamSecret())
    .update(payload)
    .digest('hex')
    .slice(0, 24);
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

export async function ensureEntertainmentBootstrap(): Promise<void> {
  if (entBootstrapPromise) return entBootstrapPromise;
  entBootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.entertainment_dramas')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261125_013_genvar_drama_movie_center.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, 'utf8');
          const adminUser = process.env.SQL_ADMIN_USER;
          const adminPassword = process.env.SQL_ADMIN_PASSWORD;
          const sqlHost = process.env.SQL_HOST;
          const sqlDbName = process.env.SQL_DB_NAME;
          if (adminUser && adminPassword && sqlHost && sqlDbName) {
            const isUnixSocket = sqlHost.trim().startsWith('/');
            const sslEnabled =
              !isUnixSocket &&
              (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
            const adminPool = new Pool({
              host: sqlHost,
              port: Number(process.env.SQL_PORT) || 5432,
              user: adminUser,
              password: adminPassword,
              database: sqlDbName,
              ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
              max: 2,
              connectionTimeoutMillis: 15000,
            });
            try {
              await adminPool.query(ddl);
            } finally {
              await adminPool.end().catch(() => {});
            }
          } else {
            await pool.query(ddl);
          }
        }
      }

      // Register Module #05 in mega_module_configs for Search Center & Master Control
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: 'genvar_drama_movie',
          name: 'GENVAR WORLD DRAMA & MOVIE CENTER',
          tagline: 'ONE WORLD, UNLIMITED ENTERTAINMENT — Streaming Drama, Film & Live TV Berlisensi',
          description:
            'Pusat hiburan digital resmi PT GENVAR WORLD: Drama Indonesia, K-Drama, C-Drama, J-Drama, Thailand, Turki, Barat, 13 kategori Film Dunia, Live Entertainment, Watchlist, Subtitle, & Pemutar Video Adaptive HD/4K.',
          categoryGroup: 'Media & Hiburan',
          iconKey: 'film',
          bannerUrl: '/src/assets/images/entertainment_hero_backdrop_1795594307012.jpg',
          primaryColor: '#2563EB',
          accentColor: '#7C3AED',
          sortOrder: 5,
          isEnabled: true,
          isCorePermanent: true,
          subcategoriesJson: ['Drama Asia & Barat', 'Movie Center', 'Live Entertainment', 'Watchlist & Riwayat', 'GENVAR Premium & VIP'],
        })
        .onConflictDoNothing();

      // Seed Categories
      const [catCount] = await db.select({ value: count() }).from(entertainmentCategories);
      if ((catCount?.value ?? 0) === 0) {
        for (const cat of ENTERTAINMENT_SEED_CATEGORIES) {
          await db.insert(entertainmentCategories).values(cat).onConflictDoNothing();
        }
      }

      // Seed 17 Genres
      const [genreCount] = await db.select({ value: count() }).from(entertainmentGenres);
      if ((genreCount?.value ?? 0) === 0) {
        for (const g of ENTERTAINMENT_SEED_GENRES) {
          await db.insert(entertainmentGenres).values(g).onConflictDoNothing();
        }
      }

      // Seed DEMO Showcase Dramas + Seasons + Episodes + Subtitles
      const [dramaCount] = await db.select({ value: count() }).from(entertainmentDramas);
      if ((dramaCount?.value ?? 0) === 0) {
        for (const d of SEED_DEMO_DRAMAS) {
          const [insertedDrama] = await db
            .insert(entertainmentDramas)
            .values({
              slug: d.slug,
              title: d.title,
              subtitle: d.subtitle,
              synopsis: d.synopsis,
              categorySlug: d.categorySlug,
              subcategory: d.subcategory,
              country: d.country,
              releaseYear: d.releaseYear,
              genresJson: d.genresJson,
              castJson: d.castJson,
              director: d.director,
              posterUrl: d.posterUrl,
              bannerUrl: d.bannerUrl,
              trailerUrl: d.trailerUrl,
              accessTier: d.accessTier,
              ratingAvg: d.ratingAvg,
              ratingCount: d.ratingCount,
              viewsCount: d.viewsCount,
              totalEpisodes: d.totalEpisodes,
              isDemo: d.isDemo,
              isFeatured: d.isFeatured,
              isOriginal: d.isOriginal,
              isTrending: d.isTrending,
              allowOfflineDownload: d.allowOfflineDownload,
              licenseOwner: d.licenseOwner,
              status: 'published',
              createdByEmail: 'genvarpr@gmail.com',
            })
            .onConflictDoNothing()
            .returning();

          if (insertedDrama) {
            for (const s of d.seasons) {
              const [insertedSeason] = await db
                .insert(entertainmentSeasons)
                .values({
                  dramaId: insertedDrama.id,
                  seasonNumber: s.seasonNumber,
                  title: s.title,
                  synopsis: s.synopsis,
                  releaseYear: d.releaseYear,
                  posterUrl: d.posterUrl,
                  episodeCount: s.episodes.length,
                })
                .returning();

              for (const ep of s.episodes) {
                const [insertedEp] = await db
                  .insert(entertainmentEpisodes)
                  .values({
                    dramaId: insertedDrama.id,
                    seasonId: insertedSeason.id,
                    episodeNumber: ep.episodeNumber,
                    title: ep.title,
                    synopsis: ep.synopsis,
                    durationMin: ep.durationMin,
                    durationSec: 12,
                    introEndSec: 4,
                    thumbnailUrl: d.bannerUrl,
                    videoUrl: '/media/demo/gjtv_demo_720p.mp4',
                    hlsUrl: '/media/demo/hls/stream.m3u8',
                    dashUrl: '',
                    qualityUrlsJson: {
                      '360p': '/media/demo/gjtv_demo_360p.mp4',
                      '480p': '/media/demo/gjtv_demo_480p.mp4',
                      '720p': '/media/demo/gjtv_demo_720p.mp4',
                      '1080p': '/media/demo/gjtv_demo_1080p.mp4',
                    },
                    audioLanguagesJson: ['Indonesia', 'English'],
                    allowOfflineDownload: d.allowOfflineDownload,
                    isDemo: true,
                    status: 'published',
                  })
                  .returning();

                if (insertedEp) {
                  await db.insert(entertainmentSubtitles).values([
                    {
                      targetType: 'episode',
                      episodeId: insertedEp.id,
                      languageCode: 'id',
                      languageLabel: 'Bahasa Indonesia',
                      format: 'vtt',
                      vttContent: DEFAULT_DEMO_VTT_ID,
                      isDefault: true,
                    },
                    {
                      targetType: 'episode',
                      episodeId: insertedEp.id,
                      languageCode: 'en',
                      languageLabel: 'English',
                      format: 'vtt',
                      vttContent: DEFAULT_DEMO_VTT_EN,
                      isDefault: false,
                    },
                  ]);
                }
              }
            }
          }
        }
      }

      // Seed DEMO Showcase Movies + Subtitles
      const [movieCount] = await db.select({ value: count() }).from(entertainmentMovies);
      if ((movieCount?.value ?? 0) === 0) {
        for (const m of SEED_DEMO_MOVIES) {
          const [insertedMovie] = await db
            .insert(entertainmentMovies)
            .values({
              slug: m.slug,
              title: m.title,
              subtitle: m.subtitle,
              synopsis: m.synopsis,
              categorySlug: m.categorySlug,
              country: m.country,
              releaseYear: m.releaseYear,
              durationMin: m.durationMin,
              genresJson: m.genresJson,
              castJson: m.castJson,
              director: m.director,
              posterUrl: m.posterUrl,
              bannerUrl: m.bannerUrl,
              trailerUrl: m.trailerUrl,
              videoUrl: m.videoUrl,
              hlsUrl: m.hlsUrl,
              dashUrl: m.dashUrl,
              qualityUrlsJson: m.qualityUrlsJson as unknown as Record<string, string>,
              audioLanguagesJson: m.audioLanguagesJson,
              accessTier: m.accessTier,
              ratingAvg: m.ratingAvg,
              ratingCount: m.ratingCount,
              viewsCount: m.viewsCount,
              isDemo: m.isDemo,
              isFeatured: m.isFeatured,
              isOriginal: m.isOriginal,
              isTrending: m.isTrending,
              allowOfflineDownload: m.allowOfflineDownload,
              licenseOwner: m.licenseOwner,
              status: 'published',
              createdByEmail: 'genvarpr@gmail.com',
            })
            .onConflictDoNothing()
            .returning();

          if (insertedMovie) {
            await db.insert(entertainmentSubtitles).values([
              {
                targetType: 'movie',
                movieId: insertedMovie.id,
                languageCode: 'id',
                languageLabel: 'Bahasa Indonesia',
                format: 'vtt',
                vttContent: DEFAULT_DEMO_VTT_ID,
                isDefault: true,
              },
              {
                targetType: 'movie',
                movieId: insertedMovie.id,
                languageCode: 'en',
                languageLabel: 'English',
                format: 'vtt',
                vttContent: DEFAULT_DEMO_VTT_EN,
                isDefault: false,
              },
            ]);
          }
        }
      }

      // Seed Live Channels
      const [liveCount] = await db.select({ value: count() }).from(entertainmentLiveChannels);
      if ((liveCount?.value ?? 0) === 0) {
        for (const ch of SEED_LIVE_CHANNELS) {
          await db.insert(entertainmentLiveChannels).values(ch).onConflictDoNothing();
        }
      }
    } catch (error) {
      entBootstrapPromise = null;
      throw error;
    }
  })();
  return entBootstrapPromise;
}

export async function recomputeContentRating(contentType: 'drama' | 'movie', targetId: number) {
  const { entertainmentReviews } = await import('../db/schema.ts');
  const rows = await db
    .select()
    .from(entertainmentReviews)
    .where(
      contentType === 'drama'
        ? eq(entertainmentReviews.dramaId, targetId)
        : eq(entertainmentReviews.movieId, targetId)
    );
  const countVal = rows.length;
  const avgVal =
    countVal > 0
      ? Math.round((rows.reduce((acc, r) => acc + r.rating * 2, 0) / countVal) * 10) / 10
      : 0;
  if (contentType === 'drama') {
    await db
      .update(entertainmentDramas)
      .set({ ratingAvg: avgVal, ratingCount: countVal, updatedAt: new Date() })
      .where(eq(entertainmentDramas.id, targetId));
  } else {
    await db
      .update(entertainmentMovies)
      .set({ ratingAvg: avgVal, ratingCount: countVal, updatedAt: new Date() })
      .where(eq(entertainmentMovies.id, targetId));
  }
}
