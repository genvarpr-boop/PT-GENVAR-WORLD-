import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import QRCode from 'qrcode';
import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  ecommerceProducts,
  genvarAdminSettings,
  genvarBookmarks,
  genvarBrowserHistory,
  genvarCreatorPages,
  genvarDownloadHistory,
  genvarLinkFolders,
  genvarLinks,
  genvarPriceComparisons,
  genvarProductSearches,
  genvarUserPreferences,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  detectCategoryFromUrl,
  ensureUrlWorldBootstrap,
  generateShortCode,
  parseMarketplaceUrl,
  validateUrlWorldTarget,
} from '../lib/url-world-engine.ts';
import {
  URL_WORLD_CATEGORIES,
  URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS,
  URL_WORLD_DEFAULT_SEARCH_ENGINES,
  URL_WORLD_SUPPORTED_COUNTRIES,
  URL_WORLD_SUPPORTED_LANGUAGES,
} from '../lib/url-world-seed.ts';

export const urlWorldRouter = Router();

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
        error: 'Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa detik.',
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

let fxCache: {
  fetchedAt: number;
  base: string;
  date: string;
  rates: Record<string, number>;
  source: string;
  isLive: boolean;
} | null = null;

async function fetchLiveFxRates() {
  const now = Date.now();
  if (fxCache && now - fxCache.fetchedAt < 30 * 60 * 1000) {
    return fxCache;
  }
  const fallbackRates: Record<string, number> = {
    USD: 1,
    IDR: 15850,
    EUR: 0.92,
    GBP: 0.79,
    JPY: 151.5,
    KRW: 1380,
    CNY: 7.24,
    SGD: 1.34,
    MYR: 4.45,
    AUD: 1.53,
    SAR: 3.75,
  };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const resp = await fetch(
      'https://api.frankfurter.app/latest?from=USD&to=IDR,EUR,GBP,JPY,KRW,CNY,SGD,MYR,AUD',
      { signal: ctrl.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        date?: string;
        rates?: Record<string, number>;
      };
      const merged = { ...fallbackRates, ...(data.rates || {}), USD: 1 };
      fxCache = {
        fetchedAt: now,
        base: 'USD',
        date: data.date || new Date().toISOString().slice(0, 10),
        rates: merged,
        source: 'Frankfurter (European Central Bank)',
        isLive: true,
      };
      return fxCache;
    }
  } catch {
    // Use fallback table safely marked isLive: false
  }
  fxCache = {
    fetchedAt: now,
    base: 'USD',
    date: new Date().toISOString().slice(0, 10),
    rates: fallbackRates,
    source: 'Kurs Referensi Fallback',
    isLive: false,
  };
  return fxCache;
}

async function inspectRemoteMetadata(targetUrl: string): Promise<{
  reachable: boolean;
  statusCode: number | null;
  title: string;
  description: string;
  iframeAllowed: boolean;
  frameHeaderReason: string;
}> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const resp = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'GenvarUrlWorldBot/1.0 (+https://genvar.world)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });
    clearTimeout(timer);

    const xfo = (resp.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (resp.headers.get('content-security-policy') || '').toLowerCase();
    let iframeAllowed = true;
    let frameHeaderReason = 'Server tujuan mengizinkan pratinjau embedded atau tidak membatasi frame.';
    if (xfo.includes('deny') || xfo.includes('sameorigin')) {
      iframeAllowed = false;
      frameHeaderReason = `Header X-Frame-Options (${xfo.toUpperCase()}) menolak pratinjau dalam frame internal.`;
    } else if (/frame-ancestors\s+([^;]+)/.test(csp)) {
      const match = csp.match(/frame-ancestors\s+([^;]+)/);
      const val = (match?.[1] || '').trim();
      if (val && !val.includes('*')) {
        iframeAllowed = false;
        frameHeaderReason = `Header Content-Security-Policy (frame-ancestors) membatasi pratinjau internal.`;
      }
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    let title = '';
    let description = '';
    if (contentType.includes('text/html')) {
      const textChunk = (await resp.text()).slice(0, 50000);
      const titleMatch = textChunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch?.[1]) {
        title = titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 160);
      }
      const descMatch =
        textChunk.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        textChunk.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
        textChunk.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
      if (descMatch?.[1]) {
        description = descMatch[1].replace(/\s+/g, ' ').trim().slice(0, 260);
      }
    }

    return {
      reachable: resp.status < 500,
      statusCode: resp.status,
      title,
      description,
      iframeAllowed,
      frameHeaderReason,
    };
  } catch {
    clearTimeout(timer);
    return {
      reachable: false,
      statusCode: null,
      title: '',
      description: '',
      iframeAllowed: false,
      frameHeaderReason: 'Situs tidak merespons dalam batas waktu atau memblokir pemeriksaan otomatis.',
    };
  }
}

