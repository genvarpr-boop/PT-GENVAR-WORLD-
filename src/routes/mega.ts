import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  futureCalendarEvents,
  megaCloudFiles,
  megaGlobalAppearance,
  megaModuleConfigs,
  megaModuleRecords,
  megaNotifications,
  megaSpaceScenes,
  megaWidgetPreferences,
  users,
} from '../db/schema.ts';
import { listAllUsers, logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  MEGA_ROLES,
  OWNER_EMAILS,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  computeMegaDashboardStats,
  createMegaNotification,
  ensureMegaBootstrap,
  validateSafeMegaUrl,
} from '../lib/mega-engine.ts';
import { DEFAULT_MEGA_WIDGETS } from '../lib/mega-seed-data.ts';

export const megaRouter = Router();

// Lightweight sliding-window rate limiter (Security Section 16)
const rateBuckets = new Map<string, number[]>();
function createSlidingRateLimiter(maxRequests: number, windowMs: number) {
  return (req: AuthRequest, res: import('express').Response, next: import('express').NextFunction) => {
    const key = `${req.ip || 'ip'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar.',
      });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 2000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (!v.some((t) => now - t < windowMs)) rateBuckets.delete(k);
      }
    }
    next();
  };
}

megaRouter.use((req: AuthRequest, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return createSlidingRateLimiter(120, 60_000)(req, res, next);
  }
  next();
});

const PRIVATE_RECORD_KINDS = new Set([
  'clinic_appt',
  'ledger',
  'finance_ledger',
  'family_profile',
  'family_tree',
  'family_agenda',
  'calc_history',
  'support_ticket',
  'cv_app',
  'social_dm',
  'order',
  'booking',
  'personal_note',
]);

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// 1. BOOTSTRAP: All module configs, global appearance, unread count, counts per module, AI status
megaRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const [modulesRows, appearanceRows, stats] = await Promise.all([
      db.select().from(megaModuleConfigs).orderBy(megaModuleConfigs.sortOrder),
      db
        .select()
        .from(megaGlobalAppearance)
        .where(eq(megaGlobalAppearance.configKey, 'default'))
        .limit(1),
      computeMegaDashboardStats(userId),
    ]);

    const userRole = req.dbUser?.role || 'user';
    const visibleModules = modulesRows.filter((m) => {
      if (isAdmin) return true;
      if (!m.isEnabled) return false;
      const allowed = m.allowedRolesJson || [];
      return allowed.length === 0 || allowed.includes(userRole) || allowed.includes('user');
    });

    res.json({
      modules: visibleModules,
      allModulesCount: modulesRows.length,
      appearance: appearanceRows[0] || null,
      stats,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      rolesCatalog: MEGA_ROLES,
      isAdmin,
      currentUser: req.dbUser
        ? {
            id: req.dbUser.id,
            email: req.dbUser.email,
            displayName: req.dbUser.displayName,
            role: OWNER_EMAILS.includes((req.dbUser.email || '').toLowerCase())
              ? 'super_admin'
              : req.dbUser.role,
          }
        : null,
    });
  } catch (error) {
    console.error('[MEGA] bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi Mega Digital Ecosystem.' });
  }
});

// 2. DASHBOARD 3D DATA & WIDGET PREFERENCES
megaRouter.get('/dashboard', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const userId = req.dbUser?.id || null;
    const [stats, prefRows] = await Promise.all([
      computeMegaDashboardStats(userId),
      userId
        ? db
            .select()
            .from(megaWidgetPreferences)
            .where(eq(megaWidgetPreferences.userId, userId))
            .limit(1)
        : Promise.resolve([]),
    ]);

    res.json({
      stats,
      widgets: prefRows[0]?.widgetsJson?.length ? prefRows[0].widgetsJson : DEFAULT_MEGA_WIDGETS,
    });
  } catch (error) {
    console.error('[MEGA] dashboard error:', error);
    res.status(500).json({ error: 'Gagal memuat statistik 3D Dashboard.' });
  }
});

megaRouter.put('/widgets', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const widgets = Array.isArray(req.body.widgets) ? req.body.widgets : null;
    if (!widgets) return res.status(400).json({ error: 'widgets array wajib diisi.' });

    const existing = await db
      .select()
      .from(megaWidgetPreferences)
      .where(eq(megaWidgetPreferences.userId, req.dbUser.id))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(megaWidgetPreferences)
        .set({ widgetsJson: widgets, updatedAt: new Date() })
        .where(eq(megaWidgetPreferences.userId, req.dbUser.id))
        .returning();
      return res.json({ widgets: updated[0].widgetsJson });
    }

    const inserted = await db
      .insert(megaWidgetPreferences)
      .values({ userId: req.dbUser.id, widgetsJson: widgets })
      .returning();
    res.json({ widgets: inserted[0].widgetsJson });
  } catch (error) {
    console.error('[MEGA] save widgets error:', error);
    res.status(500).json({ error: 'Gagal menyimpan tata letak widget.' });
  }
});

// 3. UNIVERSAL SEARCH ACROSS ALL 20+ MODULES (Row-level Privacy Enforced)
megaRouter.get('/search', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ modules: [], records: [] });
    }
    const pattern = `%${q}%`;
    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const [matchedModules, matchedRecords] = await Promise.all([
      db
        .select()
        .from(megaModuleConfigs)
        .where(
          or(
            ilike(megaModuleConfigs.name, pattern),
            ilike(megaModuleConfigs.tagline, pattern),
            ilike(megaModuleConfigs.description, pattern)
          )
        )
        .limit(12),
      db
        .select()
        .from(megaModuleRecords)
        .where(
          and(
            or(
              ilike(megaModuleRecords.title, pattern),
              ilike(megaModuleRecords.subtitle, pattern),
              ilike(megaModuleRecords.description, pattern),
              ilike(megaModuleRecords.category, pattern)
            ),
            isAdmin
              ? userId
                ? or(
                    sql`${megaModuleRecords.moduleSlug} != 'genvar_family'`,
                    eq(megaModuleRecords.ownerUserId, userId)
                  )
                : sql`${megaModuleRecords.moduleSlug} != 'genvar_family'`
              : userId
              ? or(eq(megaModuleRecords.isPrivate, false), eq(megaModuleRecords.ownerUserId, userId))
              : eq(megaModuleRecords.isPrivate, false)
          )
        )
        .orderBy(desc(megaModuleRecords.createdAt))
        .limit(30),
    ]);

    res.json({ modules: matchedModules, records: matchedRecords });
  } catch (error) {
    console.error('[MEGA] search error:', error);
    res.status(500).json({ error: 'Gagal melakukan pencarian universal.' });
  }
});

// 4. MODULE RECORDS CRUD (Row-Level Security + SSRF Validation + Audit Log)
megaRouter.get('/records', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const moduleSlug = String(req.query.moduleSlug || '').trim();
    const recordKind = String(req.query.recordKind || '').trim();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();

    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const conditions = [];
    if (moduleSlug) conditions.push(eq(megaModuleRecords.moduleSlug, moduleSlug));
    if (recordKind) conditions.push(eq(megaModuleRecords.recordKind, recordKind));
    if (category && category !== 'Semua') conditions.push(eq(megaModuleRecords.category, category));
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(megaModuleRecords.title, pattern),
          ilike(megaModuleRecords.subtitle, pattern),
          ilike(megaModuleRecords.description, pattern)
        )
      );
    }

    // Strict Family Privacy: genvar_family is ALWAYS private per ownerUserId
    if (moduleSlug === 'genvar_family') {
      if (!userId) {
        return res.json({ records: [] });
      }
      conditions.push(eq(megaModuleRecords.ownerUserId, userId));
    } else if (!isAdmin) {
      if (userId) {
        conditions.push(or(eq(megaModuleRecords.isPrivate, false), eq(megaModuleRecords.ownerUserId, userId)));
      } else {
        conditions.push(eq(megaModuleRecords.isPrivate, false));
      }
    }

    const rows = await db
      .select()
      .from(megaModuleRecords)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(megaModuleRecords.createdAt))
      .limit(120);

    res.json({ records: rows });
  } catch (error) {
    console.error('[MEGA] fetch records error:', error);
    res.status(500).json({ error: 'Gagal memuat data modul.' });
  }
});

megaRouter.post('/records', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureMegaBootstrap();

    const {
      moduleSlug,
      recordKind = 'catalog',
      category = 'Umum',
      subcategory = '',
      title,
      subtitle = '',
      description = '',
      amountValue = 0,
      currency = 'IDR',
      locationLabel = '',
      latitude = null,
      longitude = null,
      mediaUrl = '',
      videoUrl = '',
      externalUrl = '',
      status = 'active',
      isPrivate = false,
      metadataJson = {},
    } = req.body;

    if (!moduleSlug || !title || !String(title).trim()) {
      return res.status(400).json({ error: 'moduleSlug dan title wajib diisi.' });
    }

    // Validate URLs against SSRF
    for (const u of [mediaUrl, videoUrl, externalUrl]) {
      const check = validateSafeMegaUrl(String(u || ''));
      if (!check.valid) {
        return res.status(400).json({ error: check.reason || 'URL tidak aman.' });
      }
    }

    const normalizedSlug = String(moduleSlug).trim();
    const normalizedKind = String(recordKind).trim();
    const forcePrivate =
      normalizedSlug === 'genvar_family' ||
      PRIVATE_RECORD_KINDS.has(normalizedKind) ||
      Boolean(isPrivate);

    const inserted = await db
      .insert(megaModuleRecords)
      .values({
        moduleSlug: String(moduleSlug).trim(),
        recordKind: normalizedKind,
        category: String(category).trim(),
        subcategory: String(subcategory || '').trim(),
        title: String(title).trim(),
        subtitle: String(subtitle || '').trim(),
        description: String(description || '').trim(),
        amountValue: Number.isFinite(Number(amountValue)) ? Number(amountValue) : 0,
        currency: String(currency || 'IDR').trim(),
        locationLabel: String(locationLabel || '').trim(),
        latitude: latitude !== null && latitude !== '' ? Number(latitude) : null,
        longitude: longitude !== null && longitude !== '' ? Number(longitude) : null,
        mediaUrl: validateSafeMegaUrl(String(mediaUrl || '')).cleaned,
        videoUrl: validateSafeMegaUrl(String(videoUrl || '')).cleaned,
        externalUrl: validateSafeMegaUrl(String(externalUrl || '')).cleaned,
        status: String(status || 'active').trim(),
        isPrivate: forcePrivate,
        ownerUserId: req.dbUser.id,
        ownerName: req.dbUser.displayName || req.dbUser.email || 'Pengguna GENVAR',
        metadataJson: typeof metadataJson === 'object' && metadataJson ? metadataJson : {},
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'MEGA_CREATE_RECORD',
      String(moduleSlug),
      `Menambahkan [${normalizedKind}] ${String(title).trim()}`
    );

    // Trigger notification for orders/bookings/hospital/social_dm
    if (['order', 'booking', 'clinic_appt', 'social_dm'].includes(normalizedKind)) {
      await createMegaNotification({
        userId: req.dbUser.id,
        category: normalizedKind === 'social_dm' ? 'message' : normalizedKind === 'clinic_appt' ? 'schedule' : 'order',
        moduleSlug: String(moduleSlug),
        title: `${String(title).trim()}`,
        message: `Tersimpan di ${String(moduleSlug).toUpperCase()} oleh ${req.dbUser.displayName}.`,
      });
    }

    res.status(201).json({ record: inserted[0] });
  } catch (error) {
    console.error('[MEGA] create record error:', error);
    res.status(500).json({ error: 'Gagal menyimpan data modul.' });
  }
});

megaRouter.patch('/records/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(megaModuleRecords)
      .where(eq(megaModuleRecords.id, id))
      .limit(1);

    if (!existing.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });
    const prev = existing[0];

    const canModerate =
      isMegaAdminRole(req) || ['moderator', 'editor'].includes(req.dbUser.role);
    if (prev.ownerUserId !== req.dbUser.id && !canModerate) {
      return res.status(403).json({ error: 'Forbidden: Tidak memiliki izin mengubah data ini.' });
    }

    const { title, subtitle, category, subcategory, description, amountValue, status, mediaUrl, videoUrl, externalUrl, locationLabel, metadataJson } =
      req.body;

    for (const u of [mediaUrl, videoUrl, externalUrl]) {
      if (u !== undefined) {
        const check = validateSafeMegaUrl(String(u || ''));
        if (!check.valid) return res.status(400).json({ error: check.reason || 'URL tidak aman.' });
      }
    }

    const updated = await db
      .update(megaModuleRecords)
      .set({
        title: title !== undefined ? String(title).trim() : prev.title,
        subtitle: subtitle !== undefined ? String(subtitle).trim() : prev.subtitle,
        category: category !== undefined ? String(category).trim() : prev.category,
        subcategory: subcategory !== undefined ? String(subcategory).trim() : prev.subcategory,
        description: description !== undefined ? String(description).trim() : prev.description,
        amountValue: amountValue !== undefined ? Number(amountValue) : prev.amountValue,
        status: status !== undefined ? String(status).trim() : prev.status,
        locationLabel: locationLabel !== undefined ? String(locationLabel).trim() : prev.locationLabel,
        mediaUrl: mediaUrl !== undefined ? validateSafeMegaUrl(String(mediaUrl)).cleaned : prev.mediaUrl,
        videoUrl: videoUrl !== undefined ? validateSafeMegaUrl(String(videoUrl)).cleaned : prev.videoUrl,
        externalUrl: externalUrl !== undefined ? validateSafeMegaUrl(String(externalUrl)).cleaned : prev.externalUrl,
        metadataJson: metadataJson !== undefined ? metadataJson : prev.metadataJson,
        updatedAt: new Date(),
      })
      .where(eq(megaModuleRecords.id, id))
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'MEGA_UPDATE_RECORD', prev.moduleSlug, `Updated record #${id}`);
    res.json({ record: updated[0] });
  } catch (error) {
    console.error('[MEGA] update record error:', error);
    res.status(500).json({ error: 'Gagal memperbarui data modul.' });
  }
});

