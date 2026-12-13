import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  sportsChannels,
  sportsClubs,
  sportsCompetitions,
  sportsMatches,
  sportsNetworkSettings,
  sportsNews,
  sportsUserLibrary,
  sportsVideos,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  SPORTS_CURATED_SOURCE_LABEL,
  SPORTS_HERO_BANNER,
  ensureSportsNetworkBootstrap,
  isValidSportsMediaUrl,
  sanitizeSportsQualityList,
  slugifySportsText,
} from '../lib/sports-network-engine.ts';

export const sportsNetworkRouter = Router();

const VALID_STREAM_TYPES = new Set(['hls', 'mp4', 'youtube_official', 'unconnected']);
const VALID_MATCH_STATUSES = new Set(['SCHEDULED', 'LIVE', 'FT']);
const VALID_NEWS_CATEGORIES = new Set([
  'Latest',
  'Transfer',
  'Analysis',
  'Interview',
  'International',
]);
const VALID_VIDEO_TYPES = new Set(['Highlight', 'Documentary', 'Full Match']);
const VALID_LIBRARY_TYPES = new Set(['video', 'club', 'channel', 'match']);

// ==============================================================================
// PUBLIC BOOTSTRAP & VIEWER ACTIONS
// ==============================================================================
sportsNetworkRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSportsNetworkBootstrap();

    const [
      settingsRows,
      channelRows,
      competitionRows,
      clubRows,
      matchRows,
      newsRows,
      videoRows,
      libraryRows,
    ] = await Promise.all([
      db.select().from(sportsNetworkSettings).limit(1),
      db
        .select()
        .from(sportsChannels)
        .where(eq(sportsChannels.isEnabled, true))
        .orderBy(asc(sportsChannels.sortOrder), asc(sportsChannels.id)),
      db
        .select()
        .from(sportsCompetitions)
        .orderBy(asc(sportsCompetitions.sortOrder), asc(sportsCompetitions.id)),
      db.select().from(sportsClubs).orderBy(desc(sportsClubs.isFeatured), asc(sportsClubs.id)),
      db.select().from(sportsMatches).orderBy(asc(sportsMatches.id)),
      db
        .select()
        .from(sportsNews)
        .where(eq(sportsNews.isPublished, true))
        .orderBy(desc(sportsNews.publishedAt), desc(sportsNews.id)),
      db.select().from(sportsVideos).orderBy(desc(sportsVideos.createdAt), asc(sportsVideos.id)),
      req.dbUser
        ? db
            .select()
            .from(sportsUserLibrary)
            .where(eq(sportsUserLibrary.userId, req.dbUser.id))
            .orderBy(desc(sportsUserLibrary.lastWatchedAt))
        : Promise.resolve([]),
    ]);

    res.json({
      settings: settingsRows[0] || null,
      channels: channelRows,
      competitions: competitionRows,
      clubs: clubRows,
      matches: matchRows,
      news: newsRows,
      videos: videoRows,
      userLibrary: libraryRows,
    });
  } catch (err) {
    console.error('[SPORTS_NETWORK] bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data GJTV Sports Network.' });
  }
});

