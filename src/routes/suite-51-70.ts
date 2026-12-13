import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  megaModuleRecords,
  suiteActivityLogs,
  suiteBrowserState,
  suiteModuleItems,
  suiteModuleSettings,
  suiteUserFavorites,
} from '../db/schema.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
} from '../middleware/auth.ts';
import {
  SUITE_51_70_CATALOG,
  SUITE_51_70_MAP,
  isSuite51ModuleId,
} from '../lib/suite-51-70-catalog.ts';
import {
  ensureSuite51Bootstrap,
  logSuiteActivity,
  validatePublicWebsiteUrl,
  validateSuiteMediaOrDocUrl,
} from '../lib/suite-51-70-engine.ts';

export const suite51Router = Router();

const rateBuckets = new Map<string, number[]>();
function createLimiter(maxReq: number, windowMs: number) {
  return (req: AuthRequest, res: import('express').Response, next: import('express').NextFunction) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar.',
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

// 1. BOOTSTRAP FOR MODULES 51-70
suite51Router.get('/bootstrap', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    const [countsRaw, settingsRows] = await Promise.all([
      db
        .select({
          moduleSlug: suiteModuleItems.moduleSlug,
          count: sql<number>`count(*)::int`,
        })
        .from(suiteModuleItems)
        .groupBy(suiteModuleItems.moduleSlug),
      db.select().from(suiteModuleSettings),
    ]);
    const itemCounts: Record<string, number> = {};
    for (const row of countsRaw) itemCounts[row.moduleSlug] = row.count;

    res.json({
      catalog: SUITE_51_70_CATALOG,
      itemCounts,
      settings: settingsRows,
      aiStatus: {
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      },
    });
  } catch (err) {
    console.error('[SUITE51] bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat konfigurasi Modul 51–70.' });
  }
});

// 2. LOAD MODULE WORKSPACE DATA (Items + Favorites + Settings + Activity Logs + Browser State)
suite51Router.get('/module/:slug', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    const slug = String(req.params.slug || '');
    if (!isSuite51ModuleId(slug)) {
      return res.status(404).json({ error: 'Modul tidak ditemukan dalam katalog 51–70.' });
    }
    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const visibilityClause = isAdmin
      ? eq(suiteModuleItems.moduleSlug, slug)
      : userId
      ? and(
          eq(suiteModuleItems.moduleSlug, slug),
          or(eq(suiteModuleItems.isPrivate, false), eq(suiteModuleItems.ownerUserId, userId))
        )
      : and(eq(suiteModuleItems.moduleSlug, slug), eq(suiteModuleItems.isPrivate, false));

    const [items, settingsRows, favRows, logs, browserRows] = await Promise.all([
      db
        .select()
        .from(suiteModuleItems)
        .where(visibilityClause)
        .orderBy(desc(suiteModuleItems.isPinned), desc(suiteModuleItems.updatedAt)),
      db.select().from(suiteModuleSettings).where(eq(suiteModuleSettings.moduleSlug, slug)).limit(1),
      userId
        ? db
            .select()
            .from(suiteUserFavorites)
            .where(and(eq(suiteUserFavorites.userId, userId), eq(suiteUserFavorites.moduleSlug, slug)))
        : Promise.resolve([]),
      db
        .select()
        .from(suiteActivityLogs)
        .where(
          userId
            ? and(
                eq(suiteActivityLogs.moduleSlug, slug),
                or(isNull(suiteActivityLogs.userId), eq(suiteActivityLogs.userId, userId))
              )
            : and(eq(suiteActivityLogs.moduleSlug, slug), isNull(suiteActivityLogs.userId))
        )
        .orderBy(desc(suiteActivityLogs.createdAt))
        .limit(40),
      slug === 'genvar_google_world' && userId
        ? db
            .select()
            .from(suiteBrowserState)
            .where(eq(suiteBrowserState.userId, userId))
            .orderBy(desc(suiteBrowserState.createdAt))
            .limit(60)
        : Promise.resolve([]),
    ]);

    res.json({
      module: SUITE_51_70_MAP[slug],
      items,
      favoriteItemIds: favRows.map((f) => f.itemId),
      settings: settingsRows[0] || null,
      activityLogs: logs,
      browserState: browserRows,
      aiStatus: {
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      },
    });
  } catch (err) {
    console.error('[SUITE51] load module error:', err);
    res.status(500).json({ error: 'Gagal memuat data modul.' });
  }
});

