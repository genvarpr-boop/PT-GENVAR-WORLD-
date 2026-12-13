import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  gameAchievements,
  gameAnalytics,
  gameAssets,
  gameBuilds,
  gameCategories,
  gameCreatorProfiles,
  gameCreatorRevenues,
  gameFavorites,
  gameImports,
  gameLibrary,
  gameModeration,
  gameOrders,
  gamePayouts,
  gamePlatforms,
  gameProgress,
  gameProjects,
  gamePublications,
  gameReports,
  gameReviews,
  games,
  gameSessions,
  gameTransactions,
  gameVersions,
  gamingChat,
  gamingRooms,
  gamingTournaments,
  gamingUsers,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  buildPlayableHtmlFromSpec,
  ensureGameWorldBootstrap,
  inspectAndSandboxUploadedGame,
  type PlayableGameSpec,
} from '../lib/game-world-engine.ts';

export const gameWorldRouter = Router();

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const rateBuckets = new Map<string, number[]>();
function createLimiter(maxReq: number, windowMs: number) {
  return (
    req: AuthRequest,
    res: import('express').Response,
    next: import('express').NextFunction
  ) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa detik.',
      });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isAdminUser(req: AuthRequest): boolean {
  if (!req.user || !req.dbUser) return false;
  const email = (req.user.email || '').toLowerCase();
  return (
    OWNER_EMAILS.includes(email) ||
    req.dbUser.role === 'super_admin' ||
    req.dbUser.role === 'admin_gjtv'
  );
}

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

const FX_TO_IDR: Record<string, number> = {
  IDR: 1,
  USD: 15850,
  EUR: 17200,
  SGD: 11850,
  MYR: 3560,
  JPY: 105,
  GBP: 20100,
};

async function recordModerationLog(
  adminEmail: string,
  actionType: string,
  targetType: string,
  targetId: string,
  notes: string
) {
  await db.insert(gameModeration).values({
    adminEmail,
    actionType,
    targetType,
    targetId,
    notes,
  });
}

// ==============================================================================
// 1. BOOTSTRAP
// ==============================================================================
gameWorldRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGameWorldBootstrap();

    const [categories, platforms, allGames, assets, tournaments, rooms, leaderboard, chatRows] =
      await Promise.all([
        db.select().from(gameCategories).orderBy(asc(gameCategories.sortOrder), asc(gameCategories.id)),
        db.select().from(gamePlatforms).orderBy(asc(gamePlatforms.sortOrder)),
        db.select().from(games).orderBy(asc(games.sortOrder), desc(games.id)),
        db.select().from(gameAssets).where(eq(gameAssets.isPublished, true)).orderBy(asc(gameAssets.id)),
        db.select().from(gamingTournaments).orderBy(desc(gamingTournaments.id)).limit(20),
        db.select().from(gamingRooms).orderBy(desc(gamingRooms.updatedAt)).limit(20),
        db.select().from(gamingUsers).orderBy(desc(gamingUsers.rankPoints)).limit(20),
        db.select().from(gamingChat).orderBy(desc(gamingChat.createdAt)).limit(30),
      ]);

    const admin = isAdminUser(req);
    const visibleGames = allGames.filter(
      (g) => g.isPublished || g.status === 'PUBLISHED' || admin || (req.dbUser && g.createdByEmail === req.dbUser.email)
    );

    let userState: Record<string, unknown> = {
      projects: [],
      imports: [],
      builds: [],
      publications: [],
      library: [],
      favorites: [],
      progress: [],
      achievements: [],
      orders: [],
      creatorProfile: null,
      creatorRevenue: null,
      payouts: [],
    };

    if (req.dbUser) {
      const uid = req.dbUser.id;
      const [
        projects,
        imports,
        builds,
        publications,
        library,
        favorites,
        progress,
        achievements,
        orders,
        creatorProfiles,
        creatorRevs,
        payouts,
      ] = await Promise.all([
        db.select().from(gameProjects).where(eq(gameProjects.userId, uid)).orderBy(desc(gameProjects.updatedAt)),
        db.select().from(gameImports).where(eq(gameImports.userId, uid)).orderBy(desc(gameImports.createdAt)),
        db.select().from(gameBuilds).where(eq(gameBuilds.userId, uid)).orderBy(desc(gameBuilds.createdAt)),
        db.select().from(gamePublications).where(eq(gamePublications.publisherUserId, uid)).orderBy(desc(gamePublications.updatedAt)),
        db.select().from(gameLibrary).where(eq(gameLibrary.userId, uid)).orderBy(desc(gameLibrary.lastPlayedAt)),
        db.select().from(gameFavorites).where(eq(gameFavorites.userId, uid)),
        db.select().from(gameProgress).where(eq(gameProgress.userId, uid)).orderBy(desc(gameProgress.updatedAt)),
        db.select().from(gameAchievements).where(eq(gameAchievements.userId, uid)).orderBy(desc(gameAchievements.unlockedAt)),
        db.select().from(gameOrders).where(eq(gameOrders.userId, uid)).orderBy(desc(gameOrders.createdAt)),
        db.select().from(gameCreatorProfiles).where(eq(gameCreatorProfiles.userId, uid)).limit(1),
        db.select().from(gameCreatorRevenues).where(eq(gameCreatorRevenues.userId, uid)).limit(1),
        db.select().from(gamePayouts).where(eq(gamePayouts.userId, uid)).orderBy(desc(gamePayouts.createdAt)),
      ]);

      userState = {
        projects,
        imports,
        builds,
        publications,
        library,
        favorites,
        progress,
        achievements,
        orders,
        creatorProfile: creatorProfiles[0] || null,
        creatorRevenue: creatorRevs[0] || null,
        payouts,
      };
    }

    let adminData: Record<string, unknown> | null = null;
    if (admin) {
      const [pubs, reports, payouts, moderationLogs, creators, analyticsRows] = await Promise.all([
        db.select().from(gamePublications).orderBy(desc(gamePublications.updatedAt)).limit(60),
        db.select().from(gameReports).orderBy(desc(gameReports.createdAt)).limit(60),
        db.select().from(gamePayouts).orderBy(desc(gamePayouts.createdAt)).limit(60),
        db.select().from(gameModeration).orderBy(desc(gameModeration.createdAt)).limit(80),
        db.select().from(gameCreatorProfiles).orderBy(desc(gameCreatorProfiles.createdAt)).limit(60),
        db.select().from(gameAnalytics).limit(100),
      ]);
      adminData = {
        publications: pubs,
        reports,
        payouts,
        moderationLogs,
        creators,
        analytics: analyticsRows,
      };
    }

    res.json({
      identity: {
        name: 'GENVAR GAME WORLD',
        subtitle: 'GLOBAL GAMING UNIVERSE',
        owner: 'PT GENVAR WORLD',
        tagline: 'CREATE YOUR GAME. PLAY YOUR WORLD. SHARE YOUR UNIVERSE.',
        moduleNumber: 72,
      },
      aiStatus: {
        configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
        model: 'gemini-4-hydrogen',
      },
      categories,
      platforms,
      games: visibleGames,
      assets,
      tournaments,
      rooms,
      leaderboard,
      chat: chatRows.reverse(),
      fxToIdr: FX_TO_IDR,
      isAdmin: admin,
      ...userState,
      adminData,
    });
  } catch (error) {
    console.error('[GAME_WORLD] bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat GENVAR GAME WORLD.' });
  }
});

