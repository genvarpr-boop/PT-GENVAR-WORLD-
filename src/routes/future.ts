import { Router } from 'express';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  futureBusinessItems,
  futureCalculators,
  futureCalendarEvents,
  futureCollectionBoxes,
  futureCollectionItems,
  futureCustomModules,
  futureDocuments,
  futureDreams,
  futureFinancialRecords,
  futureKnowledgeItems,
  futurePlans,
  futureProductivityEntries,
  futureSettings,
  futureSkillsProgress,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  computeUserFutureOverview,
  ensureFutureBootstrap,
  evaluateSafeFormula,
  validateSafeFutureUrl,
} from '../lib/future-engine.ts';
import {
  FUTURE_COLLECTION_CATEGORIES,
  FUTURE_DOC_TYPES,
  FUTURE_KNOWLEDGE_CATEGORIES,
  FUTURE_PLANNER_CATEGORIES,
  FUTURE_SKILL_TRACKS,
} from '../lib/future-seed-data.ts';

export const futureRouter = Router();

function makeSlug(text: string, fallback = 'item'): string {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || fallback}-${Date.now().toString(36)}`;
}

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

// ========================
// PUBLIC BOOTSTRAP
// ========================
futureRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureFutureBootstrap();

    const isAdmin =
      Boolean(req.dbUser) &&
      ['super_admin', 'admin_gjtv'].includes(req.dbUser!.role);

    const [settingsRows, knowledge, calculators, customModules] = await Promise.all([
      db.select().from(futureSettings).limit(1),
      db
        .select()
        .from(futureKnowledgeItems)
        .where(eq(futureKnowledgeItems.isPublished, true))
        .orderBy(desc(futureKnowledgeItems.id)),
      db
        .select()
        .from(futureCalculators)
        .where(eq(futureCalculators.isActive, true))
        .orderBy(desc(futureCalculators.id)),
      isAdmin
        ? db
            .select()
            .from(futureCustomModules)
            .orderBy(futureCustomModules.sortOrder, desc(futureCustomModules.id))
        : db
            .select()
            .from(futureCustomModules)
            .where(
              and(
                eq(futureCustomModules.isActive, true),
                eq(futureCustomModules.isPublished, true)
              )
            )
            .orderBy(futureCustomModules.sortOrder, desc(futureCustomModules.id)),
    ]);

    const visibleModules = customModules.filter((m) => {
      if (isAdmin) return true;
      if (m.roleAccess === 'admin') return false;
      if (m.roleAccess === 'authenticated') return Boolean(req.dbUser);
      return true;
    });

    res.json({
      settings: settingsRows[0] || null,
      knowledge,
      calculators,
      customModules: visibleModules,
      skillTracks: FUTURE_SKILL_TRACKS,
      categories: {
        planner: FUTURE_PLANNER_CATEGORIES,
        knowledge: FUTURE_KNOWLEDGE_CATEGORIES,
        collection: FUTURE_COLLECTION_CATEGORIES,
        docTypes: FUTURE_DOC_TYPES,
      },
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  } catch (error) {
    console.error('[FUTURE] Bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi GENVAR FUTURE & SUCCESS CENTER.' });
  }
});

// ========================
// REAL WEATHER PROXY (Open-Meteo, no synthetic weather)
// ========================
futureRouter.get('/weather', optionalAuth, async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return res.json({
        available: false,
        reason: 'Koordinat lokasi belum dipilih. Aktifkan izin lokasi atau masukkan koordinat untuk melihat cuaca nyata.',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat.toFixed(4)
    )}&longitude=${encodeURIComponent(lon.toFixed(4))}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) {
      return res.json({
        available: false,
        reason: 'Layanan cuaca eksternal sedang tidak merespons.',
      });
    }
    const payload = (await response.json()) as {
      timezone?: string;
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
    };

    if (!payload.current) {
      return res.json({ available: false, reason: 'Data cuaca tidak tersedia untuk lokasi ini.' });
    }

    res.json({
      available: true,
      source: 'Open-Meteo Live API',
      timezone: payload.timezone || 'UTC',
      temperatureC: payload.current.temperature_2m ?? null,
      humidityPct: payload.current.relative_humidity_2m ?? null,
      windSpeedKmh: payload.current.wind_speed_10m ?? null,
      weatherCode: payload.current.weather_code ?? 0,
    });
  } catch {
    res.json({
      available: false,
      reason: 'Koneksi cuaca eksternal tidak tersedia saat ini.',
    });
  }
});

// ========================
// USER REAL OVERVIEW & ANALYTICS
// ========================
futureRouter.get('/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureFutureBootstrap();
    const overview = await computeUserFutureOverview(req.dbUser.id);
    res.json(overview);
  } catch (error) {
    console.error('[FUTURE] Overview error:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan data masa depan Anda.' });
  }
});

// ========================
// 2. DREAM CENTER (CRUD)
// ========================
futureRouter.post('/dreams', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, category, photoUrl, targetMilestone, deadlineDate, progressPercent, status, journeyNotes } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul impian wajib diisi.' });
    }
    const safePhoto = validateSafeFutureUrl(photoUrl || '', { allowDataMedia: true });
    const pct = Math.max(0, Math.min(100, Math.round(Number(progressPercent) || 0)));

    const inserted = await db
      .insert(futureDreams)
      .values({
        userId: req.dbUser.id,
        title: String(title).trim(),
        category: String(category || 'Masa Depan').trim(),
        photoUrl: safePhoto,
        targetMilestone: String(targetMilestone || '').trim(),
        deadlineDate: String(deadlineDate || '').trim(),
        progressPercent: pct,
        status: ['active', 'in_progress', 'achieved', 'paused'].includes(status) ? status : pct >= 100 ? 'achieved' : 'active',
        journeyNotes: String(journeyNotes || '').trim(),
      })
      .returning();

    res.status(201).json({ dream: inserted[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan impian.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.patch('/dreams/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureDreams)
      .where(and(eq(futureDreams.id, id), eq(futureDreams.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Impian tidak ditemukan.' });

    const prev = existing[0];
    const { title, category, photoUrl, targetMilestone, deadlineDate, progressPercent, status, journeyNotes } = req.body;
    const safePhoto =
      typeof photoUrl === 'string'
        ? validateSafeFutureUrl(photoUrl, { allowDataMedia: true })
        : prev.photoUrl;
    const nextPct =
      progressPercent !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(progressPercent) || 0)))
        : prev.progressPercent;

    const updated = await db
      .update(futureDreams)
      .set({
        title: title ? String(title).trim() : prev.title,
        category: category ? String(category).trim() : prev.category,
        photoUrl: safePhoto,
        targetMilestone: targetMilestone !== undefined ? String(targetMilestone).trim() : prev.targetMilestone,
        deadlineDate: deadlineDate !== undefined ? String(deadlineDate).trim() : prev.deadlineDate,
        progressPercent: nextPct,
        status: status && ['active', 'in_progress', 'achieved', 'paused'].includes(status)
          ? status
          : nextPct >= 100
          ? 'achieved'
          : prev.status,
        journeyNotes: journeyNotes !== undefined ? String(journeyNotes).trim() : prev.journeyNotes,
        updatedAt: new Date(),
      })
      .where(and(eq(futureDreams.id, id), eq(futureDreams.userId, req.dbUser.id)))
      .returning();

    res.json({ dream: updated[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui impian.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.delete('/dreams/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db.delete(futureDreams).where(and(eq(futureDreams.id, id), eq(futureDreams.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus impian.' });
  }
});

// ========================
// 3. SUCCESS PLANNER (8+ Categories + Reorder)
// ========================
futureRouter.post('/plans', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { category, title, description, targetDate, priority, status, milestonesJson } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul rencana wajib diisi.' });
    }
    const existingCount = await db.select().from(futurePlans).where(eq(futurePlans.userId, req.dbUser.id));

    const inserted = await db
      .insert(futurePlans)
      .values({
        userId: req.dbUser.id,
        category: String(category || 'Kehidupan').trim(),
        title: String(title).trim(),
        description: String(description || '').trim(),
        targetDate: String(targetDate || '').trim(),
        priority: ['high', 'medium', 'low'].includes(priority) ? priority : 'medium',
        status: ['planned', 'in_progress', 'completed'].includes(status) ? status : 'planned',
        milestonesJson: Array.isArray(milestonesJson) ? milestonesJson : [],
        sortOrder: existingCount.length,
      })
      .returning();

    res.status(201).json({ plan: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menambah rencana sukses.' });
  }
});

futureRouter.patch('/plans/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futurePlans)
      .where(and(eq(futurePlans.id, id), eq(futurePlans.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Rencana tidak ditemukan.' });
    const prev = existing[0];
    const { category, title, description, targetDate, priority, status, milestonesJson } = req.body;

    const updated = await db
      .update(futurePlans)
      .set({
        category: category ? String(category).trim() : prev.category,
        title: title ? String(title).trim() : prev.title,
        description: description !== undefined ? String(description).trim() : prev.description,
        targetDate: targetDate !== undefined ? String(targetDate).trim() : prev.targetDate,
        priority: priority && ['high', 'medium', 'low'].includes(priority) ? priority : prev.priority,
        status: status && ['planned', 'in_progress', 'completed'].includes(status) ? status : prev.status,
        milestonesJson: Array.isArray(milestonesJson) ? milestonesJson : prev.milestonesJson,
        updatedAt: new Date(),
      })
      .where(and(eq(futurePlans.id, id), eq(futurePlans.userId, req.dbUser.id)))
      .returning();

    res.json({ plan: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui rencana.' });
  }
});

futureRouter.post('/plans/reorder', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds.map(Number) : [];
    for (let idx = 0; idx < orderedIds.length; idx++) {
      await db
        .update(futurePlans)
        .set({ sortOrder: idx, updatedAt: new Date() })
        .where(and(eq(futurePlans.id, orderedIds[idx]), eq(futurePlans.userId, req.dbUser.id)));
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal mengubah urutan rencana.' });
  }
});

futureRouter.delete('/plans/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db.delete(futurePlans).where(and(eq(futurePlans.id, id), eq(futurePlans.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus rencana.' });
  }
});

// ========================
// 4. BUSINESS SUCCESS & CUSTOM TEMPLATES
// ========================
futureRouter.post('/business', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      entryKind,
      title,
      industry,
      capitalIdr,
      revenueIdr,
      expenseIdr,
      salesTargetIdr,
      marketingStrategy,
      customerNotes,
      productsJson,
      growthNotes,
      isTemplate,
      recordMonth,
    } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Nama usaha atau templat wajib diisi.' });
    }
    const inserted = await db
      .insert(futureBusinessItems)
      .values({
        userId: req.dbUser.id,
        entryKind: String(entryKind || 'business_plan'),
        title: String(title).trim(),
        industry: String(industry || 'Umum').trim(),
        capitalIdr: Math.max(0, Math.round(Number(capitalIdr) || 0)),
        revenueIdr: Math.max(0, Math.round(Number(revenueIdr) || 0)),
        expenseIdr: Math.max(0, Math.round(Number(expenseIdr) || 0)),
        salesTargetIdr: Math.max(0, Math.round(Number(salesTargetIdr) || 0)),
        marketingStrategy: String(marketingStrategy || '').trim(),
        customerNotes: String(customerNotes || '').trim(),
        productsJson: Array.isArray(productsJson) ? productsJson : [],
        growthNotes: String(growthNotes || '').trim(),
        isTemplate: Boolean(isTemplate),
        recordMonth: String(recordMonth || new Date().toISOString().slice(0, 7)),
      })
      .returning();

    res.status(201).json({ business: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan data usaha.' });
  }
});

futureRouter.patch('/business/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureBusinessItems)
      .where(and(eq(futureBusinessItems.id, id), eq(futureBusinessItems.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Data usaha tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureBusinessItems)
      .set({
        entryKind: b.entryKind ?? prev.entryKind,
        title: b.title ? String(b.title).trim() : prev.title,
        industry: b.industry ?? prev.industry,
        capitalIdr: b.capitalIdr !== undefined ? Math.max(0, Math.round(Number(b.capitalIdr) || 0)) : prev.capitalIdr,
        revenueIdr: b.revenueIdr !== undefined ? Math.max(0, Math.round(Number(b.revenueIdr) || 0)) : prev.revenueIdr,
        expenseIdr: b.expenseIdr !== undefined ? Math.max(0, Math.round(Number(b.expenseIdr) || 0)) : prev.expenseIdr,
        salesTargetIdr: b.salesTargetIdr !== undefined ? Math.max(0, Math.round(Number(b.salesTargetIdr) || 0)) : prev.salesTargetIdr,
        marketingStrategy: b.marketingStrategy ?? prev.marketingStrategy,
        customerNotes: b.customerNotes ?? prev.customerNotes,
        productsJson: Array.isArray(b.productsJson) ? b.productsJson : prev.productsJson,
        growthNotes: b.growthNotes ?? prev.growthNotes,
        isTemplate: typeof b.isTemplate === 'boolean' ? b.isTemplate : prev.isTemplate,
        recordMonth: b.recordMonth ?? prev.recordMonth,
        updatedAt: new Date(),
      })
      .where(and(eq(futureBusinessItems.id, id), eq(futureBusinessItems.userId, req.dbUser.id)))
      .returning();

    res.json({ business: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui data usaha.' });
  }
});

futureRouter.delete('/business/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureBusinessItems)
      .where(and(eq(futureBusinessItems.id, id), eq(futureBusinessItems.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus data usaha.' });
  }
});

// ========================
// 5. FINANCIAL PLANNER
// ========================
futureRouter.post('/finance', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { recordType, category, title, amountIdr, recordDate, dueDate, notes, isSettled } = req.body;
    const allowedTypes = ['income', 'expense', 'saving', 'budget', 'debt', 'receivable', 'wealth_target'];
    if (!allowedTypes.includes(recordType)) {
      return res.status(400).json({ error: 'Jenis catatan keuangan tidak valid.' });
    }
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul catatan keuangan wajib diisi.' });
    }
    const amt = Math.max(0, Math.round(Number(amountIdr) || 0));
    const inserted = await db
      .insert(futureFinancialRecords)
      .values({
        userId: req.dbUser.id,
        recordType,
        category: String(category || 'Umum').trim(),
        title: String(title).trim(),
        amountIdr: amt,
        recordDate: String(recordDate || new Date().toISOString().slice(0, 10)),
        dueDate: String(dueDate || ''),
        notes: String(notes || '').trim(),
        isSettled: Boolean(isSettled),
      })
      .returning();

    res.status(201).json({ record: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal mencatat data keuangan.' });
  }
});

futureRouter.patch('/finance/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureFinancialRecords)
      .where(and(eq(futureFinancialRecords.id, id), eq(futureFinancialRecords.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Catatan keuangan tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureFinancialRecords)
      .set({
        category: b.category ?? prev.category,
        title: b.title ? String(b.title).trim() : prev.title,
        amountIdr: b.amountIdr !== undefined ? Math.max(0, Math.round(Number(b.amountIdr) || 0)) : prev.amountIdr,
        recordDate: b.recordDate ?? prev.recordDate,
        dueDate: b.dueDate ?? prev.dueDate,
        notes: b.notes ?? prev.notes,
        isSettled: typeof b.isSettled === 'boolean' ? b.isSettled : prev.isSettled,
        updatedAt: new Date(),
      })
      .where(and(eq(futureFinancialRecords.id, id), eq(futureFinancialRecords.userId, req.dbUser.id)))
      .returning();

    res.json({ record: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui catatan keuangan.' });
  }
});

futureRouter.delete('/finance/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureFinancialRecords)
      .where(and(eq(futureFinancialRecords.id, id), eq(futureFinancialRecords.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus catatan keuangan.' });
  }
});

// ========================
// 6. KNOWLEDGE & INSPIRATION (Admin Publish / Edit / Delete)
// ========================
futureRouter.post('/knowledge', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { category, title, summary, body, mediaType, imageUrl, mediaUrl, authorName } = req.body;
    if (!category || !title || !body) {
      return res.status(400).json({ error: 'Kategori, judul, dan isi materi wajib diisi.' });
    }
    const safeImg = validateSafeFutureUrl(imageUrl || '', { allowDataMedia: true });
    const safeMedia = validateSafeFutureUrl(mediaUrl || '', { allowDataMedia: true });

    const inserted = await db
      .insert(futureKnowledgeItems)
      .values({
        slug: makeSlug(title, 'knowledge'),
        category: String(category).trim(),
        title: String(title).trim(),
        summary: String(summary || '').trim(),
        body: String(body).trim(),
        mediaType: ['article', 'image', 'video', 'audio'].includes(mediaType) ? mediaType : 'article',
        imageUrl: safeImg,
        mediaUrl: safeMedia,
        authorName: String(authorName || req.dbUser?.displayName || 'Admin PT GENVAR WORLD').trim(),
        isPublished: true,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menerbitkan materi pengetahuan.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.delete('/knowledge/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(futureKnowledgeItems).where(eq(futureKnowledgeItems.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus materi pengetahuan.' });
  }
});

// ========================
// 8. CALENDAR & REMINDER
// ========================
futureRouter.post('/calendar', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, eventCategory, eventDate, eventTime, timezone, reminderMinutesBefore, notes } = req.body;
    if (!title || !eventDate) {
      return res.status(400).json({ error: 'Judul acara dan tanggal wajib diisi.' });
    }
    const inserted = await db
      .insert(futureCalendarEvents)
      .values({
        userId: req.dbUser.id,
        title: String(title).trim(),
        eventCategory: String(eventCategory || 'activity'),
        eventDate: String(eventDate).trim(),
        eventTime: String(eventTime || '09:00').trim(),
        timezone: String(timezone || 'Asia/Jakarta').trim(),
        reminderMinutesBefore: Math.max(0, Math.round(Number(reminderMinutesBefore) || 30)),
        notes: String(notes || '').trim(),
      })
      .returning();

    res.status(201).json({ event: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan jadwal kalender.' });
  }
});

futureRouter.patch('/calendar/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureCalendarEvents)
      .where(and(eq(futureCalendarEvents.id, id), eq(futureCalendarEvents.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureCalendarEvents)
      .set({
        title: b.title ? String(b.title).trim() : prev.title,
        eventCategory: b.eventCategory ?? prev.eventCategory,
        eventDate: b.eventDate ?? prev.eventDate,
        eventTime: b.eventTime ?? prev.eventTime,
        timezone: b.timezone ?? prev.timezone,
        reminderMinutesBefore:
          b.reminderMinutesBefore !== undefined
            ? Math.max(0, Math.round(Number(b.reminderMinutesBefore) || 0))
            : prev.reminderMinutesBefore,
        notes: b.notes ?? prev.notes,
        isDone: typeof b.isDone === 'boolean' ? b.isDone : prev.isDone,
      })
      .where(and(eq(futureCalendarEvents.id, id), eq(futureCalendarEvents.userId, req.dbUser.id)))
      .returning();

    res.json({ event: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui jadwal.' });
  }
});

futureRouter.delete('/calendar/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureCalendarEvents)
      .where(and(eq(futureCalendarEvents.id, id), eq(futureCalendarEvents.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus jadwal.' });
  }
});

// ========================
// 10. PRODUCTIVITY CENTER (With Autosave)
// ========================
futureRouter.post('/productivity', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { entryType, title, content, priority, dueDate } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul catatan atau tugas wajib diisi.' });
    }
    const inserted = await db
      .insert(futureProductivityEntries)
      .values({
        userId: req.dbUser.id,
        entryType: String(entryType || 'todo'),
        title: String(title).trim(),
        content: String(content || ''),
        priority: ['high', 'medium', 'low'].includes(priority) ? priority : 'medium',
        dueDate: String(dueDate || ''),
      })
      .returning();

    res.status(201).json({ entry: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan item produktivitas.' });
  }
});

futureRouter.put('/productivity/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureProductivityEntries)
      .where(and(eq(futureProductivityEntries.id, id), eq(futureProductivityEntries.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Item tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const nextDone = typeof b.isCompleted === 'boolean' ? b.isCompleted : prev.isCompleted;
    const updated = await db
      .update(futureProductivityEntries)
      .set({
        title: b.title !== undefined ? String(b.title).trim() || prev.title : prev.title,
        content: b.content !== undefined ? String(b.content) : prev.content,
        priority: b.priority && ['high', 'medium', 'low'].includes(b.priority) ? b.priority : prev.priority,
        dueDate: b.dueDate !== undefined ? String(b.dueDate) : prev.dueDate,
        isCompleted: nextDone,
        completedAt: nextDone && !prev.isCompleted ? new Date() : nextDone ? prev.completedAt : null,
        updatedAt: new Date(),
      })
      .where(and(eq(futureProductivityEntries.id, id), eq(futureProductivityEntries.userId, req.dbUser.id)))
      .returning();

    res.json({ entry: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan pembaruan otomatis.' });
  }
});

futureRouter.delete('/productivity/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureProductivityEntries)
      .where(and(eq(futureProductivityEntries.id, id), eq(futureProductivityEntries.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus catatan produktivitas.' });
  }
});

// ========================
// 11. SKILL DEVELOPMENT & CERTIFICATES
// ========================
futureRouter.post('/skills/lesson-toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { trackSlug, lessonId } = req.body;
    if (!trackSlug || !lessonId) {
      return res.status(400).json({ error: 'Track dan pelajaran wajib dipilih.' });
    }
    const existing = await db
      .select()
      .from(futureSkillsProgress)
      .where(and(eq(futureSkillsProgress.userId, req.dbUser.id), eq(futureSkillsProgress.trackSlug, String(trackSlug))))
      .limit(1);

    const prevList = existing[0]?.completedLessonsJson || [];
    const nextList = prevList.includes(String(lessonId))
      ? prevList.filter((l) => l !== String(lessonId))
      : [...prevList, String(lessonId)];

    if (existing.length > 0) {
      const updated = await db
        .update(futureSkillsProgress)
        .set({ completedLessonsJson: nextList, updatedAt: new Date() })
        .where(eq(futureSkillsProgress.id, existing[0].id))
        .returning();
      return res.json({ progress: updated[0] });
    }

    const inserted = await db
      .insert(futureSkillsProgress)
      .values({
        userId: req.dbUser.id,
        trackSlug: String(trackSlug),
        completedLessonsJson: nextList,
      })
      .returning();

    res.json({ progress: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui progres materi.' });
  }
});

futureRouter.post('/skills/submit-quiz', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { trackSlug, answers } = req.body as { trackSlug: string; answers: Record<string, number> };
    const track = FUTURE_SKILL_TRACKS.find((t) => t.slug === trackSlug);
    if (!track) return res.status(404).json({ error: 'Program keahlian tidak ditemukan.' });

    let correct = 0;
    for (const q of track.quiz) {
      if (Number(answers?.[q.id]) === q.correctIndex) correct++;
    }
    const score = track.quiz.length > 0 ? Math.round((correct / track.quiz.length) * 100) : 100;
    const passed = score >= 70;

    const existing = await db
      .select()
      .from(futureSkillsProgress)
      .where(and(eq(futureSkillsProgress.userId, req.dbUser.id), eq(futureSkillsProgress.trackSlug, track.slug)))
      .limit(1);

    const certCode =
      existing[0]?.certificateCode ||
      (passed ? `GFS-${track.slug.slice(0, 4).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}` : '');

    if (existing.length > 0) {
      const updated = await db
        .update(futureSkillsProgress)
        .set({
          quizScore: Math.max(existing[0].quizScore, score),
          passed: existing[0].passed || passed,
          certificateCode: certCode,
          updatedAt: new Date(),
        })
        .where(eq(futureSkillsProgress.id, existing[0].id))
        .returning();
      return res.json({ progress: updated[0], score, passed });
    }

    const inserted = await db
      .insert(futureSkillsProgress)
      .values({
        userId: req.dbUser.id,
        trackSlug: track.slug,
        completedLessonsJson: track.lessons.map((l) => l.id),
        quizScore: score,
        passed,
        certificateCode: certCode,
      })
      .returning();

    res.json({ progress: inserted[0], score, passed });
  } catch {
    res.status(500).json({ error: 'Gagal memproses evaluasi ujian.' });
  }
});

// ========================
// 12. FUTURE COLLECTION (Unlimited Boxes + Items)
// ========================
futureRouter.post('/collections/boxes', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, category, description, color } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Nama kotak koleksi wajib diisi.' });
    }
    const inserted = await db
      .insert(futureCollectionBoxes)
      .values({
        userId: req.dbUser.id,
        title: String(title).trim(),
        category: String(category || 'Ide').trim(),
        description: String(description || '').trim(),
        color: String(color || '#1D4ED8'),
      })
      .returning();
    res.status(201).json({ box: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal membuat kotak koleksi.' });
  }
});

futureRouter.patch('/collections/boxes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureCollectionBoxes)
      .where(and(eq(futureCollectionBoxes.id, id), eq(futureCollectionBoxes.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Kotak koleksi tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureCollectionBoxes)
      .set({
        title: b.title ? String(b.title).trim() : prev.title,
        category: b.category ?? prev.category,
        description: b.description ?? prev.description,
        color: b.color ?? prev.color,
        isFavorite: typeof b.isFavorite === 'boolean' ? b.isFavorite : prev.isFavorite,
        updatedAt: new Date(),
      })
      .where(and(eq(futureCollectionBoxes.id, id), eq(futureCollectionBoxes.userId, req.dbUser.id)))
      .returning();
    res.json({ box: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui kotak koleksi.' });
  }
});

futureRouter.delete('/collections/boxes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureCollectionBoxes)
      .where(and(eq(futureCollectionBoxes.id, id), eq(futureCollectionBoxes.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus kotak koleksi.' });
  }
});

futureRouter.post('/collections/items', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { boxId, title, category, content, imageUrl, documentUrl, documentName } = req.body;
    const targetBoxId = Number(boxId);
    const boxCheck = await db
      .select()
      .from(futureCollectionBoxes)
      .where(and(eq(futureCollectionBoxes.id, targetBoxId), eq(futureCollectionBoxes.userId, req.dbUser.id)))
      .limit(1);
    if (!boxCheck.length) return res.status(404).json({ error: 'Kotak koleksi tujuan tidak ditemukan.' });
    if (!title || !String(title).trim()) return res.status(400).json({ error: 'Judul isi koleksi wajib diisi.' });

    const safeImg = validateSafeFutureUrl(imageUrl || '', { allowDataMedia: true });
    const safeDoc = validateSafeFutureUrl(documentUrl || '', { allowDataMedia: true });

    const inserted = await db
      .insert(futureCollectionItems)
      .values({
        boxId: targetBoxId,
        userId: req.dbUser.id,
        title: String(title).trim(),
        category: String(category || boxCheck[0].category).trim(),
        content: String(content || ''),
        imageUrl: safeImg,
        documentUrl: safeDoc,
        documentName: String(documentName || '').trim(),
      })
      .returning();
    res.status(201).json({ item: inserted[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah isi koleksi.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.patch('/collections/items/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureCollectionItems)
      .where(and(eq(futureCollectionItems.id, id), eq(futureCollectionItems.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Item koleksi tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureCollectionItems)
      .set({
        title: b.title ? String(b.title).trim() : prev.title,
        category: b.category ?? prev.category,
        content: b.content !== undefined ? String(b.content) : prev.content,
        imageUrl: typeof b.imageUrl === 'string' ? validateSafeFutureUrl(b.imageUrl, { allowDataMedia: true }) : prev.imageUrl,
        documentUrl:
          typeof b.documentUrl === 'string'
            ? validateSafeFutureUrl(b.documentUrl, { allowDataMedia: true })
            : prev.documentUrl,
        documentName: b.documentName ?? prev.documentName,
        isFavorite: typeof b.isFavorite === 'boolean' ? b.isFavorite : prev.isFavorite,
        updatedAt: new Date(),
      })
      .where(and(eq(futureCollectionItems.id, id), eq(futureCollectionItems.userId, req.dbUser.id)))
      .returning();
    res.json({ item: updated[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui item koleksi.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.delete('/collections/items/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureCollectionItems)
      .where(and(eq(futureCollectionItems.id, id), eq(futureCollectionItems.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus item koleksi.' });
  }
});

// ========================
// 9. SMART CALCULATOR SAFE EVALUATOR
// ========================
futureRouter.post('/calculators/evaluate', optionalAuth, async (req, res) => {
  try {
    const { formulaExpr, variables } = req.body as {
      formulaExpr: string;
      variables: Record<string, number>;
    };
    const result = evaluateSafeFormula(formulaExpr, variables || {});
    res.json({ ok: true, result });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Rumus tidak dapat dihitung.';
    res.status(400).json({ error: msg });
  }
});

// ========================
// 7 & 14. GENVAR FUTURE AI & AUTOMATIC WRITING
// ========================
futureRouter.post('/ai/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Layanan AI belum dikonfigurasi pada Secrets server (GEMINI_API_KEY tidak tersedia). Anda tetap dapat menulis, mengedit, dan menyimpan seluruh dokumen secara manual.',
      });
    }

    const { taskType, prompt, contextSummary } = req.body;
    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ error: 'Instruksi atau topik AI wajib diisi.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Tugas: ${String(taskType || 'Perencanaan Masa Depan')}\n\nPermintaan Pengguna:\n${String(prompt)}\n\nKonteks Tambahan:\n${String(
        contextSummary || 'Pengguna ekosistem PT GENVAR WORLD'
      )}`,
      config: {
        systemInstruction:
          'Anda adalah GENVAR FUTURE AI dari PT GENVAR WORLD. Susun draf rencana, strategi, jadwal, analisis, atau proposal usaha yang sangat rapi, realistis, terstruktur dengan poin bernomor, mudah disunting ulang oleh manusia, dan TANPA mengarang data transaksi palsu.',
      },
    });

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'FUTURE_AI_GENERATE',
      'Genvar Future Center',
      `Task: ${taskType || 'general'}`
    );

    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghasilkan draf AI.';
    res.status(500).json({ error: msg });
  }
});

