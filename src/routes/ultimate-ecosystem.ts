import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  gfwAccountsAndLedger,
  gfwBusinessRecords,
  megaModuleConfigs,
  ptgwHorrorEntries,
  ptgwLifeFamilyRecords,
  ptgwMasjidDirectory,
  ptgwOrgUnits,
  ptgwPartnershipsAndDocs,
  ptgwRoadmapAndProjects,
  ptgwStrategySettings,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  ensureUltimateEcosystemBootstrap,
  isValidSafeUrl,
  slugifyClean,
} from '../lib/ultimate-ecosystem-engine.ts';

export const ultimateEcosystemRouter = Router();

const uecRateBuckets = new Map<string, number[]>();
function createLimiter(maxReq: number, windowMs: number) {
  return (
    req: AuthRequest,
    res: import('express').Response,
    next: import('express').NextFunction
  ) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (uecRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu sebentar.',
      });
    }
    hits.push(now);
    uecRateBuckets.set(key, hits);
    next();
  };
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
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

// 1. BOOTSTRAP
ultimateEcosystemRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureUltimateEcosystemBootstrap();

    const [
      settingsRows,
      orgRows,
      roadmapRows,
      partnerDocRows,
      horrorPublicRows,
      masjidRows,
      userCountRows,
      moduleCountRows,
    ] = await Promise.all([
      db
        .select()
        .from(ptgwStrategySettings)
        .where(eq(ptgwStrategySettings.moduleKey, 'genvar_strategi_struktur'))
        .limit(1),
      db.select().from(ptgwOrgUnits).orderBy(asc(ptgwOrgUnits.tierLevel), asc(ptgwOrgUnits.sortOrder)),
      db.select().from(ptgwRoadmapAndProjects).orderBy(asc(ptgwRoadmapAndProjects.id)),
      db.select().from(ptgwPartnershipsAndDocs).orderBy(desc(ptgwPartnershipsAndDocs.createdAt)),
      db
        .select()
        .from(ptgwHorrorEntries)
        .where(eq(ptgwHorrorEntries.isPublic, true))
        .orderBy(desc(ptgwHorrorEntries.id)),
      db.select().from(ptgwMasjidDirectory).orderBy(asc(ptgwMasjidDirectory.id)),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(megaModuleConfigs)
        .where(eq(megaModuleConfigs.isEnabled, true)),
    ]);

    const uid = req.dbUser?.id || null;
    const isAdminOrOwner =
      req.dbUser?.role === 'super_admin' ||
      req.dbUser?.role === 'admin_gjtv' ||
      req.dbUser?.role === 'owner';

    // Strict privacy: filter non-public partnerships/docs unless admin or creator
    const visiblePartnersAndDocs = partnerDocRows.filter((row) => {
      if (row.isPublicLegacy || row.docKind === 'legacy_pillar') return true;
      if (isAdminOrOwner) return true;
      if (uid && row.userId === uid) return true;
      return false;
    });

    let horrorMyEntries: typeof horrorPublicRows = [];
    let lifeMyRecords: Array<typeof ptgwLifeFamilyRecords.$inferSelect> = [];
    let userLedgerCount = 0;
    let userLedgerBalanceIdr = 0;
    let userBusinessRecordsCount = 0;
    let userAuditLogsCount = 0;

    if (uid) {
      const [myHorror, myLife, myLedger, myBiz, myLogs] = await Promise.all([
        db
          .select()
          .from(ptgwHorrorEntries)
          .where(eq(ptgwHorrorEntries.userId, uid))
          .orderBy(desc(ptgwHorrorEntries.createdAt)),
        db
          .select()
          .from(ptgwLifeFamilyRecords)
          .where(eq(ptgwLifeFamilyRecords.userId, uid))
          .orderBy(desc(ptgwLifeFamilyRecords.createdAt)),
        db.select().from(gfwAccountsAndLedger).where(eq(gfwAccountsAndLedger.userId, uid)),
        db.select().from(gfwBusinessRecords).where(eq(gfwBusinessRecords.userId, uid)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(activityLogs)
          .where(eq(activityLogs.actorEmail, req.dbUser!.email)),
      ]);
      horrorMyEntries = myHorror;
      lifeMyRecords = myLife;
      userLedgerCount = myLedger.length;
      userBusinessRecordsCount = myBiz.length;
      userAuditLogsCount = myLogs[0]?.count || 0;
      for (const l of myLedger) {
        if (l.status === 'recorded' || l.status === 'verified_settled') {
          if (l.entryKind === 'income' || l.entryKind === 'account_open') {
            userLedgerBalanceIdr += Number(l.amountIdrEquiv || 0);
          } else if (l.entryKind === 'expense') {
            userLedgerBalanceIdr -= Number(l.amountIdrEquiv || 0);
          }
        }
      }
      userLedgerBalanceIdr = Math.max(0, Number(userLedgerBalanceIdr.toFixed(2)));
    }

    res.json({
      settings: settingsRows[0] || null,
      orgUnits: orgRows,
      roadmapAndProjects: roadmapRows,
      partnershipsAndDocs: visiblePartnersAndDocs,
      horrorPublicEntries: horrorPublicRows,
      horrorMyEntries,
      lifeMyRecords,
      masjidDirectory: masjidRows,
      liveDbStats: {
        registeredUsersCount: userCountRows[0]?.count || 0,
        activeModulesCount: moduleCountRows[0]?.count || 0,
        openPartnershipsCount: partnerDocRows.filter((p) => p.docKind === 'partnership_proposal').length,
        userLedgerCount,
        userLedgerBalanceIdr,
        userBusinessRecordsCount,
        userAuditLogsCount,
      },
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (err) {
    console.error('Ultimate ecosystem bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data Ultimate Ecosystem Command.' });
  }
});