sportsNetworkRouter.post('/library/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSportsNetworkBootstrap();
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const itemType = String(req.body?.itemType || '').trim();
    const itemId = Number(req.body?.itemId);
    const hasFavoriteField = typeof req.body?.isFavorite === 'boolean';
    const recordWatch = Boolean(req.body?.recordWatch);

    if (!VALID_LIBRARY_TYPES.has(itemType) || !Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Parameter itemType atau itemId tidak valid.' });
    }

    const existing = await db
      .select()
      .from(sportsUserLibrary)
      .where(
        and(
          eq(sportsUserLibrary.userId, req.dbUser.id),
          eq(sportsUserLibrary.itemType, itemType),
          eq(sportsUserLibrary.itemId, itemId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const nextFavorite = hasFavoriteField
        ? Boolean(req.body.isFavorite)
        : recordWatch
        ? existing[0].isFavorite
        : !existing[0].isFavorite;

      const [updated] = await db
        .update(sportsUserLibrary)
        .set({
          isFavorite: nextFavorite,
          lastWatchedAt: new Date(),
        })
        .where(eq(sportsUserLibrary.id, existing[0].id))
        .returning();

      return res.json({ item: updated });
    }

    const [created] = await db
      .insert(sportsUserLibrary)
      .values({
        userId: req.dbUser.id,
        itemType,
        itemId,
        isFavorite: hasFavoriteField ? Boolean(req.body.isFavorite) : !recordWatch,
        lastWatchedAt: new Date(),
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('[SPORTS_NETWORK] library toggle error:', err);
    res.status(500).json({ error: 'Gagal memperbarui favorit/riwayat tontonan.' });
  }
});

sportsNetworkRouter.post('/videos/:id/view', async (req, res) => {
  try {
    await ensureSportsNetworkBootstrap();
    const videoId = Number(req.params.id);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({ error: 'ID video tidak valid.' });
    }

    const [updated] = await db
      .update(sportsVideos)
      .set({ viewsCount: sql`${sportsVideos.viewsCount} + 1` })
      .where(eq(sportsVideos.id, videoId))
      .returning({ id: sportsVideos.id, viewsCount: sportsVideos.viewsCount });

    if (!updated) {
      return res.status(404).json({ error: 'Video tidak ditemukan.' });
    }
    res.json({ video: updated });
  } catch (err) {
    console.error('[SPORTS_NETWORK] view increment error:', err);
    res.status(500).json({ error: 'Gagal mencatat tayangan video.' });
  }
});

// ==============================================================================
// ADMIN CONTROL CENTER (OWNER / SUPER ADMIN / ADMIN GJTV ONLY)
// ==============================================================================
sportsNetworkRouter.get(
  '/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const [settingsRows, channelRows, competitionRows, clubRows, matchRows, newsRows, videoRows] =
        await Promise.all([
          db.select().from(sportsNetworkSettings).limit(1),
          db
            .select()
            .from(sportsChannels)
            .orderBy(asc(sportsChannels.sortOrder), asc(sportsChannels.id)),
          db
            .select()
            .from(sportsCompetitions)
            .orderBy(asc(sportsCompetitions.sortOrder), asc(sportsCompetitions.id)),
          db.select().from(sportsClubs).orderBy(asc(sportsClubs.id)),
          db.select().from(sportsMatches).orderBy(desc(sportsMatches.updatedAt), asc(sportsMatches.id)),
          db.select().from(sportsNews).orderBy(desc(sportsNews.createdAt)),
          db.select().from(sportsVideos).orderBy(desc(sportsVideos.createdAt)),
        ]);

      res.json({
        settings: settingsRows[0] || null,
        channels: channelRows,
        competitions: competitionRows,
        clubs: clubRows,
        matches: matchRows,
        news: newsRows,
        videos: videoRows,
        stats: {
          totalChannels: channelRows.length,
          liveConnectedChannels: channelRows.filter((c) => c.isLive && c.streamUrl.trim() !== '').length,
          totalCompetitions: competitionRows.length,
          totalClubs: clubRows.length,
          totalMatches: matchRows.length,
          totalNews: newsRows.length,
          totalVideos: videoRows.length,
        },
      });
    } catch (err) {
      console.error('[SPORTS_NETWORK] admin overview error:', err);
      res.status(500).json({ error: 'Gagal memuat Admin Control Center GJTV Sports.' });
    }
  }
);

sportsNetworkRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const brandName = String(req.body?.brandName || 'GJTV SPORTS NETWORK').trim();
      const subtitle = String(req.body?.subtitle || 'INTERNATIONAL SPORTS BROADCASTING').trim();
      const tagline = String(
        req.body?.tagline || 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.'
      ).trim();
      const logoUrl = String(req.body?.logoUrl || '').trim();
      const heroBannerUrl = String(req.body?.heroBannerUrl || SPORTS_HERO_BANNER).trim();
      const smartTvEnabled =
        typeof req.body?.smartTvEnabled === 'boolean' ? req.body.smartTvEnabled : true;
      const chromecastEnabled =
        typeof req.body?.chromecastEnabled === 'boolean' ? req.body.chromecastEnabled : true;

      if (!isValidSportsMediaUrl(logoUrl) || !isValidSportsMediaUrl(heroBannerUrl)) {
        return res
          .status(400)
          .json({ error: 'URL logo atau banner harus berupa http(s):// atau path relatif /...' });
      }

      const existing = await db.select().from(sportsNetworkSettings).limit(1);
      const adminEmail = req.user?.email || req.dbUser?.email || '';

      let saved;
      if (existing.length > 0) {
        const [updated] = await db
          .update(sportsNetworkSettings)
          .set({
            brandName,
            subtitle,
            tagline,
            logoUrl,
            heroBannerUrl: heroBannerUrl || SPORTS_HERO_BANNER,
            smartTvEnabled,
            chromecastEnabled,
            updatedByEmail: adminEmail,
            updatedAt: new Date(),
          })
          .where(eq(sportsNetworkSettings.id, existing[0].id))
          .returning();
        saved = updated;
      } else {
        const [created] = await db
          .insert(sportsNetworkSettings)
          .values({
            moduleKey: 'gjtv_sports',
            brandName,
            subtitle,
            tagline,
            logoUrl,
            heroBannerUrl: heroBannerUrl || SPORTS_HERO_BANNER,
            smartTvEnabled,
            chromecastEnabled,
            updatedByEmail: adminEmail,
          })
          .returning();
        saved = created;
      }

      await logActivity(
        req.user?.uid || '',
        adminEmail,
        'SPORTS_SETTINGS_UPDATED',
        'gjtv_sports',
        `Admin memperbarui tampilan/identitas GJTV Sports Network (${adminEmail})`
      );
      res.json({ settings: saved });
    } catch (err) {
      console.error('[SPORTS_NETWORK] update settings error:', err);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan GJTV Sports Network.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/channels',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const name = String(req.body?.name || '').trim();
      const sportCategory = String(req.body?.sportCategory || 'Football').trim();
      const channelNumber = String(req.body?.channelNumber || 'CH 10').trim();
      const description = String(req.body?.description || '').trim();
      const streamUrl = String(req.body?.streamUrl || '').trim();
      const streamType = VALID_STREAM_TYPES.has(String(req.body?.streamType))
        ? String(req.body.streamType)
        : streamUrl
        ? 'hls'
        : 'unconnected';
      const licenseNote = String(req.body?.licenseNote || '').trim();
      const thumbnailUrl = String(req.body?.thumbnailUrl || SPORTS_HERO_BANNER).trim();
      const qualityOptionsJson = sanitizeSportsQualityList(req.body?.qualityOptionsJson);
      const isLive = Boolean(req.body?.isLive) && streamUrl !== '';
      const isEnabled = typeof req.body?.isEnabled === 'boolean' ? req.body.isEnabled : true;
      const currentProgram = String(req.body?.currentProgram || '').trim();
      const nextProgram = String(req.body?.nextProgram || '').trim();
      const sortOrder = Number.isFinite(Number(req.body?.sortOrder))
        ? Number(req.body.sortOrder)
        : 20;

      if (!name) {
        return res.status(400).json({ error: 'Nama kanal wajib diisi.' });
      }
      if (!isValidSportsMediaUrl(streamUrl) || !isValidSportsMediaUrl(thumbnailUrl)) {
        return res
          .status(400)
          .json({ error: 'URL stream atau thumbnail tidak valid (gunakan http(s):// atau /...).' });
      }

      const slug = `${slugifySportsText(name)}-${Date.now().toString(36).slice(-4)}`;
      const [created] = await db
        .insert(sportsChannels)
        .values({
          slug,
          name,
          sportCategory,
          channelNumber,
          description,
          streamUrl,
          streamType,
          licenseNote,
          qualityOptionsJson,
          isLive,
          isEnabled,
          currentProgram,
          nextProgram,
          thumbnailUrl: thumbnailUrl || SPORTS_HERO_BANNER,
          sortOrder,
        })
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_CHANNEL_CREATED',
        'gjtv_sports',
        `Channel baru dibuat: ${name} (${channelNumber})`
      );
      res.status(201).json({ channel: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create channel error:', err);
      res.status(500).json({ error: 'Gagal menambahkan kanal olahraga.' });
    }
  }
);