// 1. BOOTSTRAP
urlWorldRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureUrlWorldBootstrap();
    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const [
      folders,
      links,
      bookmarks,
      history,
      downloads,
      comparisons,
      searches,
      creatorPages,
      prefRows,
      adminRows,
      fx,
    ] = await Promise.all([
      db
        .select()
        .from(genvarLinkFolders)
        .where(
          userId
            ? or(isNull(genvarLinkFolders.userId), eq(genvarLinkFolders.userId, userId))
            : isNull(genvarLinkFolders.userId)
        )
        .orderBy(genvarLinkFolders.id),
      db
        .select()
        .from(genvarLinks)
        .where(
          userId
            ? or(eq(genvarLinks.isPublic, true), eq(genvarLinks.userId, userId))
            : eq(genvarLinks.isPublic, true)
        )
        .orderBy(desc(genvarLinks.isRecommended), desc(genvarLinks.visitCount), desc(genvarLinks.id))
        .limit(200),
      userId
        ? db
            .select()
            .from(genvarBookmarks)
            .where(eq(genvarBookmarks.userId, userId))
            .orderBy(desc(genvarBookmarks.id))
        : Promise.resolve([]),
      userId
        ? db
            .select()
            .from(genvarBrowserHistory)
            .where(eq(genvarBrowserHistory.userId, userId))
            .orderBy(desc(genvarBrowserHistory.visitedAt))
            .limit(80)
        : Promise.resolve([]),
      db
        .select()
        .from(genvarDownloadHistory)
        .where(
          userId
            ? or(isNull(genvarDownloadHistory.userId), eq(genvarDownloadHistory.userId, userId))
            : isNull(genvarDownloadHistory.userId)
        )
        .orderBy(desc(genvarDownloadHistory.updatedAt))
        .limit(50),
      db
        .select()
        .from(genvarPriceComparisons)
        .where(
          userId
            ? or(isNull(genvarPriceComparisons.userId), eq(genvarPriceComparisons.userId, userId))
            : isNull(genvarPriceComparisons.userId)
        )
        .orderBy(desc(genvarPriceComparisons.updatedAt))
        .limit(30),
      userId
        ? db
            .select()
            .from(genvarProductSearches)
            .where(eq(genvarProductSearches.userId, userId))
            .orderBy(desc(genvarProductSearches.createdAt))
            .limit(20)
        : Promise.resolve([]),
      userId
        ? db
            .select()
            .from(genvarCreatorPages)
            .where(eq(genvarCreatorPages.userId, userId))
            .orderBy(desc(genvarCreatorPages.updatedAt))
        : db
            .select()
            .from(genvarCreatorPages)
            .where(eq(genvarCreatorPages.isPublic, true))
            .orderBy(desc(genvarCreatorPages.viewCount))
            .limit(12),
      userId
        ? db
            .select()
            .from(genvarUserPreferences)
            .where(eq(genvarUserPreferences.userId, userId))
            .limit(1)
        : Promise.resolve([]),
      db
        .select()
        .from(genvarAdminSettings)
        .where(eq(genvarAdminSettings.settingKey, 'default'))
        .limit(1),
      fetchLiveFxRates(),
    ]);

    const adminSettings = adminRows[0] || {
      id: 0,
      settingKey: 'default',
      searchEnginesJson: URL_WORLD_DEFAULT_SEARCH_ENGINES,
      marketplaceConnectorsJson: URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS,
      supportedCountriesJson: URL_WORLD_SUPPORTED_COUNTRIES,
      supportedLanguagesJson: URL_WORLD_SUPPORTED_LANGUAGES,
      announcements: '',
      dangerReportsJson: [],
    };

    res.json({
      categories: URL_WORLD_CATEGORIES,
      folders,
      links,
      bookmarks,
      history,
      downloads,
      comparisons,
      searches,
      creatorPages,
      preference: prefRows[0] || {
        id: 0,
        userId: userId || 0,
        countryCode: 'ID',
        languageCode: 'id',
        currencyCode: 'IDR',
        timezone: 'Asia/Jakarta',
        defaultSearchEngine: 'Google',
        themeMode: 'dark',
        desktopMode: false,
        privacyNoHistory: false,
        homepageTitle: 'GENVAR DISCOVER',
        homepageUrl: 'https://genvar.world',
        updatedAt: new Date().toISOString(),
      },
      adminSettings: isAdmin
        ? adminSettings
        : {
            ...adminSettings,
            dangerReportsJson: [],
          },
      fx,
      isAdmin,
      aiStatus: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      },
    });
  } catch (err) {
    console.error('[URL_WORLD] bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat GENVAR URL WORLD.' });
  }
});

// 2. INSPECT URL (SSRF-safe + Metadata + Frame Header Detection)
urlWorldRouter.post('/inspect', createLimiter(25, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    const check = validateUrlWorldTarget(rawUrl);
    if (!check.valid) {
      return res.status(400).json({ error: check.reason || 'URL tidak valid atau diblokir.' });
    }
    const detectedCategory = detectCategoryFromUrl(check.cleaned);
    const marketplaceInfo = parseMarketplaceUrl(check.cleaned);
    const meta = await inspectRemoteMetadata(check.cleaned);

    res.json({
      url: check.cleaned,
      domain: check.domain,
      protocol: check.protocol,
      safetyStatus: check.safetyStatus,
      safetyNotes: check.safetyNotes,
      detectedCategory,
      marketplaceInfo,
      ...meta,
    });
  } catch (err) {
    console.error('[URL_WORLD] inspect error:', err);
    res.status(500).json({ error: 'Gagal memeriksa URL.' });
  }
});

// 3. REAL QR CODE GENERATOR
urlWorldRouter.post('/qr', createLimiter(30, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rawText = String(req.body?.text || req.body?.url || '').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'Teks atau URL untuk QR Code wajib diisi.' });
    }
    if (rawText.length > 1500) {
      return res.status(400).json({ error: 'Konten QR maksimal 1500 karakter.' });
    }
    if (/^(javascript|vbscript|data|file):/i.test(rawText)) {
      return res.status(400).json({ error: 'Protokol berbahaya tidak diperbolehkan dalam QR Code.' });
    }
    const dataUrl = await QRCode.toDataURL(rawText, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0B1A33',
        light: '#FFFFFF',
      },
    });
    res.json({ dataUrl, text: rawText });
  } catch (err) {
    console.error('[URL_WORLD] QR error:', err);
    res.status(500).json({ error: 'Gagal membuat QR Code.' });
  }
});

// 4. SHORTLINK CREATE & RESOLVE
urlWorldRouter.post('/shortlink', requireAuth, createLimiter(20, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rawUrl = String(req.body?.url || '').trim();
    const title = String(req.body?.title || '').trim();
    const check = validateUrlWorldTarget(rawUrl);
    if (!check.valid) {
      return res.status(400).json({ error: check.reason || 'URL tidak valid.' });
    }

    const category =
      String(req.body?.category || '').trim() || detectCategoryFromUrl(check.cleaned);
    const shortCode = generateShortCode(title || check.domain);
    const initials = (title || check.domain).slice(0, 2).toUpperCase();

    const [created] = await db
      .insert(genvarLinks)
      .values({
        userId: req.dbUser.id,
        folderId: typeof req.body?.folderId === 'number' ? req.body.folderId : null,
        title: title || check.domain,
        url: check.cleaned,
        domain: check.domain,
        category,
        country: String(req.body?.country || 'GLOBAL').slice(0, 16),
        language: String(req.body?.language || 'Indonesia').slice(0, 32),
        description: String(req.body?.description || `Short link menuju ${check.domain}`).slice(0, 400),
        shortCode,
        faviconInitials: initials,
        faviconColor: '#2563EB',
        safetyStatus: check.safetyStatus,
        safetyNotes: check.safetyNotes,
        isReachable: true,
        lastCheckedAt: new Date(),
        isRecommended: false,
        isFavorite: false,
        isPublic: Boolean(req.body?.isPublic ?? true),
      })
      .returning();

    res.status(201).json({ link: created });
  } catch (err) {
    console.error('[URL_WORLD] shortlink error:', err);
    res.status(500).json({ error: 'Gagal membuat short link.' });
  }
});

urlWorldRouter.get('/s/:code', async (req, res) => {
  try {
    await ensureUrlWorldBootstrap();
    const code = String(req.params.code || '').trim();
    const found = await db
      .select()
      .from(genvarLinks)
      .where(eq(genvarLinks.shortCode, code))
      .limit(1);
    if (!found.length) {
      return res.status(404).json({ error: 'Short link tidak ditemukan.' });
    }
    const target = found[0];
    const safety = validateUrlWorldTarget(target.url);
    if (!safety.valid) {
      return res.status(400).json({ error: 'Tujuan short link diblokir oleh kebijakan keamanan.' });
    }
    await db
      .update(genvarLinks)
      .set({ visitCount: sql`${genvarLinks.visitCount} + 1` })
      .where(eq(genvarLinks.id, target.id));

    if (req.query.format === 'json') {
      return res.json({ link: target, redirectUrl: safety.cleaned });
    }
    res.redirect(302, safety.cleaned);
  } catch (err) {
    console.error('[URL_WORLD] shortlink resolve error:', err);
    res.status(500).json({ error: 'Gagal membuka short link.' });
  }
});