megaRouter.delete('/records/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(megaModuleRecords)
      .where(eq(megaModuleRecords.id, id))
      .limit(1);

    if (!existing.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });
    const prev = existing[0];
    const canDelete = isMegaAdminRole(req) || prev.ownerUserId === req.dbUser.id;
    if (!canDelete) {
      return res.status(403).json({ error: 'Forbidden: Tidak memiliki izin menghapus data ini.' });
    }

    await db.delete(megaModuleRecords).where(eq(megaModuleRecords.id, id));
    await logActivity(req.user!.uid, req.user!.email || '', 'MEGA_DELETE_RECORD', prev.moduleSlug, `Deleted record #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('[MEGA] delete record error:', error);
    res.status(500).json({ error: 'Gagal menghapus data modul.' });
  }
});

// 5. GENVAR CLOUD DRIVE (Real Files, Quota, Folders, Privacy)
megaRouter.get('/cloud', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const folderName = String(req.query.folderName || '').trim();
    const rows = await db
      .select()
      .from(megaCloudFiles)
      .where(
        folderName && folderName !== 'Semua'
          ? and(eq(megaCloudFiles.userId, req.dbUser.id), eq(megaCloudFiles.folderName, folderName))
          : eq(megaCloudFiles.userId, req.dbUser.id)
      )
      .orderBy(desc(megaCloudFiles.createdAt));

    const totalBytes = rows.reduce((sum, f) => sum + (Number(f.sizeBytes) || 0), 0);
    res.json({
      files: rows,
      quota: {
        usedBytes: totalBytes,
        maxBytes: 500 * 1024 * 1024, // 500 MB per workspace quota
      },
    });
  } catch (error) {
    console.error('[MEGA] cloud list error:', error);
    res.status(500).json({ error: 'Gagal memuat file GENVAR CLOUD.' });
  }
});

megaRouter.post('/cloud', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { folderName = 'My Drive', fileName, fileKind = 'document', mimeType = 'application/octet-stream', sizeBytes = 0, dataOrUrl, isPrivate = true, tags = '' } =
      req.body;

    if (!fileName || !dataOrUrl) {
      return res.status(400).json({ error: 'fileName dan dataOrUrl wajib diisi.' });
    }

    const urlCheck = validateSafeMegaUrl(String(dataOrUrl));
    if (!urlCheck.valid) {
      return res.status(400).json({ error: urlCheck.reason || 'Sumber file tidak valid.' });
    }

    const inserted = await db
      .insert(megaCloudFiles)
      .values({
        userId: req.dbUser.id,
        folderName: String(folderName || 'My Drive').trim(),
        fileName: String(fileName).trim(),
        fileKind: ['photo', 'video', 'document', 'audio', 'other'].includes(String(fileKind)) ? String(fileKind) : 'document',
        mimeType: String(mimeType).trim(),
        sizeBytes: Math.max(0, Math.round(Number(sizeBytes) || 0)),
        dataOrUrl: urlCheck.cleaned,
        isPrivate: Boolean(isPrivate),
        tags: String(tags || '').trim(),
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'CLOUD_UPLOAD', 'GENVAR CLOUD', `Uploaded ${fileName}`);
    res.status(201).json({ file: inserted[0] });
  } catch (error) {
    console.error('[MEGA] cloud upload error:', error);
    res.status(500).json({ error: 'Gagal mengunggah file ke GENVAR CLOUD.' });
  }
});

megaRouter.delete('/cloud/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db.select().from(megaCloudFiles).where(eq(megaCloudFiles.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'File tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(megaCloudFiles).where(eq(megaCloudFiles.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[MEGA] cloud delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus file cloud.' });
  }
});

// 6. GENVAR SPACE (3D Interactive Virtual Plaza, Avatars, Buildings & Room Chat)
megaRouter.get('/space', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const rows = await db
      .select()
      .from(megaSpaceScenes)
      .orderBy(desc(megaSpaceScenes.updatedAt))
      .limit(80);
    res.json({ scenes: rows });
  } catch (error) {
    console.error('[MEGA] space fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat dunia 3D GENVAR SPACE.' });
  }
});

megaRouter.post('/space', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { sceneKind = 'chat', roomSlug = 'plaza_utama', label, posX = 0, posY = 0, posZ = 0, colorHex = '#2563EB', message = '' } =
      req.body;

    if (sceneKind === 'building' && !isMegaAdminRole(req) && req.dbUser.role !== 'mitra') {
      return res.status(403).json({ error: 'Hanya Admin atau Mitra yang dapat membangun gedung 3D permanen.' });
    }

    if (sceneKind === 'avatar') {
      const existingAvatar = await db
        .select()
        .from(megaSpaceScenes)
        .where(and(eq(megaSpaceScenes.sceneKind, 'avatar'), eq(megaSpaceScenes.userId, req.dbUser.id)))
        .limit(1);

      if (existingAvatar.length > 0) {
        const updated = await db
          .update(megaSpaceScenes)
          .set({
            roomSlug: String(roomSlug),
            label: String(label || req.dbUser.displayName).trim(),
            posX: Number(posX) || 0,
            posY: Number(posY) || 0,
            posZ: Number(posZ) || 0,
            colorHex: String(colorHex || '#2563EB'),
            updatedAt: new Date(),
          })
          .where(eq(megaSpaceScenes.id, existingAvatar[0].id))
          .returning();
        return res.json({ item: updated[0] });
      }
    }

    const inserted = await db
      .insert(megaSpaceScenes)
      .values({
        sceneKind: ['avatar', 'building', 'chat'].includes(String(sceneKind)) ? String(sceneKind) : 'chat',
        userId: req.dbUser.id,
        roomSlug: String(roomSlug || 'plaza_utama'),
        label: String(label || req.dbUser.displayName || 'Warga GENVAR').trim(),
        posX: Number(posX) || 0,
        posY: Number(posY) || 0,
        posZ: Number(posZ) || 0,
        colorHex: String(colorHex || '#2563EB'),
        message: String(message || '').trim(),
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('[MEGA] space post error:', error);
    res.status(500).json({ error: 'Gagal menyimpan aksi GENVAR SPACE.' });
  }
});

// 7. GENVAR AI ASSISTANT & GENVAR AI WORLD (8-Mode Server-Side @google/genai gemini-4-hydrogen)
megaRouter.post('/ai', createSlidingRateLimiter(30, 60_000), requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi pada Secrets server. Hubungi pemilik platform untuk mengaktifkan GENVAR AI.',
      });
    }

    const { task = 'chat', targetLanguage = 'Indonesia', prompt, documentText = '' } = req.body;
    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ error: 'Pertanyaan atau instruksi AI wajib diisi.' });
    }

    const taskInstructions: Record<string, string> = {
      chat: 'Jawab pertanyaan secara profesional, akurat, jelas, dan membantu.',
      asisten: 'Bertindak sebagai asisten pribadi eksekutif yang cekatan, rapi, dan solutif.',
      writer: 'Bantu menyusun tulisan, artikel, naskah, atau email bisnis profesional berkualitas tinggi.',
      design: 'Berikan konsep desain visual, tata letak UI/UX, palet warna, komposisi grafis, dan arahan estetika.',
      ideas: 'Hasilkan daftar ide kreatif dan inovatif yang dapat langsung dieksekusi oleh pengguna dan pelaku usaha.',
      translator: `Terjemahkan teks berikut secara alami dan akurat ke bahasa ${String(targetLanguage)}.`,
      data_analyst: 'Analisis data, angka, dan dokumen secara objektif, tampilkan temuan kunci dan rekomendasi terukur.',
      document_analyzer: 'Analisis isi dokumen berikut, rangkum poin penting, risiko, dan langkah tindak lanjutnya.',
      business: 'Berikan strategi bisnis, model pendapatan realistis, analisis pasar, dan rencana eksekusi operasional.',
      productivity: 'Susun rencana kerja, prioritas tugas, jadwal, dan estimasi waktu yang realistis.',
    };

    const fullContent = documentText
      ? `Instruksi: ${String(prompt).trim()}\n\nLampiran Teks Dokumen:\n${String(documentText).slice(0, 12000)}`
      : String(prompt).trim();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: fullContent,
      config: {
        systemInstruction: `Anda adalah GENVAR AI di dalam ekosistem resmi PT GENVAR WORLD. Mode aktif: ${task}. ${
          taskInstructions[String(task)] || taskInstructions.chat
        } Selalu jawab dengan jujur tanpa mengarang fakta atau klaim saldo/data palsu.`,
      },
    });

    await logActivity(req.user!.uid, req.user!.email || '', 'MEGA_AI_QUERY', 'GENVAR AI WORLD', `Task: ${task}`);
    res.json({ text: response.text || '', modelUsed: 'gemini-4-hydrogen' });
  } catch (error: unknown) {
    console.error('[MEGA] AI error:', error);
    const msg = error instanceof Error ? error.message : 'AI request failed';
    res.status(500).json({ error: msg });
  }
});

// 8. GENVAR SECURITY CENTER
megaRouter.get('/security', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const logs = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.actorEmail, req.dbUser.email))
      .orderBy(desc(activityLogs.createdAt))
      .limit(20);

    const securityNotifs = await db
      .select()
      .from(megaNotifications)
      .where(and(eq(megaNotifications.category, 'security'), or(eq(megaNotifications.userId, req.dbUser.id), isNull(megaNotifications.userId))))
      .orderBy(desc(megaNotifications.createdAt))
      .limit(10);

    res.json({
      account: {
        email: req.dbUser.email,
        displayName: req.dbUser.displayName,
        role: OWNER_EMAILS.includes((req.dbUser.email || '').toLowerCase()) ? 'super_admin' : req.dbUser.role,
        verifiedProvider: req.dbUser.uid ? 'Firebase / Signed Session Verified' : 'Standard',
        createdAt: req.dbUser.createdAt,
      },
      currentSession: {
        userAgent: req.headers['user-agent'] || 'Browser Client',
        protocol: req.protocol,
        ipHint: req.ip || '127.0.0.1',
        checkedAt: new Date().toISOString(),
      },
      auditLogs: logs,
      securityNotifications: securityNotifs,
    });
  } catch (error) {
    console.error('[MEGA] security error:', error);
    res.status(500).json({ error: 'Gagal memuat pusat keamanan akun.' });
  }
});

// 9. NOTIFICATIONS (8 Categories)
megaRouter.get('/notifications', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const userId = req.dbUser?.id || null;
    const category = String(req.query.category || '').trim();

    const rows = await db
      .select()
      .from(megaNotifications)
      .where(
        and(
          category && category !== 'all' ? eq(megaNotifications.category, category) : undefined,
          userId ? or(eq(megaNotifications.userId, userId), isNull(megaNotifications.userId)) : isNull(megaNotifications.userId)
        )
      )
      .orderBy(desc(megaNotifications.createdAt))
      .limit(60);

    res.json({ notifications: rows });
  } catch (error) {
    console.error('[MEGA] notifications error:', error);
    res.status(500).json({ error: 'Gagal memuat notifikasi.' });
  }
});

megaRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = req.params.id;
    if (id === 'all') {
      await db
        .update(megaNotifications)
        .set({ isRead: true })
        .where(eq(megaNotifications.userId, req.dbUser.id));
      return res.json({ ok: true });
    }
    const numId = Number(id);
    await db
      .update(megaNotifications)
      .set({ isRead: true })
      .where(eq(megaNotifications.id, numId));
    res.json({ ok: true });
  } catch (error) {
    console.error('[MEGA] mark read error:', error);
    res.status(500).json({ error: 'Gagal menandai notifikasi.' });
  }
});

megaRouter.post('/notifications/broadcast', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden: Hanya Admin yang dapat mengirim pengumuman global.' });
    }
    const { category = 'announcement', moduleSlug = '', title, message } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Judul dan pesan wajib diisi.' });

    const inserted = await db
      .insert(megaNotifications)
      .values({
        userId: null,
        category: String(category),
        moduleSlug: String(moduleSlug),
        title: String(title).trim(),
        message: String(message).trim(),
        actionUrl: String(moduleSlug || 'mega_notifications'),
        isRead: false,
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'BROADCAST_NOTIFICATION', 'Mega Notifications', String(title));
    res.status(201).json({ notification: inserted[0] });
  } catch (error) {
    console.error('[MEGA] broadcast notif error:', error);
    res.status(500).json({ error: 'Gagal mengirim notifikasi global.' });
  }
});

// 10. GENVAR MODULE MANAGER (Unlimited Modules, Submodules, Auto Templates, 8-Role RBAC)
megaRouter.get('/modules', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const rows = await db.select().from(megaModuleConfigs).orderBy(megaModuleConfigs.sortOrder);
    res.json({ modules: rows });
  } catch (error) {
    console.error('[MEGA] list modules error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar modul.' });
  }
});

megaRouter.post('/modules', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden: Membutuhkan hak Super Admin / Admin Modul.' });
    }
    const {
      slug,
      name,
      tagline = '',
      description = '',
      categoryGroup = 'Modul Kustom',
      iconKey = 'sparkles',
      customIconUrl = '',
      bannerUrl = '',
      primaryColor = '#1D4ED8',
      accentColor = '#059669',
      sortOrder = 50,
      parentSlug = '',
      allowedRolesJson = [...MEGA_ROLES],
      subcategoriesJson = ['Umum', 'Unggulan'],
      extraPagesJson = [],
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Nama modul wajib diisi.' });
    }

    for (const u of [customIconUrl, bannerUrl]) {
      const check = validateSafeMegaUrl(String(u || ''));
      if (!check.valid) return res.status(400).json({ error: check.reason });
    }

    const generatedSlug =
      String(slug || '')
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/(^_|_$)/g, '') ||
      `custom_${Date.now().toString(36)}`;

    const inserted = await db
      .insert(megaModuleConfigs)
      .values({
        slug: generatedSlug,
        name: String(name).trim(),
        tagline: String(tagline).trim(),
        description: String(description).trim(),
        categoryGroup: String(categoryGroup).trim(),
        iconKey: String(iconKey).trim(),
        customIconUrl: validateSafeMegaUrl(String(customIconUrl)).cleaned,
        bannerUrl: validateSafeMegaUrl(String(bannerUrl)).cleaned,
        primaryColor: String(primaryColor || '#1D4ED8'),
        accentColor: String(accentColor || '#059669'),
        sortOrder: Number(sortOrder) || 50,
        isEnabled: true,
        isCorePermanent: false,
        parentSlug: String(parentSlug || '').trim(),
        allowedRolesJson: Array.isArray(allowedRolesJson) ? allowedRolesJson : [...MEGA_ROLES],
        subcategoriesJson: Array.isArray(subcategoriesJson) ? subcategoriesJson : ['Umum'],
        extraPagesJson: Array.isArray(extraPagesJson) ? extraPagesJson : [],
        updatedByEmail: req.user?.email || '',
      })
      .returning();

    await createMegaNotification({
      userId: null,
      category: 'module_update',
      moduleSlug: generatedSlug,
      title: `Modul Baru Ditambahkan: ${String(name).trim()}`,
      message: `${parentSlug ? `Submodul di bawah ${parentSlug}` : 'Modul baru'} telah diaktifkan di PT GENVAR WORLD.`,
    });
    await logActivity(req.user!.uid, req.user!.email || '', 'CREATE_MODULE', 'GENVAR MODULE MANAGER', generatedSlug);

    res.status(201).json({ module: inserted[0] });
  } catch (error) {
    console.error('[MEGA] create module error:', error);
    res.status(500).json({ error: 'Gagal membuat modul baru (pastikan slug unik).' });
  }
});

megaRouter.patch('/modules/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden: Membutuhkan hak Admin Modul.' });
    }
    const id = Number(req.params.id);
    const existing = await db.select().from(megaModuleConfigs).where(eq(megaModuleConfigs.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Modul tidak ditemukan.' });
    const prev = existing[0];

    const {
      name,
      tagline,
      description,
      categoryGroup,
      iconKey,
      customIconUrl,
      bannerUrl,
      primaryColor,
      accentColor,
      sortOrder,
      isEnabled,
      allowedRolesJson,
      subcategoriesJson,
      extraPagesJson,
      settingsJson,
    } = req.body;

    for (const u of [customIconUrl, bannerUrl]) {
      if (u !== undefined) {
        const check = validateSafeMegaUrl(String(u || ''));
        if (!check.valid) return res.status(400).json({ error: check.reason });
      }
    }

    const updated = await db
      .update(megaModuleConfigs)
      .set({
        name: name !== undefined ? String(name).trim() : prev.name,
        tagline: tagline !== undefined ? String(tagline).trim() : prev.tagline,
        description: description !== undefined ? String(description).trim() : prev.description,
        categoryGroup: categoryGroup !== undefined ? String(categoryGroup).trim() : prev.categoryGroup,
        iconKey: iconKey !== undefined ? String(iconKey).trim() : prev.iconKey,
        customIconUrl: customIconUrl !== undefined ? validateSafeMegaUrl(String(customIconUrl)).cleaned : prev.customIconUrl,
        bannerUrl: bannerUrl !== undefined ? validateSafeMegaUrl(String(bannerUrl)).cleaned : prev.bannerUrl,
        primaryColor: primaryColor !== undefined ? String(primaryColor) : prev.primaryColor,
        accentColor: accentColor !== undefined ? String(accentColor) : prev.accentColor,
        sortOrder: sortOrder !== undefined ? Number(sortOrder) : prev.sortOrder,
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : prev.isEnabled,
        allowedRolesJson: Array.isArray(allowedRolesJson) ? allowedRolesJson : prev.allowedRolesJson,
        subcategoriesJson: Array.isArray(subcategoriesJson) ? subcategoriesJson : prev.subcategoriesJson,
        extraPagesJson: Array.isArray(extraPagesJson) ? extraPagesJson : prev.extraPagesJson,
        settingsJson: settingsJson !== undefined ? settingsJson : prev.settingsJson,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(megaModuleConfigs.id, id))
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'UPDATE_MODULE', 'GENVAR MODULE MANAGER', `Updated ${prev.slug}`);
    res.json({ module: updated[0] });
  } catch (error) {
    console.error('[MEGA] update module error:', error);
    res.status(500).json({ error: 'Gagal memperbarui konfigurasi modul.' });
  }
});

megaRouter.delete('/modules/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const id = Number(req.params.id);
    const existing = await db.select().from(megaModuleConfigs).where(eq(megaModuleConfigs.id, id)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Modul tidak ditemukan.' });
    if (existing[0].isCorePermanent) {
      return res.status(400).json({ error: '20 Modul Inti PT GENVAR WORLD bersifat permanen dan tidak boleh dihapus (gunakan toggle Aktif/Nonaktif).' });
    }
    await db.delete(megaModuleConfigs).where(eq(megaModuleConfigs.id, id));
    await logActivity(req.user!.uid, req.user!.email || '', 'DELETE_MODULE', 'GENVAR MODULE MANAGER', `Deleted ${existing[0].slug}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('[MEGA] delete module error:', error);
    res.status(500).json({ error: 'Gagal menghapus modul kustom.' });
  }
});