// 3. CREATE ITEM (Authenticated Users)
suite51Router.post('/items', requireAuth, createLimiter(60, 60_000), async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Harap login terlebih dahulu.' });
    const body = req.body || {};
    const moduleSlug = String(body.moduleSlug || '').trim();
    if (!isSuite51ModuleId(moduleSlug)) {
      return res.status(400).json({ error: 'Slug modul tidak valid.' });
    }
    const title = String(body.title || '').trim();
    if (title.length < 2 || title.length > 220) {
      return res.status(400).json({ error: 'Judul wajib diisi (2–220 karakter).' });
    }

    const mediaCheck = validateSuiteMediaOrDocUrl(body.mediaUrl || '', 'image');
    if (!mediaCheck.valid) return res.status(400).json({ error: mediaCheck.reason });

    const docCheck = validateSuiteMediaOrDocUrl(body.documentUrl || '', 'document');
    if (!docCheck.valid) return res.status(400).json({ error: docCheck.reason });

    const srcCheck = validateSuiteMediaOrDocUrl(body.sourceUrl || '', 'link');
    if (!srcCheck.valid) return res.status(400).json({ error: srcCheck.reason });

    const [created] = await db
      .insert(suiteModuleItems)
      .values({
        moduleSlug,
        category: String(body.category || 'Umum').trim().slice(0, 80),
        itemKind: String(body.itemKind || 'entry').trim().slice(0, 50),
        title,
        subtitle: String(body.subtitle || '').trim().slice(0, 240),
        summary: String(body.summary || '').trim().slice(0, 1200),
        body: String(body.body || '').trim().slice(0, 12000),
        countryCode: String(body.countryCode || 'ID').trim().slice(0, 10),
        region: String(body.region || 'Indonesia').trim().slice(0, 100),
        periodLabel: String(body.periodLabel || '').trim().slice(0, 80),
        mediaUrl: mediaCheck.cleaned,
        documentUrl: docCheck.cleaned,
        documentName: String(body.documentName || '').trim().slice(0, 180),
        sourceName: String(body.sourceName || req.dbUser.displayName || 'Kontributor').trim().slice(0, 160),
        sourceUrl: srcCheck.cleaned,
        verificationStatus: isMegaAdminRole(req) ? 'verified_reference' : 'user_contributed',
        isPinned: Boolean(body.isPinned && isMegaAdminRole(req)),
        isPrivate: Boolean(body.isPrivate),
        ownerUserId: req.dbUser.id,
        ownerEmail: req.dbUser.email,
        ownerName: req.dbUser.displayName,
        metadataJson:
          body.metadataJson && typeof body.metadataJson === 'object' ? body.metadataJson : {},
      })
      .returning();

    await logSuiteActivity({
      userId: req.dbUser.id,
      userEmail: req.dbUser.email,
      moduleSlug,
      action: 'TAMBAH_KONTEN',
      targetTitle: title,
      details: `Kategori: ${created.category}`,
    });

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('[SUITE51] create item error:', err);
    res.status(500).json({ error: 'Gagal menyimpan konten baru.' });
  }
});