// 5. FOLDERS & LINKS CRUD
urlWorldRouter.post('/folders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama folder wajib diisi.' });
    const [folder] = await db
      .insert(genvarLinkFolders)
      .values({
        userId: req.dbUser.id,
        name: name.slice(0, 80),
        description: String(req.body?.description || '').slice(0, 200),
        colorHex: String(req.body?.colorHex || '#2563EB').slice(0, 20),
        isSystem: false,
      })
      .returning();
    res.status(201).json({ folder });
  } catch (err) {
    console.error('[URL_WORLD] folder create error:', err);
    res.status(500).json({ error: 'Gagal membuat folder.' });
  }
});

urlWorldRouter.delete('/folders/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(genvarLinkFolders)
      .where(eq(genvarLinkFolders.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Folder tidak ditemukan.' });
    if (existing[0].isSystem) {
      return res.status(403).json({ error: 'Folder bawaan sistem tidak dapat dihapus.' });
    }
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Tidak memiliki izin menghapus folder ini.' });
    }
    await db.delete(genvarLinkFolders).where(eq(genvarLinkFolders.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] folder delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus folder.' });
  }
});

urlWorldRouter.post('/links', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rawUrl = String(req.body?.url || '').trim();
    const check = validateUrlWorldTarget(rawUrl);
    if (!check.valid) {
      return res.status(400).json({ error: check.reason || 'URL tidak valid.' });
    }

    const title = String(req.body?.title || '').trim() || check.domain;
    const category =
      String(req.body?.category || '').trim() || detectCategoryFromUrl(check.cleaned);
    const shortCode = generateShortCode(title);

    const [created] = await db
      .insert(genvarLinks)
      .values({
        userId: req.dbUser.id,
        folderId: typeof req.body?.folderId === 'number' ? req.body.folderId : null,
        title: title.slice(0, 140),
        url: check.cleaned,
        domain: check.domain,
        category,
        country: String(req.body?.country || 'ID').slice(0, 20),
        language: String(req.body?.language || 'Indonesia').slice(0, 32),
        description: String(req.body?.description || '').slice(0, 500),
        shortCode,
        faviconInitials: title.slice(0, 2).toUpperCase(),
        faviconColor: String(req.body?.faviconColor || '#2563EB').slice(0, 20),
        safetyStatus: check.safetyStatus,
        safetyNotes: check.safetyNotes,
        isReachable: true,
        lastCheckedAt: new Date(),
        isRecommended: false,
        isFavorite: Boolean(req.body?.isFavorite),
        isPublic: Boolean(req.body?.isPublic ?? false),
      })
      .returning();

    await logActivity(
      req.dbUser.uid,
      req.dbUser.email,
      'URL_WORLD_CREATE_LINK',
      'genvar_url_world',
      `Menyimpan tautan ${created.title}`
    );

    res.status(201).json({ link: created });
  } catch (err) {
    console.error('[URL_WORLD] link create error:', err);
    res.status(500).json({ error: 'Gagal menyimpan tautan.' });
  }
});

urlWorldRouter.patch('/links/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db.select().from(genvarLinks).where(eq(genvarLinks.id, id)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Tautan tidak ditemukan.' });
    const target = found[0];
    if (target.userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Hanya pemilik atau admin yang dapat mengedit tautan ini.' });
    }

    let nextUrl = target.url;
    let nextDomain = target.domain;
    let nextSafety = target.safetyStatus;
    let nextNotes = target.safetyNotes;
    if (typeof req.body?.url === 'string' && req.body.url.trim()) {
      const check = validateUrlWorldTarget(req.body.url);
      if (!check.valid) return res.status(400).json({ error: check.reason });
      nextUrl = check.cleaned;
      nextDomain = check.domain;
      nextSafety = check.safetyStatus;
      nextNotes = check.safetyNotes;
    }

    const [updated] = await db
      .update(genvarLinks)
      .set({
        title: typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : target.title,
        url: nextUrl,
        domain: nextDomain,
        safetyStatus: nextSafety,
        safetyNotes: nextNotes,
        category: typeof req.body?.category === 'string' ? req.body.category.trim() : target.category,
        folderId: req.body?.folderId === null || typeof req.body?.folderId === 'number' ? req.body.folderId : target.folderId,
        description: typeof req.body?.description === 'string' ? req.body.description.slice(0, 500) : target.description,
        isFavorite: typeof req.body?.isFavorite === 'boolean' ? req.body.isFavorite : target.isFavorite,
        updatedAt: new Date(),
      })
      .where(eq(genvarLinks.id, id))
      .returning();

    res.json({ link: updated });
  } catch (err) {
    console.error('[URL_WORLD] link update error:', err);
    res.status(500).json({ error: 'Gagal memperbarui tautan.' });
  }
});

urlWorldRouter.delete('/links/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db.select().from(genvarLinks).where(eq(genvarLinks.id, id)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Tautan tidak ditemukan.' });
    if (found[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Tidak memiliki izin menghapus tautan sistem/publik milik lain.' });
    }
    await db.delete(genvarLinks).where(eq(genvarLinks.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] link delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus tautan.' });
  }
});

urlWorldRouter.post('/links/:id/check', createLimiter(20, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const found = await db.select().from(genvarLinks).where(eq(genvarLinks.id, id)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Tautan tidak ditemukan.' });
    const check = validateUrlWorldTarget(found[0].url);
    if (!check.valid) return res.status(400).json({ error: check.reason });

    const meta = await inspectRemoteMetadata(check.cleaned);
    const [updated] = await db
      .update(genvarLinks)
      .set({
        isReachable: meta.reachable,
        lastCheckedAt: new Date(),
        visitCount: sql`${genvarLinks.visitCount} + 1`,
      })
      .where(eq(genvarLinks.id, id))
      .returning();

    res.json({ link: updated, inspection: meta });
  } catch (err) {
    console.error('[URL_WORLD] link check error:', err);
    res.status(500).json({ error: 'Gagal memeriksa status tautan.' });
  }
});

// 6. BOOKMARKS & HOMEPAGE SHORTCUTS
urlWorldRouter.post('/bookmarks', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const check = validateUrlWorldTarget(String(req.body?.url || ''));
    if (!check.valid) return res.status(400).json({ error: check.reason });

    const [bookmark] = await db
      .insert(genvarBookmarks)
      .values({
        userId: req.dbUser.id,
        title: String(req.body?.title || check.domain).trim().slice(0, 140),
        url: check.cleaned,
        category: String(req.body?.category || detectCategoryFromUrl(check.cleaned)),
        folderName: String(req.body?.folderName || 'Bookmark Utama').slice(0, 80),
        isHomepageShortcut: Boolean(req.body?.isHomepageShortcut),
      })
      .returning();

    res.status(201).json({ bookmark });
  } catch (err) {
    console.error('[URL_WORLD] bookmark create error:', err);
    res.status(500).json({ error: 'Gagal menyimpan bookmark.' });
  }
});

