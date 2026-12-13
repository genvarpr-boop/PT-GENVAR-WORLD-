import { Router } from 'express';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  gameCategories,
  gameCodes,
  gamePlatforms,
  gameSaves,
  gameSessions,
  games,
  gamingChat,
  gamingFriends,
  gamingRooms,
  gamingStatistics,
  gamingStreams,
  gamingTournaments,
  gamingUsers,
  playstationFavorites,
  users,
} from '../db/schema.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
} from '../middleware/auth.ts';
import { logActivity } from '../db/users.ts';
import {
  ensureGamingBootstrap,
  inspectGamingInputSafety,
} from '../lib/gaming-catalog-seed.ts';
import {
  broadcastGamingEvent,
  getOnlineChannelPresence,
} from '../lib/gaming-ws.ts';

export const gamingRouter = Router();

function isAdminUser(req: AuthRequest): boolean {
  if (!req.user || !req.dbUser) return false;
  const email = (req.user.email || '').toLowerCase();
  return (
    OWNER_EMAILS.includes(email) ||
    req.dbUser.role === 'super_admin' ||
    req.dbUser.role === 'admin_gjtv'
  );
}

const requireGamingAdmin = (
  req: AuthRequest,
  res: Parameters<typeof requireAuth>[1],
  next: Parameters<typeof requireAuth>[2]
) => {
  if (!req.user || !req.dbUser) {
    return res.status(401).json({ error: 'Unauthorized: Login diperlukan.' });
  }
  if (!isAdminUser(req)) {
    return res
      .status(403)
      .json({ error: 'Forbidden: Akses khusus Administrator GENVAR GAMING.' });
  }
  next();
};

async function ensureGamingProfile(req: AuthRequest) {
  if (!req.dbUser) return null;
  const found = await db
    .select()
    .from(gamingUsers)
    .where(eq(gamingUsers.userId, req.dbUser.id))
    .limit(1);

  if (found.length) {
    const [touched] = await db
      .update(gamingUsers)
      .set({ lastOnlineAt: new Date() })
      .where(eq(gamingUsers.id, found[0].id))
      .returning();
    return touched;
  }

  const cleanTag = (req.dbUser.displayName || 'PLAYER')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .toUpperCase()
    .slice(0, 18);
  const tag = `${cleanTag || 'GENVAR'}_${req.dbUser.id}`;

  const [created] = await db
    .insert(gamingUsers)
    .values({
      userId: req.dbUser.id,
      gamerTag: tag,
      avatarUrl: req.dbUser.photoUrl || '',
      favoriteConsole: 'PS5',
      role: isAdminUser(req) ? 'admin' : 'player',
      rankPoints: 1000,
      lastOnlineAt: new Date(),
    })
    .returning();
  return created;
}

async function bumpDailyStat(
  field: 'totalLaunches' | 'totalMatches' | 'totalStreams',
  delta = 1
) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    await db
      .insert(gamingStatistics)
      .values({ metricDate: today })
      .onConflictDoNothing();
    const current = await db
      .select()
      .from(gamingStatistics)
      .where(eq(gamingStatistics.metricDate, today))
      .limit(1);
    if (!current.length) return;
    const row = current[0];
    const online = Math.max(1, getOnlineChannelPresence());
    await db
      .update(gamingStatistics)
      .set({
        totalLaunches:
          field === 'totalLaunches' ? row.totalLaunches + delta : row.totalLaunches,
        totalMatches:
          field === 'totalMatches' ? row.totalMatches + delta : row.totalMatches,
        totalStreams:
          field === 'totalStreams' ? row.totalStreams + delta : row.totalStreams,
        peakOnlinePlayers: Math.max(row.peakOnlinePlayers, online),
        updatedAt: new Date(),
      })
      .where(eq(gamingStatistics.id, row.id));
  } catch {}
}

// ======================================================
// PUBLIC BOOTSTRAP: CATEGORIES, PLATFORMS, GAMES, CODES,
// OPEN TOURNAMENTS, LIVE STREAMS, ROOMS & LEADERBOARD
// ======================================================
gamingRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGamingBootstrap();
    const admin = isAdminUser(req);

    const [
      categories,
      platforms,
      allGames,
      codes,
      tournaments,
      streams,
      rooms,
      leaderboard,
      statsRows,
      globalChat,
    ] = await Promise.all([
      db
        .select()
        .from(gameCategories)
        .orderBy(asc(gameCategories.sortOrder), asc(gameCategories.id)),
      db
        .select()
        .from(gamePlatforms)
        .orderBy(asc(gamePlatforms.sortOrder), asc(gamePlatforms.id)),
      admin
        ? db
            .select()
            .from(games)
            .orderBy(asc(games.sortOrder), asc(games.id))
        : db
            .select()
            .from(games)
            .where(eq(games.isPublished, true))
            .orderBy(asc(games.sortOrder), asc(games.id)),
      db.select().from(gameCodes).orderBy(desc(gameCodes.createdAt)).limit(200),
      db
        .select()
        .from(gamingTournaments)
        .orderBy(desc(gamingTournaments.createdAt))
        .limit(20),
      db
        .select()
        .from(gamingStreams)
        .orderBy(desc(gamingStreams.isLive), desc(gamingStreams.startedAt))
        .limit(30),
      db
        .select()
        .from(gamingRooms)
        .where(eq(gamingRooms.isPrivate, false))
        .orderBy(desc(gamingRooms.updatedAt))
        .limit(30),
      db
        .select()
        .from(gamingUsers)
        .orderBy(desc(gamingUsers.rankPoints), desc(gamingUsers.winsCount))
        .limit(20),
      db
        .select()
        .from(gamingStatistics)
        .orderBy(desc(gamingStatistics.metricDate))
        .limit(7),
      db
        .select()
        .from(gamingChat)
        .where(
          and(
            eq(gamingChat.channelType, 'global'),
            eq(gamingChat.isDeleted, false)
          )
        )
        .orderBy(desc(gamingChat.createdAt))
        .limit(50),
    ]);

    res.json({
      brandName: 'GENVAR GAMING',
      tagline: 'ONE WORLD. ALL GAMES. UNLIMITED ENTERTAINMENT.',
      company: 'PT GENVAR WORLD',
      categories,
      platforms,
      games: allGames,
      codes,
      tournaments,
      streams,
      rooms,
      leaderboard,
      stats: statsRows,
      globalChat: globalChat.reverse(),
      onlineWsCount: getOnlineChannelPresence(),
      remotePlayInfo: {
        protocolUrl: 'psremoteplay://',
        officialWebUrl: 'https://www.playstation.com/en-us/remote-play/',
        rpcs3Url: 'https://rpcs3.net/',
        pcsx2Url: 'https://pcsx2.net/',
        duckstationUrl: 'https://www.duckstation.org/',
      },
    });
  } catch (error) {
    console.error('Gaming bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat ekosistem GENVAR GAMING.' });
  }
});