// ==============================================================================
// 2. PERMANENT GAME PAGE (/games/:slug) + QR CODE
// ==============================================================================
gameWorldRouter.get('/public/:slug', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGameWorldBootstrap();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const found = await db.select().from(games).where(eq(games.slug, slug)).limit(1);
    if (!found.length) {
      return res.status(404).json({ error: 'Game tidak ditemukan.' });
    }
    const game = found[0];
    const admin = isAdminUser(req);
    const isCreator = req.dbUser && game.createdByEmail === req.dbUser.email;
    if (!game.isPublished && game.status !== 'PUBLISHED' && !admin && !isCreator) {
      return res.status(403).json({ error: 'Game ini masih dalam peninjauan atau belum dipublikasikan.' });
    }

    const [pubs, reviews, versions, analyticsRows] = await Promise.all([
      db.select().from(gamePublications).where(eq(gamePublications.gameId, game.id)).limit(1),
      db.select().from(gameReviews).where(eq(gameReviews.gameId, game.id)).orderBy(desc(gameReviews.createdAt)).limit(50),
      db.select().from(gameVersions).where(eq(gameVersions.gameId, game.id)).orderBy(desc(gameVersions.createdAt)).limit(10),
      db.select().from(gameAnalytics).where(eq(gameAnalytics.gameId, game.id)).limit(1),
    ]);

    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const permanentUrl = `${baseUrl}/games/${game.slug}`;
    const qrDataUrl = await QRCode.toDataURL(permanentUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#061021', light: '#FFFFFF' },
    });

    res.json({
      game,
      publication: pubs[0] || null,
      reviews,
      versions,
      analytics: analyticsRows[0] || null,
      permanentUrl,
      qrDataUrl,
    });
  } catch (error) {
    console.error('[GAME_WORLD] public slug error:', error);
    res.status(500).json({ error: 'Gagal memuat halaman permanen game.' });
  }
});

gameWorldRouter.get('/games/:id/qr', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const found = await db.select().from(games).where(eq(games.id, id)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Game tidak ditemukan.' });
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const permanentUrl = `${baseUrl}/games/${found[0].slug}`;
    const qrDataUrl = await QRCode.toDataURL(permanentUrl, { width: 260, margin: 1 });
    res.json({ permanentUrl, qrDataUrl });
  } catch {
    res.status(500).json({ error: 'Gagal membuat QR Code.' });
  }
});

// ==============================================================================
// 3. GENVAR AI GAME GENERATOR (12 Modes, 20-Point Design, Playable HTML5 Output)
// ==============================================================================
gameWorldRouter.post(
  '/ai-generate',
  requireAuth,
  createLimiter(15, 60_000),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY belum dikonfigurasi pada server. Gunakan Manual Game Studio atau lengkapi kunci API.',
        });
      }

      const { mode = 'generate_game', prompt, existingTitle, existingCode } = req.body as {
        mode?: string;
        prompt?: string;
        existingTitle?: string;
        existingCode?: string;
      };

      if (!prompt || !String(prompt).trim()) {
        return res.status(400).json({ error: 'Deskripsi atau prompt game wajib diisi.' });
      }

      const systemInstruction = `Anda adalah arsitek game AI resmi untuk PT GENVAR WORLD (GENVAR GAME WORLD).
Buat dokumen desain game 20 bagian DAN spesifikasi game HTML5 Canvas yang dapat langsung dimainkan.
Kembalikan JSON valid dengan skema PERSIS berikut:
{
  "title": "Nama Game",
  "genre": "Racing|Adventure|Action|Farming|City Building|Space Exploration|Football|Survival|Simulation|Puzzle",
  "designDoc": {
    "1_gameTitle": "...",
    "2_genre": "...",
    "3_storyConcept": "...",
    "4_worldAndMap": "...",
    "5_mainCharacters": "...",
    "6_npcAndEnemies": "...",
    "7_coreGameplay": "...",
    "8_controlSystem": "...",
    "9_levelsAndMissions": "...",
    "10_itemAndInventory": "...",
    "11_scoreAndLeveling": "...",
    "12_economyAndShop": "...",
    "13_uiAndHud": "...",
    "14_soundEffects": "...",
    "15_musicDirection": "...",
    "16_visualStyle": "...",
    "17_gameLogicAndPhysics": "...",
    "18_saveAndProgress": "...",
    "19_gamePreviewPlan": "...",
    "20_publishChecklist": "..."
  },
  "playableSpec": {
    "title": "Nama Game",
    "genre": "Racing",
    "themeColor": "#2563EB",
    "accentColor": "#10B981",
    "objective": "Tujuan singkat permainan",
    "speed": 5,
    "levels": 5,
    "difficulty": "normal"
  },
  "customHint": "Ringkasan perbaikan/kode/fitur bila mode bukan generate_game"
}`;

      const userContent = `Mode Aksi AI: ${mode}
Judul Sebelumnya: ${existingTitle || 'Belum ada'}
Prompt Pengguna: ${String(prompt).trim()}
${existingCode ? `Konteks Kode Saat Ini:\n${String(existingCode).slice(0, 2000)}` : ''}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userContent,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });

      const rawText = response.text || '{}';
      let parsed: {
        title?: string;
        genre?: string;
        designDoc?: Record<string, unknown>;
        playableSpec?: PlayableGameSpec;
        customHint?: string;
      } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return res.status(502).json({
          error: 'Respon AI tidak berbentuk JSON valid. Silakan ulangi permintaan dengan prompt yang lebih spesifik.',
        });
      }

      const title = String(parsed.title || existingTitle || 'GENVAR AI Game Project').trim().slice(0, 90);
      const genre = String(parsed.genre || parsed.playableSpec?.genre || 'Adventure').trim();
      const spec: PlayableGameSpec = {
        title,
        genre,
        themeColor: parsed.playableSpec?.themeColor || '#2563EB',
        accentColor: parsed.playableSpec?.accentColor || '#10B981',
        objective: parsed.playableSpec?.objective || 'Raih skor tertinggi dan selesaikan setiap level!',
        speed: Number(parsed.playableSpec?.speed) || 5,
        levels: Number(parsed.playableSpec?.levels) || 5,
      };

      const compiledHtml = buildPlayableHtmlFromSpec(spec);
      const slug = `${sanitizeSlug(title) || 'ai-game'}-${Date.now().toString(36)}`;

      const [project] = await db
        .insert(gameProjects)
        .values({
          userId: req.dbUser.id,
          slug,
          title,
          genre,
          engineType: 'GENVAR AI Game Generator',
          creationMode: 'ai',
          aiPrompt: `[${mode}] ${String(prompt).trim()}`,
          designDocJson: parsed.designDoc || { summary: parsed.customHint || 'Generated by GENVAR AI' },
          sceneConfigJson: { ...spec, mode },
          codeHtml: `<canvas id="c"></canvas>`,
          codeCss: `body{margin:0;background:#061021;color:#fff;}`,
          codeJs: `// Generated playable spec for ${title} (${genre})`,
          compiledHtml,
          audioConfigJson: { sfxEnabled: true, bgmMood: genre },
          status: 'TESTED_PLAYABLE',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'AI_GAME_GENERATE',
        'GENVAR GAME WORLD',
        `AI ${mode}: ${title}`
      );

      res.status(201).json({
        project,
        customHint: parsed.customHint || '',
      });
    } catch (error) {
      console.error('[GAME_WORLD] AI generate error:', error);
      const msg = error instanceof Error ? error.message : 'Gagal menghasilkan game AI.';
      res.status(500).json({ error: msg });
    }
  }
);