urlWorldRouter.patch('/bookmarks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(genvarBookmarks)
      .where(and(eq(genvarBookmarks.id, id), eq(genvarBookmarks.userId, req.dbUser.id)))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Bookmark tidak ditemukan.' });

    const [updated] = await db
      .update(genvarBookmarks)
      .set({
        title: typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : found[0].title,
        folderName: typeof req.body?.folderName === 'string' ? req.body.folderName.trim().slice(0, 80) : found[0].folderName,
        isHomepageShortcut:
          typeof req.body?.isHomepageShortcut === 'boolean'
            ? req.body.isHomepageShortcut
            : found[0].isHomepageShortcut,
      })
      .where(eq(genvarBookmarks.id, id))
      .returning();

    res.json({ bookmark: updated });
  } catch (err) {
    console.error('[URL_WORLD] bookmark patch error:', err);
    res.status(500).json({ error: 'Gagal mengubah bookmark.' });
  }
});

urlWorldRouter.delete('/bookmarks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(genvarBookmarks)
      .where(and(eq(genvarBookmarks.id, id), eq(genvarBookmarks.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] bookmark delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus bookmark.' });
  }
});

// 7. BROWSER HISTORY & PRIVACY CLEAR
urlWorldRouter.post('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const pref = await db
      .select()
      .from(genvarUserPreferences)
      .where(eq(genvarUserPreferences.userId, req.dbUser.id))
      .limit(1);
    if (pref[0]?.privacyNoHistory) {
      return res.json({ skipped: true, reason: 'Mode Privasi aktif — riwayat tidak disimpan.' });
    }

    const rawUrl = String(req.body?.url || '').trim();
    const title = String(req.body?.title || rawUrl || 'Pencarian Web').slice(0, 160);
    const safeUrl = rawUrl.startsWith('genvar://')
      ? rawUrl
      : validateUrlWorldTarget(rawUrl).cleaned || 'https://genvar.world';

    const [entry] = await db
      .insert(genvarBrowserHistory)
      .values({
        userId: req.dbUser.id,
        title,
        url: safeUrl,
        searchQuery: String(req.body?.searchQuery || '').slice(0, 200),
        searchEngine: String(req.body?.searchEngine || 'Google').slice(0, 40),
        visitType: String(req.body?.visitType || 'visit').slice(0, 30),
      })
      .returning();

    res.status(201).json({ entry });
  } catch (err) {
    console.error('[URL_WORLD] history create error:', err);
    res.status(500).json({ error: 'Gagal mencatat riwayat.' });
  }
});

urlWorldRouter.delete('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await db
      .delete(genvarBrowserHistory)
      .where(eq(genvarBrowserHistory.userId, req.dbUser.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] history clear error:', err);
    res.status(500).json({ error: 'Gagal menghapus riwayat penjelajahan.' });
  }
});

// 8. DOWNLOAD CENTER (Legal Resources & User Files Only)
urlWorldRouter.post('/downloads', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const fileName = String(req.body?.fileName || '').trim();
    const rawUrl = String(req.body?.fileUrl || '').trim();
    if (!fileName) return res.status(400).json({ error: 'Nama file wajib diisi.' });

    const check = validateUrlWorldTarget(rawUrl);
    if (!check.valid) return res.status(400).json({ error: check.reason });

    const lowerName = fileName.toLowerCase();
    let safetyWarning = 'Sumber resmi/legal — periksa ulang sebelum mengeksekusi berkas lokal.';
    if (/\.(exe|bat|cmd|scr|msi|vbs)$/i.test(lowerName)) {
      safetyWarning =
        'Peringatan Keamanan: File installer/eksekusi (.exe/.msi). Pastikan hanya dari situs resmi penerbit.';
    }

    const [created] = await db
      .insert(genvarDownloadHistory)
      .values({
        userId: req.dbUser.id,
        fileName: fileName.slice(0, 140),
        fileUrl: check.cleaned,
        sourceDomain: check.domain,
        fileType: String(req.body?.fileType || 'Dokumen').slice(0, 40),
        fileSizeLabel: String(req.body?.fileSizeLabel || '1.0 MB').slice(0, 40),
        progressPct: Number(req.body?.progressPct ?? 0),
        status: String(req.body?.status || 'downloading').slice(0, 30),
        safetyWarning,
        isUserCreated: Boolean(req.body?.isUserCreated),
      })
      .returning();

    res.status(201).json({ download: created });
  } catch (err) {
    console.error('[URL_WORLD] download create error:', err);
    res.status(500).json({ error: 'Gagal menambahkan unduhan.' });
  }
});

urlWorldRouter.patch('/downloads/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(genvarDownloadHistory)
      .where(and(eq(genvarDownloadHistory.id, id), eq(genvarDownloadHistory.userId, req.dbUser.id)))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Item unduhan tidak ditemukan atau milik sistem.' });

    const nextProgress =
      typeof req.body?.progressPct === 'number'
        ? Math.max(0, Math.min(100, Math.round(req.body.progressPct)))
        : found[0].progressPct;
    const nextStatus =
      typeof req.body?.status === 'string'
        ? req.body.status.slice(0, 30)
        : nextProgress >= 100
        ? 'completed'
        : found[0].status;

    const [updated] = await db
      .update(genvarDownloadHistory)
      .set({
        progressPct: nextProgress,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(genvarDownloadHistory.id, id))
      .returning();

    res.json({ download: updated });
  } catch (err) {
    console.error('[URL_WORLD] download patch error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status unduhan.' });
  }
});

urlWorldRouter.delete('/downloads/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(genvarDownloadHistory)
      .where(and(eq(genvarDownloadHistory.id, id), eq(genvarDownloadHistory.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] download delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus riwayat unduhan.' });
  }
});