// 4. UPDATE ITEM (Owner of item OR Admin/Owner only)
suite51Router.patch('/items/:id', requireAuth, createLimiter(60, 60_000), async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID item tidak valid.' });
    }
    const existingRows = await db
      .select()
      .from(suiteModuleItems)
      .where(eq(suiteModuleItems.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Konten tidak ditemukan.' });

    const isAdmin = isMegaAdminRole(req) || OWNER_EMAILS.includes((req.dbUser.email || '').toLowerCase());
    if (!isAdmin && existing.ownerUserId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin mengubah konten ini.' });
    }

    const body = req.body || {};
    const mediaCheck =
      body.mediaUrl !== undefined
        ? validateSuiteMediaOrDocUrl(body.mediaUrl, 'image')
        : { valid: true, cleaned: existing.mediaUrl };
    if (!mediaCheck.valid) return res.status(400).json({ error: mediaCheck.reason });

    const docCheck =
      body.documentUrl !== undefined
        ? validateSuiteMediaOrDocUrl(body.documentUrl, 'document')
        : { valid: true, cleaned: existing.documentUrl };
    if (!docCheck.valid) return res.status(400).json({ error: docCheck.reason });

    const srcCheck =
      body.sourceUrl !== undefined
        ? validateSuiteMediaOrDocUrl(body.sourceUrl, 'link')
        : { valid: true, cleaned: existing.sourceUrl };
    if (!srcCheck.valid) return res.status(400).json({ error: srcCheck.reason });

    const [updated] = await db
      .update(suiteModuleItems)
      .set({
        title: body.title ? String(body.title).trim().slice(0, 220) : existing.title,
        subtitle: body.subtitle !== undefined ? String(body.subtitle).trim().slice(0, 240) : existing.subtitle,
        category: body.category ? String(body.category).trim().slice(0, 80) : existing.category,
        summary: body.summary !== undefined ? String(body.summary).trim().slice(0, 1200) : existing.summary,
        body: body.body !== undefined ? String(body.body).trim().slice(0, 12000) : existing.body,
        countryCode: body.countryCode !== undefined ? String(body.countryCode).trim().slice(0, 10) : existing.countryCode,
        region: body.region !== undefined ? String(body.region).trim().slice(0, 100) : existing.region,
        periodLabel: body.periodLabel !== undefined ? String(body.periodLabel).trim().slice(0, 80) : existing.periodLabel,
        mediaUrl: mediaCheck.cleaned,
        documentUrl: docCheck.cleaned,
        documentName: body.documentName !== undefined ? String(body.documentName).trim().slice(0, 180) : existing.documentName,
        sourceName: body.sourceName !== undefined ? String(body.sourceName).trim().slice(0, 160) : existing.sourceName,
        sourceUrl: srcCheck.cleaned,
        isPrivate: body.isPrivate !== undefined ? Boolean(body.isPrivate) : existing.isPrivate,
        isPinned: isAdmin && body.isPinned !== undefined ? Boolean(body.isPinned) : existing.isPinned,
        metadataJson:
          body.metadataJson && typeof body.metadataJson === 'object'
            ? body.metadataJson
            : existing.metadataJson,
        updatedAt: new Date(),
      })
      .where(eq(suiteModuleItems.id, id))
      .returning();

    await logSuiteActivity({
      userId: req.dbUser.id,
      userEmail: req.dbUser.email,
      moduleSlug: existing.moduleSlug,
      action: 'EDIT_KONTEN',
      targetTitle: updated.title,
      details: `ID #${id} diperbarui`,
    });

    res.json({ item: updated });
  } catch (err) {
    console.error('[SUITE51] update item error:', err);
    res.status(500).json({ error: 'Gagal memperbarui konten.' });
  }
});

// 5. DELETE ITEM (Owner of item OR Admin/Owner only)
suite51Router.delete('/items/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID item tidak valid.' });
    }
    const existingRows = await db
      .select()
      .from(suiteModuleItems)
      .where(eq(suiteModuleItems.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Konten tidak ditemukan.' });

    const isAdmin = isMegaAdminRole(req) || OWNER_EMAILS.includes((req.dbUser.email || '').toLowerCase());
    if (!isAdmin && existing.ownerUserId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin menghapus konten ini.' });
    }

    await db.delete(suiteModuleItems).where(eq(suiteModuleItems.id, id));

    await logSuiteActivity({
      userId: req.dbUser.id,
      userEmail: req.dbUser.email,
      moduleSlug: existing.moduleSlug,
      action: 'HAPUS_KONTEN',
      targetTitle: existing.title,
      details: `ID #${id} dihapus`,
    });

    res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error('[SUITE51] delete item error:', err);
    res.status(500).json({ error: 'Gagal menghapus konten.' });
  }
});