// 2. ADMIN STRATEGY SETTINGS UPDATE
ultimateEcosystemRouter.patch('/strategy/settings', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureUltimateEcosystemBootstrap();
    const { companyName, mainControlTitle, tagline, successMotto, vision, mission } = req.body || {};
    const existing = await db
      .select()
      .from(ptgwStrategySettings)
      .where(eq(ptgwStrategySettings.moduleKey, 'genvar_strategi_struktur'))
      .limit(1);
    const cur = existing[0];
    if (!cur) return res.status(404).json({ error: 'Settings tidak ditemukan.' });

    const [updated] = await db
      .update(ptgwStrategySettings)
      .set({
        companyName: typeof companyName === 'string' && companyName.trim() ? companyName.trim() : cur.companyName,
        mainControlTitle:
          typeof mainControlTitle === 'string' && mainControlTitle.trim()
            ? mainControlTitle.trim()
            : cur.mainControlTitle,
        tagline: typeof tagline === 'string' && tagline.trim() ? tagline.trim() : cur.tagline,
        successMotto:
          typeof successMotto === 'string' && successMotto.trim() ? successMotto.trim() : cur.successMotto,
        vision: typeof vision === 'string' && vision.trim() ? vision.trim() : cur.vision,
        mission: typeof mission === 'string' && mission.trim() ? mission.trim() : cur.mission,
        updatedByEmail: req.dbUser?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(ptgwStrategySettings.id, cur.id))
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'UPDATE_STRATEGY_SETTINGS',
      'STRATEGI_STRUKTUR_PTGW',
      `Updated strategy identity (${updated.mainControlTitle})`
    );
    res.json({ settings: updated });
  } catch (err) {
    console.error('Update strategy settings error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan strategi.' });
  }
});

// 3. ORG UNITS CRUD (RBAC Admin/Owner only — ensures no unauthorized fake names)
ultimateEcosystemRouter.post('/strategy/org', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureUltimateEcosystemBootstrap();
    const { tierLevel, unitType, code, title, holderName, parentSlug, linkedModuleId, description, operationalNotes, targetSummary, budgetIdr, status } = req.body || {};
    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Judul unit/jabatan wajib diisi.' });
    }
    const [created] = await db
      .insert(ptgwOrgUnits)
      .values({
        slug: slugifyClean(title),
        tierLevel: Math.min(4, Math.max(1, Number(tierLevel) || 4)),
        unitType: typeof unitType === 'string' ? unitType.trim() : 'division',
        code: typeof code === 'string' ? code.trim().slice(0, 20) : 'UNIT',
        title: title.trim(),
        holderName: typeof holderName === 'string' ? holderName.trim() : '',
        parentSlug: typeof parentSlug === 'string' ? parentSlug.trim() : 'pt-genvar-world',
        linkedModuleId: typeof linkedModuleId === 'string' ? linkedModuleId.trim() : '',
        description: typeof description === 'string' ? description.trim() : '',
        operationalNotes: typeof operationalNotes === 'string' ? operationalNotes.trim() : '',
        targetSummary: typeof targetSummary === 'string' ? targetSummary.trim() : '',
        budgetIdr: Number.isFinite(Number(budgetIdr)) && Number(budgetIdr) >= 0 ? Number(budgetIdr) : 0,
        status: typeof status === 'string' ? status.trim() : 'active',
        updatedByEmail: req.dbUser?.email || '',
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'CREATE_ORG_UNIT', 'STRATEGI_STRUKTUR_PTGW', created.title);
    res.status(201).json({ unit: created });
  } catch (err) {
    console.error('Create org unit error:', err);
    res.status(500).json({ error: 'Gagal menambahkan unit organisasi.' });
  }
});