// 9. SMART SHOPPING — HONEST MARKETPLACE ANALYZER + VERIFIED COMPARISON DB
urlWorldRouter.post('/smart-shopping/analyze', createLimiter(20, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureUrlWorldBootstrap();
    const rawInput = String(req.body?.query || req.body?.url || '').trim();
    if (!rawInput) {
      return res.status(400).json({ error: 'Masukkan nama produk atau tempel URL produk marketplace.' });
    }

    const looksLikeUrl = /^https?:\/\//i.test(rawInput) || /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(rawInput);
    let urlInspection: ReturnType<typeof validateUrlWorldTarget> | null = null;
    let parsedMp: ReturnType<typeof parseMarketplaceUrl> | null = null;
    let remoteMeta: Awaited<ReturnType<typeof inspectRemoteMetadata>> | null = null;
    let searchTerm = rawInput;

    if (looksLikeUrl) {
      urlInspection = validateUrlWorldTarget(rawInput);
      if (!urlInspection.valid) {
        return res.status(400).json({ error: urlInspection.reason });
      }
      parsedMp = parseMarketplaceUrl(urlInspection.cleaned);
      remoteMeta = await inspectRemoteMetadata(urlInspection.cleaned);
      searchTerm =
        remoteMeta.title ||
        parsedMp.productSlugGuess ||
        urlInspection.domain;
    }

    // Search real internal PT GENVAR WORLD E-Commerce catalog
    const tokens = searchTerm
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
      .slice(0, 4);

    const dbProducts = tokens.length
      ? await db
          .select()
          .from(ecommerceProducts)
          .where(
            and(
              eq(ecommerceProducts.isActive, true),
              or(
                ...tokens.map((tk) => ilike(ecommerceProducts.title, `%${tk}%`)),
                ...tokens.map((tk) => ilike(ecommerceProducts.category, `%${tk}%`))
              )
            )
          )
          .limit(8)
      : [];

    const fx = await fetchLiveFxRates();
    const idrRate = fx.rates.IDR || 15850;

    const genvarOffers = dbProducts.map((p) => {
      const priceUsd = Number((p.priceIdr / idrRate).toFixed(2));
      return {
        id: `gv-prod-${p.id}`,
        marketplace: 'PT GENVAR E-Commerce (Resmi)',
        storeName: 'GENVAR Official Store',
        countryOrigin: 'ID',
        originalPriceUsd: priceUsd,
        discountPriceUsd: priceUsd,
        voucherDiscountUsd: 0,
        shippingUsd: 0,
        totalPriceUsd: priceUsd,
        rating: 4.9,
        reviewsCount: p.stockCount,
        shippingDays: 2,
        productUrl: 'https://genvar.world/ecommerce',
        matchType: 'similar' as const,
        verificationSource: 'genvar_ecosystem_db' as const,
        updatedAt: new Date().toISOString(),
        title: p.title,
        priceIdr: p.priceIdr,
      };
    });

    const adminRows = await db
      .select()
      .from(genvarAdminSettings)
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .limit(1);

    const connectors =
      (adminRows[0]?.marketplaceConnectorsJson as Array<{
        id: string;
        name: string;
        country: string;
        searchTemplate: string;
        apiStatus: string;
        note: string;
      }>) || URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS;

    const encodedQuery = encodeURIComponent(searchTerm.slice(0, 120));
    const directSearchLinks = connectors.map((c) => ({
      ...c,
      searchUrl: c.searchTemplate.replace('{query}', encodedQuery),
    }));

    if (req.dbUser) {
      await db.insert(genvarProductSearches).values({
        userId: req.dbUser.id,
        searchMode: looksLikeUrl ? 'url' : 'keyword',
        queryText: rawInput.slice(0, 240),
        sourceUrl: urlInspection?.cleaned || '',
        detectedProduct: searchTerm.slice(0, 180),
        detectedCategory: parsedMp?.marketplace || 'Belanja Global',
        keywordsJson: tokens,
        aiSummary:
          'Harga marketplace eksternal belum ditarik otomatis karena API partner marketplace belum terhubung. Gunakan tautan resmi marketplace atau tambahkan penawaran terverifikasi manual.',
      });
    }

    res.json({
      detectedProduct: searchTerm,
      sourceUrl: urlInspection?.cleaned || '',
      safetyStatus: urlInspection?.safetyStatus || 'safe',
      detectedMarketplace: parsedMp?.marketplace || '',
      countryOrigin: parsedMp?.countryOrigin || 'GLOBAL',
      honestyNotice:
        'Transparansi Data: Koneksi live API marketplace pihak ketiga (Shopee, Tokopedia, Lazada, Amazon, AliExpress, eBay, Walmart, TikTok Shop, Blibli) berstatus BELUM TERHUBUNG. Sistem tidak memalsukan harga atau menembus proteksi login/anti-bot. Anda dapat membandingkan katalog resmi PT GENVAR E-Commerce, membuka pencarian resmi marketplace, dan mencatat penawaran terverifikasi.',
      genvarOffers,
      connectors: directSearchLinks,
      fx,
    });
  } catch (err) {
    console.error('[URL_WORLD] smart-shopping analyze error:', err);
    res.status(500).json({ error: 'Gagal menganalisis produk Smart Shopping.' });
  }
});

urlWorldRouter.post('/smart-shopping/compare', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const productName = String(req.body?.productName || '').trim();
    if (!productName) return res.status(400).json({ error: 'Nama produk wajib diisi.' });

    const sourceUrlRaw = String(req.body?.sourceUrl || '').trim();
    let cleanSourceUrl = '';
    if (sourceUrlRaw) {
      const check = validateUrlWorldTarget(sourceUrlRaw);
      if (!check.valid) return res.status(400).json({ error: check.reason });
      cleanSourceUrl = check.cleaned;
    }

    const offersInput: Array<Record<string, unknown>> = Array.isArray(req.body?.offers)
      ? req.body.offers
      : [];
    const sanitizedOffers = offersInput.slice(0, 25).map((o: Record<string, unknown>, idx: number) => {
      const offerUrlCheck = validateUrlWorldTarget(String(o.productUrl || ''), { allowEmpty: true });
      const orig = Math.max(0, Number(o.originalPriceUsd) || 0);
      const disc = Math.max(0, Number(o.discountPriceUsd) || orig);
      const voucher = Math.max(0, Number(o.voucherDiscountUsd) || 0);
      const shipping = Math.max(0, Number(o.shippingUsd) || 0);
      const total = Math.max(0, Number((disc - voucher + shipping).toFixed(2)));
      return {
        id: String(o.id || `offer-${Date.now()}-${idx}`),
        marketplace: String(o.marketplace || 'Marketplace').slice(0, 60),
        storeName: String(o.storeName || 'Toko Terverifikasi').slice(0, 80),
        countryOrigin: String(o.countryOrigin || 'ID').slice(0, 20),
        originalPriceUsd: orig,
        discountPriceUsd: disc,
        voucherDiscountUsd: voucher,
        shippingUsd: shipping,
        totalPriceUsd: total,
        rating: Math.min(5, Math.max(0, Number(o.rating) || 0)),
        reviewsCount: Math.max(0, Math.round(Number(o.reviewsCount) || 0)),
        shippingDays: Math.max(1, Math.round(Number(o.shippingDays) || 3)),
        productUrl: offerUrlCheck.valid ? offerUrlCheck.cleaned : '',
        matchType: o.matchType === 'similar' ? 'similar' : 'identical',
        verificationSource:
          o.verificationSource === 'genvar_ecosystem_db'
            ? 'genvar_ecosystem_db'
            : 'user_verified_manual',
        updatedAt: new Date().toISOString(),
      };
    });

    const [created] = await db
      .insert(genvarPriceComparisons)
      .values({
        userId: req.dbUser.id,
        sourceUrl: cleanSourceUrl,
        productName: productName.slice(0, 180),
        productImageUrl: String(req.body?.productImageUrl || '').slice(0, 500),
        variation: String(req.body?.variation || '').slice(0, 100),
        detectedMarketplace: String(req.body?.detectedMarketplace || '').slice(0, 60),
        offersJson: sanitizedOffers,
        verificationStatus: sanitizedOffers.some(
          (x: { verificationSource?: string }) => x.verificationSource === 'genvar_ecosystem_db'
        )
          ? 'mixed_verified_manual'
          : 'user_verified_manual',
        currency: String(req.body?.currency || 'IDR').slice(0, 10),
        notes: String(req.body?.notes || '').slice(0, 400),
      })
      .returning();

    res.status(201).json({ comparison: created });
  } catch (err) {
    console.error('[URL_WORLD] smart-shopping compare error:', err);
    res.status(500).json({ error: 'Gagal menyimpan perbandingan produk.' });
  }
});