sportsNetworkRouter.put(
  '/admin/channels/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID kanal tidak valid.' });
      }

      const existingRows = await db
        .select()
        .from(sportsChannels)
        .where(eq(sportsChannels.id, id))
        .limit(1);
      if (!existingRows.length) {
        return res.status(404).json({ error: 'Kanal tidak ditemukan.' });
      }
      const existing = existingRows[0];

      const streamUrl =
        req.body?.streamUrl !== undefined ? String(req.body.streamUrl).trim() : existing.streamUrl;
      const thumbnailUrl =
        req.body?.thumbnailUrl !== undefined
          ? String(req.body.thumbnailUrl).trim()
          : existing.thumbnailUrl;

      if (!isValidSportsMediaUrl(streamUrl) || !isValidSportsMediaUrl(thumbnailUrl)) {
        return res
          .status(400)
          .json({ error: 'URL stream atau thumbnail tidak valid (gunakan http(s):// atau /...).' });
      }

      const requestedType =
        req.body?.streamType !== undefined ? String(req.body.streamType) : existing.streamType;
      const streamType = !streamUrl
        ? 'unconnected'
        : VALID_STREAM_TYPES.has(requestedType) && requestedType !== 'unconnected'
        ? requestedType
        : 'hls';

      const requestedLive =
        typeof req.body?.isLive === 'boolean' ? req.body.isLive : existing.isLive;

      const [updated] = await db
        .update(sportsChannels)
        .set({
          name: req.body?.name ? String(req.body.name).trim() : existing.name,
          sportCategory: req.body?.sportCategory
            ? String(req.body.sportCategory).trim()
            : existing.sportCategory,
          channelNumber: req.body?.channelNumber
            ? String(req.body.channelNumber).trim()
            : existing.channelNumber,
          description:
            req.body?.description !== undefined
              ? String(req.body.description).trim()
              : existing.description,
          streamUrl,
          streamType,
          licenseNote:
            req.body?.licenseNote !== undefined
              ? String(req.body.licenseNote).trim()
              : existing.licenseNote,
          qualityOptionsJson: req.body?.qualityOptionsJson
            ? sanitizeSportsQualityList(req.body.qualityOptionsJson)
            : existing.qualityOptionsJson,
          isLive: Boolean(requestedLive) && streamUrl !== '',
          isEnabled:
            typeof req.body?.isEnabled === 'boolean' ? req.body.isEnabled : existing.isEnabled,
          currentProgram:
            req.body?.currentProgram !== undefined
              ? String(req.body.currentProgram).trim()
              : existing.currentProgram,
          nextProgram:
            req.body?.nextProgram !== undefined
              ? String(req.body.nextProgram).trim()
              : existing.nextProgram,
          thumbnailUrl: thumbnailUrl || SPORTS_HERO_BANNER,
          updatedAt: new Date(),
        })
        .where(eq(sportsChannels.id, id))
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_CHANNEL_UPDATED',
        'gjtv_sports',
        `Channel diperbarui: ${updated.name} (stream ${updated.streamUrl ? 'terhubung' : 'belum terhubung'})`
      );
      res.json({ channel: updated });
    } catch (err) {
      console.error('[SPORTS_NETWORK] update channel error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kanal olahraga.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/competitions',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const name = String(req.body?.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Nama kompetisi wajib diisi.' });
      const slug = slugifySportsText(req.body?.slug ? String(req.body.slug) : name);

      const [created] = await db
        .insert(sportsCompetitions)
        .values({
          slug,
          name,
          region: String(req.body?.region || 'International').trim(),
          season: String(req.body?.season || '2026/2027').trim(),
          focusType: String(req.body?.focusType || 'league').trim(),
          summary: String(req.body?.summary || '').trim(),
          standingsJson: Array.isArray(req.body?.standingsJson) ? req.body.standingsJson : [],
          dataSourceLabel: String(
            req.body?.dataSourceLabel || SPORTS_CURATED_SOURCE_LABEL
          ).trim(),
          sortOrder: Number.isFinite(Number(req.body?.sortOrder))
            ? Number(req.body.sortOrder)
            : 15,
        })
        .returning();

      res.status(201).json({ competition: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create competition error:', err);
      res.status(500).json({ error: 'Gagal menambahkan kompetisi.' });
    }
  }
);

sportsNetworkRouter.put(
  '/admin/competitions/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID kompetisi tidak valid.' });
      }
      const existing = await db
        .select()
        .from(sportsCompetitions)
        .where(eq(sportsCompetitions.id, id))
        .limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Kompetisi tidak ditemukan.' });
      }

      const [updated] = await db
        .update(sportsCompetitions)
        .set({
          name: req.body?.name ? String(req.body.name).trim() : existing[0].name,
          region: req.body?.region ? String(req.body.region).trim() : existing[0].region,
          season: req.body?.season ? String(req.body.season).trim() : existing[0].season,
          summary:
            req.body?.summary !== undefined ? String(req.body.summary).trim() : existing[0].summary,
          standingsJson: Array.isArray(req.body?.standingsJson)
            ? req.body.standingsJson
            : existing[0].standingsJson,
          dataSourceLabel: req.body?.dataSourceLabel
            ? String(req.body.dataSourceLabel).trim()
            : existing[0].dataSourceLabel,
          updatedAt: new Date(),
        })
        .where(eq(sportsCompetitions.id, id))
        .returning();

      res.json({ competition: updated });
    } catch (err) {
      console.error('[SPORTS_NETWORK] update competition error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kompetisi/klasemen.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/clubs',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const name = String(req.body?.name || '').trim();
      const shortName = String(req.body?.shortName || name.slice(0, 6).toUpperCase()).trim();
      const competitionSlug = String(req.body?.competitionSlug || 'liga-indonesia').trim();
      if (!name) return res.status(400).json({ error: 'Nama klub wajib diisi.' });

      const [created] = await db
        .insert(sportsClubs)
        .values({
          slug: slugifySportsText(name),
          name,
          shortName,
          country: String(req.body?.country || 'Indonesia').trim(),
          competitionSlug,
          foundedYear: String(req.body?.foundedYear || '1930').trim(),
          stadiumName: String(req.body?.stadiumName || '').trim(),
          coachName: String(req.body?.coachName || '').trim(),
          primaryColor: String(req.body?.primaryColor || '#1D4ED8').trim(),
          secondaryColor: String(req.body?.secondaryColor || '#10B981').trim(),
          squadSummaryJson: Array.isArray(req.body?.squadSummaryJson)
            ? req.body.squadSummaryJson.map((s: unknown) => String(s))
            : [],
          clubHistory: String(req.body?.clubHistory || '').trim(),
          isFeatured: Boolean(req.body?.isFeatured),
        })
        .returning();

      res.status(201).json({ club: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create club error:', err);
      res.status(500).json({ error: 'Gagal menambahkan profil klub.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/matches',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const homeTeam = String(req.body?.homeTeam || '').trim();
      const awayTeam = String(req.body?.awayTeam || '').trim();
      const kickoffAt = String(req.body?.kickoffAt || '').trim();
      if (!homeTeam || !awayTeam || !kickoffAt) {
        return res.status(400).json({ error: 'Tim kandang, tim tandang, dan jadwal wajib diisi.' });
      }
      const matchStatus = VALID_MATCH_STATUSES.has(String(req.body?.matchStatus))
        ? String(req.body.matchStatus)
        : 'SCHEDULED';
      const homeScore =
        req.body?.homeScore === null || req.body?.homeScore === '' || req.body?.homeScore === undefined
          ? null
          : Number(req.body.homeScore);
      const awayScore =
        req.body?.awayScore === null || req.body?.awayScore === '' || req.body?.awayScore === undefined
          ? null
          : Number(req.body.awayScore);

      const [created] = await db
        .insert(sportsMatches)
        .values({
          slug: `${slugifySportsText(homeTeam)}-vs-${slugifySportsText(awayTeam)}-${Date.now()
            .toString(36)
            .slice(-4)}`,
          competitionSlug: String(req.body?.competitionSlug || 'liga-indonesia').trim(),
          sportCategory: String(req.body?.sportCategory || 'Football').trim(),
          homeTeam,
          awayTeam,
          homeScore: Number.isFinite(homeScore) ? homeScore : null,
          awayScore: Number.isFinite(awayScore) ? awayScore : null,
          matchStatus,
          kickoffAt,
          venue: String(req.body?.venue || '').trim(),
          statsJson:
            req.body?.statsJson && typeof req.body.statsJson === 'object' ? req.body.statsJson : {},
          lineupsJson:
            req.body?.lineupsJson && typeof req.body.lineupsJson === 'object'
              ? req.body.lineupsJson
              : {},
          dataSourceLabel: String(
            req.body?.dataSourceLabel || SPORTS_CURATED_SOURCE_LABEL
          ).trim(),
          updatedByEmail: req.user?.email || '',
        })
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_MATCH_CREATED',
        'gjtv_sports',
        `Jadwal/skor ditambahkan: ${homeTeam} vs ${awayTeam}`
      );
      res.status(201).json({ match: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create match error:', err);
      res.status(500).json({ error: 'Gagal menambahkan pertandingan.' });
    }
  }
);

sportsNetworkRouter.put(
  '/admin/matches/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID pertandingan tidak valid.' });
      }
      const existing = await db
        .select()
        .from(sportsMatches)
        .where(eq(sportsMatches.id, id))
        .limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Pertandingan tidak ditemukan.' });
      }

      const nextStatus = VALID_MATCH_STATUSES.has(String(req.body?.matchStatus))
        ? String(req.body.matchStatus)
        : existing[0].matchStatus;

      const parseScore = (val: unknown, fallback: number | null) => {
        if (val === undefined) return fallback;
        if (val === null || val === '') return null;
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
      };

      const [updated] = await db
        .update(sportsMatches)
        .set({
          homeScore: parseScore(req.body?.homeScore, existing[0].homeScore),
          awayScore: parseScore(req.body?.awayScore, existing[0].awayScore),
          matchStatus: nextStatus,
          kickoffAt: req.body?.kickoffAt ? String(req.body.kickoffAt).trim() : existing[0].kickoffAt,
          venue: req.body?.venue !== undefined ? String(req.body.venue).trim() : existing[0].venue,
          statsJson:
            req.body?.statsJson && typeof req.body.statsJson === 'object'
              ? req.body.statsJson
              : existing[0].statsJson,
          lineupsJson:
            req.body?.lineupsJson && typeof req.body.lineupsJson === 'object'
              ? req.body.lineupsJson
              : existing[0].lineupsJson,
          dataSourceLabel: req.body?.dataSourceLabel
            ? String(req.body.dataSourceLabel).trim()
            : existing[0].dataSourceLabel,
          updatedByEmail: req.user?.email || '',
          updatedAt: new Date(),
        })
        .where(eq(sportsMatches.id, id))
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_MATCH_UPDATED',
        'gjtv_sports',
        `Skor/status pertandingan diperbarui: ${updated.homeTeam} ${updated.homeScore ?? '-'} - ${updated.awayScore ?? '-'} ${updated.awayTeam} (${updated.matchStatus})`
      );
      res.json({ match: updated });
    } catch (err) {
      console.error('[SPORTS_NETWORK] update match error:', err);
      res.status(500).json({ error: 'Gagal memperbarui skor atau jadwal pertandingan.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/news',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();
      const sourceName = String(req.body?.sourceName || 'Redaksi GJTV Sports').trim();
      const sourceUrl = String(req.body?.sourceUrl || '').trim();
      const imageUrl = String(req.body?.imageUrl || SPORTS_HERO_BANNER).trim();
      const category = VALID_NEWS_CATEGORIES.has(String(req.body?.category))
        ? String(req.body.category)
        : 'Latest';

      if (!title || !body) {
        return res.status(400).json({ error: 'Judul dan isi berita wajib diisi.' });
      }
      if (!isValidSportsMediaUrl(sourceUrl) || !isValidSportsMediaUrl(imageUrl)) {
        return res
          .status(400)
          .json({ error: 'URL sumber atau gambar berita harus http(s):// atau path relatif /...' });
      }

      const [created] = await db
        .insert(sportsNews)
        .values({
          slug: `${slugifySportsText(title)}-${Date.now().toString(36).slice(-4)}`,
          category,
          competitionSlug: String(req.body?.competitionSlug || 'liga-indonesia').trim(),
          title,
          summary: String(req.body?.summary || body.slice(0, 160)).trim(),
          body,
          authorName: String(req.body?.authorName || 'Redaksi GJTV Sports').trim(),
          sourceName,
          sourceUrl,
          imageUrl: imageUrl || SPORTS_HERO_BANNER,
          publishedAt: String(req.body?.publishedAt || new Date().toISOString().slice(0, 10)).trim(),
          isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : true,
        })
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_NEWS_PUBLISHED',
        'gjtv_sports',
        `Berita olahraga diterbitkan: ${title}`
      );
      res.status(201).json({ news: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create news error:', err);
      res.status(500).json({ error: 'Gagal menerbitkan berita olahraga.' });
    }
  }
);

sportsNetworkRouter.delete(
  '/admin/news/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID berita tidak valid.' });
      }
      const deleted = await db
        .delete(sportsNews)
        .where(eq(sportsNews.id, id))
        .returning({ id: sportsNews.id });
      if (!deleted.length) {
        return res.status(404).json({ error: 'Berita tidak ditemukan.' });
      }
      res.json({ ok: true, id });
    } catch (err) {
      console.error('[SPORTS_NETWORK] delete news error:', err);
      res.status(500).json({ error: 'Gagal menghapus berita olahraga.' });
    }
  }
);