ultimateEcosystemRouter.patch('/strategy/org/:id', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID unit tidak valid.' });
    const existing = await db.select().from(ptgwOrgUnits).where(eq(ptgwOrgUnits.id, id)).limit(1);
    const cur = existing[0];
    if (!cur) return res.status(404).json({ error: 'Unit organisasi tidak ditemukan.' });

    const b = req.body || {};
    const [updated] = await db
      .update(ptgwOrgUnits)
      .set({
        title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : cur.title,
        holderName: typeof b.holderName === 'string' ? b.holderName.trim() : cur.holderName,
        description: typeof b.description === 'string' ? b.description.trim() : cur.description,
        operationalNotes:
          typeof b.operationalNotes === 'string' ? b.operationalNotes.trim() : cur.operationalNotes,
        targetSummary: typeof b.targetSummary === 'string' ? b.targetSummary.trim() : cur.targetSummary,
        budgetIdr:
          b.budgetIdr !== undefined && Number.isFinite(Number(b.budgetIdr)) && Number(b.budgetIdr) >= 0
            ? Number(b.budgetIdr)
            : cur.budgetIdr,
        status: typeof b.status === 'string' && b.status.trim() ? b.status.trim() : cur.status,
        updatedByEmail: req.dbUser?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(ptgwOrgUnits.id, id))
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'UPDATE_ORG_UNIT', 'STRATEGI_STRUKTUR_PTGW', updated.title);
    res.json({ unit: updated });
  } catch (err) {
    console.error('Update org unit error:', err);
    res.status(500).json({ error: 'Gagal memperbarui unit organisasi.' });
  }
});

ultimateEcosystemRouter.delete('/strategy/org/:id', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db.delete(ptgwOrgUnits).where(eq(ptgwOrgUnits.id, id)).returning();
    if (!deleted) return res.status(404).json({ error: 'Unit tidak ditemukan.' });
    await logActivity(req.user!.uid, req.user!.email || '', 'DELETE_ORG_UNIT', 'STRATEGI_STRUKTUR_PTGW', deleted.title);
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete org unit error:', err);
    res.status(500).json({ error: 'Gagal menghapus unit organisasi.' });
  }
});

// 4. ROADMAP & STRATEGIC PLANNING CRUD
ultimateEcosystemRouter.post('/strategy/roadmap', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureUltimateEcosystemBootstrap();
    const b = req.body || {};
    if (!b.title || typeof b.title !== 'string' || !b.title.trim()) {
      return res.status(400).json({ error: 'Judul rencana/roadmap wajib diisi.' });
    }
    const [created] = await db
      .insert(ptgwRoadmapAndProjects)
      .values({
        slug: slugifyClean(b.title),
        recordKind: typeof b.recordKind === 'string' ? b.recordKind.trim() : 'strategic_plan',
        planningHorizon: typeof b.planningHorizon === 'string' ? b.planningHorizon.trim() : 'monthly',
        phaseNumber: typeof b.phaseNumber === 'string' ? b.phaseNumber.trim() : 'PLAN',
        title: b.title.trim(),
        subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim() : '',
        ownerUnit: typeof b.ownerUnit === 'string' ? b.ownerUnit.trim() : 'STRATEGI STRUKTUR PT GENVAR WORLD',
        targetKpi: typeof b.targetKpi === 'string' ? b.targetKpi.trim() : '',
        targetDate: typeof b.targetDate === 'string' ? b.targetDate.trim() : '',
        progressPct: Math.min(100, Math.max(0, Number(b.progressPct) || 0)),
        budgetIdr: Number.isFinite(Number(b.budgetIdr)) && Number(b.budgetIdr) >= 0 ? Number(b.budgetIdr) : 0,
        status: typeof b.status === 'string' ? b.status.trim() : 'planned',
        pinColor: typeof b.pinColor === 'string' ? b.pinColor.trim() : '#1D4ED8',
        notes: typeof b.notes === 'string' ? b.notes.trim() : '',
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'CREATE_STRATEGIC_PLAN', 'STRATEGI_STRUKTUR_PTGW', created.title);
    res.status(201).json({ item: created });
  } catch (err) {
    console.error('Create roadmap/plan error:', err);
    res.status(500).json({ error: 'Gagal menyimpan rencana strategis.' });
  }
});