// ==============================================================================
// 4. MANUAL GAME STUDIO PROJECTS (CRUD + Duplicate)
// ==============================================================================
gameWorldRouter.post('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      title,
      genre = 'Racing',
      engineType = 'GENVAR WebGL/HTML5 Studio',
      creationMode = 'manual',
      designDocJson = {},
      sceneConfigJson = {},
      codeHtml = '',
      codeCss = '',
      codeJs = '',
      compiledHtml = '',
      audioConfigJson = {},
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Nama proyek game wajib diisi.' });
    }

    const cleanTitle = String(title).trim().slice(0, 90);
    const slug = `${sanitizeSlug(cleanTitle) || 'game-project'}-${Date.now().toString(36)}`;
    const finalHtml =
      String(compiledHtml || '').trim() ||
      buildPlayableHtmlFromSpec({
        title: cleanTitle,
        genre: String(genre),
        themeColor: String(sceneConfigJson?.themeColor || '#2563EB'),
        accentColor: String(sceneConfigJson?.accentColor || '#10B981'),
        objective: String(sceneConfigJson?.objective || 'Uji proyek game Anda di GENVAR Studio!'),
        levels: Number(sceneConfigJson?.levels) || 5,
        speed: Number(sceneConfigJson?.speed) || 5,
      });

    const [project] = await db
      .insert(gameProjects)
      .values({
        userId: req.dbUser.id,
        slug,
        title: cleanTitle,
        genre: String(genre),
        engineType: String(engineType),
        creationMode: String(creationMode),
        aiPrompt: '',
        designDocJson,
        sceneConfigJson,
        codeHtml: String(codeHtml || '<canvas id="c"></canvas>'),
        codeCss: String(codeCss || 'body{margin:0;background:#061021;}'),
        codeJs: String(codeJs || '// GENVAR Manual Game Studio Script'),
        compiledHtml: finalHtml,
        audioConfigJson,
        status: 'DRAFT',
      })
      .returning();

    res.status(201).json({ project });
  } catch (error) {
    console.error('[GAME_WORLD] create project error:', error);
    res.status(500).json({ error: 'Gagal menyimpan proyek game.' });
  }
});

gameWorldRouter.patch('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(gameProjects).where(eq(gameProjects.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    const prev = existing[0];
    if (prev.userId !== req.dbUser.id && !isAdminUser(req)) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin mengubah proyek ini.' });
    }

    const body = req.body || {};
    const nextTitle = body.title ? String(body.title).trim().slice(0, 90) : prev.title;
    const nextGenre = body.genre ? String(body.genre) : prev.genre;
    const nextScene = body.sceneConfigJson || prev.sceneConfigJson;
    const nextCodeHtml = typeof body.codeHtml === 'string' ? body.codeHtml : prev.codeHtml;
    const nextCodeCss = typeof body.codeCss === 'string' ? body.codeCss : prev.codeCss;
    const nextCodeJs = typeof body.codeJs === 'string' ? body.codeJs : prev.codeJs;

    let nextCompiled = typeof body.compiledHtml === 'string' && body.compiledHtml.trim()
      ? body.compiledHtml
      : prev.compiledHtml;

    if (body.rebuildFromCode && (nextCodeHtml.trim() || nextCodeJs.trim())) {
      nextCompiled = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'none';"><style>${nextCodeCss}</style></head><body>${nextCodeHtml}<script>${nextCodeJs}</script></body></html>`;
    } else if (body.rebuildFromSpec) {
      nextCompiled = buildPlayableHtmlFromSpec({
        title: nextTitle,
        genre: nextGenre,
        themeColor: String((nextScene as Record<string, unknown>)?.themeColor || '#2563EB'),
        accentColor: String((nextScene as Record<string, unknown>)?.accentColor || '#10B981'),
        objective: String((nextScene as Record<string, unknown>)?.objective || 'Mainkan proyek Anda!'),
        levels: Number((nextScene as Record<string, unknown>)?.levels) || 5,
        speed: Number((nextScene as Record<string, unknown>)?.speed) || 5,
      });
    }

    const [updated] = await db
      .update(gameProjects)
      .set({
        title: nextTitle,
        genre: nextGenre,
        engineType: body.engineType ? String(body.engineType) : prev.engineType,
        designDocJson: body.designDocJson || prev.designDocJson,
        sceneConfigJson: nextScene,
        codeHtml: nextCodeHtml,
        codeCss: nextCodeCss,
        codeJs: nextCodeJs,
        compiledHtml: nextCompiled,
        audioConfigJson: body.audioConfigJson || prev.audioConfigJson,
        status: body.status ? String(body.status) : prev.status,
        updatedAt: new Date(),
      })
      .where(eq(gameProjects.id, id))
      .returning();

    res.json({ project: updated });
  } catch (error) {
    console.error('[GAME_WORLD] update project error:', error);
    res.status(500).json({ error: 'Gagal memperbarui proyek game.' });
  }
});