sportsNetworkRouter.post(
  '/admin/videos',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureSportsNetworkBootstrap();
      const title = String(req.body?.title || '').trim();
      const videoUrl = String(req.body?.videoUrl || '').trim();
      const thumbnailUrl = String(req.body?.thumbnailUrl || SPORTS_HERO_BANNER).trim();
      const videoType = VALID_VIDEO_TYPES.has(String(req.body?.videoType))
        ? String(req.body.videoType)
        : 'Highlight';

      if (!title) {
        return res.status(400).json({ error: 'Judul video wajib diisi.' });
      }
      if (!isValidSportsMediaUrl(videoUrl) || !isValidSportsMediaUrl(thumbnailUrl)) {
        return res
          .status(400)
          .json({ error: 'URL video atau thumbnail tidak valid (gunakan http(s):// atau /...).' });
      }

      const isLicensed = Boolean(req.body?.isLicensed) && videoUrl !== '';
      const allowDownload = Boolean(req.body?.allowDownload) && isLicensed;

      const [created] = await db
        .insert(sportsVideos)
        .values({
          slug: `${slugifySportsText(title)}-${Date.now().toString(36).slice(-4)}`,
          videoType,
          sportCategory: String(req.body?.sportCategory || 'Football').trim(),
          competitionSlug: String(req.body?.competitionSlug || 'liga-indonesia').trim(),
          title,
          description: String(req.body?.description || '').trim(),
          videoUrl,
          thumbnailUrl: thumbnailUrl || SPORTS_HERO_BANNER,
          durationLabel: String(req.body?.durationLabel || '05:00').trim(),
          qualityLabel: String(req.body?.qualityLabel || 'Full HD').trim(),
          isLicensed,
          licenseNote: String(req.body?.licenseNote || '').trim(),
          allowDownload,
        })
        .returning();

      await logActivity(
        req.user?.uid || '',
        req.user?.email || '',
        'SPORTS_VIDEO_CREATED',
        'gjtv_sports',
        `Video VOD ditambahkan: ${title}`
      );
      res.status(201).json({ video: created });
    } catch (err) {
      console.error('[SPORTS_NETWORK] create video error:', err);
      res.status(500).json({ error: 'Gagal menambahkan video olahraga.' });
    }
  }
);

sportsNetworkRouter.delete(
  '/admin/videos/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID video tidak valid.' });
      }
      const deleted = await db
        .delete(sportsVideos)
        .where(eq(sportsVideos.id, id))
        .returning({ id: sportsVideos.id });
      if (!deleted.length) {
        return res.status(404).json({ error: 'Video tidak ditemukan.' });
      }
      res.json({ ok: true, id });
    } catch (err) {
      console.error('[SPORTS_NETWORK] delete video error:', err);
      res.status(500).json({ error: 'Gagal menghapus video olahraga.' });
    }
  }
);