// ======================================================
// PLAYER PROFILE, SAVES, HISTORY, FAVORITES & FRIENDS
// ======================================================
gamingRouter.get('/player', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    if (profile?.isBanned) {
      return res
        .status(403)
        .json({ error: 'Akun pemain Anda sedang ditangguhkan oleh Administrator.' });
    }

    const [saves, sessions, friends, favorites] = await Promise.all([
      db
        .select()
        .from(gameSaves)
        .where(eq(gameSaves.userId, req.dbUser.id))
        .orderBy(desc(gameSaves.updatedAt))
        .limit(30),
      db
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.userId, req.dbUser.id))
        .orderBy(desc(gameSessions.startedAt))
        .limit(40),
      db
        .select()
        .from(gamingFriends)
        .where(eq(gamingFriends.userId, req.dbUser.id))
        .orderBy(desc(gamingFriends.createdAt)),
      db
        .select()
        .from(playstationFavorites)
        .where(eq(playstationFavorites.userId, req.dbUser.id))
        .orderBy(desc(playstationFavorites.createdAt)),
    ]);

    res.json({
      profile,
      saves,
      sessions,
      friends,
      favorites,
    });
  } catch (error) {
    console.error('Gaming player fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat data pemain.' });
  }
});

gamingRouter.put('/player/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureGamingProfile(req);

    const b = req.body || {};
    const gamerTag = String(b.gamerTag || req.dbUser.displayName || 'GENVAR_PLAYER')
      .trim()
      .slice(0, 32);
    const favoriteConsole = ['PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PS6', 'PC', 'Android', 'Browser'].includes(
      String(b.favoriteConsole)
    )
      ? String(b.favoriteConsole)
      : 'PS5';

    const cfg = b.controllerConfigJson || {};
    const sanitizedConfig = {
      buttonScale: Math.min(140, Math.max(70, Number(cfg.buttonScale) || 100)),
      opacity: Math.min(100, Math.max(25, Number(cfg.opacity) || 85)),
      layoutMode: (['compact', 'standard', 'wide'].includes(String(cfg.layoutMode))
        ? String(cfg.layoutMode)
        : 'standard') as 'compact' | 'standard' | 'wide',
      vibrationEnabled: cfg.vibrationEnabled !== false,
      soundEnabled: cfg.soundEnabled !== false,
      volume: Math.min(100, Math.max(0, Number(cfg.volume) ?? 75)),
      videoQuality: (['low', 'auto', 'high', 'fps60'].includes(String(cfg.videoQuality))
        ? String(cfg.videoQuality)
        : 'auto') as 'low' | 'auto' | 'high' | 'fps60',
    };

    const [updated] = await db
      .update(gamingUsers)
      .set({
        gamerTag,
        favoriteConsole,
        controllerConfigJson: sanitizedConfig,
        lastOnlineAt: new Date(),
      })
      .where(eq(gamingUsers.userId, req.dbUser.id))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Update gaming profile error:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil pemain.' });
  }
});

gamingRouter.post('/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const gameSlug = String(req.body?.gameSlug || '').trim().slice(0, 120);
    const consoleGen = String(req.body?.consoleGen || 'PS5').trim();
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!gameSlug || !title) {
      return res.status(400).json({ error: 'Data game favorit tidak lengkap.' });
    }

    const existing = await db
      .select()
      .from(playstationFavorites)
      .where(
        and(
          eq(playstationFavorites.userId, req.dbUser.id),
          eq(playstationFavorites.gameSlug, gameSlug)
        )
      )
      .limit(1);

    if (existing.length) {
      await db
        .delete(playstationFavorites)
        .where(eq(playstationFavorites.id, existing[0].id));
      return res.json({ favorited: false, gameSlug });
    }

    const [created] = await db
      .insert(playstationFavorites)
      .values({
        userId: req.dbUser.id,
        gameSlug,
        consoleGen,
        title,
      })
      .returning();

    res.status(201).json({ favorited: true, favorite: created });
  } catch (error) {
    console.error('Toggle gaming favorite error:', error);
    res.status(500).json({ error: 'Gagal memperbarui daftar favorit.' });
  }
});

gamingRouter.get('/saves/:gameSlug', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const gameSlug = String(req.params.gameSlug || '').trim();
    const rows = await db
      .select()
      .from(gameSaves)
      .where(
        and(
          eq(gameSaves.userId, req.dbUser.id),
          eq(gameSaves.gameSlug, gameSlug)
        )
      )
      .orderBy(desc(gameSaves.updatedAt));
    res.json({ saves: rows });
  } catch (error) {
    console.error('Fetch saves error:', error);
    res.status(500).json({ error: 'Gagal memuat Save Game.' });
  }
});