gameWorldRouter.post('/projects/:id/duplicate', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(gameProjects).where(eq(gameProjects.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    const src = existing[0];
    if (src.userId !== req.dbUser.id && !isAdminUser(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const copyTitle = `${src.title} (Salinan)`;
    const [copied] = await db
      .insert(gameProjects)
      .values({
        userId: req.dbUser.id,
        slug: `${sanitizeSlug(copyTitle)}-${Date.now().toString(36)}`,
        title: copyTitle,
        genre: src.genre,
        engineType: src.engineType,
        creationMode: src.creationMode,
        aiPrompt: src.aiPrompt,
        designDocJson: src.designDocJson,
        sceneConfigJson: src.sceneConfigJson,
        codeHtml: src.codeHtml,
        codeCss: src.codeCss,
        codeJs: src.codeJs,
        compiledHtml: src.compiledHtml,
        audioConfigJson: src.audioConfigJson,
        status: 'DRAFT',
      })
      .returning();
    res.status(201).json({ project: copied });
  } catch {
    res.status(500).json({ error: 'Gagal menduplikasi proyek.' });
  }
});

gameWorldRouter.delete('/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(gameProjects).where(eq(gameProjects.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isAdminUser(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(gameProjects).where(eq(gameProjects.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus proyek.' });
  }
});

// ==============================================================================
// 5. GENVAR GAME IMPORT CENTER (ZIP / HTML5 / Assets + Security Scanner)
// ==============================================================================
gameWorldRouter.post(
  '/import',
  requireAuth,
  uploadMiddleware.single('file'),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

      let buffer: Buffer | null = req.file?.buffer || null;
      let filename = req.file?.originalname || String(req.body?.filename || '');
      const title = String(req.body?.title || filename || 'Imported Game Package').trim().slice(0, 90);
      const copyrightConfirmed =
        req.body?.copyrightConfirmed === true || req.body?.copyrightConfirmed === 'true';

      if (!buffer && typeof req.body?.fileBase64 === 'string' && req.body.fileBase64.trim()) {
        const cleanB64 = req.body.fileBase64.replace(/^data:[^;]+;base64,/, '');
        buffer = Buffer.from(cleanB64, 'base64');
      }

      if (!buffer || !filename) {
        return res.status(400).json({ error: 'File game (.zip, .html, .js, .json, aset) wajib diunggah.' });
      }

      if (!copyrightConfirmed) {
        return res.status(400).json({
          error: 'Anda harus mencentang pernyataan kepemilikan hak cipta sebelum mengimpor game.',
        });
      }

      const scan = await inspectAndSandboxUploadedGame(buffer, filename);
      if (!scan.ok || scan.securityScanStatus === 'blocked') {
        return res.status(400).json({
          error: scan.errorReason || scan.securityScanNotes || 'Berkas ditolak oleh pemindai keamanan.',
          securityScanStatus: scan.securityScanStatus,
          securityScanNotes: scan.securityScanNotes,
        });
      }

      const [importItem] = await db
        .insert(gameImports)
        .values({
          userId: req.dbUser.id,
          title,
          importType: scan.importType,
          originalFilename: filename,
          fileSizeBytes: buffer.length,
          manifestJson: scan.manifestJson,
          filesSummaryJson: scan.filesSummary,
          securityScanStatus: scan.securityScanStatus,
          securityScanNotes: scan.securityScanNotes,
          sandboxHtml: scan.sandboxHtml,
          copyrightConfirmed: true,
          status: 'SANDBOX_READY',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'IMPORT_GAME',
        'GENVAR GAME WORLD',
        `Imported ${filename} (${scan.securityScanStatus})`
      );

      res.status(201).json({ importItem });
    } catch (error) {
      console.error('[GAME_WORLD] import error:', error);
      res.status(500).json({ error: 'Gagal memproses impor paket game.' });
    }
  }
);

// ==============================================================================
// 6. GENVAR ANDROID BUILD CENTER (Honest Manifest / Gradle / Capacitor Config)
// ==============================================================================
gameWorldRouter.post('/builds/android', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      projectId,
      gameId,
      appName,
      packageName,
      versionName = '1.0.0',
      versionCode = 1,
      buildTarget = 'APK',
      permissions = ['INTERNET'],
      signingMode = 'debug_or_keystore_pending',
    } = req.body;

    if (!appName || !packageName) {
      return res.status(400).json({ error: 'Nama aplikasi dan Package Name wajib diisi.' });
    }
    const pkgClean = String(packageName).trim().toLowerCase();
    if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(pkgClean)) {
      return res.status(400).json({
        error: 'Format Package Name tidak valid (contoh: com.genvar.racingworld).',
      });
    }

    const permsList = Array.isArray(permissions) ? permissions.map(String) : ['INTERNET'];
    const buildLogs = [
      `[GENVAR ANDROID BUILD CENTER] Mempersiapkan konfigurasi ${buildTarget}...`,
      `App Name: ${String(appName).trim()}`,
      `Package ID: ${pkgClean}`,
      `Version: ${String(versionName)} (versionCode ${Number(versionCode) || 1})`,
      `Permissions: ${permsList.join(', ')}`,
      `Signing Mode: ${String(signingMode)}`,
      `Target Framework: Capacitor Android WebView Wrapper + GENVAR HTML5 Bundle`,
      `STATUS: BUNDLE_READY_ANDROID_CLI_REQUIRED — Konfigurasi manifes & AndroidManifest.xml siap diekspor ke lingkungan Android Studio / Gradle CLI untuk kompilasi .${String(buildTarget).toLowerCase()} resmi.`,
    ].join('\n');

    const [build] = await db
      .insert(gameBuilds)
      .values({
        userId: req.dbUser.id,
        projectId: projectId ? Number(projectId) : null,
        gameId: gameId ? Number(gameId) : null,
        appName: String(appName).trim(),
        packageName: pkgClean,
        versionName: String(versionName),
        versionCode: Math.max(1, Number(versionCode) || 1),
        buildTarget: ['APK', 'AAB'].includes(String(buildTarget).toUpperCase())
          ? String(buildTarget).toUpperCase()
          : 'APK',
        permissionsJson: permsList,
        signingMode: String(signingMode),
        buildStatus: 'BUNDLE_READY_ANDROID_CLI_REQUIRED',
        buildLogs,
        downloadBundleUrl: '',
      })
      .returning();

    res.status(201).json({ build });
  } catch (error) {
    console.error('[GAME_WORLD] android build error:', error);
    res.status(500).json({ error: 'Gagal menyiapkan konfigurasi build Android.' });
  }
});