urlWorldRouter.post('/smart-shopping/:id/offers', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(genvarPriceComparisons)
      .where(and(eq(genvarPriceComparisons.id, id), eq(genvarPriceComparisons.userId, req.dbUser.id)))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Daftar perbandingan tidak ditemukan.' });

    const offerUrlCheck = validateUrlWorldTarget(String(req.body?.productUrl || ''), { allowEmpty: true });
    if (!offerUrlCheck.valid) return res.status(400).json({ error: offerUrlCheck.reason });

    const orig = Math.max(0, Number(req.body?.originalPriceUsd) || 0);
    const disc = Math.max(0, Number(req.body?.discountPriceUsd) || orig);
    const voucher = Math.max(0, Number(req.body?.voucherDiscountUsd) || 0);
    const shipping = Math.max(0, Number(req.body?.shippingUsd) || 0);
    const total = Math.max(0, Number((disc - voucher + shipping).toFixed(2)));

    const newOffer = {
      id: `offer-${Date.now()}`,
      marketplace: String(req.body?.marketplace || 'Shopee').slice(0, 60),
      storeName: String(req.body?.storeName || 'Toko').slice(0, 80),
      countryOrigin: String(req.body?.countryOrigin || 'ID').slice(0, 20),
      originalPriceUsd: orig,
      discountPriceUsd: disc,
      voucherDiscountUsd: voucher,
      shippingUsd: shipping,
      totalPriceUsd: total,
      rating: Math.min(5, Math.max(0, Number(req.body?.rating) || 4.8)),
      reviewsCount: Math.max(0, Math.round(Number(req.body?.reviewsCount) || 0)),
      shippingDays: Math.max(1, Math.round(Number(req.body?.shippingDays) || 3)),
      productUrl: offerUrlCheck.cleaned,
      matchType: req.body?.matchType === 'similar' ? 'similar' : 'identical',
      verificationSource: 'user_verified_manual',
      updatedAt: new Date().toISOString(),
    };

    const nextOffers = [...(found[0].offersJson || []), newOffer];
    const [updated] = await db
      .update(genvarPriceComparisons)
      .set({ offersJson: nextOffers, updatedAt: new Date() })
      .where(eq(genvarPriceComparisons.id, id))
      .returning();

    res.json({ comparison: updated });
  } catch (err) {
    console.error('[URL_WORLD] add offer error:', err);
    res.status(500).json({ error: 'Gagal menambahkan penawaran toko.' });
  }
});

urlWorldRouter.delete('/smart-shopping/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(genvarPriceComparisons)
      .where(and(eq(genvarPriceComparisons.id, id), eq(genvarPriceComparisons.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] comparison delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus perbandingan harga.' });
  }
});

// 10. IMAGE SEARCH / CARI DARI SCREENSHOT (Multimodal Gemini Vision)
urlWorldRouter.post('/image-search', requireAuth, createLimiter(10, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Layanan GENVAR AI Vision belum dikonfigurasi pada Secrets server (GEMINI_API_KEY). Anda tetap dapat mencari produk secara manual via Smart Shopping.',
      });
    }

    const imageDataUrl = String(req.body?.imageDataUrl || '').trim();
    const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Format gambar tidak valid. Gunakan PNG, JPEG, atau WEBP.' });
    }
    if (match[2].length > 5_500_000) {
      return res.status(400).json({ error: 'Ukuran gambar melebihi batas 4 MB. Potong/crop gambar terlebih dahulu.' });
    }

    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const base64Data = match[2];
    const hint = String(req.body?.hint || '').trim().slice(0, 200);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `Identifikasi produk, objek, merek, model, kategori belanja, dan kata kunci pencarian marketplace dari gambar/screenshot ini.${
                hint ? ` Catatan pengguna: ${hint}` : ''
              }
Jawab HANYA dalam JSON valid tanpa markdown dengan struktur:
{
  "productName": "nama produk ringkas dan spesifik",
  "brand": "merek jika terlihat atau Tidak Terdeteksi",
  "category": "kategori produk",
  "keywords": ["kata kunci 1", "kata kunci 2", "kata kunci 3"],
  "summary": "penjelasan singkat 1-2 kalimat dalam Bahasa Indonesia tentang produk/objek yang terlihat dan saran kecocokan pencarian (jangan mengarang harga jika tidak terlihat jelas di gambar)."
}`,
            },
          ],
        },
      ],
    });

    const rawText = (response.text || '').trim();
    let parsed: {
      productName?: string;
      brand?: string;
      category?: string;
      keywords?: string[];
      summary?: string;
    } = {};
    try {
      const jsonOnly = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(jsonOnly);
    } catch {
      parsed = {
        productName: hint || 'Produk Terdeteksi dari Screenshot',
        brand: 'Periksa visual',
        category: 'Belanja Global',
        keywords: hint ? hint.split(/\s+/).slice(0, 4) : ['produk'],
        summary: rawText.slice(0, 320) || 'Produk berhasil dianalisis oleh GENVAR AI Vision.',
      };
    }

    const detectedProduct = String(parsed.productName || 'Produk Screenshot').slice(0, 160);
    const keywords = Array.isArray(parsed.keywords)
      ? parsed.keywords.map((k) => String(k)).slice(0, 6)
      : [detectedProduct];

    await db.insert(genvarProductSearches).values({
      userId: req.dbUser.id,
      searchMode: 'screenshot',
      queryText: hint || detectedProduct,
      sourceUrl: '',
      detectedProduct,
      detectedCategory: String(parsed.category || 'Belanja'),
      keywordsJson: keywords,
      aiSummary: String(parsed.summary || ''),
    });

    const encoded = encodeURIComponent(detectedProduct);
    const marketplaceLinks = URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS.map((m) => ({
      ...m,
      searchUrl: m.searchTemplate.replace('{query}', encoded),
    }));

    const firstToken = detectedProduct.split(/\s+/)[0] || '';
    const genvarMatches =
      firstToken.length >= 2
        ? await db
            .select()
            .from(ecommerceProducts)
            .where(and(eq(ecommerceProducts.isActive, true), ilike(ecommerceProducts.title, `%${firstToken}%`)))
            .limit(5)
        : [];

    res.json({
      productName: detectedProduct,
      brand: parsed.brand || 'Tidak Terdeteksi',
      category: parsed.category || 'Umum',
      keywords,
      summary: parsed.summary || '',
      marketplaceLinks,
      genvarMatches,
    });
  } catch (err) {
    console.error('[URL_WORLD] image-search error:', err);
    const msg = err instanceof Error ? err.message : 'Gagal menganalisis gambar.';
    res.status(500).json({ error: msg });
  }
});