futureRouter.post('/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { docType, title, content, aiDraft, isPublicShared } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul dokumen wajib diisi.' });
    }
    const token = crypto.randomBytes(8).toString('hex');
    const inserted = await db
      .insert(futureDocuments)
      .values({
        userId: req.dbUser.id,
        docType: String(docType || 'Rencana sukses'),
        title: String(title).trim(),
        content: String(content || ''),
        aiDraft: String(aiDraft || ''),
        shareToken: token,
        isPublicShared: Boolean(isPublicShared),
      })
      .returning();
    res.status(201).json({ document: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal membuat dokumen.' });
  }
});

futureRouter.put('/documents/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureDocuments)
      .where(and(eq(futureDocuments.id, id), eq(futureDocuments.userId, req.dbUser.id)))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureDocuments)
      .set({
        docType: b.docType ?? prev.docType,
        title: b.title ? String(b.title).trim() : prev.title,
        content: b.content !== undefined ? String(b.content) : prev.content,
        aiDraft: b.aiDraft !== undefined ? String(b.aiDraft) : prev.aiDraft,
        isPublicShared: typeof b.isPublicShared === 'boolean' ? b.isPublicShared : prev.isPublicShared,
        updatedAt: new Date(),
      })
      .where(and(eq(futureDocuments.id, id), eq(futureDocuments.userId, req.dbUser.id)))
      .returning();
    res.json({ document: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal menyimpan dokumen otomatis.' });
  }
});