// 11. GLOBAL APPEARANCE SETTINGS & 8-ROLE RBAC CONSOLE
megaRouter.get('/appearance', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const rows = await db
      .select()
      .from(megaGlobalAppearance)
      .where(eq(megaGlobalAppearance.configKey, 'default'))
      .limit(1);
    res.json({ appearance: rows[0] || null });
  } catch (error) {
    console.error('[MEGA] get appearance error:', error);
    res.status(500).json({ error: 'Gagal memuat pengaturan tampilan global.' });
  }
});

megaRouter.patch('/appearance', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const existing = await db
      .select()
      .from(megaGlobalAppearance)
      .where(eq(megaGlobalAppearance.configKey, 'default'))
      .limit(1);
    const prev = existing[0];
    if (!prev) return res.status(404).json({ error: 'Default appearance not found' });

    const {
      brandName,
      slogan,
      parentCompany,
      companyEmail,
      companyWebsite,
      companyAddress,
      logoUrl,
      backgroundUrl,
      heroBannerUrl,
      themeMode,
      royalBlueColor,
      electricBlueColor,
      emeraldGreenColor,
      silverColor,
      fontFamily,
      layoutMode,
      customMenuJson,
      customPagesJson,
    } = req.body;

    for (const u of [logoUrl, backgroundUrl, heroBannerUrl, companyWebsite]) {
      if (u !== undefined) {
        const check = validateSafeMegaUrl(String(u || ''));
        if (!check.valid) return res.status(400).json({ error: check.reason });
      }
    }

    const updated = await db
      .update(megaGlobalAppearance)
      .set({
        brandName: brandName !== undefined ? String(brandName).trim() : prev.brandName,
        slogan: slogan !== undefined ? String(slogan).trim() : prev.slogan,
        parentCompany: parentCompany !== undefined ? String(parentCompany).trim() : prev.parentCompany,
        companyEmail: companyEmail !== undefined ? String(companyEmail).trim() : prev.companyEmail,
        companyWebsite: companyWebsite !== undefined ? validateSafeMegaUrl(String(companyWebsite)).cleaned : prev.companyWebsite,
        companyAddress: companyAddress !== undefined ? String(companyAddress).trim() : prev.companyAddress,
        logoUrl: logoUrl !== undefined ? validateSafeMegaUrl(String(logoUrl)).cleaned : prev.logoUrl,
        backgroundUrl: backgroundUrl !== undefined ? validateSafeMegaUrl(String(backgroundUrl)).cleaned : prev.backgroundUrl,
        heroBannerUrl: heroBannerUrl !== undefined ? validateSafeMegaUrl(String(heroBannerUrl)).cleaned : prev.heroBannerUrl,
        themeMode: ['dark_navy', 'midnight_royal', 'crystal_light'].includes(String(themeMode)) ? String(themeMode) : prev.themeMode,
        royalBlueColor: royalBlueColor !== undefined ? String(royalBlueColor) : prev.royalBlueColor,
        electricBlueColor: electricBlueColor !== undefined ? String(electricBlueColor) : prev.electricBlueColor,
        emeraldGreenColor: emeraldGreenColor !== undefined ? String(emeraldGreenColor) : prev.emeraldGreenColor,
        silverColor: silverColor !== undefined ? String(silverColor) : prev.silverColor,
        fontFamily: fontFamily !== undefined ? String(fontFamily) : prev.fontFamily,
        layoutMode: layoutMode !== undefined ? String(layoutMode) : prev.layoutMode,
        customMenuJson: Array.isArray(customMenuJson) ? customMenuJson : prev.customMenuJson,
        customPagesJson: Array.isArray(customPagesJson) ? customPagesJson : prev.customPagesJson,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(megaGlobalAppearance.configKey, 'default'))
      .returning();

    await createMegaNotification({
      userId: null,
      category: 'admin_audit',
      moduleSlug: 'mega_global_settings',
      title: 'Tampilan & Identitas Global Diperbarui',
      message: `Disimpan oleh ${req.user?.email} (${updated[0].themeMode} · ${updated[0].fontFamily}).`,
    });
    await logActivity(req.user!.uid, req.user!.email || '', 'UPDATE_GLOBAL_APPEARANCE', 'Global Settings', 'Updated visual identity');

    res.json({ appearance: updated[0] });
  } catch (error) {
    console.error('[MEGA] update appearance error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan tampilan global.' });
  }
});