ultimateEcosystemRouter.patch('/strategy/roadmap/:id', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const existing = await db.select().from(ptgwRoadmapAndProjects).where(eq(ptgwRoadmapAndProjects.id, id)).limit(1);
    const cur = existing[0];
    if (!cur) return res.status(404).json({ error: 'Item roadmap tidak ditemukan.' });

    const b = req.body || {};
    const [updated] = await db
      .update(ptgwRoadmapAndProjects)
      .set({
        title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : cur.title,
        subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim() : cur.subtitle,
        ownerUnit: typeof b.ownerUnit === 'string' ? b.ownerUnit.trim() : cur.ownerUnit,
        targetKpi: typeof b.targetKpi === 'string' ? b.targetKpi.trim() : cur.targetKpi,
        targetDate: typeof b.targetDate === 'string' ? b.targetDate.trim() : cur.targetDate,
        progressPct:
          b.progressPct !== undefined ? Math.min(100, Math.max(0, Number(b.progressPct) || 0)) : cur.progressPct,
        budgetIdr:
          b.budgetIdr !== undefined && Number.isFinite(Number(b.budgetIdr)) && Number(b.budgetIdr) >= 0
            ? Number(b.budgetIdr)
            : cur.budgetIdr,
        status: typeof b.status === 'string' && b.status.trim() ? b.status.trim() : cur.status,
        notes: typeof b.notes === 'string' ? b.notes.trim() : cur.notes,
        updatedAt: new Date(),
      })
      .where(eq(ptgwRoadmapAndProjects.id, id))
      .returning();

    res.json({ item: updated });
  } catch (err) {
    console.error('Update roadmap/plan error:', err);
    res.status(500).json({ error: 'Gagal memperbarui item roadmap.' });
  }
});

ultimateEcosystemRouter.delete('/strategy/roadmap/:id', requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(ptgwRoadmapAndProjects)
      .where(eq(ptgwRoadmapAndProjects.id, id))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Item tidak ditemukan.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete roadmap/plan error:', err);
    res.status(500).json({ error: 'Gagal menghapus item rencana.' });
  }
});

// 5. PARTNERSHIPS & CORPORATE LEGACY DOCS
ultimateEcosystemRouter.post('/strategy/partnerships', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureUltimateEcosystemBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const b = req.body || {};
    if (!b.title || typeof b.title !== 'string' || !b.title.trim()) {
      return res.status(400).json({ error: 'Judul proposal / dokumen wajib diisi.' });
    }
    if (b.officialUrl && !isValidSafeUrl(b.officialUrl)) {
      return res.status(400).json({ error: 'URL resmi tidak valid.' });
    }
    const isAdminOrOwner =
      req.dbUser.role === 'super_admin' ||
      req.dbUser.role === 'admin_gjtv' ||
      req.dbUser.role === 'owner';

    const docKind =
      b.docKind === 'legacy_pillar' && isAdminOrOwner
        ? 'legacy_pillar'
        : b.docKind === 'executive_report' && isAdminOrOwner
        ? 'executive_report'
        : 'partnership_proposal';

    const [created] = await db
      .insert(ptgwPartnershipsAndDocs)
      .values({
        userId: req.dbUser.id,
        docKind,
        category: typeof b.category === 'string' ? b.category.trim() : 'B2B Partner',
        organizationName: typeof b.organizationName === 'string' ? b.organizationName.trim() : '',
        contactName: typeof b.contactName === 'string' ? b.contactName.trim() : req.dbUser.displayName,
        contactEmail: typeof b.contactEmail === 'string' ? b.contactEmail.trim() : req.dbUser.email,
        countryCode: typeof b.countryCode === 'string' ? b.countryCode.trim().toUpperCase().slice(0, 6) : 'ID',
        title: b.title.trim(),
        summary: typeof b.summary === 'string' ? b.summary.trim() : '',
        body: typeof b.body === 'string' ? b.body.trim() : '',
        officialUrl: typeof b.officialUrl === 'string' ? b.officialUrl.trim() : '',
        valueIdr: Number.isFinite(Number(b.valueIdr)) && Number(b.valueIdr) >= 0 ? Number(b.valueIdr) : 0,
        status: isAdminOrOwner && typeof b.status === 'string' ? b.status.trim() : 'submitted_review',
        isPublicLegacy: docKind === 'legacy_pillar',
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'SUBMIT_PARTNERSHIP_DOC', 'STRATEGI_STRUKTUR_PTGW', created.title);
    res.status(201).json({ item: created });
  } catch (err) {
    console.error('Submit partnership error:', err);
    res.status(500).json({ error: 'Gagal mengirim proposal / dokumen kemitraan.' });
  }
});