futureRouter.delete('/documents/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(futureDocuments)
      .where(and(eq(futureDocuments.id, id), eq(futureDocuments.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus dokumen.' });
  }
});

futureRouter.get('/documents/share/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Token tidak valid.' });
    const rows = await db
      .select({
        id: futureDocuments.id,
        docType: futureDocuments.docType,
        title: futureDocuments.title,
        content: futureDocuments.content,
        updatedAt: futureDocuments.updatedAt,
      })
      .from(futureDocuments)
      .where(and(eq(futureDocuments.shareToken, token), eq(futureDocuments.isPublicShared, true)))
      .limit(1);

    if (!rows.length) {
      return res.status(404).json({ error: 'Dokumen publik tidak ditemukan atau tidak dibagikan.' });
    }
    res.json({ document: rows[0] });
  } catch {
    res.status(500).json({ error: 'Gagal membuka tautan dokumen.' });
  }
});

// ========================
// 17. BACKUP & RESTORE
// ========================
futureRouter.get('/backup', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const overview = await computeUserFutureOverview(req.dbUser.id);
    res.json({
      exportedAt: new Date().toISOString(),
      platform: 'PT GENVAR WORLD — GENVAR FUTURE & SUCCESS CENTER',
      version: '1.0',
      data: {
        dreams: overview.dreams,
        plans: overview.plans,
        businesses: overview.businesses,
        finances: overview.finances,
        events: overview.events,
        productivity: overview.productivity,
        boxes: overview.boxes,
        boxItems: overview.boxItems,
        docs: overview.docs,
      },
    });
  } catch {
    res.status(500).json({ error: 'Gagal mengekspor cadangan data.' });
  }
});