// 6. TOGGLE FAVORITE
suite51Router.post('/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const itemId = Number(req.body?.itemId);
    const moduleSlug = String(req.body?.moduleSlug || '');
    if (!Number.isInteger(itemId) || itemId <= 0 || !isSuite51ModuleId(moduleSlug)) {
      return res.status(400).json({ error: 'Parameter favorit tidak valid.' });
    }

    const existing = await db
      .select()
      .from(suiteUserFavorites)
      .where(and(eq(suiteUserFavorites.userId, req.dbUser.id), eq(suiteUserFavorites.itemId, itemId)))
      .limit(1);

    let isFavorite = false;
    if (existing.length > 0) {
      await db.delete(suiteUserFavorites).where(eq(suiteUserFavorites.id, existing[0].id));
      isFavorite = false;
    } else {
      await db.insert(suiteUserFavorites).values({
        userId: req.dbUser.id,
        moduleSlug,
        itemId,
      });
      isFavorite = true;
    }

    await logSuiteActivity({
      userId: req.dbUser.id,
      userEmail: req.dbUser.email,
      moduleSlug,
      action: isFavorite ? 'TAMBAH_FAVORIT' : 'HAPUS_FAVORIT',
      targetTitle: `Item #${itemId}`,
      details: isFavorite ? 'Disimpan ke daftar favorit' : 'Dihapus dari daftar favorit',
    });

    res.json({ isFavorite, itemId });
  } catch (err) {
    console.error('[SUITE51] toggle favorite error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status favorit.' });
  }
});

// 7. UPDATE MODULE SETTINGS (Admin / Owner)
suite51Router.patch('/settings/:slug', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const isAdmin = isMegaAdminRole(req) || OWNER_EMAILS.includes((req.dbUser.email || '').toLowerCase());
    if (!isAdmin) {
      return res.status(403).json({ error: 'Hanya Admin atau Pemilik yang dapat mengubah pengaturan modul.' });
    }
    const slug = String(req.params.slug || '');
    if (!isSuite51ModuleId(slug)) {
      return res.status(404).json({ error: 'Modul tidak ditemukan.' });
    }

    const body = req.body || {};
    const headerCheck = validateSuiteMediaOrDocUrl(body.customHeaderUrl || '', 'image');
    if (!headerCheck.valid) return res.status(400).json({ error: headerCheck.reason });

    const [updated] = await db
      .update(suiteModuleSettings)
      .set({
        displayName: String(body.displayName || SUITE_51_70_MAP[slug].name).trim().slice(0, 140),
        tagline: String(body.tagline || SUITE_51_70_MAP[slug].tagline).trim().slice(0, 260),
        accentColor: String(body.accentColor || '#2563EB').trim().slice(0, 20),
        defaultView: body.defaultView === 'list' ? 'list' : 'grid',
        showDisclaimer: body.showDisclaimer !== undefined ? Boolean(body.showDisclaimer) : true,
        allowUserContributions:
          body.allowUserContributions !== undefined ? Boolean(body.allowUserContributions) : true,
        customHeaderUrl: headerCheck.cleaned,
        notes: String(body.notes || '').trim().slice(0, 800),
        updatedByEmail: req.dbUser.email,
        updatedAt: new Date(),
      })
      .where(eq(suiteModuleSettings.moduleSlug, slug))
      .returning();

    await logSuiteActivity({
      userId: req.dbUser.id,
      userEmail: req.dbUser.email,
      moduleSlug: slug,
      action: 'PENGATURAN_MODUL',
      targetTitle: updated?.displayName || slug,
      details: 'Pengaturan modul diperbarui oleh admin',
    });

    res.json({ settings: updated });
  } catch (err) {
    console.error('[SUITE51] settings error:', err);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan modul.' });
  }
});