gamingRouter.post('/saves', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const gameSlug = String(req.body?.gameSlug || '').trim().slice(0, 140);
    const slotName = String(req.body?.slotName || 'Slot 1').trim().slice(0, 40);
    const scoreSnapshot = Math.max(0, Math.round(Number(req.body?.scoreSnapshot) || 0));
    const hpSnapshot = Math.max(0, Math.min(100, Math.round(Number(req.body?.hpSnapshot) || 100)));
    const saveStateJson =
      req.body?.saveStateJson && typeof req.body.saveStateJson === 'object'
        ? (req.body.saveStateJson as Record<string, unknown>)
        : {};

    if (!gameSlug) {
      return res.status(400).json({ error: 'Slug game wajib diisi.' });
    }

    const existing = await db
      .select()
      .from(gameSaves)
      .where(
        and(
          eq(gameSaves.userId, req.dbUser.id),
          eq(gameSaves.gameSlug, gameSlug),
          eq(gameSaves.slotName, slotName)
        )
      )
      .limit(1);

    let save;
    if (existing.length) {
      const [updated] = await db
        .update(gameSaves)
        .set({
          scoreSnapshot,
          hpSnapshot,
          saveStateJson,
          updatedAt: new Date(),
        })
        .where(eq(gameSaves.id, existing[0].id))
        .returning();
      save = updated;
    } else {
      const [created] = await db
        .insert(gameSaves)
        .values({
          userId: req.dbUser.id,
          gameSlug,
          slotName,
          scoreSnapshot,
          hpSnapshot,
          saveStateJson,
        })
        .returning();
      save = created;
    }

    res.status(201).json({ save });
  } catch (error) {
    console.error('Save game error:', error);
    res.status(500).json({ error: 'Gagal menyimpan progres permainan.' });
  }
});

gamingRouter.delete('/saves/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(gameSaves)
      .where(and(eq(gameSaves.id, id), eq(gameSaves.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete save error:', error);
    res.status(500).json({ error: 'Gagal menghapus Save Game.' });
  }
});

gamingRouter.post('/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    const gameId = req.body?.gameId ? Number(req.body.gameId) : null;
    const gameSlug = String(req.body?.gameSlug || '').trim().slice(0, 140);
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const consoleGen = String(req.body?.consoleGen || 'PS5').trim();
    const launchMode = String(req.body?.launchMode || 'browser_playable').trim();
    const score = Math.max(0, Math.round(Number(req.body?.score) || 0));
    const durationSeconds = Math.max(0, Math.round(Number(req.body?.durationSeconds) || 0));

    if (!gameSlug || !title) {
      return res.status(400).json({ error: 'Data sesi game wajib diisi.' });
    }

    const [session] = await db
      .insert(gameSessions)
      .values({
        userId: req.dbUser.id,
        gameId,
        gameSlug,
        title,
        consoleGen,
        launchMode,
        score,
        durationSeconds,
        status: 'active',
      })
      .returning();

    if (profile) {
      await db
        .update(gamingUsers)
        .set({
          matchesCount: profile.matchesCount + 1,
          rankPoints: profile.rankPoints + Math.min(50, Math.max(5, Math.round(score / 100))),
          lastOnlineAt: new Date(),
        })
        .where(eq(gamingUsers.id, profile.id));
    }

    await bumpDailyStat('totalLaunches', 1);
    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'GAMING_LAUNCH',
      'GENVAR GAMING',
      `${consoleGen} · ${title} (${launchMode})`
    );

    res.status(201).json({ session });
  } catch (error) {
    console.error('Create gaming session error:', error);
    res.status(500).json({ error: 'Gagal mencatat sesi permainan.' });
  }
});

// Friends
gamingRouter.post('/friends/add', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureGamingProfile(req);
    const targetTag = String(req.body?.gamerTag || '').trim().slice(0, 32);
    if (!targetTag) {
      return res.status(400).json({ error: 'Masukkan Gamer Tag teman terlebih dahulu.' });
    }

    const targetProfiles = await db
      .select()
      .from(gamingUsers)
      .where(eq(gamingUsers.gamerTag, targetTag))
      .limit(1);

    if (!targetProfiles.length) {
      return res.status(404).json({
        error: `Pemain dengan Gamer Tag "${targetTag}" tidak ditemukan.`,
      });
    }

    const target = targetProfiles[0];
    if (target.userId === req.dbUser.id) {
      return res.status(400).json({ error: 'Tidak dapat menambahkan akun Anda sendiri.' });
    }

    const existing = await db
      .select()
      .from(gamingFriends)
      .where(
        and(
          eq(gamingFriends.userId, req.dbUser.id),
          eq(gamingFriends.friendUserId, target.userId)
        )
      )
      .limit(1);

    if (existing.length) {
      return res.json({ friend: existing[0], alreadyAdded: true });
    }

    const [created] = await db
      .insert(gamingFriends)
      .values({
        userId: req.dbUser.id,
        friendUserId: target.userId,
        friendGamerTag: target.gamerTag,
        status: 'accepted',
      })
      .returning();

    res.status(201).json({ friend: created });
  } catch (error) {
    console.error('Add friend error:', error);
    res.status(500).json({ error: 'Gagal menambahkan teman.' });
  }
});

gamingRouter.delete('/friends/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(gamingFriends)
      .where(and(eq(gamingFriends.id, id), eq(gamingFriends.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete friend error:', error);
    res.status(500).json({ error: 'Gagal menghapus teman.' });
  }
});

// ======================================================
// GAME CODE & CHEAT CODE CENTER (SAFE & MODERATED)
// ======================================================
gamingRouter.get('/codes', optionalAuth, async (req, res) => {
  try {
    await ensureGamingBootstrap();
    const q = String(req.query.q || '').trim().toLowerCase();
    const platform = String(req.query.platform || '').trim().toLowerCase();
    let rows = await db
      .select()
      .from(gameCodes)
      .orderBy(desc(gameCodes.createdAt))
      .limit(200);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.gameTitle.toLowerCase().includes(q) ||
          r.codeValue.toLowerCase().includes(q) ||
          r.externalGameId.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
      );
    }
    if (platform && platform !== 'all') {
      rows = rows.filter((r) => r.platform.toLowerCase().includes(platform));
    }

    res.json({ codes: rows });
  } catch (error) {
    console.error('List game codes error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar kode game.' });
  }
});