futureRouter.post('/backup/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const payload = req.body?.data;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: 'Format file cadangan JSON tidak valid.' });
    }
    let restoredCount = 0;

    if (Array.isArray(payload.dreams)) {
      for (const d of payload.dreams.slice(0, 50)) {
        if (!d?.title) continue;
        await db.insert(futureDreams).values({
          userId: req.dbUser.id,
          title: String(d.title).slice(0, 180),
          category: String(d.category || 'Masa Depan'),
          targetMilestone: String(d.targetMilestone || ''),
          deadlineDate: String(d.deadlineDate || ''),
          progressPercent: Math.max(0, Math.min(100, Math.round(Number(d.progressPercent) || 0))),
          status: String(d.status || 'active'),
          journeyNotes: String(d.journeyNotes || ''),
        });
        restoredCount++;
      }
    }
    if (Array.isArray(payload.plans)) {
      for (const p of payload.plans.slice(0, 100)) {
        if (!p?.title) continue;
        await db.insert(futurePlans).values({
          userId: req.dbUser.id,
          category: String(p.category || 'Kehidupan'),
          title: String(p.title).slice(0, 180),
          description: String(p.description || ''),
          targetDate: String(p.targetDate || ''),
          priority: String(p.priority || 'medium'),
          status: String(p.status || 'planned'),
        });
        restoredCount++;
      }
    }
    if (Array.isArray(payload.docs)) {
      for (const doc of payload.docs.slice(0, 50)) {
        if (!doc?.title) continue;
        await db.insert(futureDocuments).values({
          userId: req.dbUser.id,
          docType: String(doc.docType || 'Catatan'),
          title: String(doc.title).slice(0, 180),
          content: String(doc.content || ''),
          shareToken: crypto.randomBytes(8).toString('hex'),
          isPublicShared: false,
        });
        restoredCount++;
      }
    }

    res.json({ ok: true, restoredCount });
  } catch {
    res.status(500).json({ error: 'Gagal memulihkan data cadangan.' });
  }
});