// 8. MODULE 51 — GENVAR GOOGLE WORLD BROWSER STATE (Tabs, Bookmarks, History)
suite51Router.post('/browser-state', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const stateKind = ['tab', 'bookmark', 'history'].includes(body.stateKind)
      ? body.stateKind
      : 'history';

    if (body.isPrivateMode && stateKind === 'history') {
      return res.json({ skippedPrivateMode: true });
    }

    const urlCheck = validateSuiteMediaOrDocUrl(body.url || '', 'link');
    if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.reason });

    const [created] = await db
      .insert(suiteBrowserState)
      .values({
        userId: req.dbUser.id,
        stateKind,
        title: String(body.title || body.query || 'Tab Baru').trim().slice(0, 220),
        url: urlCheck.cleaned,
        query: String(body.query || '').trim().slice(0, 300),
        searchType: String(body.searchType || 'web').trim().slice(0, 30),
        isPrivateMode: Boolean(body.isPrivateMode),
        metadataJson:
          body.metadataJson && typeof body.metadataJson === 'object' ? body.metadataJson : {},
      })
      .returning();

    res.status(201).json({ entry: created });
  } catch (err) {
    console.error('[SUITE51] browser-state POST error:', err);
    res.status(500).json({ error: 'Gagal menyimpan status browser.' });
  }
});

suite51Router.delete('/browser-state/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID tidak valid.' });
    }
    await db
      .delete(suiteBrowserState)
      .where(and(eq(suiteBrowserState.id, id), eq(suiteBrowserState.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus riwayat/bookmark.' });
  }
});