// 12. 8-ROLE RBAC & AUDIT LOGS CONSOLE
megaRouter.get('/rbac/overview', requireAuth, requireOwnerOrAdmin, async (_req: AuthRequest, res) => {
  try {
    const [allUsers, auditLogs, modulesCount] = await Promise.all([
      listAllUsers(),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(60),
      db.select({ count: sql<number>`count(*)::int` }).from(megaModuleConfigs),
    ]);
    res.json({
      roles: MEGA_ROLES,
      users: allUsers,
      auditLogs,
      modulesCount: modulesCount[0]?.count || 0,
    });
  } catch (error) {
    console.error('[MEGA] rbac overview error:', error);
    res.status(500).json({ error: 'Gagal memuat konsol RBAC.' });
  }
});

megaRouter.patch('/rbac/users/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { role } = req.body;
    if (!role || !MEGA_ROLES.includes(role)) {
      return res.status(400).json({ error: `Role harus salah satu dari: ${MEGA_ROLES.join(', ')}` });
    }
    const callerEmail = (req.user?.email || '').toLowerCase();
    if (role === 'super_admin' && !OWNER_EMAILS.includes(callerEmail)) {
      return res.status(403).json({ error: 'Hanya Pemilik Utama PT GENVAR WORLD yang dapat menetapkan role super_admin.' });
    }

    const updated = await db
      .update(users)
      .set({ role: String(role), updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    if (!updated.length) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

    await createMegaNotification({
      userId: id,
      category: 'security',
      moduleSlug: 'genvar_security',
      title: 'Perubahan Hak Akses Akun',
      message: `Role akun Anda di PT GENVAR WORLD kini menjadi: ${role}.`,
    });
    await logActivity(req.user!.uid, req.user!.email || '', 'UPDATE_USER_ROLE', 'RBAC', `User #${id} -> ${role}`);

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('[MEGA] update user role error:', error);
    res.status(500).json({ error: 'Gagal mengubah role pengguna.' });
  }
});