gamingRouter.post('/codes', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const b = req.body || {};
    const gameTitle = String(b.gameTitle || '').trim().slice(0, 120);
    const platform = String(b.platform || 'PS2').trim().slice(0, 60);
    const externalGameId = String(b.externalGameId || '').trim().slice(0, 60);
    const codeType = String(b.codeType || 'Offline Cheat').trim().slice(0, 60);
    const codeValue = String(b.codeValue || '').trim().slice(0, 220);
    const description = String(b.description || '').trim().slice(0, 400);
    const compatibilityStatus = String(b.compatibilityStatus || 'Compatible').trim().slice(0, 80);

    if (!gameTitle || !codeValue) {
      return res
        .status(400)
        .json({ error: 'Nama game dan isi kode wajib diisi.' });
    }

    const safety = inspectGamingInputSafety([gameTitle, codeType, codeValue, description]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const [created] = await db
      .insert(gameCodes)
      .values({
        gameId: b.gameId ? Number(b.gameId) : null,
        gameTitle,
        platform,
        externalGameId,
        codeType,
        codeValue,
        description,
        compatibilityStatus,
        isVerified: isAdminUser(req),
        createdByUserId: req.dbUser.id,
        createdByEmail: req.user?.email || '',
      })
      .returning();

    res.status(201).json({ code: created });
  } catch (error) {
    console.error('Create game code error:', error);
    res.status(500).json({ error: 'Gagal menyimpan kode game.' });
  }
});

gamingRouter.put('/codes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(gameCodes)
      .where(eq(gameCodes.id, id))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Kode game tidak ditemukan.' });
    }
    if (!isAdminUser(req) && existing[0].createdByUserId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Forbidden: Anda tidak berhak mengedit kode ini.' });
    }

    const b = req.body || {};
    const gameTitle = b.gameTitle !== undefined ? String(b.gameTitle).trim() : existing[0].gameTitle;
    const codeValue = b.codeValue !== undefined ? String(b.codeValue).trim() : existing[0].codeValue;
    const description = b.description !== undefined ? String(b.description).trim() : existing[0].description;
    const codeType = b.codeType !== undefined ? String(b.codeType).trim() : existing[0].codeType;

    const safety = inspectGamingInputSafety([gameTitle, codeType, codeValue, description]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const [updated] = await db
      .update(gameCodes)
      .set({
        gameTitle,
        platform: b.platform !== undefined ? String(b.platform).trim() : existing[0].platform,
        externalGameId:
          b.externalGameId !== undefined
            ? String(b.externalGameId).trim()
            : existing[0].externalGameId,
        codeType,
        codeValue,
        description,
        compatibilityStatus:
          b.compatibilityStatus !== undefined
            ? String(b.compatibilityStatus).trim()
            : existing[0].compatibilityStatus,
        updatedAt: new Date(),
      })
      .where(eq(gameCodes.id, id))
      .returning();

    res.json({ code: updated });
  } catch (error) {
    console.error('Update game code error:', error);
    res.status(500).json({ error: 'Gagal memperbarui kode game.' });
  }
});

gamingRouter.delete('/codes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(gameCodes)
      .where(eq(gameCodes.id, id))
      .limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Kode game tidak ditemukan.' });
    }
    if (!isAdminUser(req) && existing[0].createdByUserId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(gameCodes).where(eq(gameCodes.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete game code error:', error);
    res.status(500).json({ error: 'Gagal menghapus kode game.' });
  }
});

// ======================================================
// MULTIPLAYER ROOMS & TOURNAMENTS
// ======================================================
gamingRouter.get('/rooms', optionalAuth, async (_req, res) => {
  try {
    const rooms = await db
      .select()
      .from(gamingRooms)
      .where(eq(gamingRooms.isPrivate, false))
      .orderBy(desc(gamingRooms.updatedAt))
      .limit(40);
    res.json({ rooms });
  } catch (error) {
    console.error('List rooms error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar room multiplayer.' });
  }
});

gamingRouter.post('/rooms', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    const hostTag = profile?.gamerTag || req.dbUser.displayName || 'HOST';

    const title = String(req.body?.title || '').trim().slice(0, 100);
    const gameSlug = String(req.body?.gameSlug || 'neon-drift-circuit-midnight-gt-ps2').trim();
    const gameTitle = String(req.body?.gameTitle || 'Neon Drift Circuit').trim();
    const consoleGen = String(req.body?.consoleGen || 'PS5').trim();
    const isPrivate = Boolean(req.body?.isPrivate);
    const maxPlayers = Math.max(2, Math.min(16, Number(req.body?.maxPlayers) || 4));

    if (!title) {
      return res.status(400).json({ error: 'Nama room multiplayer wajib diisi.' });
    }

    const safety = inspectGamingInputSafety([title, gameTitle]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const roomCode = `GNV-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now()
      .toString(36)
      .slice(-2)
      .toUpperCase()}`;

    const [room] = await db
      .insert(gamingRooms)
      .values({
        roomCode,
        title,
        hostUserId: req.dbUser.id,
        hostGamerTag: hostTag,
        gameSlug,
        gameTitle,
        consoleGen,
        isPrivate,
        maxPlayers,
        status: 'waiting',
        playersJson: [{ userId: req.dbUser.id, gamerTag: hostTag, score: 0, ready: true }],
      })
      .returning();

    await bumpDailyStat('totalMatches', 1);
    if (!isPrivate) {
      broadcastGamingEvent('global', { type: 'room:created', room });
    }

    res.status(201).json({ room });
  } catch (error) {
    console.error('Create room error:', error);
    res.status(500).json({ error: 'Gagal membuat room multiplayer.' });
  }
});