// ==============================================================================
// 7. PUBLISH SYSTEM (Permanent /games/:slug URL + Copyright + Review Queue)
// ==============================================================================
gameWorldRouter.post('/publish', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      projectId,
      importId,
      title,
      description,
      categorySlug = 'arcade',
      genreCode = 'S',
      priceIdr = 0,
      language = 'Indonesia / English',
      gameMode = 'Single Player',
      deviceRequirements = 'Browser Modern • RAM 2GB+',
      copyrightDeclared,
      privacyPolicyText = 'Data progres & skor game disimpan di ekosistem PT GENVAR WORLD.',
      versionLabel = '1.0.0',
      changelog = 'Rilis perdana kreator di GENVAR GAME WORLD.',
    } = req.body;

    if (!copyrightDeclared) {
      return res.status(400).json({
        error: 'Pernyataan kepemilikan hak cipta wajib disetujui sebelum publikasi.',
      });
    }

    let htmlBundle = '';
    let resolvedTitle = String(title || '').trim();
    let fileSizeMb = 2.4;

    if (projectId) {
      const projRows = await db
        .select()
        .from(gameProjects)
        .where(eq(gameProjects.id, Number(projectId)))
        .limit(1);
      if (!projRows.length) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
      if (projRows[0].userId !== req.dbUser.id && !isAdminUser(req)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      htmlBundle = projRows[0].compiledHtml;
      resolvedTitle = resolvedTitle || projRows[0].title;
    } else if (importId) {
      const impRows = await db
        .select()
        .from(gameImports)
        .where(eq(gameImports.id, Number(importId)))
        .limit(1);
      if (!impRows.length) return res.status(404).json({ error: 'Impor tidak ditemukan.' });
      if (impRows[0].userId !== req.dbUser.id && !isAdminUser(req)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      htmlBundle = impRows[0].sandboxHtml;
      resolvedTitle = resolvedTitle || impRows[0].title;
      fileSizeMb = Math.max(0.2, Number((impRows[0].fileSizeBytes / (1024 * 1024)).toFixed(2)));
    }

    if (!resolvedTitle) {
      return res.status(400).json({ error: 'Judul game wajib diisi.' });
    }
    if (!htmlBundle) {
      htmlBundle = buildPlayableHtmlFromSpec({ title: resolvedTitle, genre: categorySlug });
    }

    const slug = `${sanitizeSlug(resolvedTitle) || 'genvar-game'}-${Date.now().toString(36)}`;
    const admin = isAdminUser(req);
    const pubStatus = admin ? 'PUBLISHED' : 'UNDER REVIEW';
    const numericPrice = Math.max(0, Math.round(Number(priceIdr) || 0));

    const [createdGame] = await db
      .insert(games)
      .values({
        slug,
        gameIdCode: `GVC-${Date.now().toString(36).toUpperCase().slice(-5)}`,
        title: resolvedTitle,
        description: String(description || `Game kreator ${resolvedTitle} di GENVAR GAME WORLD.`),
        categorySlug: String(categorySlug),
        consoleGen: 'Browser',
        releaseYear: String(new Date().getFullYear()),
        developer: req.dbUser.displayName || req.dbUser.email || 'GENVAR Creator',
        platformList: 'Web, Android, iOS, Desktop',
        allowedFileFormats: 'HTML5 / WebGL Sandbox',
        officialUrl: `/games/${slug}`,
        emulatorType: 'genvar_html5_sandbox',
        playableEngineKey: slug,
        compatibilityStatus: 'playable_browser',
        compatibilityNote: 'Dapat dimainkan langsung di sandbox browser aman PT GENVAR WORLD.',
        supportsMultiplayer: false,
        isPublished: admin,
        isFeatured: false,
        sortOrder: 200,
        createdByEmail: req.dbUser.email || '',
        genreCode: String(genreCode).slice(0, 2).toUpperCase(),
        priceIdr: numericPrice,
        isFree: numericPrice === 0,
        isGenvarOriginal: false,
        isCreatorGame: true,
        fileSizeMb,
        language: String(language),
        gameMode: String(gameMode),
        status: pubStatus,
        htmlBundle,
        isNewRelease: true,
        deviceRequirements: String(deviceRequirements),
        copyrightInfo: `© ${new Date().getFullYear()} ${req.dbUser.displayName || 'Creator'} via PT GENVAR WORLD`,
        privacyPolicy: String(privacyPolicyText),
      })
      .returning();

    const [publication] = await db
      .insert(gamePublications)
      .values({
        gameId: createdGame.id,
        projectId: projectId ? Number(projectId) : null,
        publisherUserId: req.dbUser.id,
        permanentSlug: slug,
        status: pubStatus,
        copyrightDeclared: true,
        privacyPolicyText: String(privacyPolicyText),
        reviewNotes: admin ? 'Diterbitkan langsung oleh Administrator.' : 'Menunggu peninjauan moderator GENVAR GAME WORLD.',
        reviewedByEmail: admin ? req.dbUser.email : '',
        publishedAt: admin ? new Date() : null,
      })
      .returning();

    await db.insert(gameVersions).values({
      gameId: createdGame.id,
      versionLabel: String(versionLabel),
      changelog: String(changelog),
      fileSizeMb,
      htmlBundle,
      isLatest: true,
      createdByEmail: req.dbUser.email || '',
    });

    await db.insert(gameAnalytics).values({ gameId: createdGame.id }).onConflictDoNothing();

    if (projectId) {
      await db
        .update(gameProjects)
        .set({ publishedGameId: createdGame.id, status: pubStatus, updatedAt: new Date() })
        .where(eq(gameProjects.id, Number(projectId)));
    }

    res.status(201).json({
      game: createdGame,
      publication,
      permanentUrl: `/games/${slug}`,
    });
  } catch (error) {
    console.error('[GAME_WORLD] publish error:', error);
    res.status(500).json({ error: 'Gagal mempublikasikan game.' });
  }
});

// ==============================================================================
// 8. PLAY, PROGRESS, LIBRARY, FAVORITES, REVIEWS, REPORT
// ==============================================================================
gameWorldRouter.post('/games/:id/play', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const found = await db.select().from(games).where(eq(games.id, id)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Game tidak ditemukan.' });
    const g = found[0];

    await db
      .update(games)
      .set({ playCount: sql`${games.playCount} + 1` })
      .where(eq(games.id, id));

    await db
      .insert(gameAnalytics)
      .values({ gameId: id, playsCount: 1, uniquePlayersCount: 1 })
      .onConflictDoUpdate({
        target: gameAnalytics.gameId,
        set: { playsCount: sql`${gameAnalytics.playsCount} + 1`, updatedAt: new Date() },
      });

    if (req.dbUser) {
      const libExist = await db
        .select()
        .from(gameLibrary)
        .where(and(eq(gameLibrary.userId, req.dbUser.id), eq(gameLibrary.gameId, id)))
        .limit(1);

      if (libExist.length) {
        await db
          .update(gameLibrary)
          .set({ lastPlayedAt: new Date() })
          .where(eq(gameLibrary.id, libExist[0].id));
      } else {
        await db.insert(gameLibrary).values({
          userId: req.dbUser.id,
          gameId: id,
          ownershipType: g.isFree ? 'free_claim' : 'trial_play',
          isDownloaded: false,
          lastPlayedAt: new Date(),
        });
      }

      await db.insert(gameSessions).values({
        userId: req.dbUser.id,
        gameId: id,
        gameSlug: g.slug,
        title: g.title,
        consoleGen: g.consoleGen,
        launchMode: 'genvar_html5_sandbox',
      });

      const firstBadge = await db
        .select()
        .from(gameAchievements)
        .where(and(eq(gameAchievements.userId, req.dbUser.id), eq(gameAchievements.badgeCode, 'FIRST_PLAY')))
        .limit(1);
      if (!firstBadge.length) {
        await db.insert(gameAchievements).values({
          userId: req.dbUser.id,
          gameId: id,
          badgeCode: 'FIRST_PLAY',
          title: 'Penjelajah GENVAR GAME WORLD',
          description: `Memainkan ${g.title} untuk pertama kalinya.`,
          points: 100,
        });
      }
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('[GAME_WORLD] play tracking error:', error);
    res.status(500).json({ error: 'Gagal mencatat sesi bermain.' });
  }
});