// 13. INTEGRATED CALENDAR QUICK EVENTS (Reuses future_calendar_events safely)
megaRouter.get('/calendar', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(futureCalendarEvents)
      .where(eq(futureCalendarEvents.userId, req.dbUser.id))
      .orderBy(desc(futureCalendarEvents.id))
      .limit(80);
    res.json({ events: rows });
  } catch (error) {
    console.error('[MEGA] calendar fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat kalender terpadu.' });
  }
});

megaRouter.post('/calendar', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, eventCategory = 'activity', eventDate, eventTime = '09:00', timezone = 'Asia/Jakarta', notes = '' } =
      req.body;
    if (!title || !eventDate) {
      return res.status(400).json({ error: 'Judul dan tanggal acara wajib diisi.' });
    }
    const inserted = await db
      .insert(futureCalendarEvents)
      .values({
        userId: req.dbUser.id,
        title: String(title).trim(),
        eventCategory: String(eventCategory),
        eventDate: String(eventDate),
        eventTime: String(eventTime),
        timezone: String(timezone),
        reminderMinutesBefore: 30,
        notes: String(notes).trim(),
        isDone: false,
      })
      .returning();

    await createMegaNotification({
      userId: req.dbUser.id,
      category: 'schedule',
      moduleSlug: 'mega_dashboard_3d',
      title: `Pengingat Terjadwal: ${String(title).trim()}`,
      message: `${eventDate} · ${eventTime} (${timezone})`,
    });
    res.status(201).json({ event: inserted[0] });
  } catch (error) {
    console.error('[MEGA] calendar create error:', error);
    res.status(500).json({ error: 'Gagal menyimpan jadwal kalender.' });
  }
});