gamingRouter.post('/rooms/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    const gamerTag = profile?.gamerTag || req.dbUser.displayName || 'PLAYER';
    const roomCode = String(req.body?.roomCode || '').trim().toUpperCase();
    if (!roomCode) {
      return res.status(400).json({ error: 'Kode invite room wajib diisi.' });
    }

    const found = await db
      .select()
      .from(gamingRooms)
      .where(eq(gamingRooms.roomCode, roomCode))
      .limit(1);
    if (!found.length) {
      return res.status(404).json({ error: `Room "${roomCode}" tidak ditemukan.` });
    }

    const room = found[0];
    const players = Array.isArray(room.playersJson) ? [...room.playersJson] : [];
    const already = players.some((p) => p.userId === req.dbUser!.id);
    if (!already) {
      if (players.length >= room.maxPlayers) {
        return res.status(409).json({ error: 'Room sudah penuh.' });
      }
      players.push({ userId: req.dbUser.id, gamerTag, score: 0, ready: true });
    }

    const [updated] = await db
      .update(gamingRooms)
      .set({
        playersJson: players,
        status: players.length >= 2 ? 'active' : room.status,
        updatedAt: new Date(),
      })
      .where(eq(gamingRooms.id, room.id))
      .returning();

    broadcastGamingEvent(`room:${roomCode}`, { type: 'room:updated', room: updated });
    res.json({ room: updated });
  } catch (error) {
    console.error('Join room error:', error);
    res.status(500).json({ error: 'Gagal bergabung ke room.' });
  }
});

gamingRouter.post('/rooms/:roomCode/score', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const roomCode = String(req.params.roomCode || '').trim().toUpperCase();
    const score = Math.max(0, Math.round(Number(req.body?.score) || 0));

    const found = await db
      .select()
      .from(gamingRooms)
      .where(eq(gamingRooms.roomCode, roomCode))
      .limit(1);
    if (!found.length) {
      return res.status(404).json({ error: 'Room tidak ditemukan.' });
    }

    const room = found[0];
    const players = (room.playersJson || []).map((p) =>
      p.userId === req.dbUser!.id ? { ...p, score } : p
    );

    const [updated] = await db
      .update(gamingRooms)
      .set({ playersJson: players, updatedAt: new Date() })
      .where(eq(gamingRooms.id, room.id))
      .returning();

    broadcastGamingEvent(`room:${roomCode}`, { type: 'room:updated', room: updated });
    res.json({ room: updated });
  } catch (error) {
    console.error('Room score update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui skor room.' });
  }
});

gamingRouter.post('/rooms/:roomCode/leave', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const roomCode = String(req.params.roomCode || '').trim().toUpperCase();
    const found = await db
      .select()
      .from(gamingRooms)
      .where(eq(gamingRooms.roomCode, roomCode))
      .limit(1);
    if (!found.length) return res.json({ ok: true });

    const room = found[0];
    const remaining = (room.playersJson || []).filter((p) => p.userId !== req.dbUser!.id);
    if (!remaining.length) {
      await db.delete(gamingRooms).where(eq(gamingRooms.id, room.id));
      return res.json({ ok: true, deleted: true });
    }

    const [updated] = await db
      .update(gamingRooms)
      .set({ playersJson: remaining, updatedAt: new Date() })
      .where(eq(gamingRooms.id, room.id))
      .returning();

    broadcastGamingEvent(`room:${roomCode}`, { type: 'room:updated', room: updated });
    res.json({ ok: true, room: updated });
  } catch (error) {
    console.error('Leave room error:', error);
    res.status(500).json({ error: 'Gagal keluar dari room.' });
  }
});

gamingRouter.post('/tournaments/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const profile = await ensureGamingProfile(req);
    const gamerTag = profile?.gamerTag || req.dbUser.displayName || 'PLAYER';

    const found = await db
      .select()
      .from(gamingTournaments)
      .where(eq(gamingTournaments.id, id))
      .limit(1);
    if (!found.length) {
      return res.status(404).json({ error: 'Turnamen tidak ditemukan.' });
    }

    const tourn = found[0];
    const list = Array.isArray(tourn.participantsJson) ? [...tourn.participantsJson] : [];
    if (!list.some((p) => p.userId === req.dbUser!.id)) {
      if (list.length >= tourn.maxSlots) {
        return res.status(409).json({ error: 'Slot turnamen sudah penuh.' });
      }
      list.push({
        userId: req.dbUser.id,
        gamerTag,
        joinedAt: new Date().toISOString(),
      });
    }

    const [updated] = await db
      .update(gamingTournaments)
      .set({ participantsJson: list })
      .where(eq(gamingTournaments.id, id))
      .returning();

    res.json({ tournament: updated });
  } catch (error) {
    console.error('Join tournament error:', error);
    res.status(500).json({ error: 'Gagal mendaftar turnamen.' });
  }
});

// ======================================================
// LIVE GAMING STREAMS & PERSISTENT CHAT
// ======================================================
gamingRouter.get('/streams', optionalAuth, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(gamingStreams)
      .orderBy(desc(gamingStreams.isLive), desc(gamingStreams.startedAt))
      .limit(30);
    res.json({ streams: rows });
  } catch (error) {
    console.error('List streams error:', error);
    res.status(500).json({ error: 'Gagal memuat siaran Live Gaming.' });
  }
});