// 9. MODULE 51 — GENVAR GOOGLE WORLD SEARCH ENGINE (Public APIs + Gemini GoogleSearch Grounding)
suite51Router.post('/search', optionalAuth, createLimiter(40, 60_000), async (req: AuthRequest, res) => {
  try {
    await ensureSuite51Bootstrap();
    const query = String(req.body?.query || '').trim();
    const searchType = ['web', 'images', 'videos', 'news'].includes(req.body?.searchType)
      ? String(req.body.searchType)
      : 'web';
    const isPrivateMode = Boolean(req.body?.isPrivateMode);
    const includeAi = Boolean(req.body?.includeAi);

    if (!query || query.length < 2) {
      return res.status(400).json({ error: 'Masukkan minimal 2 karakter kata kunci pencarian.' });
    }

    // 9a. Ecosystem local results
    const pattern = `%${query}%`;
    const [suiteHits, megaHits] = await Promise.all([
      db
        .select({
          id: suiteModuleItems.id,
          moduleSlug: suiteModuleItems.moduleSlug,
          title: suiteModuleItems.title,
          subtitle: suiteModuleItems.subtitle,
          summary: suiteModuleItems.summary,
          sourceName: suiteModuleItems.sourceName,
          sourceUrl: suiteModuleItems.sourceUrl,
          category: suiteModuleItems.category,
        })
        .from(suiteModuleItems)
        .where(
          and(
            eq(suiteModuleItems.isPrivate, false),
            or(
              ilike(suiteModuleItems.title, pattern),
              ilike(suiteModuleItems.summary, pattern),
              ilike(suiteModuleItems.category, pattern)
            )
          )
        )
        .limit(8),
      db
        .select({
          id: megaModuleRecords.id,
          moduleSlug: megaModuleRecords.moduleSlug,
          title: megaModuleRecords.title,
          subtitle: megaModuleRecords.subtitle,
          description: megaModuleRecords.description,
          category: megaModuleRecords.category,
        })
        .from(megaModuleRecords)
        .where(
          and(
            eq(megaModuleRecords.isPrivate, false),
            or(ilike(megaModuleRecords.title, pattern), ilike(megaModuleRecords.description, pattern))
          )
        )
        .limit(6),
    ]);

    // 9b. Public Wikipedia / Wikimedia API (honest open knowledge API)
    const webResults: Array<{
      title: string;
      snippet: string;
      url: string;
      source: string;
      imageUrl?: string;
    }> = [];

    try {
      if (searchType === 'images') {
        const wikiImgRes = await fetch(
          `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
            query
          )}&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=480&format=json&origin=*`,
          { signal: AbortSignal.timeout(5500) }
        );
        if (wikiImgRes.ok) {
          const data = (await wikiImgRes.json()) as {
            query?: {
              pages?: Record<
                string,
                {
                  title?: string;
                  imageinfo?: Array<{
                    thumburl?: string;
                    url?: string;
                    descriptionurl?: string;
                  }>;
                }
              >;
            };
          };
          const pages = Object.values(data.query?.pages || {});
          for (const p of pages) {
            const info = p.imageinfo?.[0];
            if (info?.thumburl || info?.url) {
              webResults.push({
                title: (p.title || query).replace(/^File:/i, ''),
                snippet: 'Gambar terbuka berlisensi Wikimedia Commons',
                url: info.descriptionurl || info.url || 'https://commons.wikimedia.org',
                source: 'Wikimedia Commons',
                imageUrl: info.thumburl || info.url,
              });
            }
          }
        }
      } else {
        const wikiRes = await fetch(
          `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            query
          )}&srlimit=8&utf8=1&format=json&origin=*`,
          { signal: AbortSignal.timeout(5500) }
        );
        if (wikiRes.ok) {
          const wData = (await wikiRes.json()) as {
            query?: {
              search?: Array<{ title: string; snippet: string; pageid: number }>;
            };
          };
          for (const item of wData.query?.search || []) {
            const cleanSnippet = item.snippet.replace(/<[^>]+>/g, '');
            webResults.push({
              title: item.title,
              snippet: cleanSnippet,
              url: `https://id.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
              source: searchType === 'news' ? 'Wikipedia & Berita Terbuka' : 'Wikipedia Indonesia',
            });
          }
        }
      }
    } catch {
      // External API optional; local & grounded results still return gracefully
    }

    // 9c. Optional Gemini Search Grounding (if user requests AI summary & GEMINI_API_KEY configured)
    let aiSummary = '';
    let groundedLinks: Array<{ title: string; uri: string }> = [];
    let aiProvider = 'BELUM TERHUBUNG';

    if (includeAi) {
      const gemini = getGeminiClient();
      if (gemini) {
        try {
          const gRes = await gemini.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Berikan ringkasan informatif, faktual, dan netral dalam Bahasa Indonesia tentang kueri berikut (${searchType}): "${query}". Sertakan poin penting dan tetap objektif.`,
            config: {
              tools: [{ googleSearch: {} }],
            },
          });
          aiSummary = gRes.text || '';
          aiProvider = 'Gemini AI Search Grounding (Server-Side)';
          const chunks = gRes.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          for (const ch of chunks) {
            if (ch.web?.uri) {
              groundedLinks.push({
                title: ch.web.title || ch.web.uri,
                uri: ch.web.uri,
              });
            }
          }
        } catch (aiErr) {
          console.warn('[SUITE51] search grounding fallback:', aiErr);
          aiProvider = 'Gangguan sementara pada layanan Search Grounding';
        }
      }
    }

    if (req.dbUser && !isPrivateMode) {
      await db
        .insert(suiteBrowserState)
        .values({
          userId: req.dbUser.id,
          stateKind: 'history',
          title: query,
          url: '',
          query,
          searchType,
          isPrivateMode: false,
        })
        .catch(() => {});
      await logSuiteActivity({
        userId: req.dbUser.id,
        userEmail: req.dbUser.email,
        moduleSlug: 'genvar_google_world',
        action: 'PENCARIAN_WEB',
        targetTitle: query,
        details: `Tipe: ${searchType}`,
      });
    }

    res.json({
      query,
      searchType,
      isPrivateMode,
      ecosystemHits: suiteHits,
      megaHits,
      webResults,
      aiSummary,
      groundedLinks,
      aiProvider,
      transparencyNote:
        'Hasil web berasal dari API terbuka Wikipedia/Wikimedia, database PT GENVAR WORLD, dan Search Grounding server-side (bila aktif), bukan akses indeks privat Google.',
      searchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[SUITE51] search error:', err);
    res.status(500).json({ error: 'Gagal memproses pencarian.' });
  }
});

// 10. SHARED AI ASSIST (OpenAI if configured, else honest Gemini server-side attribution)
suite51Router.post('/ai-assist', requireAuth, createLimiter(25, 60_000), async (req: AuthRequest, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const mode = String(req.body?.mode || 'general').trim();
    const moduleSlug = String(req.body?.moduleSlug || 'genvar_google_world').trim();
    if (!prompt || prompt.length < 2) {
      return res.status(400).json({ error: 'Pesan atau pertanyaan wajib diisi.' });
    }

    const systemInstruction = `Anda adalah asisten edukasi & informasi resmi PT GENVAR WORLD — GJTV TELEVISIÓN HD (mode: ${mode}). Berikan jawaban faktual, sopan, terstruktur dalam Bahasa Indonesia (atau bahasa yang diminta pengguna), tanpa klaim palsu dan tanpa saran ilegal/berbahaya.`;

    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    if (openAiKey) {
      const oaRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt.slice(0, 2500) },
          ],
          temperature: 0.4,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (oaRes.ok) {
        const data = (await oaRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content || '';
        await logSuiteActivity({
          userId: req.dbUser?.id,
          userEmail: req.dbUser?.email,
          moduleSlug,
          action: 'AI_ASSIST',
          targetTitle: mode,
          details: 'Dijawab via OpenAI Server-Side',
        });
        return res.json({
          text,
          providerLabel: 'TERHUBUNG — OpenAI API (Server-Side)',
          openaiConfigured: true,
        });
      }
    }

    const gemini = getGeminiClient();
    if (gemini) {
      const gRes = await gemini.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt.slice(0, 2500),
        config: { systemInstruction },
      });
      await logSuiteActivity({
        userId: req.dbUser?.id,
        userEmail: req.dbUser?.email,
        moduleSlug,
        action: 'AI_ASSIST',
        targetTitle: mode,
        details: 'Dijawab via Gemini AI Server-Side (OpenAI key belum disetel)',
      });
      return res.json({
        text: gRes.text || '',
        providerLabel: 'Gemini AI Server-Side (OPENAI_API_KEY BELUM TERHUBUNG)',
        openaiConfigured: false,
      });
    }

    return res.status(503).json({
      error: 'Layanan AI BELUM TERHUBUNG — OPENAI_API_KEY & GEMINI_API_KEY belum disetel di server.',
      providerLabel: 'BELUM TERHUBUNG',
      openaiConfigured: false,
    });
  } catch (err) {
    console.error('[SUITE51] ai-assist error:', err);
    res.status(500).json({ error: 'Gagal memanggil layanan AI server.' });
  }
});