// 14. LIVE WEATHER + AIR QUALITY PROXY (Open-Meteo + AQI, Honest Timestamps & Sources)
megaRouter.get('/weather-live', async (req, res) => {
  try {
    const lat = Math.max(-90, Math.min(90, Number(req.query.lat) || -6.2088));
    const lon = Math.max(-180, Math.min(180, Number(req.query.lon) || 106.8456));
    const city = String(req.query.city || 'Jakarta').trim().slice(0, 80);

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,apparent_temperature&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto&forecast_days=5`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,european_aqi`;

    const [wRes, aRes] = await Promise.allSettled([
      fetch(weatherUrl, { signal: AbortSignal.timeout(7000) }),
      fetch(aqiUrl, { signal: AbortSignal.timeout(7000) }),
    ]);

    if (wRes.status !== 'fulfilled' || !wRes.value.ok) {
      return res.status(502).json({
        connected: false,
        error: 'Feed Open-Meteo sementara tidak dapat dijangkau.',
        fetchedAt: new Date().toISOString(),
      });
    }
    const wData = await wRes.value.json();
    const aData = aRes.status === 'fulfilled' && aRes.value.ok ? await aRes.value.json() : null;

    res.json({
      connected: true,
      city,
      latitude: lat,
      longitude: lon,
      current: wData.current || {},
      daily: wData.daily || {},
      airQuality: aData?.current || null,
      source: 'Open-Meteo Weather & Air Quality API',
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[MEGA] weather-live error:', error);
    res.status(502).json({
      connected: false,
      error: 'Gagal mengambil data cuaca real-time.',
      fetchedAt: new Date().toISOString(),
    });
  }
});

// 15. REAL AUCTION BIDDING (Authenticated PostgreSQL Bid Verification)
megaRouter.post('/auction/bid', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { itemId, bidAmount } = req.body;
    const numericBid = Math.round(Number(bidAmount));
    if (!itemId || !Number.isFinite(numericBid) || numericBid <= 0) {
      return res.status(400).json({ error: 'ID item lelang dan nominal penawaran wajib valid.' });
    }

    const found = await db
      .select()
      .from(megaModuleRecords)
      .where(and(eq(megaModuleRecords.id, Number(itemId)), eq(megaModuleRecords.moduleSlug, 'genvar_auction')))
      .limit(1);

    if (!found.length) {
      return res.status(404).json({ error: 'Lot lelang tidak ditemukan.' });
    }
    const lot = found[0];
    if (numericBid <= Number(lot.amountValue || 0)) {
      return res.status(400).json({
        error: `Penawaran harus lebih tinggi dari harga tertinggi saat ini (${lot.amountValue}).`,
      });
    }

    const updated = await db
      .update(megaModuleRecords)
      .set({
        amountValue: numericBid,
        subtitle: `Penawar Tertinggi: ${req.dbUser.displayName} · ${new Date().toLocaleTimeString('id-ID')}`,
        updatedAt: new Date(),
      })
      .where(eq(megaModuleRecords.id, lot.id))
      .returning();

    const bidRecord = await db
      .insert(megaModuleRecords)
      .values({
        moduleSlug: 'genvar_auction',
        recordKind: 'auction_bid',
        category: 'Riwayat Bidding',
        subcategory: lot.title,
        title: `Bid ${lot.title}`,
        subtitle: `Penawar: ${req.dbUser.displayName}`,
        description: `Penawaran terautentikasi untuk lot #${lot.id}`,
        amountValue: numericBid,
        currency: 'IDR',
        status: 'leading',
        isPrivate: false,
        ownerUserId: req.dbUser.id,
        ownerName: req.dbUser.displayName,
        metadataJson: { lotId: lot.id, bidderEmail: req.dbUser.email },
      })
      .returning();

    await createMegaNotification({
      userId: req.dbUser.id,
      category: 'activity',
      moduleSlug: 'genvar_auction',
      title: `Penawaran Lelang Tercatat: ${lot.title}`,
      message: `Nominal penawaran Anda: Rp ${numericBid.toLocaleString('id-ID')}`,
    });
    await logActivity(req.user!.uid, req.user!.email || '', 'AUCTION_BID', 'GENVAR AUCTION', `Lot #${lot.id} -> ${numericBid}`);

    res.status(201).json({ lot: updated[0], bid: bidRecord[0] });
  } catch (error) {
    console.error('[MEGA] auction bid error:', error);
    res.status(500).json({ error: 'Gagal memproses penawaran lelang.' });
  }
});