gamingRouter.post('/streams/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    const streamerName = profile?.gamerTag || req.dbUser.displayName || 'STREAMER';
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const categorySlug = String(req.body?.categorySlug || 'action').trim();
    const gameTitle = String(req.body?.gameTitle || 'GENVAR Live Gameplay').trim();
    const allowRecording = req.body?.allowRecording !== false;

    if (!title) {
      return res.status(400).json({ error: 'Judul siaran Live wajib diisi.' });
    }

    const safety = inspectGamingInputSafety([title, gameTitle]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const streamKey = `live_${req.dbUser.id}_${Date.now().toString(36)}`;
    const [stream] = await db
      .insert(gamingStreams)
      .values({
        streamKey,
        streamerUserId: req.dbUser.id,
        streamerName,
        title,
        categorySlug,
        gameTitle,
        thumbnailUrl: String(req.body?.thumbnailUrl || '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg'),
        streamMode: String(req.body?.streamMode || 'webrtc_browser'),
        isLive: true,
        allowRecording,
        viewerCount: 1,
        startedAt: new Date(),
      })
      .returning();

    await bumpDailyStat('totalStreams', 1);
    broadcastGamingEvent('global', { type: 'stream:started', stream });
    res.status(201).json({ stream });
  } catch (error) {
    console.error('Start stream error:', error);
    res.status(500).json({ error: 'Gagal memulai Live Streaming.' });
  }
});

gamingRouter.post('/streams/:streamKey/stop', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const streamKey = String(req.params.streamKey || '').trim();
    const existing = await db
      .select()
      .from(gamingStreams)
      .where(eq(gamingStreams.streamKey, streamKey))
      .limit(1);

    if (!existing.length) {
      return res.status(404).json({ error: 'Siaran tidak ditemukan.' });
    }
    if (!isAdminUser(req) && existing[0].streamerUserId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [updated] = await db
      .update(gamingStreams)
      .set({ isLive: false, endedAt: new Date() })
      .where(eq(gamingStreams.streamKey, streamKey))
      .returning();

    broadcastGamingEvent(`stream:${streamKey}`, { type: 'stream:ended', streamKey });
    broadcastGamingEvent('global', { type: 'stream:ended', streamKey });
    res.json({ stream: updated });
  } catch (error) {
    console.error('Stop stream error:', error);
    res.status(500).json({ error: 'Gagal mengakhiri siaran.' });
  }
});

gamingRouter.get('/chat', optionalAuth, async (req, res) => {
  try {
    const channelType = String(req.query.channelType || 'global');
    const channelId = String(req.query.channelId || 'lobby');
    const rows = await db
      .select()
      .from(gamingChat)
      .where(
        and(
          eq(gamingChat.channelType, channelType),
          eq(gamingChat.channelId, channelId),
          eq(gamingChat.isDeleted, false)
        )
      )
      .orderBy(desc(gamingChat.createdAt))
      .limit(60);

    res.json({ messages: rows.reverse() });
  } catch (error) {
    console.error('Load chat error:', error);
    res.status(500).json({ error: 'Gagal memuat Live Chat.' });
  }
});

gamingRouter.post('/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await ensureGamingProfile(req);
    if (profile?.isBanned) {
      return res.status(403).json({ error: 'Akun Anda diblokir dari Live Chat.' });
    }

    const channelType = ['room', 'stream', 'global'].includes(String(req.body?.channelType))
      ? String(req.body.channelType)
      : 'global';
    const channelId = String(req.body?.channelId || 'lobby').trim().slice(0, 80);
    const message = String(req.body?.message || '').trim().slice(0, 500);
    if (!message) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    }

    const safety = inspectGamingInputSafety([message]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const senderTag = profile?.gamerTag || req.dbUser.displayName || 'PLAYER';
    const [saved] = await db
      .insert(gamingChat)
      .values({
        channelType,
        channelId,
        userId: req.dbUser.id,
        senderTag,
        message,
      })
      .returning();

    const wsChan = channelType === 'global' ? 'global' : `${channelType}:${channelId}`;
    broadcastGamingEvent(wsChan, { type: 'chat:new', message: saved });
    res.status(201).json({ message: saved });
  } catch (error) {
    console.error('Send chat error:', error);
    res.status(500).json({ error: 'Gagal mengirim pesan chat.' });
  }
});