ultimateEcosystemRouter.delete('/strategy/partnerships/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const existing = await db
      .select()
      .from(ptgwPartnershipsAndDocs)
      .where(eq(ptgwPartnershipsAndDocs.id, id))
      .limit(1);
    const cur = existing[0];
    if (!cur) return res.status(404).json({ error: 'Dokumen tidak ditemukan.' });

    const isAdminOrOwner =
      req.dbUser.role === 'super_admin' ||
      req.dbUser.role === 'admin_gjtv' ||
      req.dbUser.role === 'owner';
    if (!isAdminOrOwner && cur.userId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Tidak memiliki izin menghapus item ini.' });
    }
    await db.delete(ptgwPartnershipsAndDocs).where(eq(ptgwPartnershipsAndDocs.id, id));
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete partnership error:', err);
    res.status(500).json({ error: 'Gagal menghapus dokumen kemitraan.' });
  }
});

// 6. GENVAR AI STRATEGY ASSISTANT (Facts vs Assumptions vs Predictions)
ultimateEcosystemRouter.post('/strategy/ai', createLimiter(15, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { mode, prompt, businessContext } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      return res.status(400).json({ error: 'Tuliskan pertanyaan atau konteks strategi Anda.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi di server untuk GENVAR AI Strategy Assistant.',
      });
    }

    const activeUnits = await db.select().from(ptgwOrgUnits);
    const roadmap = await db.select().from(ptgwRoadmapAndProjects);

    const sysInstruction = `Anda adalah GENVAR AI Strategy Assistant di STRATEGI STRUKTUR PT GENVAR WORLD.
ATURAN WAJIB:
1. Pisahkan jawaban secara tegas menjadi tiga bagian:
   - FAKTA TERVERIFIKASI (hanya berdasarkan struktur sistem saat ini: ${activeUnits.length} unit/departemen terdaftar, ${roadmap.length} item roadmap/rencana, ekosistem 92 modul)
   - ASUMSI STRATEGIS (asumsi yang perlu divalidasi oleh pemilik/tim)
   - REKOMENDASI & PROYEKSI (langkah eksekusi nyata — JANGAN mengklaim angka profit/investor/kontrak fiktif).
2. Bahasa profesional, ringkas, dan dapat ditindaklanjuti.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Mode: ${String(mode || 'ASK GENVAR AI')}\nKonteks tambahan pengguna: ${String(businessContext || '-')}\n\nPermintaan:\n${prompt.trim()}`,
      config: {
        systemInstruction: sysInstruction,
        temperature: 0.4,
      },
    });

    res.json({
      reply: response.text || 'Tidak ada respons dari model.',
      modelUsed: 'gemini-4-hydrogen',
      mode: mode || 'ASK GENVAR AI',
    });
  } catch (err) {
    console.error('AI strategy error:', err);
    res.status(500).json({ error: 'Gagal memproses analisis GENVAR AI Strategy.' });
  }
});