gameWorldRouter.post('/games/:id/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const score = Math.max(0, Math.round(Number(req.body?.score) || 0));
    const levelNumber = Math.max(1, Math.round(Number(req.body?.levelNumber) || 1));
    const progressPct = Math.max(0, Math.min(100, Math.round(Number(req.body?.progressPct) || 0)));
    const stateJson = (req.body?.stateJson as Record<string, unknown>) || { score, level: levelNumber };

    const existing = await db
      .select()
      .from(gameProgress)
      .where(and(eq(gameProgress.userId, req.dbUser.id), eq(gameProgress.gameId, id)))
      .limit(1);

    let row;
    if (existing.length) {
      const [updated] = await db
        .update(gameProgress)
        .set({
          score: Math.max(existing[0].score, score),
          levelNumber: Math.max(existing[0].levelNumber, levelNumber),
          progressPct: Math.max(existing[0].progressPct, progressPct),
          stateJson,
          updatedAt: new Date(),
        })
        .where(eq(gameProgress.id, existing[0].id))
        .returning();
      row = updated;
    } else {
      const [inserted] = await db
        .insert(gameProgress)
        .values({
          userId: req.dbUser.id,
          gameId: id,
          score,
          levelNumber,
          progressPct,
          stateJson,
        })
        .returning();
      row = inserted;
    }

    if (score >= 100) {
      const badgeExist = await db
        .select()
        .from(gameAchievements)
        .where(and(eq(gameAchievements.userId, req.dbUser.id), eq(gameAchievements.badgeCode, 'SCORE_100')))
        .limit(1);
      if (!badgeExist.length) {
        await db.insert(gameAchievements).values({
          userId: req.dbUser.id,
          gameId: id,
          badgeCode: 'SCORE_100',
          title: 'Juara Skor 100+',
          description: 'Mencapai skor minimal 100 di GENVAR GAME WORLD.',
          points: 200,
        });
      }
    }

    res.json({ progress: row });
  } catch (error) {
    console.error('[GAME_WORLD] save progress error:', error);
    res.status(500).json({ error: 'Gagal menyimpan progres permainan.' });
  }
});

gameWorldRouter.post('/games/:id/favorite', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const isWishlist = Boolean(req.body?.isWishlist);
    const existing = await db
      .select()
      .from(gameFavorites)
      .where(and(eq(gameFavorites.userId, req.dbUser.id), eq(gameFavorites.gameId, id)))
      .limit(1);

    if (existing.length) {
      await db.delete(gameFavorites).where(eq(gameFavorites.id, existing[0].id));
      return res.json({ favorited: false });
    }
    const [inserted] = await db
      .insert(gameFavorites)
      .values({ userId: req.dbUser.id, gameId: id, isWishlist })
      .returning();
    res.json({ favorited: true, favorite: inserted });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui favorit.' });
  }
});

gameWorldRouter.post('/games/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    const comment = String(req.body?.comment || '').trim();
    if (!comment) return res.status(400).json({ error: 'Komentar ulasan wajib diisi.' });

    const [review] = await db
      .insert(gameReviews)
      .values({
        gameId: id,
        userId: req.dbUser.id,
        gamerTag: req.dbUser.displayName || 'Player',
        rating,
        comment,
      })
      .returning();

    const allRevs = await db.select().from(gameReviews).where(eq(gameReviews.gameId, id));
    const avg =
      allRevs.reduce((s, r) => s + r.rating, 0) / Math.max(1, allRevs.length);
    await db
      .update(games)
      .set({ ratingAvg: Number(avg.toFixed(1)), ratingCount: allRevs.length })
      .where(eq(games.id, id));

    res.status(201).json({ review, ratingAvg: Number(avg.toFixed(1)), ratingCount: allRevs.length });
  } catch {
    res.status(500).json({ error: 'Gagal mengirim ulasan.' });
  }
});

gameWorldRouter.post('/games/:id/report', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    const details = String(req.body?.details || '').trim();
    if (!reason) return res.status(400).json({ error: 'Alasan laporan wajib diisi.' });

    const [report] = await db
      .insert(gameReports)
      .values({
        gameId: id,
        reporterUserId: req.dbUser?.id || null,
        reporterEmail: req.dbUser?.email || 'guest',
        reason,
        details,
        status: 'OPEN',
      })
      .returning();
    res.status(201).json({ report });
  } catch {
    res.status(500).json({ error: 'Gagal mengirim laporan game.' });
  }
});