// ======================================================
// ADMIN FULL DASHBOARD & CRUD (+ TAMBAH GAME)
// ======================================================
gamingRouter.get('/admin/overview', requireAuth, requireGamingAdmin, async (_req, res) => {
  try {
    await ensureGamingBootstrap();
    const [
      allGames,
      categories,
      platforms,
      codes,
      playerUsers,
      streams,
      rooms,
      chats,
      logs,
      stats,
    ] = await Promise.all([
      db.select().from(games).orderBy(asc(games.sortOrder), desc(games.id)),
      db.select().from(gameCategories).orderBy(asc(gameCategories.sortOrder)),
      db.select().from(gamePlatforms).orderBy(asc(gamePlatforms.sortOrder)),
      db.select().from(gameCodes).orderBy(desc(gameCodes.createdAt)).limit(200),
      db.select().from(gamingUsers).orderBy(desc(gamingUsers.lastOnlineAt)).limit(100),
      db.select().from(gamingStreams).orderBy(desc(gamingStreams.startedAt)).limit(50),
      db.select().from(gamingRooms).orderBy(desc(gamingRooms.updatedAt)).limit(50),
      db
        .select()
        .from(gamingChat)
        .where(eq(gamingChat.isDeleted, false))
        .orderBy(desc(gamingChat.createdAt))
        .limit(80),
      db
        .select()
        .from(activityLogs)
        .orderBy(desc(activityLogs.createdAt))
        .limit(40),
      db
        .select()
        .from(gamingStatistics)
        .orderBy(desc(gamingStatistics.metricDate))
        .limit(7),
    ]);

    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const recentOnline = playerUsers.filter(
      (u) => new Date(u.lastOnlineAt).getTime() >= fiveMinAgo
    ).length;

    const totalMatches = playerUsers.reduce((acc, u) => acc + u.matchesCount, 0);

    res.json({
      kpis: {
        totalGames: allGames.length,
        publishedGames: allGames.filter((g) => g.isPublished).length,
        totalUsers: playerUsers.length,
        onlinePlayers: Math.max(getOnlineChannelPresence(), recentOnline),
        liveStreams: streams.filter((s) => s.isLive).length,
        totalMatches: totalMatches + stats.reduce((a, s) => a + s.totalLaunches, 0),
        activeRooms: rooms.length,
      },
      games: allGames,
      categories,
      platforms,
      codes,
      users: playerUsers,
      streams,
      rooms,
      chats,
      logs,
      stats,
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Gagal memuat Dashboard Admin GENVAR GAMING.' });
  }
});

gamingRouter.post('/admin/games', requireAuth, requireGamingAdmin, async (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 140);
    if (!title) {
      return res.status(400).json({ error: 'Nama game wajib diisi.' });
    }

    const baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);
    const slug = b.slug
      ? String(b.slug).trim().toLowerCase()
      : `${baseSlug}-${Date.now().toString(36)}`;

    const safety = inspectGamingInputSafety([
      title,
      String(b.description || ''),
      String(b.defaultGameCode || ''),
    ]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const [created] = await db
      .insert(games)
      .values({
        slug,
        gameIdCode: String(b.gameIdCode || `GNV-${Date.now().toString(36).toUpperCase()}`).trim(),
        title,
        logoUrl: String(b.logoUrl || '/src/assets/images/ps_hub_game_icon_1795058099049.jpg').trim(),
        coverUrl: String(b.coverUrl || '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg').trim(),
        description: String(b.description || '').trim(),
        categorySlug: String(b.categorySlug || 'action').trim(),
        consoleGen: String(b.consoleGen || 'PS2').trim(),
        releaseYear: String(b.releaseYear || '2026').trim(),
        developer: String(b.developer || 'PT GENVAR WORLD').trim(),
        platformList: String(b.platformList || 'Browser, Android, Windows').trim(),
        allowedFileFormats: String(b.allowedFileFormats || '.bin,.cue,.iso,.chd').trim(),
        officialUrl: String(b.officialUrl || '').trim(),
        emulatorType: String(b.emulatorType || 'browser_canvas_60fps').trim(),
        defaultGameCode: String(b.defaultGameCode || '').trim(),
        playableEngineKey: String(b.playableEngineKey || '').trim(),
        compatibilityStatus: String(b.compatibilityStatus || 'playable_browser').trim(),
        compatibilityNote: String(b.compatibilityNote || b.description || '').trim(),
        supportsMultiplayer: Boolean(b.supportsMultiplayer),
        isPublished: b.isPublished !== false,
        isFeatured: Boolean(b.isFeatured),
        sortOrder: Number(b.sortOrder) || 100,
        createdByEmail: req.user?.email || 'admin@genvarworld.com',
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADMIN_ADD_GAME',
      'GENVAR GAMING',
      `Added game "${title}" (${created.consoleGen})`
    );

    broadcastGamingEvent('global', { type: 'catalog:updated', action: 'added', game: created });
    res.status(201).json({ game: created });
  } catch (error) {
    console.error('Admin add game error:', error);
    res.status(500).json({ error: 'Gagal menambahkan game baru.' });
  }
});

gamingRouter.put('/admin/games/:id', requireAuth, requireGamingAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.select().from(games).where(eq(games.id, id)).limit(1);
    if (!existing.length) {
      return res.status(404).json({ error: 'Game tidak ditemukan.' });
    }
    const prev = existing[0];
    const b = req.body || {};

    const safety = inspectGamingInputSafety([
      String(b.title ?? prev.title),
      String(b.description ?? prev.description),
      String(b.defaultGameCode ?? prev.defaultGameCode),
    ]);
    if (!safety.ok) {
      return res.status(400).json({ error: safety.reason });
    }

    const [updated] = await db
      .update(games)
      .set({
        title: b.title !== undefined ? String(b.title).trim() : prev.title,
        gameIdCode: b.gameIdCode !== undefined ? String(b.gameIdCode).trim() : prev.gameIdCode,
        logoUrl: b.logoUrl !== undefined ? String(b.logoUrl).trim() : prev.logoUrl,
        coverUrl: b.coverUrl !== undefined ? String(b.coverUrl).trim() : prev.coverUrl,
        description: b.description !== undefined ? String(b.description).trim() : prev.description,
        categorySlug: b.categorySlug !== undefined ? String(b.categorySlug).trim() : prev.categorySlug,
        consoleGen: b.consoleGen !== undefined ? String(b.consoleGen).trim() : prev.consoleGen,
        releaseYear: b.releaseYear !== undefined ? String(b.releaseYear).trim() : prev.releaseYear,
        developer: b.developer !== undefined ? String(b.developer).trim() : prev.developer,
        platformList: b.platformList !== undefined ? String(b.platformList).trim() : prev.platformList,
        allowedFileFormats:
          b.allowedFileFormats !== undefined
            ? String(b.allowedFileFormats).trim()
            : prev.allowedFileFormats,
        officialUrl: b.officialUrl !== undefined ? String(b.officialUrl).trim() : prev.officialUrl,
        emulatorType: b.emulatorType !== undefined ? String(b.emulatorType).trim() : prev.emulatorType,
        defaultGameCode:
          b.defaultGameCode !== undefined ? String(b.defaultGameCode).trim() : prev.defaultGameCode,
        playableEngineKey:
          b.playableEngineKey !== undefined
            ? String(b.playableEngineKey).trim()
            : prev.playableEngineKey,
        compatibilityStatus:
          b.compatibilityStatus !== undefined
            ? String(b.compatibilityStatus).trim()
            : prev.compatibilityStatus,
        compatibilityNote:
          b.compatibilityNote !== undefined
            ? String(b.compatibilityNote).trim()
            : prev.compatibilityNote,
        supportsMultiplayer:
          typeof b.supportsMultiplayer === 'boolean'
            ? b.supportsMultiplayer
            : prev.supportsMultiplayer,
        isPublished: typeof b.isPublished === 'boolean' ? b.isPublished : prev.isPublished,
        isFeatured: typeof b.isFeatured === 'boolean' ? b.isFeatured : prev.isFeatured,
        updatedAt: new Date(),
      })
      .where(eq(games.id, id))
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADMIN_UPDATE_GAME',
      'GENVAR GAMING',
      `Updated game #${id} "${updated.title}"`
    );

    broadcastGamingEvent('global', { type: 'catalog:updated', action: 'updated', game: updated });
    res.json({ game: updated });
  } catch (error) {
    console.error('Admin update game error:', error);
    res.status(500).json({ error: 'Gagal memperbarui game.' });
  }
});