// 16. MODULE ACTIVITY & NOTIFICATIONS FEED
megaRouter.get('/module-activity', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const moduleSlug = String(req.query.moduleSlug || '').trim();
    const userId = req.dbUser?.id || null;

    const [logs, notifs] = await Promise.all([
      moduleSlug
        ? db
            .select()
            .from(activityLogs)
            .where(ilike(activityLogs.targetModule, `%${moduleSlug}%`))
            .orderBy(desc(activityLogs.createdAt))
            .limit(25)
        : db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(25),
      db
        .select()
        .from(megaNotifications)
        .where(
          and(
            moduleSlug ? eq(megaNotifications.moduleSlug, moduleSlug) : undefined,
            userId ? or(eq(megaNotifications.userId, userId), isNull(megaNotifications.userId)) : isNull(megaNotifications.userId)
          )
        )
        .orderBy(desc(megaNotifications.createdAt))
        .limit(20),
    ]);

    res.json({ activityLogs: logs, notifications: notifs });
  } catch (error) {
    console.error('[MEGA] module activity error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat aktivitas modul.' });
  }
});

// 17. LIVE CROSS-MODULE ANALYTICS OVERVIEW
megaRouter.get('/analytics-overview', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const userId = req.dbUser?.id || null;
    const [stats, roleDistRaw, recentDailyRaw] = await Promise.all([
      computeMegaDashboardStats(userId),
      db
        .select({
          role: users.role,
          count: sql<number>`count(*)::int`,
        })
        .from(users)
        .groupBy(users.role),
      db
        .select({
          day: sql<string>`to_char(${activityLogs.createdAt}, 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::int`,
        })
        .from(activityLogs)
        .groupBy(sql`to_char(${activityLogs.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(desc(sql`to_char(${activityLogs.createdAt}, 'YYYY-MM-DD')`))
        .limit(10),
    ]);

    const categoryTotals: Record<string, { category: string; modules: number; records: number }> = {};
    for (const m of stats.moduleCounts) {
      const cat = m.categoryGroup || 'Lainnya';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = { category: cat, modules: 0, records: 0 };
      }
      categoryTotals[cat].modules += 1;
      categoryTotals[cat].records += Number(m.count) || 0;
    }

    res.json({
      stats,
      categorySummary: Object.values(categoryTotals),
      roleDistribution: roleDistRaw,
      activityTrend: recentDailyRaw.reverse(),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[MEGA] analytics overview error:', error);
    res.status(500).json({ error: 'Gagal memuat analitik ekosistem.' });
  }
});

// 18. MASTER CONTROL CENTER OVERVIEW (Super Admin / Owner / Direktur)
megaRouter.get('/master-overview', requireAuth, requireOwnerOrAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureMegaBootstrap();
    const [modulesList, allUsers, governanceRows, auditLogs, tableCounts] = await Promise.all([
      db.select().from(megaModuleConfigs).orderBy(megaModuleConfigs.sortOrder),
      listAllUsers(),
      db
        .select()
        .from(megaModuleRecords)
        .where(eq(megaModuleRecords.moduleSlug, 'genvar_governance'))
        .orderBy(desc(megaModuleRecords.createdAt))
        .limit(40),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(50),
      Promise.all([
        db.select({ c: sql<number>`count(*)::int` }).from(users),
        db.select({ c: sql<number>`count(*)::int` }).from(megaModuleConfigs),
        db.select({ c: sql<number>`count(*)::int` }).from(megaModuleRecords),
        db.select({ c: sql<number>`count(*)::int` }).from(megaCloudFiles),
        db.select({ c: sql<number>`count(*)::int` }).from(megaNotifications),
        db.select({ c: sql<number>`count(*)::int` }).from(activityLogs),
      ]),
    ]);

    res.json({
      modules: modulesList,
      users: allUsers,
      divisions: governanceRows,
      auditLogs,
      roles: MEGA_ROLES,
      databaseTables: [
        { table: 'users', rows: tableCounts[0][0]?.c || 0 },
        { table: 'mega_module_configs', rows: tableCounts[1][0]?.c || 0 },
        { table: 'mega_module_records', rows: tableCounts[2][0]?.c || 0 },
        { table: 'mega_cloud_files', rows: tableCounts[3][0]?.c || 0 },
        { table: 'mega_notifications', rows: tableCounts[4][0]?.c || 0 },
        { table: 'activity_logs', rows: tableCounts[5][0]?.c || 0 },
      ],
    });
  } catch (error) {
    console.error('[MEGA] master overview error:', error);
    res.status(500).json({ error: 'Gagal memuat Master Control Center.' });
  }
});