// ==============================================================================
// 9. MARKETPLACE CHECKOUT & CREATOR MONETIZATION
// ==============================================================================
gameWorldRouter.post('/marketplace/checkout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      items = [],
      voucherCode = '',
      currency = 'IDR',
      paymentMethod = 'PT GENVAR Pay / Virtual Invoice',
    } = req.body as {
      items?: Array<{ itemType: 'game' | 'asset'; itemId: number }>;
      voucherCode?: string;
      currency?: string;
      paymentMethod?: string;
    };

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Keranjang belanja masih kosong.' });
    }

    const resolvedItems: Array<{
      itemType: 'game' | 'asset';
      itemId: number;
      title: string;
      priceIdr: number;
      creatorEmail: string;
      creatorUserId: number | null;
    }> = [];

    for (const reqItem of items.slice(0, 20)) {
      if (reqItem.itemType === 'game') {
        const gRows = await db.select().from(games).where(eq(games.id, Number(reqItem.itemId))).limit(1);
        if (gRows.length) {
          resolvedItems.push({
            itemType: 'game',
            itemId: gRows[0].id,
            title: gRows[0].title,
            priceIdr: gRows[0].isFree ? 0 : Math.max(0, gRows[0].priceIdr),
            creatorEmail: gRows[0].createdByEmail,
            creatorUserId: null,
          });
        }
      } else if (reqItem.itemType === 'asset') {
        const aRows = await db.select().from(gameAssets).where(eq(gameAssets.id, Number(reqItem.itemId))).limit(1);
        if (aRows.length) {
          resolvedItems.push({
            itemType: 'asset',
            itemId: aRows[0].id,
            title: aRows[0].title,
            priceIdr: aRows[0].isFree ? 0 : Math.max(0, aRows[0].priceIdr),
            creatorEmail: '',
            creatorUserId: aRows[0].creatorUserId,
          });
        }
      }
    }

    if (!resolvedItems.length) {
      return res.status(400).json({ error: 'Item marketplace tidak ditemukan.' });
    }

    const subtotalIdr = resolvedItems.reduce((sum, it) => sum + it.priceIdr, 0);
    const cleanVoucher = String(voucherCode || '').trim().toUpperCase();
    const discountIdr = cleanVoucher === 'GENVAR20' ? Math.round(subtotalIdr * 0.2) : 0;
    const totalIdr = Math.max(0, subtotalIdr - discountIdr);
    const orderCode = `GW-${Date.now().toString(36).toUpperCase()}`;

    const [order] = await db
      .insert(gameOrders)
      .values({
        orderCode,
        userId: req.dbUser.id,
        itemsJson: resolvedItems.map((i) => ({
          itemType: i.itemType,
          itemId: i.itemId,
          title: i.title,
          priceIdr: i.priceIdr,
        })),
        subtotalIdr,
        voucherCode: discountIdr > 0 ? cleanVoucher : '',
        discountIdr,
        totalIdr,
        currency: FX_TO_IDR[String(currency).toUpperCase()] ? String(currency).toUpperCase() : 'IDR',
        paymentMethod: String(paymentMethod),
        status: 'paid_verified',
      })
      .returning();

    for (const item of resolvedItems) {
      const gross = Math.round(
        subtotalIdr > 0 ? (item.priceIdr / subtotalIdr) * totalIdr : 0
      );
      const platformFee = Math.round(gross * 0.15);
      const creatorNet = Math.max(0, gross - platformFee);

      await db.insert(gameTransactions).values({
        orderId: order.id,
        buyerUserId: req.dbUser.id,
        creatorUserId: item.creatorUserId || req.dbUser.id,
        itemType: item.itemType,
        itemTitle: item.title,
        grossIdr: gross,
        platformFeeIdr: platformFee,
        creatorNetIdr: creatorNet,
        status: 'settled',
      });

      if (item.itemType === 'game') {
        await db
          .update(games)
          .set({ downloadsCount: sql`${games.downloadsCount} + 1` })
          .where(eq(games.id, item.itemId));

        const libExist = await db
          .select()
          .from(gameLibrary)
          .where(and(eq(gameLibrary.userId, req.dbUser.id), eq(gameLibrary.gameId, item.itemId)))
          .limit(1);
        if (!libExist.length) {
          await db.insert(gameLibrary).values({
            userId: req.dbUser.id,
            gameId: item.itemId,
            ownershipType: item.priceIdr === 0 ? 'free_claim' : 'purchased',
            isDownloaded: true,
          });
        }
      } else {
        await db
          .update(gameAssets)
          .set({ salesCount: sql`${gameAssets.salesCount} + 1` })
          .where(eq(gameAssets.id, item.itemId));
      }

      if (creatorNet > 0) {
        const targetCreatorId = item.creatorUserId || req.dbUser.id;
        await db
          .insert(gameCreatorRevenues)
          .values({
            userId: targetCreatorId,
            grossSalesIdr: gross,
            platformCommissionIdr: platformFee,
            availableBalanceIdr: creatorNet,
            withdrawnTotalIdr: 0,
          })
          .onConflictDoUpdate({
            target: gameCreatorRevenues.userId,
            set: {
              grossSalesIdr: sql`${gameCreatorRevenues.grossSalesIdr} + ${gross}`,
              platformCommissionIdr: sql`${gameCreatorRevenues.platformCommissionIdr} + ${platformFee}`,
              availableBalanceIdr: sql`${gameCreatorRevenues.availableBalanceIdr} + ${creatorNet}`,
              updatedAt: new Date(),
            },
          });
      }
    }

    res.status(201).json({ order });
  } catch (error) {
    console.error('[GAME_WORLD] checkout error:', error);
    res.status(500).json({ error: 'Gagal memproses transaksi marketplace.' });
  }
});

gameWorldRouter.post('/creator/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { studioName, bio = '', websiteUrl = '', country = 'Indonesia', supportEmail = '', payoutBankInfo = '' } = req.body;
    if (!studioName || !String(studioName).trim()) {
      return res.status(400).json({ error: 'Nama studio kreator wajib diisi.' });
    }

    const [profile] = await db
      .insert(gameCreatorProfiles)
      .values({
        userId: req.dbUser.id,
        studioName: String(studioName).trim(),
        bio: String(bio),
        websiteUrl: String(websiteUrl),
        country: String(country),
        supportEmail: String(supportEmail || req.dbUser.email || ''),
        payoutBankInfo: String(payoutBankInfo),
      })
      .onConflictDoUpdate({
        target: gameCreatorProfiles.userId,
        set: {
          studioName: String(studioName).trim(),
          bio: String(bio),
          websiteUrl: String(websiteUrl),
          country: String(country),
          supportEmail: String(supportEmail || req.dbUser.email || ''),
          payoutBankInfo: String(payoutBankInfo),
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ profile });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan profil kreator.' });
  }
});

gameWorldRouter.post('/creator/payout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const amountIdr = Math.round(Number(req.body?.amountIdr) || 0);
    const destinationInfo = String(req.body?.destinationInfo || '').trim();
    if (amountIdr < 50_000) {
      return res.status(400).json({ error: 'Minimum penarikan dana adalah Rp 50.000.' });
    }
    if (!destinationInfo) {
      return res.status(400).json({ error: 'Informasi rekening atau e-wallet tujuan wajib diisi.' });
    }

    const revRows = await db
      .select()
      .from(gameCreatorRevenues)
      .where(eq(gameCreatorRevenues.userId, req.dbUser.id))
      .limit(1);
    const available = revRows[0]?.availableBalanceIdr || 0;
    if (available < amountIdr) {
      return res.status(400).json({
        error: `Saldo tersedia (Rp ${available.toLocaleString('id-ID')}) tidak mencukupi.`,
      });
    }

    await db
      .update(gameCreatorRevenues)
      .set({
        availableBalanceIdr: sql`${gameCreatorRevenues.availableBalanceIdr} - ${amountIdr}`,
        updatedAt: new Date(),
      })
      .where(eq(gameCreatorRevenues.userId, req.dbUser.id));

    const [payout] = await db
      .insert(gamePayouts)
      .values({
        userId: req.dbUser.id,
        amountIdr,
        destinationInfo,
        status: 'PENDING_REVIEW',
      })
      .returning();

    res.status(201).json({ payout });
  } catch {
    res.status(500).json({ error: 'Gagal mengajukan penarikan dana kreator.' });
  }
});