// ========================
// 15. SUPER ADMIN MODULE BUILDER, CALCULATORS & SETTINGS
// ========================
futureRouter.patch('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureFutureBootstrap();
    const existing = await db.select().from(futureSettings).limit(1);
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureSettings)
      .set({
        brandName: b.brandName ? String(b.brandName).trim() : prev.brandName,
        slogan: b.slogan ? String(b.slogan).trim() : prev.slogan,
        primaryColor: b.primaryColor ?? prev.primaryColor,
        electricBlueColor: b.electricBlueColor ?? prev.electricBlueColor,
        emeraldColor: b.emeraldColor ?? prev.emeraldColor,
        themePreset: b.themePreset ?? prev.themePreset,
        customCategoriesJson: Array.isArray(b.customCategoriesJson) ? b.customCategoriesJson : prev.customCategoriesJson,
        customMenusJson: Array.isArray(b.customMenusJson) ? b.customMenusJson : prev.customMenusJson,
        customChartsJson: Array.isArray(b.customChartsJson) ? b.customChartsJson : prev.customChartsJson,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(futureSettings.id, prev.id))
      .returning();

    res.json({ settings: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui pengaturan modul Future Center.' });
  }
});

futureRouter.post('/admin/modules', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      title,
      subtitle,
      iconName,
      imageUrl,
      primaryColor,
      themeStyle,
      sortOrder,
      roleAccess,
      isActive,
      isPublished,
      pagesJson,
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Nama modul baru wajib diisi.' });
    }
    const safeImg = validateSafeFutureUrl(imageUrl || '', { allowDataMedia: true });
    const inserted = await db
      .insert(futureCustomModules)
      .values({
        moduleSlug: makeSlug(title, 'mod'),
        title: String(title).trim(),
        subtitle: String(subtitle || '').trim(),
        iconName: String(iconName || 'sparkles').trim(),
        imageUrl: safeImg,
        primaryColor: String(primaryColor || '#1D4ED8'),
        themeStyle: String(themeStyle || 'glass_navy'),
        sortOrder: Math.round(Number(sortOrder) || 10),
        roleAccess: ['all', 'authenticated', 'admin'].includes(roleAccess) ? roleAccess : 'all',
        isActive: isActive !== false,
        isPublished: Boolean(isPublished),
        pagesJson: Array.isArray(pagesJson) ? pagesJson : [],
        createdByEmail: req.user?.email || '',
      })
      .returning();

    res.status(201).json({ module: inserted[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal membuat modul baru.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.patch('/admin/modules/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(futureCustomModules)
      .where(eq(futureCustomModules.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Modul tidak ditemukan.' });
    const prev = existing[0];
    const b = req.body;

    const updated = await db
      .update(futureCustomModules)
      .set({
        title: b.title ? String(b.title).trim() : prev.title,
        subtitle: b.subtitle !== undefined ? String(b.subtitle).trim() : prev.subtitle,
        iconName: b.iconName ?? prev.iconName,
        imageUrl: typeof b.imageUrl === 'string' ? validateSafeFutureUrl(b.imageUrl, { allowDataMedia: true }) : prev.imageUrl,
        primaryColor: b.primaryColor ?? prev.primaryColor,
        themeStyle: b.themeStyle ?? prev.themeStyle,
        sortOrder: b.sortOrder !== undefined ? Math.round(Number(b.sortOrder) || 0) : prev.sortOrder,
        roleAccess: b.roleAccess && ['all', 'authenticated', 'admin'].includes(b.roleAccess) ? b.roleAccess : prev.roleAccess,
        isActive: typeof b.isActive === 'boolean' ? b.isActive : prev.isActive,
        isPublished: typeof b.isPublished === 'boolean' ? b.isPublished : prev.isPublished,
        pagesJson: Array.isArray(b.pagesJson) ? b.pagesJson : prev.pagesJson,
        updatedAt: new Date(),
      })
      .where(eq(futureCustomModules.id, id))
      .returning();

    res.json({ module: updated[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui modul.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.delete('/admin/modules/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(futureCustomModules).where(eq(futureCustomModules.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus modul kustom.' });
  }
});

futureRouter.post('/admin/calculators', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, category, description, inputsJson, formulaExpr, resultUnit } = req.body;
    if (!name || !formulaExpr || !Array.isArray(inputsJson) || inputsJson.length === 0) {
      return res.status(400).json({ error: 'Nama kalkulator, input variabel, dan rumus wajib diisi.' });
    }
    const testVars: Record<string, number> = {};
    for (const inp of inputsJson) {
      testVars[String(inp.key)] = Number(inp.defaultVal) || 1;
    }
    evaluateSafeFormula(String(formulaExpr), testVars);

    const inserted = await db
      .insert(futureCalculators)
      .values({
        slug: makeSlug(name, 'calc'),
        name: String(name).trim(),
        category: String(category || 'Custom').trim(),
        description: String(description || '').trim(),
        inputsJson,
        formulaExpr: String(formulaExpr).trim(),
        resultUnit: String(resultUnit || 'IDR').trim(),
        isActive: true,
        createdByEmail: req.user?.email || '',
      })
      .returning();

    res.status(201).json({ calculator: inserted[0] });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal membuat kalkulator baru.';
    res.status(400).json({ error: msg });
  }
});

futureRouter.delete('/admin/calculators/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(futureCalculators).where(eq(futureCalculators.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus kalkulator.' });
  }
});