// 11. MODULE 54 — AUTHORIZED PASSIVE WEBSITE SECURITY HEADER CHECKER (Strict SSRF Guard)
suite51Router.post(
  '/security-check',
  requireAuth,
  createLimiter(15, 60_000),
  async (req: AuthRequest, res) => {
    try {
      const rawUrl = String(req.body?.url || '').trim();
      const authorizedConfirmed = Boolean(req.body?.authorizedConfirmed);
      if (!authorizedConfirmed) {
        return res.status(400).json({
          error:
            'Centang konfirmasi bahwa domain ini milik Anda atau Anda memiliki izin tertulis resmi sebelum memeriksa.',
        });
      }

      const validation = await validatePublicWebsiteUrl(rawUrl);
      if (!validation.valid || !validation.cleanedUrl) {
        return res.status(400).json({ error: validation.reason || 'URL ditolak.' });
      }

      let responseHeaders: Record<string, string> = {};
      let statusCode = 0;
      let fetchError = '';

      try {
        const resp = await fetch(validation.cleanedUrl, {
          method: 'HEAD',
          redirect: 'manual',
          signal: AbortSignal.timeout(6000),
        });
        statusCode = resp.status;
        resp.headers.forEach((v, k) => {
          responseHeaders[k.toLowerCase()] = v;
        });
      } catch (err) {
        fetchError = err instanceof Error ? err.message : 'Timeout saat menghubungi host target';
      }

      const isHttps = validation.cleanedUrl.startsWith('https://');
      const checks = [
        {
          name: 'HTTPS / TLS Transport',
          present: isHttps,
          value: isHttps ? 'Aktif (https://)' : 'Tidak aktif (http://)',
          recommendation: 'Pastikan seluruh trafik memakai HTTPS dengan sertifikat TLS valid.',
        },
        {
          name: 'Strict-Transport-Security (HSTS)',
          present: Boolean(responseHeaders['strict-transport-security']),
          value: responseHeaders['strict-transport-security'] || 'Tidak ditemukan',
          recommendation: 'Tambahkan header Strict-Transport-Security: max-age=31536000; includeSubDomains.',
        },
        {
          name: 'Content-Security-Policy (CSP)',
          present: Boolean(responseHeaders['content-security-policy']),
          value: responseHeaders['content-security-policy']
            ? responseHeaders['content-security-policy'].slice(0, 120)
            : 'Tidak ditemukan',
          recommendation: 'Konfigurasikan CSP untuk membatasi sumber script dan mitigasi XSS.',
        },
        {
          name: 'X-Frame-Options',
          present: Boolean(responseHeaders['x-frame-options']),
          value: responseHeaders['x-frame-options'] || 'Tidak ditemukan',
          recommendation: 'Gunakan DENY atau SAMEORIGIN untuk mencegah serangan Clickjacking.',
        },
        {
          name: 'X-Content-Type-Options',
          present: (responseHeaders['x-content-type-options'] || '').toLowerCase() === 'nosniff',
          value: responseHeaders['x-content-type-options'] || 'Tidak ditemukan',
          recommendation: 'Setel X-Content-Type-Options: nosniff.',
        },
        {
          name: 'Referrer-Policy',
          present: Boolean(responseHeaders['referrer-policy']),
          value: responseHeaders['referrer-policy'] || 'Tidak ditemukan',
          recommendation: 'Gunakan strict-origin-when-cross-origin untuk privasi tautan.',
        },
      ];

      const passedCount = checks.filter((c) => c.present).length;
      const score = Math.round((passedCount / checks.length) * 100);

      await logSuiteActivity({
        userId: req.dbUser?.id,
        userEmail: req.dbUser?.email,
        moduleSlug: 'genvar_ethical_hacker',
        action: 'AUDIT_HEADER_SITUS',
        targetTitle: validation.hostname || validation.cleanedUrl,
        details: `Skor Header Pasif: ${score}% (${passedCount}/${checks.length})`,
      });

      res.json({
        targetUrl: validation.cleanedUrl,
        hostname: validation.hostname,
        statusCode,
        fetchError,
        score,
        passedCount,
        totalChecks: checks.length,
        checks,
        checkedAt: new Date().toISOString(),
        disclaimer:
          'Pemeriksaan ini bersifat pasif (hanya membaca header HTTP publik) dan bukan pengganti audit keamanan menyeluruh.',
      });
    } catch (err) {
      console.error('[SUITE51] security-check error:', err);
      res.status(500).json({ error: 'Gagal menjalankan pemeriksaan header situs.' });
    }
  }
);