gamingRouter.patch(
  '/admin/games/:id/publish',
  requireAuth,
  requireGamingAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const isPublished = Boolean(req.body?.isPublished);
      const [updated] = await db
        .update(games)
        .set({ isPublished, updatedAt: new Date() })
        .where(eq(games.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Game tidak ditemukan.' });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        isPublished ? 'ADMIN_PUBLISH_GAME' : 'ADMIN_UNPUBLISH_GAME',
        'GENVAR GAMING',
        `${updated.title}`
      );
      res.json({ game: updated });
    } catch (error) {
      console.error('Publish game error:', error);
      res.status(500).json({ error: 'Gagal mengubah status publikasi game.' });
    }
  }
);

gamingRouter.delete('/admin/games/:id', requireAuth, requireGamingAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await db.delete(games).where(eq(games.id, id)).returning();
    if (!deleted.length) {
      return res.status(404).json({ error: 'Game tidak ditemukan.' });
    }

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADMIN_DELETE_GAME',
      'GENVAR GAMING',
      `Deleted game "${deleted[0].title}"`
    );
    broadcastGamingEvent('global', { type: 'catalog:updated', action: 'deleted', gameId: id });
    res.json({ ok: true });
  } catch (error) {
    console.error('Admin delete game error:', error);
    res.status(500).json({ error: 'Gagal menghapus game.' });
  }
});

gamingRouter.post('/admin/categories', requireAuth, requireGamingAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const description = String(req.body?.description || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    const slug =
      String(req.body?.slug || '').trim().toLowerCase() ||
      name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const [created] = await db
      .insert(gameCategories)
      .values({ slug, name, description, sortOrder: Number(req.body?.sortOrder) || 20 })
      .returning();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Gagal menambah kategori.' });
  }
});

gamingRouter.put('/admin/platforms/:id', requireAuth, requireGamingAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const [updated] = await db
      .update(gamePlatforms)
      .set({
        emulatorEngine: b.emulatorEngine ? String(b.emulatorEngine).trim() : undefined,
        compatibilityStatus: b.compatibilityStatus ? String(b.compatibilityStatus).trim() : undefined,
        legalGuidance: b.legalGuidance ? String(b.legalGuidance).trim() : undefined,
        officialUrl: b.officialUrl !== undefined ? String(b.officialUrl).trim() : undefined,
      })
      .where(eq(gamePlatforms.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Platform tidak ditemukan.' });
    res.json({ platform: updated });
  } catch (error) {
    console.error('Update platform error:', error);
    res.status(500).json({ error: 'Gagal memperbarui konfigurasi platform.' });
  }
});

gamingRouter.patch('/admin/users/:userId', requireAuth, requireGamingAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params.userId);
    const b = req.body || {};
    const [updated] = await db
      .update(gamingUsers)
      .set({
        role: b.role ? String(b.role) : undefined,
        isBanned: typeof b.isBanned === 'boolean' ? b.isBanned : undefined,
      })
      .where(eq(gamingUsers.userId, userId))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'ADMIN_MODERATE_GAMER',
      'GENVAR GAMING',
      `User #${userId} role=${updated.role} banned=${updated.isBanned}`
    );
    res.json({ user: updated });
  } catch (error) {
    console.error('Moderate gamer error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status pengguna.' });
  }
});

gamingRouter.patch('/admin/chat/:id', requireAuth, requireGamingAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(gamingChat)
      .set({
        isDeleted: req.body?.isDeleted !== false,
        moderatedBy: req.user?.email || 'admin',
      })
      .where(eq(gamingChat.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Pesan tidak ditemukan.' });
    res.json({ chat: updated });
  } catch (error) {
    console.error('Moderate chat error:', error);
    res.status(500).json({ error: 'Gagal memoderasi chat.' });
  }
});

gamingRouter.get('/admin/backup', requireAuth, requireGamingAdmin, async (_req, res) => {
  try {
    const [cats, plats, gms, cds, usrs, strms, trns] = await Promise.all([
      db.select().from(gameCategories),
      db.select().from(gamePlatforms),
      db.select().from(games),
      db.select().from(gameCodes),
      db.select().from(gamingUsers),
      db.select().from(gamingStreams),
      db.select().from(gamingTournaments),
    ]);
    res.json({
      exportedAt: new Date().toISOString(),
      module: 'GENVAR GAMING',
      company: 'PT GENVAR WORLD',
      data: {
        categories: cats,
        platforms: plats,
        games: gms,
        codes: cds,
        users: usrs,
        streams: strms,
        tournaments: trns,
      },
    });
  } catch (error) {
    console.error('Gaming backup error:', error);
    res.status(500).json({ error: 'Gagal mengekspor backup GENVAR GAMING.' });
  }
});

// Cleanup helper for tests/maintenance if needed on non-seeded users
export async function getNonAdminSampleUser() {
  return db
    .select()
    .from(users)
    .where(ne(users.role, 'super_admin'))
    .limit(1);
}