// ==============================================================================
// 10. GENVAR GAME ADMIN (RBAC Protected + Moderation Audit Log)
// ==============================================================================
gameWorldRouter.patch(
  '/admin/publications/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status || '').toUpperCase();
      const reviewNotes = String(req.body?.reviewNotes || '');
      if (!['PUBLISHED', 'REJECTED', 'SUSPENDED', 'UNDER REVIEW'].includes(status)) {
        return res.status(400).json({ error: 'Status publikasi tidak valid.' });
      }

      const [pub] = await db
        .update(gamePublications)
        .set({
          status,
          reviewNotes,
          reviewedByEmail: req.user?.email || '',
          publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
          updatedAt: new Date(),
        })
        .where(eq(gamePublications.id, id))
        .returning();

      if (!pub) return res.status(404).json({ error: 'Publikasi tidak ditemukan.' });

      await db
        .update(games)
        .set({
          status,
          isPublished: status === 'PUBLISHED',
          updatedAt: new Date(),
        })
        .where(eq(games.id, pub.gameId));

      await recordModerationLog(
        req.user?.email || '',
        `PUBLICATION_${status}`,
        'game_publication',
        String(id),
        reviewNotes || `Status diubah menjadi ${status}`
      );

      res.json({ publication: pub });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui status publikasi.' });
    }
  }
);

gameWorldRouter.post(
  '/admin/categories',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const description = String(req.body?.description || '').trim();
      if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      const slug = sanitizeSlug(name) || `cat-${Date.now().toString(36)}`;
      const [cat] = await db
        .insert(gameCategories)
        .values({ slug, name, description, sortOrder: 100 })
        .onConflictDoNothing({ target: gameCategories.slug })
        .returning();

      await recordModerationLog(req.user?.email || '', 'CREATE_CATEGORY', 'game_category', slug, name);
      res.status(201).json({ category: cat });
    } catch {
      res.status(500).json({ error: 'Gagal menambahkan kategori.' });
    }
  }
);

gameWorldRouter.delete(
  '/admin/categories/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(gameCategories).where(eq(gameCategories.id, id));
      await recordModerationLog(req.user?.email || '', 'DELETE_CATEGORY', 'game_category', String(id), 'Deleted custom category');
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Gagal menghapus kategori.' });
    }
  }
);

gameWorldRouter.patch(
  '/admin/creators/:userId/verify',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const userId = Number(req.params.userId);
      const isVerified = Boolean(req.body?.isVerified);
      const [updated] = await db
        .update(gameCreatorProfiles)
        .set({ isVerified, updatedAt: new Date() })
        .where(eq(gameCreatorProfiles.userId, userId))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Profil kreator tidak ditemukan.' });

      await recordModerationLog(
        req.user?.email || '',
        isVerified ? 'VERIFY_CREATOR' : 'UNVERIFY_CREATOR',
        'game_creator_profile',
        String(userId),
        updated.studioName
      );
      res.json({ creator: updated });
    } catch {
      res.status(500).json({ error: 'Gagal memverifikasi kreator.' });
    }
  }
);

gameWorldRouter.patch(
  '/admin/payouts/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status || '').toUpperCase();
      const adminNote = String(req.body?.adminNote || '');
      if (!['PAID', 'REJECTED', 'PENDING_REVIEW'].includes(status)) {
        return res.status(400).json({ error: 'Status pencairan tidak valid.' });
      }
      const existing = await db.select().from(gamePayouts).where(eq(gamePayouts.id, id)).limit(1);
      if (!existing.length) return res.status(404).json({ error: 'Permintaan pencairan tidak ditemukan.' });
      const prev = existing[0];

      const [updated] = await db
        .update(gamePayouts)
        .set({ status, adminNote, updatedAt: new Date() })
        .where(eq(gamePayouts.id, id))
        .returning();

      if (prev.status === 'PENDING_REVIEW' && status === 'PAID') {
        await db
          .update(gameCreatorRevenues)
          .set({ withdrawnTotalIdr: sql`${gameCreatorRevenues.withdrawnTotalIdr} + ${prev.amountIdr}` })
          .where(eq(gameCreatorRevenues.userId, prev.userId));
      } else if (prev.status === 'PENDING_REVIEW' && status === 'REJECTED') {
        await db
          .update(gameCreatorRevenues)
          .set({ availableBalanceIdr: sql`${gameCreatorRevenues.availableBalanceIdr} + ${prev.amountIdr}` })
          .where(eq(gameCreatorRevenues.userId, prev.userId));
      }

      await recordModerationLog(req.user?.email || '', `PAYOUT_${status}`, 'game_payout', String(id), adminNote);
      res.json({ payout: updated });
    } catch {
      res.status(500).json({ error: 'Gagal memproses pencairan.' });
    }
  }
);

gameWorldRouter.patch(
  '/admin/reports/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status || 'RESOLVED').toUpperCase();
      const resolutionNote = String(req.body?.resolutionNote || '');
      const [updated] = await db
        .update(gameReports)
        .set({ status, resolutionNote, updatedAt: new Date() })
        .where(eq(gameReports.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      await recordModerationLog(req.user?.email || '', `REPORT_${status}`, 'game_report', String(id), resolutionNote);
      res.json({ report: updated });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui laporan.' });
    }
  }
);

gameWorldRouter.patch(
  '/admin/games/:id/feature',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { isFeatured, isTrending, isEditorsChoice, isNewRelease, isPublished } = req.body;
      const existing = await db.select().from(games).where(eq(games.id, id)).limit(1);
      if (!existing.length) return res.status(404).json({ error: 'Game tidak ditemukan.' });
      const prev = existing[0];

      const [updated] = await db
        .update(games)
        .set({
          isFeatured: typeof isFeatured === 'boolean' ? isFeatured : prev.isFeatured,
          isTrending: typeof isTrending === 'boolean' ? isTrending : prev.isTrending,
          isEditorsChoice: typeof isEditorsChoice === 'boolean' ? isEditorsChoice : prev.isEditorsChoice,
          isNewRelease: typeof isNewRelease === 'boolean' ? isNewRelease : prev.isNewRelease,
          isPublished: typeof isPublished === 'boolean' ? isPublished : prev.isPublished,
          updatedAt: new Date(),
        })
        .where(eq(games.id, id))
        .returning();

      await recordModerationLog(
        req.user?.email || '',
        'UPDATE_GAME_FLAGS',
        'game',
        String(id),
        `Featured=${updated.isFeatured}, Trending=${updated.isTrending}`
      );
      res.json({ game: updated });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui status promosi game.' });
    }
  }
);