// 11. GENVAR AI LINK ASSISTANT (Grounded Gemini Assistance)
urlWorldRouter.post('/ai-assistant', requireAuth, createLimiter(15, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GENVAR AI Link Assistant belum dikonfigurasi pada Secrets server (GEMINI_API_KEY). Fitur browser, link center, QR, dan pencatat harga manual tetap berjalan normal.',
      });
    }

    const action = String(req.body?.action || 'general').trim();
    const prompt = String(req.body?.prompt || '').trim();
    const activeUrl = String(req.body?.url || '').trim();
    const targetLang = String(req.body?.targetLanguage || 'Indonesia').trim();

    if (!prompt && !activeUrl) {
      return res.status(400).json({ error: 'Masukkan pertanyaan atau URL untuk dianalisis GENVAR AI.' });
    }

    let fetchedContext = '';
    if (activeUrl) {
      const check = validateUrlWorldTarget(activeUrl);
      if (!check.valid) {
        return res.status(400).json({ error: check.reason });
      }
      const meta = await inspectRemoteMetadata(check.cleaned);
      fetchedContext = `\nKonteks URL terverifikasi:\n- URL: ${check.cleaned}\n- Domain: ${check.domain}\n- Status Keamanan Heuristik: ${check.safetyStatus} (${check.safetyNotes})\n- Judul Halaman Terbaca: ${meta.title || 'Tidak terbaca'}\n- Deskripsi Halaman: ${meta.description || 'Tidak terbaca'}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Tugas pengguna (${action}): ${prompt || 'Analisis tautan aktif di bawah.'}\nBahasa target: ${targetLang}${fetchedContext}`,
      config: {
        systemInstruction:
          'Anda adalah GENVAR AI LINK ASSISTANT di dalam ekosistem PT GENVAR WORLD (GENVAR URL WORLD). Berikan bantuan yang akurat, jujur, terstruktur, dan aman dalam Bahasa Indonesia (kecuali pengguna meminta terjemahan ke bahasa lain). DILARANG mengarang harga marketplace real-time atau mengklaim isi halaman yang tidak tersedia pada konteks.',
      },
    });

    res.json({ reply: response.text || '' });
  } catch (err) {
    console.error('[URL_WORLD] ai-assistant error:', err);
    const msg = err instanceof Error ? err.message : 'Gagal menjalankan GENVAR AI Link Assistant.';
    res.status(500).json({ error: msg });
  }
});

// 12. CREATOR LINK PAGES (Link-in-Bio)
urlWorldRouter.post('/creator-pages', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body?.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul halaman kreator wajib diisi.' });

    const rawSlug = String(req.body?.slug || title)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const slug = rawSlug || `creator-${Date.now()}`;

    const linksInput = Array.isArray(req.body?.linksJson) ? req.body.linksJson : [];
    const safeLinks: Array<{ title: string; url: string; iconLabel?: string }> = [];
    for (const item of linksInput.slice(0, 20)) {
      const check = validateUrlWorldTarget(String(item?.url || ''));
      if (check.valid) {
        safeLinks.push({
          title: String(item?.title || check.domain).slice(0, 100),
          url: check.cleaned,
          iconLabel: String(item?.iconLabel || 'LINK').slice(0, 12),
        });
      }
    }

    const avatarUrl = String(req.body?.avatarUrl || '').trim();
    const safeAvatar =
      avatarUrl && /^https?:\/\//i.test(avatarUrl)
        ? avatarUrl
        : avatarUrl.startsWith('data:image/')
        ? avatarUrl.slice(0, 1_200_000)
        : '';

    const [created] = await db
      .insert(genvarCreatorPages)
      .values({
        userId: req.dbUser.id,
        slug,
        title: title.slice(0, 120),
        description: String(req.body?.description || '').slice(0, 360),
        avatarUrl: safeAvatar,
        themeColor: String(req.body?.themeColor || '#2563EB').slice(0, 20),
        linksJson: safeLinks,
        isPublic: Boolean(req.body?.isPublic ?? true),
      })
      .returning();

    res.status(201).json({ creatorPage: created });
  } catch (err) {
    console.error('[URL_WORLD] creator-page create error:', err);
    res.status(500).json({ error: 'Gagal membuat halaman Creator Link (pastikan slug belum dipakai).' });
  }
});

urlWorldRouter.patch('/creator-pages/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(genvarCreatorPages)
      .where(and(eq(genvarCreatorPages.id, id), eq(genvarCreatorPages.userId, req.dbUser.id)))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Halaman Creator Link tidak ditemukan.' });

    let nextLinks = found[0].linksJson;
    if (Array.isArray(req.body?.linksJson)) {
      nextLinks = [];
      for (const item of req.body.linksJson.slice(0, 20)) {
        const check = validateUrlWorldTarget(String(item?.url || ''));
        if (check.valid) {
          nextLinks.push({
            title: String(item?.title || check.domain).slice(0, 100),
            url: check.cleaned,
            iconLabel: String(item?.iconLabel || 'LINK').slice(0, 12),
          });
        }
      }
    }

    const [updated] = await db
      .update(genvarCreatorPages)
      .set({
        title: typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : found[0].title,
        description:
          typeof req.body?.description === 'string'
            ? req.body.description.slice(0, 360)
            : found[0].description,
        themeColor:
          typeof req.body?.themeColor === 'string'
            ? req.body.themeColor.slice(0, 20)
            : found[0].themeColor,
        linksJson: nextLinks,
        isPublic: typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : found[0].isPublic,
        updatedAt: new Date(),
      })
      .where(eq(genvarCreatorPages.id, id))
      .returning();

    res.json({ creatorPage: updated });
  } catch (err) {
    console.error('[URL_WORLD] creator-page update error:', err);
    res.status(500).json({ error: 'Gagal memperbarui halaman Creator Link.' });
  }
});

urlWorldRouter.delete('/creator-pages/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(genvarCreatorPages)
      .where(and(eq(genvarCreatorPages.id, id), eq(genvarCreatorPages.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] creator-page delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus halaman Creator Link.' });
  }
});

urlWorldRouter.get('/creator-pages/public/:slug', async (req, res) => {
  try {
    await ensureUrlWorldBootstrap();
    const slug = String(req.params.slug || '').trim();
    const found = await db
      .select()
      .from(genvarCreatorPages)
      .where(and(eq(genvarCreatorPages.slug, slug), eq(genvarCreatorPages.isPublic, true)))
      .limit(1);
    if (!found.length) {
      return res.status(404).json({ error: 'Halaman Creator Link tidak ditemukan atau bersifat privat.' });
    }
    const [updated] = await db
      .update(genvarCreatorPages)
      .set({ viewCount: sql`${genvarCreatorPages.viewCount} + 1` })
      .where(eq(genvarCreatorPages.id, found[0].id))
      .returning();

    res.json({ creatorPage: updated });
  } catch (err) {
    console.error('[URL_WORLD] creator-page public view error:', err);
    res.status(500).json({ error: 'Gagal memuat halaman kreator.' });
  }
});