// 7. GENVAR HORROR — USER GALLERY SAVE & PARANORMAL VISUAL LAB (GEMINI VISION)
ultimateEcosystemRouter.post('/horror/gallery', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { title, mediaUrl, filterPreset, aiAnalysisText, summary } = req.body || {};
    if (!title || typeof title !== 'string' || !mediaUrl || typeof mediaUrl !== 'string') {
      return res.status(400).json({ error: 'Judul dan hasil gambar wajib tersedia.' });
    }
    if (!isValidSafeUrl(mediaUrl) || mediaUrl.length > 6_000_000) {
      return res.status(400).json({ error: 'Format atau ukuran gambar tidak didukung (maks ~4MB).' });
    }

    const [created] = await db
      .insert(ptgwHorrorEntries)
      .values({
        userId: req.dbUser.id,
        entryKind: 'user_photo',
        category: 'Kamera & Filter Horor',
        region: 'Galeri Privat Pengguna',
        title: title.trim().slice(0, 120),
        summary: typeof summary === 'string' ? summary.trim() : 'Hasil efek visual GENVAR HORROR',
        storyBody: '',
        mediaUrl: mediaUrl.trim(),
        filterPreset: typeof filterPreset === 'string' ? filterPreset.trim() : 'crimson_shadow',
        aiAnalysisText: typeof aiAnalysisText === 'string' ? aiAnalysisText.trim() : '',
        isPublic: false,
      })
      .returning();

    res.status(201).json({ entry: created });
  } catch (err) {
    console.error('Save horror photo error:', err);
    res.status(500).json({ error: 'Gagal menyimpan foto ke galeri GENVAR HORROR.' });
  }
});

ultimateEcosystemRouter.delete('/horror/gallery/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(ptgwHorrorEntries)
      .where(and(eq(ptgwHorrorEntries.id, id), eq(ptgwHorrorEntries.userId, req.dbUser.id)))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Foto tidak ditemukan atau bukan milik Anda.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete horror gallery error:', err);
    res.status(500).json({ error: 'Gagal menghapus entri galeri.' });
  }
});