// 12. MODULE 55 — REAL CURRENCY FX RATES PROXY (Frankfurter / ECB)
suite51Router.get('/fx-rates', async (_req, res) => {
  try {
    const now = Date.now();
    if (fxCache && now - fxCache.fetchedAt < 15 * 60 * 1000) {
      return res.json({
        ...fxCache,
        cached: true,
        fetchedAtIso: new Date(fxCache.fetchedAt).toISOString(),
      });
    }

    const resp = await fetch(
      'https://api.frankfurter.app/latest?from=USD&to=IDR,EUR,GBP,JPY,SGD,MYR,AUD,CNY',
      { signal: AbortSignal.timeout(5500) }
    );
    if (resp.ok) {
      const data = (await resp.json()) as {
        base: string;
        date: string;
        rates: Record<string, number>;
      };
      fxCache = {
        fetchedAt: now,
        base: data.base || 'USD',
        date: data.date || new Date().toISOString().slice(0, 10),
        rates: { USD: 1, ...(data.rates || {}) },
        source: 'Frankfurter / European Central Bank (ECB)',
        isLive: true,
      };
      return res.json({
        ...fxCache,
        cached: false,
        fetchedAtIso: new Date(fxCache.fetchedAt).toISOString(),
      });
    }
    throw new Error('Frankfurter API unreachable');
  } catch {
    return res.json({
      base: 'USD',
      date: new Date().toISOString().slice(0, 10),
      rates: fxCache?.rates || {
        USD: 1,
        IDR: 15850,
        EUR: 0.92,
        GBP: 0.79,
        JPY: 151.5,
        SGD: 1.34,
        MYR: 4.46,
        AUD: 1.53,
        CNY: 7.23,
      },
      source: 'Referensi Fallback (API Kurs Live sedang tidak terjangkau)',
      isLive: false,
      fetchedAtIso: new Date().toISOString(),
    });
  }
});