// 13. USER PREFERENCES & FX RATES
urlWorldRouter.put('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const homepageUrlCheck = validateUrlWorldTarget(
      String(req.body?.homepageUrl || 'https://genvar.world')
    );
    if (!homepageUrlCheck.valid) {
      return res.status(400).json({ error: homepageUrlCheck.reason });
    }

    const existing = await db
      .select()
      .from(genvarUserPreferences)
      .where(eq(genvarUserPreferences.userId, req.dbUser.id))
      .limit(1);

    const payload = {
      countryCode: String(req.body?.countryCode || 'ID').slice(0, 12),
      languageCode: String(req.body?.languageCode || 'id').slice(0, 12),
      currencyCode: String(req.body?.currencyCode || 'IDR').slice(0, 12),
      timezone: String(req.body?.timezone || 'Asia/Jakarta').slice(0, 64),
      defaultSearchEngine: String(req.body?.defaultSearchEngine || 'Google').slice(0, 40),
      themeMode: req.body?.themeMode === 'light' ? 'light' : 'dark',
      desktopMode: Boolean(req.body?.desktopMode),
      privacyNoHistory: Boolean(req.body?.privacyNoHistory),
      homepageTitle: String(req.body?.homepageTitle || 'GENVAR DISCOVER').slice(0, 80),
      homepageUrl: homepageUrlCheck.cleaned,
      updatedAt: new Date(),
    };

    const [saved] = existing.length
      ? await db
          .update(genvarUserPreferences)
          .set(payload)
          .where(eq(genvarUserPreferences.userId, req.dbUser.id))
          .returning()
      : await db
          .insert(genvarUserPreferences)
          .values({ userId: req.dbUser.id, ...payload })
          .returning();

    res.json({ preference: saved });
  } catch (err) {
    console.error('[URL_WORLD] preferences update error:', err);
    res.status(500).json({ error: 'Gagal menyimpan preferensi pengguna.' });
  }
});

urlWorldRouter.get('/fx-rates', async (_req, res) => {
  const fx = await fetchLiveFxRates();
  res.json({ fx });
});

// 14. SAFETY REPORTS & ADMIN CENTER
urlWorldRouter.post('/reports', requireAuth, createLimiter(10, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rawUrl = String(req.body?.url || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!rawUrl || !reason) {
      return res.status(400).json({ error: 'URL dan alasan laporan wajib diisi.' });
    }

    const adminRows = await db
      .select()
      .from(genvarAdminSettings)
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .limit(1);
    const current = adminRows[0];
    const nextReports = [
      {
        id: `rep-${Date.now()}`,
        url: rawUrl.slice(0, 300),
        reason: reason.slice(0, 300),
        reporterEmail: req.dbUser.email,
        status: 'open',
        createdAt: new Date().toISOString(),
      },
      ...((current?.dangerReportsJson as Array<Record<string, unknown>>) || []),
    ].slice(0, 100);

    await db
      .update(genvarAdminSettings)
      .set({ dangerReportsJson: nextReports, updatedAt: new Date() })
      .where(eq(genvarAdminSettings.settingKey, 'default'));

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('[URL_WORLD] report error:', err);
    res.status(500).json({ error: 'Gagal mengirim laporan tautan.' });
  }
});

urlWorldRouter.post('/admin/recommended-site', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const check = validateUrlWorldTarget(String(req.body?.url || ''));
    if (!check.valid) return res.status(400).json({ error: check.reason });

    const title = String(req.body?.title || check.domain).trim().slice(0, 140);
    const category = String(req.body?.category || detectCategoryFromUrl(check.cleaned));
    const [created] = await db
      .insert(genvarLinks)
      .values({
        userId: req.dbUser?.id || null,
        folderId: null,
        title,
        url: check.cleaned,
        domain: check.domain,
        category,
        country: String(req.body?.country || 'GLOBAL').slice(0, 20),
        language: String(req.body?.language || 'Indonesia').slice(0, 32),
        description: String(req.body?.description || '').slice(0, 500),
        shortCode: generateShortCode(title),
        faviconInitials: title.slice(0, 2).toUpperCase(),
        faviconColor: '#10B981',
        safetyStatus: check.safetyStatus,
        safetyNotes: check.safetyNotes,
        isReachable: true,
        lastCheckedAt: new Date(),
        isRecommended: true,
        isFavorite: false,
        isPublic: true,
      })
      .returning();

    res.status(201).json({ link: created });
  } catch (err) {
    console.error('[URL_WORLD] admin recommended-site error:', err);
    res.status(500).json({ error: 'Gagal menambah situs rekomendasi resmi.' });
  }
});

urlWorldRouter.patch('/admin/settings', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const existing = await db
      .select()
      .from(genvarAdminSettings)
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .limit(1);
    const current = existing[0];
    const [updated] = await db
      .update(genvarAdminSettings)
      .set({
        announcements:
          typeof req.body?.announcements === 'string'
            ? req.body.announcements.slice(0, 500)
            : current?.announcements || '',
        searchEnginesJson: Array.isArray(req.body?.searchEnginesJson)
          ? req.body.searchEnginesJson
          : current?.searchEnginesJson || URL_WORLD_DEFAULT_SEARCH_ENGINES,
        marketplaceConnectorsJson: Array.isArray(req.body?.marketplaceConnectorsJson)
          ? req.body.marketplaceConnectorsJson
          : current?.marketplaceConnectorsJson || URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS,
        updatedByEmail: req.dbUser?.email || 'admin@genvar.world',
        updatedAt: new Date(),
      })
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .returning();

    if (req.dbUser) {
      await logActivity(
        req.dbUser.uid,
        req.dbUser.email,
        'URL_WORLD_ADMIN_SETTINGS',
        'genvar_url_world',
        'Memperbarui pengaturan GENVAR URL WORLD'
      );
    }

    res.json({ adminSettings: updated });
  } catch (err) {
    console.error('[URL_WORLD] admin settings error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan admin URL World.' });
  }
});

urlWorldRouter.patch('/admin/reports/:reportId', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const reportId = String(req.params.reportId || '');
    const status = String(req.body?.status || 'resolved');
    const existing = await db
      .select()
      .from(genvarAdminSettings)
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .limit(1);
    const list = ((existing[0]?.dangerReportsJson as Array<Record<string, unknown>>) || []).map(
      (r) => (r.id === reportId ? { ...r, status } : r)
    );
    const [updated] = await db
      .update(genvarAdminSettings)
      .set({ dangerReportsJson: list, updatedAt: new Date() })
      .where(eq(genvarAdminSettings.settingKey, 'default'))
      .returning();

    res.json({ adminSettings: updated });
  } catch (err) {
    console.error('[URL_WORLD] admin report patch error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status laporan.' });
  }
});