ultimateEcosystemRouter.post('/horror/analyze', createLimiter(10, 60_000), optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { imageDataUrl } = req.body || {};
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Unggah atau tangkap gambar terlebih dahulu dalam format data URL.' });
    }
    const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Hanya mendukung gambar PNG, JPG/JPEG, atau WEBP.' });
    }
    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const base64Data = match[2];
    if (base64Data.length > 5_500_000) {
      return res.status(400).json({ error: 'Ukuran gambar terlalu besar untuk dianalisis (maks ~4MB).' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum tersedia di server untuk Paranormal Visual Lab.',
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Lakukan analisis visual Paranormal Visual Lab pada foto ini dalam bahasa Indonesia secara objektif dan menarik untuk hiburan GENVAR HORROR:
1. Jelaskan bentuk, pencahayaan, kontras, bayangan, pantulan lensa, atau artefak visual yang benar-benar terlihat di foto.
2. Jelaskan interpretasi hiburan/suasana misteri dari pola visual tersebut.
3. WAJIB tutup dengan catatan bahwa analisis ini merupakan interpretasi visual berbasis cahaya/komposisi untuk hiburan, BUKAN bukti ilmiah keberadaan makhluk supranatural.`,
            },
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
    });

    res.json({
      analysis: response.text || 'Tidak ada hasil analisis visual.',
      modelUsed: 'gemini-4-hydrogen',
      disclaimer:
        'Interpretasi visual berbasis pencahayaan, bayangan & refleksi kamera untuk hiburan — bukan bukti supranatural.',
    });
  } catch (err) {
    console.error('Horror visual lab error:', err);
    res.status(500).json({ error: 'Gagal menganalisis foto di Paranormal Visual Lab.' });
  }
});

// 8. GENVAR LIFE — STRICT PRIVATE FAMILY RECORDS (userId isolated)
ultimateEcosystemRouter.post('/life/records', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const b = req.body || {};
    if (!b.title || typeof b.title !== 'string' || !b.title.trim()) {
      return res.status(400).json({ error: 'Judul catatan keluarga wajib diisi.' });
    }
    if (b.mediaUrl && (!isValidSafeUrl(b.mediaUrl) || String(b.mediaUrl).length > 5_000_000)) {
      return res.status(400).json({ error: 'URL foto atau ukuran file tidak valid.' });
    }

    const [created] = await db
      .insert(ptgwLifeFamilyRecords)
      .values({
        userId: req.dbUser.id,
        recordKind: typeof b.recordKind === 'string' ? b.recordKind.trim() : 'milestone',
        stageId: typeof b.stageId === 'string' ? b.stageId.trim() : 'family',
        memberName: typeof b.memberName === 'string' ? b.memberName.trim() : '',
        relationLabel: typeof b.relationLabel === 'string' ? b.relationLabel.trim() : '',
        title: b.title.trim(),
        description: typeof b.description === 'string' ? b.description.trim() : '',
        eventDate: typeof b.eventDate === 'string' ? b.eventDate.trim() : '',
        mediaUrl: typeof b.mediaUrl === 'string' ? b.mediaUrl.trim() : '',
        isPrivate: b.isPrivate !== false,
      })
      .returning();

    res.status(201).json({ record: created });
  } catch (err) {
    console.error('Create GENVAR LIFE record error:', err);
    res.status(500).json({ error: 'Gagal menyimpan catatan keluarga privat.' });
  }
});

ultimateEcosystemRouter.delete('/life/records/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(ptgwLifeFamilyRecords)
      .where(and(eq(ptgwLifeFamilyRecords.id, id), eq(ptgwLifeFamilyRecords.userId, req.dbUser.id)))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Catatan keluarga tidak ditemukan.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete GENVAR LIFE record error:', err);
    res.status(500).json({ error: 'Gagal menghapus catatan keluarga.' });
  }
});

// 9. GENVAR MASJID & KA'BAH — COMMUNITY MOSQUE DOCUMENTATION UPLOAD
ultimateEcosystemRouter.post('/masjid/docs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const b = req.body || {};
    if (!b.name || typeof b.name !== 'string' || !b.name.trim()) {
      return res.status(400).json({ error: 'Nama masjid wajib diisi.' });
    }
    if (b.imageUrl && (!isValidSafeUrl(b.imageUrl) || String(b.imageUrl).length > 5_000_000)) {
      return res.status(400).json({ error: 'URL atau ukuran foto tidak valid.' });
    }
    if (b.officialUrl && !isValidSafeUrl(b.officialUrl)) {
      return res.status(400).json({ error: 'URL situs resmi masjid tidak valid.' });
    }

    const [created] = await db
      .insert(ptgwMasjidDirectory)
      .values({
        userId: req.dbUser.id,
        categorySlug: typeof b.categorySlug === 'string' ? b.categorySlug.trim() : 'MASJID INDONESIA',
        name: b.name.trim(),
        city: typeof b.city === 'string' ? b.city.trim() : '',
        country: typeof b.country === 'string' ? b.country.trim() : 'Indonesia',
        builtYear: typeof b.builtYear === 'string' ? b.builtYear.trim() : '',
        architecturalStyle: typeof b.architecturalStyle === 'string' ? b.architecturalStyle.trim() : '',
        summary: typeof b.summary === 'string' ? b.summary.trim() : '',
        historyBody: typeof b.historyBody === 'string' ? b.historyBody.trim() : '',
        officialUrl: typeof b.officialUrl === 'string' ? b.officialUrl.trim() : '',
        imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl.trim() : '',
        lat: Number.isFinite(Number(b.lat)) ? Number(b.lat) : -6.1702,
        lng: Number.isFinite(Number(b.lng)) ? Number(b.lng) : 106.8314,
        isOfficial: false,
      })
      .returning();

    res.status(201).json({ masjid: created });
  } catch (err) {
    console.error('Create masjid doc error:', err);
    res.status(500).json({ error: 'Gagal menambahkan dokumentasi masjid.' });
  }
});

ultimateEcosystemRouter.delete('/masjid/docs/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const existing = await db.select().from(ptgwMasjidDirectory).where(eq(ptgwMasjidDirectory.id, id)).limit(1);
    const cur = existing[0];
    if (!cur) return res.status(404).json({ error: 'Masjid tidak ditemukan.' });

    const isAdminOrOwner =
      req.dbUser.role === 'super_admin' ||
      req.dbUser.role === 'admin_gjtv' ||
      req.dbUser.role === 'owner';
    if (!isAdminOrOwner && cur.userId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Tidak memiliki izin menghapus dokumentasi ini.' });
    }
    await db.delete(ptgwMasjidDirectory).where(eq(ptgwMasjidDirectory.id, id));
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete masjid doc error:', err);
    res.status(500).json({ error: 'Gagal menghapus dokumentasi masjid.' });
  }
});
