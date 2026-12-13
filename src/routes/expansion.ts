import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  expansionAppDirectory,
  expansionBuildingProjects,
  expansionDeveloperAssets,
  expansionGenbumiSnapshots,
  expansionGenlokerEntries,
  expansionAccountHealthLogs,
  expansionTrustScans,
  expansionVerifiedChecks,
  megaModuleConfigs,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
} from '../middleware/auth.ts';
import { validateSafeMegaUrl } from '../lib/mega-engine.ts';
import {
  analyzeTrustRisk,
  containsProhibitedCredentialText,
  ensureExpansionBootstrap,
  fetchBmkgEarthquakes,
  fetchExchangeRates,
  fetchOpenMeteoWeather,
  fetchSpaceTelemetry,
} from '../lib/expansion-engine.ts';
import {
  GENBUMI_LOCATIONS,
  GENLOKER_COUNTRIES,
  VERIFIED_PLATFORMS_DIRECTORY,
} from '../lib/expansion-seed-data.ts';
import type { VerifiedStatusKind } from '../types/ecosystem.ts';
import {
  createSharedGeminiClient,
  hasGeminiConfigured,
  isValidEnvSecretValue,
  resolveFirstValidEnv,
  resolveGoogleMapsKey,
  resolveWhatsAppToken,
} from '../lib/api-center-engine.ts';

export const expansionRouter = Router();

function getGeminiClient(): GoogleGenAI | null {
  return createSharedGeminiClient();
}

const VALID_VERIFIED_STATUSES: VerifiedStatusKind[] = [
  'Terverifikasi oleh platform',
  'Belum terverifikasi',
  'Tidak dapat dipastikan',
  'Menunggu pemeriksaan',
];

// 1. EXPANSION BOOTSTRAP & RUNTIME TELEMETRY (Never exposes raw secrets)
expansionRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureExpansionBootstrap();
    const [
      jobsRows,
      buildingRows,
      appsRows,
      devRows,
      modulesRows,
      scansCountRows,
    ] = await Promise.all([
      db.select({ id: expansionGenlokerEntries.id }).from(expansionGenlokerEntries),
      db.select({ id: expansionBuildingProjects.id }).from(expansionBuildingProjects),
      db.select({ id: expansionAppDirectory.id }).from(expansionAppDirectory),
      db.select({ id: expansionDeveloperAssets.id }).from(expansionDeveloperAssets),
      db.select({ id: megaModuleConfigs.id }).from(megaModuleConfigs),
      db.select({ count: sql<number>`count(*)::int` }).from(expansionTrustScans),
    ]);

    const mem = process.memoryUsage();
    res.json({
      ok: true,
      company: 'PT GENVAR WORLD',
      platform: 'GJTV TELEVISIÓN HD',
      companyEmail: 'genvarpr@gmail.com',
      counts: {
        totalRegisteredModules: modulesRows.length,
        genlokerEntries: jobsRows.length,
        buildingProjects: buildingRows.length,
        appDirectory: appsRows.length,
        developerAssets: devRows.length,
        trustScans: scansCountRows[0]?.count || 0,
      },
      runtime: {
        uptimeSec: Math.round(process.uptime()),
        memoryRssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        nodeVersion: process.version,
      },
      aiConfigured: hasGeminiConfigured(),
      nasaConfigured: isValidEnvSecretValue(process.env.NASA_API_KEY),
      isAdmin: isMegaAdminRole(req),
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
    console.error('[EXPANSION] bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat modul Master Expansion PT GENVAR WORLD.' });
  }
});

// ========================
// MODULE 1: GENBUMI — GLOBAL EARTH INTELLIGENCE
// ========================
expansionRouter.get('/genbumi/earthquakes', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureExpansionBootstrap();
    const [quakeData, customPins] = await Promise.all([
      fetchBmkgEarthquakes(),
      db
        .select()
        .from(expansionGenbumiSnapshots)
        .where(eq(expansionGenbumiSnapshots.snapshotKind, 'pin'))
        .orderBy(desc(expansionGenbumiSnapshots.capturedAt))
        .limit(40),
    ]);

    res.json({
      ...quakeData,
      locations: GENBUMI_LOCATIONS,
      customPins,
    });
  } catch (error) {
    console.error('[GENBUMI] earthquakes error:', error);
    res.status(500).json({ error: 'Gagal mengambil data gempa BMKG.' });
  }
});

expansionRouter.get('/genbumi/weather', async (req, res) => {
  try {
    const lat = Number(req.query.lat ?? -6.2088);
    const lon = Number(req.query.lon ?? 106.8456);
    const label = String(req.query.label || 'Jakarta');
    const country = String(req.query.country || 'Indonesia');
    const weather = await fetchOpenMeteoWeather(lat, lon, label, country);
    res.json({ weather });
  } catch (error) {
    console.error('[GENBUMI] weather error:', error);
    res.status(500).json({ error: 'Gagal memuat data cuaca global.' });
  }
});

expansionRouter.get('/genbumi/space', async (_req, res) => {
  try {
    const space = await fetchSpaceTelemetry();
    res.json({ space });
  } catch (error) {
    console.error('[GENBUMI] space error:', error);
    res.status(500).json({ error: 'Gagal memuat telemetri satelit & antariksa.' });
  }
});

expansionRouter.post('/genbumi/pins', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body.title || '').trim();
    const locationLabel = String(req.body.locationLabel || '').trim();
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    const kind = String(req.body.kind || 'Penanda Lokasi').trim();

    if (
      !title ||
      Number.isNaN(latitude) ||
      Number.isNaN(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({ error: 'Judul, latitude (-90..90), dan longitude (-180..180) wajib valid.' });
    }

    const inserted = await db
      .insert(expansionGenbumiSnapshots)
      .values({
        snapshotKind: 'pin',
        sourceName: 'Pin Pengguna GENBUMI',
        dataKind: 'user_pin',
        title,
        locationLabel: locationLabel || title,
        latitude,
        longitude,
        payloadJson: { kind, notes: String(req.body.notes || '').trim() },
        userId: req.dbUser.id,
      })
      .returning();

    res.status(201).json({ pin: inserted[0] });
  } catch (error) {
    console.error('[GENBUMI] create pin error:', error);
    res.status(500).json({ error: 'Gagal menyimpan penanda lokasi bumi.' });
  }
});

// ========================
// MODULE 2: GENLOKER — GLOBAL JOB & PUBLIC DIRECTORY CENTER
// ========================
expansionRouter.get('/genloker/fx', async (_req, res) => {
  try {
    const fx = await fetchExchangeRates();
    res.json({ fx, countries: GENLOKER_COUNTRIES });
  } catch (error) {
    console.error('[GENLOKER] fx error:', error);
    res.status(500).json({ error: 'Gagal mengambil kurs mata uang.' });
  }
});

expansionRouter.get('/genloker/entries', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureExpansionBootstrap();
    const entryKind = String(req.query.entryKind || '').trim();
    const countryCode = String(req.query.countryCode || '').trim();
    const educationLevel = String(req.query.educationLevel || '').trim();
    const experienceLevel = String(req.query.experienceLevel || '').trim();
    const q = String(req.query.q || '').trim();

    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);
    const conditions = [];

    if (entryKind && entryKind !== 'all') {
      conditions.push(eq(expansionGenlokerEntries.entryKind, entryKind));
    }
    if (countryCode && countryCode !== 'ALL') {
      conditions.push(eq(expansionGenlokerEntries.countryCode, countryCode));
    }
    if (educationLevel && educationLevel !== 'Semua') {
      conditions.push(ilike(expansionGenlokerEntries.educationLevel, `%${educationLevel}%`));
    }
    if (experienceLevel && experienceLevel !== 'Semua') {
      conditions.push(ilike(expansionGenlokerEntries.experienceLevel, `%${experienceLevel}%`));
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(expansionGenlokerEntries.title, pattern),
          ilike(expansionGenlokerEntries.organization, pattern),
          ilike(expansionGenlokerEntries.summary, pattern),
          ilike(expansionGenlokerEntries.sector, pattern)
        )
      );
    }

    if (!isAdmin) {
      if (userId) {
        conditions.push(
          or(eq(expansionGenlokerEntries.isPrivate, false), eq(expansionGenlokerEntries.userId, userId))
        );
      } else {
        conditions.push(eq(expansionGenlokerEntries.isPrivate, false));
      }
    }

    const rows = await db
      .select()
      .from(expansionGenlokerEntries)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(expansionGenlokerEntries.createdAt))
      .limit(120);

    res.json({ entries: rows, countries: GENLOKER_COUNTRIES });
  } catch (error) {
    console.error('[GENLOKER] entries error:', error);
    res.status(500).json({ error: 'Gagal memuat data GENLOKER.' });
  }
});

expansionRouter.post('/genloker/entries', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const entryKind = String(req.body.entryKind || 'job').trim();
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul wajib diisi.' });

    const isPrivateKind = entryKind === 'cv_profile' || entryKind === 'application';
    if (!isPrivateKind && ['government', 'visa_guide'].includes(entryKind) && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Hanya admin yang dapat menambah direktori resmi pemerintah/visa.' });
    }

    const urlCheck = validateSafeMegaUrl(String(req.body.officialUrl || ''));
    if (!urlCheck.valid) {
      return res.status(400).json({ error: urlCheck.reason || 'URL tidak valid.' });
    }

    const inserted = await db
      .insert(expansionGenlokerEntries)
      .values({
        entryKind,
        countryCode: String(req.body.countryCode || 'ID').trim(),
        countryName: String(req.body.countryName || 'Indonesia').trim(),
        sector: String(req.body.sector || 'Swasta').trim(),
        title,
        organization: String(req.body.organization || req.dbUser.displayName || '').trim(),
        educationLevel: String(req.body.educationLevel || 'Semua Lulusan').trim(),
        experienceLevel: String(req.body.experienceLevel || 'Tanpa Pengalaman').trim(),
        minAgeNote: String(req.body.minAgeNote || 'Minimal 18 tahun sesuai peraturan ketenagakerjaan').trim(),
        salaryMonthly: Number(req.body.salaryMonthly) || 0,
        salaryCurrency: String(req.body.salaryCurrency || 'IDR').trim(),
        summary: String(req.body.summary || '').trim(),
        officialUrl: urlCheck.cleaned,
        status: String(req.body.status || (entryKind === 'application' ? 'Terkirim' : 'active')).trim(),
        isPrivate: isPrivateKind ? true : Boolean(req.body.isPrivate),
        userId: req.dbUser.id,
        metadataJson:
          req.body.metadataJson && typeof req.body.metadataJson === 'object'
            ? req.body.metadataJson
            : {},
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'GENLOKER_CREATE',
      'GENLOKER',
      `${entryKind}: ${title}`
    );
    res.status(201).json({ entry: inserted[0] });
  } catch (error) {
    console.error('[GENLOKER] create error:', error);
    res.status(500).json({ error: 'Gagal menyimpan entri GENLOKER.' });
  }
});

expansionRouter.patch('/genloker/entries/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionGenlokerEntries)
      .where(eq(expansionGenlokerEntries.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const updated = await db
      .update(expansionGenlokerEntries)
      .set({
        status: req.body.status !== undefined ? String(req.body.status) : existing[0].status,
        summary: req.body.summary !== undefined ? String(req.body.summary) : existing[0].summary,
        metadataJson:
          req.body.metadataJson && typeof req.body.metadataJson === 'object'
            ? req.body.metadataJson
            : existing[0].metadataJson,
      })
      .where(eq(expansionGenlokerEntries.id, id))
      .returning();

    res.json({ entry: updated[0] });
  } catch (error) {
    console.error('[GENLOKER] update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui entri.' });
  }
});

expansionRouter.delete('/genloker/entries/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionGenlokerEntries)
      .where(eq(expansionGenlokerEntries.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(expansionGenlokerEntries).where(eq(expansionGenlokerEntries.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[GENLOKER] delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus data.' });
  }
});

expansionRouter.post('/genloker/ai-interview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi (GEMINI_API_KEY kosong di server). Gunakan pembuat CV & kalkulator gaji manual.',
      });
    }
    const roleTitle = String(req.body.roleTitle || 'Profesional').trim();
    const countryName = String(req.body.countryName || 'Indonesia').trim();
    const mode = String(req.body.mode || 'interview').trim();
    const answerText = String(req.body.answerText || '').trim();

    const prompt =
      mode === 'cover_letter'
        ? `Buatkan surat lamaran kerja (Cover Letter) profesional dalam Bahasa Indonesia dan ringkasan Bahasa Inggris untuk posisi "${roleTitle}" di negara ${countryName}. Latar belakang kandidat: ${answerText || 'Siap bekerja dan belajar cepat'}.`
        : answerText
        ? `Evaluasi jawaban wawancara kandidat untuk posisi "${roleTitle}" (${countryName}):\n"${answerText}"\nBerikan: 1) Kelebihan jawaban, 2) Saran perbaikan konkret, 3) 2 pertanyaan lanjutan untuk latihan.`
        : `Berikan 5 pertanyaan wawancara kerja realistis beserta contoh jawaban STAR terbaik untuk posisi "${roleTitle}" di ${countryName}.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Anda adalah pelatih karier dan pewawancara HR internasional di GENLOKER (PT GENVAR WORLD). Berikan saran faktual, jujur, tidak menjanjikan penerimaan kerja instan.',
      },
    });
    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    console.error('[GENLOKER] ai error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal menjalankan AI Wawancara.' });
  }
});

// ========================
// MODULE 3: GENVAR BUILDING — WORLD ARCHITECTURE CENTER
// ========================
expansionRouter.get('/building/projects', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureExpansionBootstrap();
    const projectKind = String(req.query.projectKind || '').trim();
    const category = String(req.query.category || '').trim();
    const userId = req.dbUser?.id || null;
    const isAdmin = isMegaAdminRole(req);

    const conditions = [];
    if (projectKind && projectKind !== 'all') {
      conditions.push(eq(expansionBuildingProjects.projectKind, projectKind));
    }
    if (category && category !== 'Semua') {
      conditions.push(eq(expansionBuildingProjects.category, category));
    }
    if (!isAdmin) {
      if (userId) {
        conditions.push(
          or(eq(expansionBuildingProjects.isPrivate, false), eq(expansionBuildingProjects.userId, userId))
        );
      } else {
        conditions.push(eq(expansionBuildingProjects.isPrivate, false));
      }
    }

    const projects = await db
      .select()
      .from(expansionBuildingProjects)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(expansionBuildingProjects.createdAt))
      .limit(100);

    res.json({ projects });
  } catch (error) {
    console.error('[BUILDING] list error:', error);
    res.status(500).json({ error: 'Gagal memuat proyek GENVAR BUILDING.' });
  }
});

expansionRouter.post('/building/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul proyek/estimasi wajib diisi.' });

    const mediaCheck = validateSafeMegaUrl(String(req.body.mediaUrl || ''));
    if (!mediaCheck.valid) {
      return res.status(400).json({ error: mediaCheck.reason || 'URL media tidak valid.' });
    }

    const inserted = await db
      .insert(expansionBuildingProjects)
      .values({
        projectKind: String(req.body.projectKind || 'user_upload').trim(),
        category: String(req.body.category || 'Arsitektur Modern').trim(),
        title,
        subtitle: String(req.body.subtitle || '').trim(),
        description: String(req.body.description || '').trim(),
        areaSqm: Number(req.body.areaSqm) || 0,
        estimatedCostIdr: Number(req.body.estimatedCostIdr) || 0,
        currency: 'IDR',
        modelKey: String(req.body.modelKey || 'villa').trim(),
        mediaUrl: mediaCheck.cleaned,
        userId: req.dbUser.id,
        isPrivate: Boolean(req.body.isPrivate),
        metadataJson:
          req.body.metadataJson && typeof req.body.metadataJson === 'object'
            ? req.body.metadataJson
            : {},
      })
      .returning();

    res.status(201).json({ project: inserted[0] });
  } catch (error) {
    console.error('[BUILDING] create error:', error);
    res.status(500).json({ error: 'Gagal menyimpan proyek bangunan.' });
  }
});

expansionRouter.delete('/building/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionBuildingProjects)
      .where(eq(expansionBuildingProjects.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(expansionBuildingProjects).where(eq(expansionBuildingProjects.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[BUILDING] delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus proyek bangunan.' });
  }
});

expansionRouter.post('/building/ai-concept', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY). Gunakan 11 kalkulator konstruksi & preview 3D.',
      });
    }
    const buildingType = String(req.body.buildingType || 'Rumah Modern 2 Lantai').trim();
    const areaSqm = Number(req.body.areaSqm) || 120;
    const style = String(req.body.style || 'Minimalis Tropis').trim();
    const budgetNotes = String(req.body.budgetNotes || '').trim();

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Rancang konsep arsitektur untuk "${buildingType}" luas ${areaSqm} m² bergaya ${style}. Catatan anggaran/kebutuhan: ${budgetNotes || 'Efisien dan tahan gempa'}. Sertakan: 1) Tata ruang & sirkulasi cahaya, 2) Rekomendasi material struktural & finishing, 3) Catatan keamanan konstruksi & izin PBG.`,
      config: {
        systemInstruction:
          'Anda adalah arsitek & insinyur sipil profesional di GENVAR BUILDING (PT GENVAR WORLD). Berikan saran teknis yang realistis dan mengacu pada keselamatan struktur.',
      },
    });
    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    console.error('[BUILDING] ai error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal membuat konsep bangunan.' });
  }
});

// ========================
// MODULE 4: GENVAR VERIFIED — BLUE CHECK DIRECTORY & VERIFICATION TRACKER
// ========================
expansionRouter.get('/verified/directory', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const platforms = q
      ? VERIFIED_PLATFORMS_DIRECTORY.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.eligibility.toLowerCase().includes(q)
        )
      : VERIFIED_PLATFORMS_DIRECTORY;

    const checks = req.dbUser
      ? isMegaAdminRole(req)
        ? await db.select().from(expansionVerifiedChecks).orderBy(desc(expansionVerifiedChecks.checkedAt)).limit(60)
        : await db
            .select()
            .from(expansionVerifiedChecks)
            .where(eq(expansionVerifiedChecks.userId, req.dbUser.id))
            .orderBy(desc(expansionVerifiedChecks.checkedAt))
            .limit(40)
      : [];

    res.json({
      platforms,
      checks,
      allowedStatuses: VALID_VERIFIED_STATUSES,
      officialPolicyNote:
        'PT GENVAR WORLD hanya menampilkan panduan tautan resmi masing-masing platform. Centang biru resmi hanya diterbitkan oleh platform pemilik (Meta, Google/YouTube, TikTok, X, Telegram, dll.), bukan diterbitkan secara palsu.',
    });
  } catch (error) {
    console.error('[VERIFIED] directory error:', error);
    res.status(500).json({ error: 'Gagal memuat direktori GENVAR VERIFIED.' });
  }
});

expansionRouter.post('/verified/checks', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const platformSlug = String(req.body.platformSlug || '').trim();
    const platformMeta = VERIFIED_PLATFORMS_DIRECTORY.find((p) => p.slug === platformSlug);
    const platformName = platformMeta?.name || String(req.body.platformName || platformSlug).trim();
    const accountHandle = String(req.body.accountHandle || '').trim();
    const profileUrl = String(req.body.profileUrl || '').trim();
    const accountType = String(req.body.accountType || 'personal').trim();
    const evidenceNote = String(req.body.evidenceNote || '').trim();
    let requestedStatus = String(req.body.verificationStatus || 'Menunggu pemeriksaan').trim() as VerifiedStatusKind;

    if (!platformName || !accountHandle) {
      return res.status(400).json({ error: 'Platform dan username/nama akun wajib diisi.' });
    }

    const urlCheck = validateSafeMegaUrl(profileUrl);
    if (!urlCheck.valid) {
      return res.status(400).json({ error: urlCheck.reason || 'URL profil tidak valid.' });
    }

    if (!VALID_VERIFIED_STATUSES.includes(requestedStatus)) {
      requestedStatus = 'Menunggu pemeriksaan';
    }
    // Enforce honesty: Never allow setting "Terverifikasi oleh platform" without admin verification AND evidence URL/note
    if (
      requestedStatus === 'Terverifikasi oleh platform' &&
      (!isMegaAdminRole(req) || !urlCheck.cleaned || !evidenceNote)
    ) {
      requestedStatus = 'Menunggu pemeriksaan';
    }

    const inserted = await db
      .insert(expansionVerifiedChecks)
      .values({
        platformSlug: platformSlug || 'custom',
        platformName,
        accountHandle,
        profileUrl: urlCheck.cleaned,
        accountType: ['personal', 'creator', 'business'].includes(accountType) ? accountType : 'personal',
        verificationStatus: requestedStatus,
        evidenceNote:
          evidenceNote ||
          'Catatan pengajuan pengguna — konfirmasi akhir mengikuti portal resmi platform.',
        userId: req.dbUser.id,
      })
      .returning();

    res.status(201).json({ check: inserted[0] });
  } catch (error) {
    console.error('[VERIFIED] create check error:', error);
    res.status(500).json({ error: 'Gagal menyimpan catatan pemeriksaan akun.' });
  }
});

expansionRouter.delete('/verified/checks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionVerifiedChecks)
      .where(eq(expansionVerifiedChecks.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(expansionVerifiedChecks).where(eq(expansionVerifiedChecks.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[VERIFIED] delete check error:', error);
    res.status(500).json({ error: 'Gagal menghapus catatan pemeriksaan.' });
  }
});

// ========================
// MODULE 5: GENVAR TRUST CENTER — ANTI-PENIPUAN & DIGITAL SECURITY
// ========================
expansionRouter.get('/trust/scans', optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) {
      return res.json({ scans: [] });
    }
    const scans = isMegaAdminRole(req)
      ? await db.select().from(expansionTrustScans).orderBy(desc(expansionTrustScans.scannedAt)).limit(50)
      : await db
          .select()
          .from(expansionTrustScans)
          .where(eq(expansionTrustScans.userId, req.dbUser.id))
          .orderBy(desc(expansionTrustScans.scannedAt))
          .limit(30);
    res.json({ scans });
  } catch (error) {
    console.error('[TRUST] list error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat pemeriksaan Trust Center.' });
  }
});

expansionRouter.post('/trust/scans', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const targetName = String(req.body.targetName || '').trim();
    const username = String(req.body.username || '').trim();
    const profileUrl = String(req.body.profileUrl || '').trim();
    const websiteUrl = String(req.body.websiteUrl || '').trim();
    const phoneInput = String(req.body.phoneInput || '').trim();
    const messageText = String(req.body.messageText || '').trim();

    if (!targetName && !username && !profileUrl && !websiteUrl && !phoneInput && !messageText) {
      return res.status(400).json({ error: 'Masukkan minimal satu informasi (tautan, username, nama, atau teks pesan) untuk diperiksa.' });
    }

    const result = analyzeTrustRisk({
      targetName,
      username,
      profileUrl,
      websiteUrl,
      phoneInput,
      messageText,
    });

    const inserted = await db
      .insert(expansionTrustScans)
      .values({
        userId: req.dbUser?.id || null,
        targetName,
        username,
        profileUrl,
        websiteUrl,
        phoneInput,
        riskLevel: result.riskLevel,
        riskScore: result.riskScore,
        reasonsJson: result.reasons,
        indicatorsJson: result.indicators,
        protectionStepsJson: result.protectionSteps,
        sourceLabel: result.sourceLabel,
        limitationNote: result.limitationNote,
      })
      .returning();

    res.status(201).json({ scan: inserted[0] });
  } catch (error) {
    console.error('[TRUST] scan error:', error);
    res.status(500).json({ error: 'Gagal memproses pemeriksaan keamanan.' });
  }
});

expansionRouter.post('/trust/ai-explain', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server. Hasil analisis indikator deterministik tetap tersedia.',
      });
    }
    const riskLevel = String(req.body.riskLevel || '');
    const indicators = Array.isArray(req.body.indicators) ? req.body.indicators.join('; ') : '';
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Jelaskan secara tenang, objektif, dan edukatif hasil pemeriksaan keamanan berikut:\nTingkat Risiko: ${riskLevel}\nIndikator: ${indicators}\nSertakan langkah pencegahan penipuan digital dan pengingat untuk tidak membagikan OTP/PIN/APK.`,
      config: {
        systemInstruction:
          'Anda adalah maskot edukasi keamanan siber GENVAR TRUST CENTER. Jangan pernah memvonis identitas hukum seseorang tanpa bukti resmi; fokus pada mitigasi risiko dan literasi phishing.',
      },
    });
    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    console.error('[TRUST] ai explain error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal menjalankan penjelasan AI.' });
  }
});

// ========================
// MODULE 6: GENVAR ACCOUNT HEALTH & SUCCESS
// ========================
expansionRouter.get('/account-health/logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const logs = await db
      .select()
      .from(expansionAccountHealthLogs)
      .where(eq(expansionAccountHealthLogs.userId, req.dbUser.id))
      .orderBy(desc(expansionAccountHealthLogs.createdAt))
      .limit(120);

    res.json({ logs });
  } catch (error) {
    console.error('[ACCOUNT_HEALTH] list error:', error);
    res.status(500).json({ error: 'Gagal memuat catatan kesehatan akun Anda.' });
  }
});

expansionRouter.post('/account-health/logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body.title || '').trim();
    const notes = String(req.body.notes || '').trim();
    const platform = String(req.body.platform || 'YouTube').trim();

    if (!title) return res.status(400).json({ error: 'Judul catatan wajib diisi.' });
    if (containsProhibitedCredentialText(`${title} ${notes} ${platform}`)) {
      return res.status(400).json({
        error:
          'DILARANG keras memasukkan kata sandi, PIN, kode OTP, seed phrase, atau kode pemulihan ke dalam sistem ini demi keamanan akun Anda.',
      });
    }

    const inserted = await db
      .insert(expansionAccountHealthLogs)
      .values({
        userId: req.dbUser.id,
        logKind: String(req.body.logKind || 'security_check').trim(),
        platform,
        title,
        followersCount: Math.max(0, Math.round(Number(req.body.followersCount) || 0)),
        engagementRatePct: Math.max(0, Number(req.body.engagementRatePct) || 0),
        revenueAmountIdr: Math.max(0, Number(req.body.revenueAmountIdr) || 0),
        notes,
        scheduledDate: String(req.body.scheduledDate || '').trim(),
        checklistJson:
          req.body.checklistJson && typeof req.body.checklistJson === 'object'
            ? req.body.checklistJson
            : {},
      })
      .returning();

    res.status(201).json({ log: inserted[0] });
  } catch (error) {
    console.error('[ACCOUNT_HEALTH] create error:', error);
    res.status(500).json({ error: 'Gagal menyimpan catatan kesehatan akun.' });
  }
});

expansionRouter.delete('/account-health/logs/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionAccountHealthLogs)
      .where(eq(expansionAccountHealthLogs.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Catatan tidak ditemukan.' });
    if (existing[0].userId !== req.dbUser.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(expansionAccountHealthLogs).where(eq(expansionAccountHealthLogs.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[ACCOUNT_HEALTH] delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus catatan.' });
  }
});

expansionRouter.post('/account-health/ai-coach', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY). Checklist privasi & grafik catatan pribadi tetap bekerja.',
      });
    }
    const platform = String(req.body.platform || 'YouTube / TikTok / Instagram').trim();
    const goal = String(req.body.goal || '').trim();
    if (containsProhibitedCredentialText(`${platform} ${goal}`)) {
      return res.status(400).json({
        error: 'Demi keamanan Anda, jangan kirimkan kata sandi, PIN, atau kode OTP ke AI Coach.',
      });
    }

    const logs = req.dbUser
      ? await db
          .select()
          .from(expansionAccountHealthLogs)
          .where(eq(expansionAccountHealthLogs.userId, req.dbUser.id))
          .orderBy(desc(expansionAccountHealthLogs.createdAt))
          .limit(10)
      : [];

    const summaryStats =
      logs.length > 0
        ? logs
            .map((l) => `${l.platform} (${l.logKind}): followers=${l.followersCount}, ER=${l.engagementRatePct}%, rev=Rp${l.revenueAmountIdr}`)
            .join('\n')
        : 'Pengguna belum mencatat metrik pengikut/penghasilan (masih Rp 0).';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Platform fokus: ${platform}\nTujuan kreator/bisnis: ${goal || 'Meningkatkan keamanan akun, jangkauan organik, dan monetisasi sah'}\nData catatan pengguna:\n${summaryStats}\n\nBerikan: 1) Evaluasi kesehatan & privasi akun (tanpa pernah meminta kredensial), 2) Rencana konten 7 hari, 3) Strategi monetisasi legal.`,
      config: {
        systemInstruction:
          'Anda adalah GENVAR Account Health & Growth Coach. Jangan pernah menjanjikan angka penghasilan instan dan jangan pernah meminta password/PIN/OTP.',
      },
    });
    res.json({ text: response.text || '' });
  } catch (error: unknown) {
    console.error('[ACCOUNT_HEALTH] ai error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal menjalankan AI Growth Coach.' });
  }
});

// ========================
// MODULE 7: GENVAR AI ASSISTANT 3D
// ========================
expansionRouter.post('/ai-3d/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const message = String(req.body.message || '').trim();
    const mascotName = String(req.body.mascotName || 'GENVA-3D').trim();
    const language = String(req.body.language || 'Indonesia').trim();
    if (!message) return res.status(400).json({ error: 'Pesan untuk Asisten AI 3D wajib diisi.' });
    if (containsProhibitedCredentialText(message)) {
      return res.status(400).json({
        error: 'Peringatan Keamanan: jangan pernah mengirimkan password, PIN, atau kode OTP kepada siapa pun termasuk asisten AI.',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan Gemini AI belum terhubung (GEMINI_API_KEY belum disetel di server). Karakter 3D dan panduan modul tetap aktif.',
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: message,
      config: {
        systemInstruction: `Anda adalah "${mascotName}", Maskot Asisten AI 3D Resmi di PT GENVAR WORLD — GJTV TELEVISIÓN HD. Jawab dalam bahasa ${language}. Tugas Anda: menyambut pengguna dengan ramah, menjelaskan setiap modul ekosistem (GENBUMI Bumi 3D & BMKG, GENLOKER Karier & Pemerintah, GENVAR BUILDING 3D & 11 Kalkulator, GENVAR VERIFIED Direktori Centang Biru, GENVAR TRUST CENTER Anti-Penipuan, ACCOUNT HEALTH, GJTV TELEVISIÓN, GENVAR GAMING, VAR ALAM NUSANTARA, MUSIC WORLD, MUSLIM CENTER, BEAUTY STUDIO, WEDDING, FUTURE CENTER, GLOBAL CONTROL CENTER), serta memberikan panduan tutorial yang akurat tanpa mengarang data.`,
      },
    });
    res.json({ reply: response.text || '', mascotName });
  } catch (error: unknown) {
    console.error('[AI_3D] chat error:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal berkomunikasi dengan AI 3D.' });
  }
});

// ========================
// MODULE 8: GLOBAL CONTROL CENTER & DEVELOPER CENTER + APP DIRECTORY
// ========================
expansionRouter.get('/developer/assets', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureExpansionBootstrap();
    const rows = await db
      .select()
      .from(expansionDeveloperAssets)
      .orderBy(expansionDeveloperAssets.id);

    // Strictly evaluate server env availability as boolean status ONLY — NEVER return secret values
    const sanitized = rows.map((row) => {
      if (row.assetKind === 'api_key_meta' && row.envVarName) {
        let isSet = false;
        if (row.envVarName === 'GEMINI_API_KEY') isSet = hasGeminiConfigured();
        else if (row.envVarName === 'VITE_GOOGLE_MAPS_API_KEY') isSet = Boolean(resolveGoogleMapsKey());
        else if (row.envVarName === 'WHATSAPP_CLOUD_API_TOKEN') isSet = Boolean(resolveWhatsAppToken());
        else if (row.envVarName === 'PAYMENT_GATEWAY_SERVER_KEY') {
          isSet = Boolean(
            resolveFirstValidEnv([
              'PAYMENT_GATEWAY_SERVER_KEY',
              'MIDTRANS_SERVER_KEY',
              'XENDIT_SECRET_KEY',
              'STRIPE_SECRET_KEY',
            ])
          );
        } else {
          isSet = isValidEnvSecretValue(process.env[row.envVarName]);
        }
        return {
          ...row,
          connectionStatus: isSet ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
        };
      }
      return row;
    });

    res.json({
      assets: sanitized,
      isAdmin: isMegaAdminRole(req),
    });
  } catch (error) {
    console.error('[DEVELOPER] assets error:', error);
    res.status(500).json({ error: 'Gagal memuat aset Global Developer Center.' });
  }
});

expansionRouter.post('/developer/assets', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Akses ditolak: hanya Admin PT GENVAR WORLD yang dapat mengelola Developer Center.' });
    }
    const assetKind = String(req.body.assetKind || 'source_code').trim();
    const title = String(req.body.title || '').trim();
    const rawSlug = String(req.body.slug || `${assetKind}-${Date.now().toString(36)}`)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    if (!title) return res.status(400).json({ error: 'Judul aset developer wajib diisi.' });

    const envVarName = String(req.body.envVarName || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
    const codeOrConfig = String(req.body.codeOrConfig || '');
    if (assetKind === 'api_key_meta' && /(sk-|AIza|ghp_|xoxb-|Bearer\s+[A-Za-z0-9\-_]{12,})/i.test(codeOrConfig)) {
      return res.status(400).json({
        error: 'Jangan menyimpan kunci API mentah di database; simpan rahasia di Secrets server dan tulis nama variabel ENV saja.',
      });
    }

    const inserted = await db
      .insert(expansionDeveloperAssets)
      .values({
        assetKind,
        slug: rawSlug,
        title,
        category: String(req.body.category || 'Custom').trim(),
        envVarName,
        connectionStatus:
          assetKind === 'api_key_meta' && envVarName
            ? isValidEnvSecretValue(process.env[envVarName])
              ? 'TERHUBUNG'
              : 'BELUM TERHUBUNG'
            : String(req.body.connectionStatus || 'TERSIMPAN'),
        codeOrConfig,
        isActive: req.body.isActive !== false,
        metadataJson:
          req.body.metadataJson && typeof req.body.metadataJson === 'object'
            ? req.body.metadataJson
            : {},
        updatedByEmail: req.user?.email || '',
      })
      .returning();

    await logActivity(req.user!.uid, req.user!.email || '', 'DEV_CREATE_ASSET', 'DeveloperCenter', `${assetKind}: ${title}`);
    res.status(201).json({ asset: inserted[0] });
  } catch (error) {
    console.error('[DEVELOPER] create asset error:', error);
    res.status(500).json({ error: 'Gagal menambahkan aset developer.' });
  }
});

expansionRouter.patch('/developer/assets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Akses ditolak: hanya Admin.' });
    }
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionDeveloperAssets)
      .where(eq(expansionDeveloperAssets.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Aset tidak ditemukan.' });

    const nextCode = req.body.codeOrConfig !== undefined ? String(req.body.codeOrConfig) : existing[0].codeOrConfig;
    if (
      existing[0].assetKind === 'api_key_meta' &&
      /(sk-|AIza|ghp_|xoxb-|Bearer\s+[A-Za-z0-9\-_]{12,})/i.test(nextCode)
    ) {
      return res.status(400).json({
        error: 'Kunci rahasia mentah tidak boleh disimpan di deskripsi/konfigurasi; gunakan panel Secrets server.',
      });
    }

    const updated = await db
      .update(expansionDeveloperAssets)
      .set({
        title: req.body.title !== undefined ? String(req.body.title).trim() : existing[0].title,
        codeOrConfig: nextCode,
        isActive: typeof req.body.isActive === 'boolean' ? req.body.isActive : existing[0].isActive,
        connectionStatus:
          req.body.connectionStatus !== undefined
            ? String(req.body.connectionStatus)
            : existing[0].connectionStatus,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(expansionDeveloperAssets.id, id))
      .returning();

    res.json({ asset: updated[0] });
  } catch (error) {
    console.error('[DEVELOPER] update asset error:', error);
    res.status(500).json({ error: 'Gagal memperbarui aset developer.' });
  }
});

expansionRouter.delete('/developer/assets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) return res.status(403).json({ error: 'Akses admin diperlukan.' });
    const id = Number(req.params.id);
    await db.delete(expansionDeveloperAssets).where(eq(expansionDeveloperAssets.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[DEVELOPER] delete asset error:', error);
    res.status(500).json({ error: 'Gagal menghapus aset developer.' });
  }
});

expansionRouter.get('/developer/db-stats', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) return res.status(403).json({ error: 'Akses admin diperlukan.' });
    const [
      usersCount,
      modulesCount,
      genbumiCount,
      genlokerCount,
      buildingCount,
      verifiedCount,
      trustCount,
      healthCount,
      devCount,
      appsCount,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(users),
      db.select({ c: sql<number>`count(*)::int` }).from(megaModuleConfigs),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionGenbumiSnapshots),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionGenlokerEntries),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionBuildingProjects),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionVerifiedChecks),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionTrustScans),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionAccountHealthLogs),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionDeveloperAssets),
      db.select({ c: sql<number>`count(*)::int` }).from(expansionAppDirectory),
    ]);

    res.json({
      tables: [
        { table: 'users', rows: usersCount[0]?.c || 0, category: 'Core Auth' },
        { table: 'mega_module_configs', rows: modulesCount[0]?.c || 0, category: 'Global Modules' },
        { table: 'expansion_genbumi_snapshots', rows: genbumiCount[0]?.c || 0, category: 'GENBUMI' },
        { table: 'expansion_genloker_entries', rows: genlokerCount[0]?.c || 0, category: 'GENLOKER' },
        { table: 'expansion_building_projects', rows: buildingCount[0]?.c || 0, category: 'GENVAR BUILDING' },
        { table: 'expansion_verified_checks', rows: verifiedCount[0]?.c || 0, category: 'GENVAR VERIFIED' },
        { table: 'expansion_trust_scans', rows: trustCount[0]?.c || 0, category: 'TRUST CENTER' },
        { table: 'expansion_account_health_logs', rows: healthCount[0]?.c || 0, category: 'ACCOUNT HEALTH' },
        { table: 'expansion_developer_assets', rows: devCount[0]?.c || 0, category: 'DEVELOPER CENTER' },
        { table: 'expansion_app_directory', rows: appsCount[0]?.c || 0, category: 'APP DIRECTORY' },
      ],
    });
  } catch (error) {
    console.error('[DEVELOPER] db-stats error:', error);
    res.status(500).json({ error: 'Gagal memuat statistik tabel PostgreSQL.' });
  }
});

expansionRouter.get('/developer/backup', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) return res.status(403).json({ error: 'Akses admin diperlukan.' });
    const [modules, genlokerPublic, buildingPublic, devAssets, apps] = await Promise.all([
      db.select().from(megaModuleConfigs),
      db.select().from(expansionGenlokerEntries).where(eq(expansionGenlokerEntries.isPrivate, false)),
      db.select().from(expansionBuildingProjects).where(eq(expansionBuildingProjects.isPrivate, false)),
      db.select().from(expansionDeveloperAssets),
      db.select().from(expansionAppDirectory),
    ]);
    res.json({
      exportedAt: new Date().toISOString(),
      company: 'PT GENVAR WORLD',
      note: 'Backup ekosistem publik & konfigurasi modul (kredensial & data privat pengguna tidak diekspor demi keamanan).',
      modules,
      genlokerPublic,
      buildingPublic,
      developerAssets: devAssets,
      appDirectory: apps,
    });
  } catch (error) {
    console.error('[DEVELOPER] backup error:', error);
    res.status(500).json({ error: 'Gagal membuat ekspor backup JSON.' });
  }
});

// ========================
// GLOBAL APPLICATION DIRECTORY
// ========================
expansionRouter.get('/app-directory', optionalAuth, async (_req, res) => {
  try {
    await ensureExpansionBootstrap();
    const apps = await db
      .select()
      .from(expansionAppDirectory)
      .orderBy(expansionAppDirectory.sortOrder);
    res.json({ apps });
  } catch (error) {
    console.error('[APP_DIRECTORY] list error:', error);
    res.status(500).json({ error: 'Gagal memuat Direktori Aplikasi Dunia.' });
  }
});

expansionRouter.post('/app-directory', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Akses admin diperlukan untuk menambah aplikasi ke direktori.' });
    }
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama aplikasi wajib diisi.' });

    const urlCheck = validateSafeMegaUrl(String(req.body.officialUrl || ''));
    if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.reason || 'URL tidak valid.' });

    const logoCheck = validateSafeMegaUrl(String(req.body.logoUrl || ''));
    if (!logoCheck.valid) return res.status(400).json({ error: logoCheck.reason || 'URL logo tidak valid.' });

    const slug = `app-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const inserted = await db
      .insert(expansionAppDirectory)
      .values({
        slug,
        name,
        category: String(req.body.category || 'Produktivitas').trim(),
        description: String(req.body.description || '').trim(),
        iconKey: String(req.body.iconKey || 'globe').trim(),
        logoUrl: logoCheck.cleaned,
        officialUrl: urlCheck.cleaned,
        integrationStatus: req.body.integrationStatus === 'TERHUBUNG' ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
        isActive: true,
        sortOrder: Number(req.body.sortOrder) || 50,
      })
      .returning();

    res.status(201).json({ app: inserted[0] });
  } catch (error) {
    console.error('[APP_DIRECTORY] create error:', error);
    res.status(500).json({ error: 'Gagal menambah aplikasi ke direktori.' });
  }
});

expansionRouter.patch('/app-directory/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) return res.status(403).json({ error: 'Akses admin diperlukan.' });
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(expansionAppDirectory)
      .where(eq(expansionAppDirectory.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });

    const updated = await db
      .update(expansionAppDirectory)
      .set({
        isActive: typeof req.body.isActive === 'boolean' ? req.body.isActive : existing[0].isActive,
        integrationStatus:
          req.body.integrationStatus === 'TERHUBUNG' || req.body.integrationStatus === 'BELUM TERHUBUNG'
            ? req.body.integrationStatus
            : existing[0].integrationStatus,
      })
      .where(eq(expansionAppDirectory.id, id))
      .returning();

    res.json({ app: updated[0] });
  } catch (error) {
    console.error('[APP_DIRECTORY] patch error:', error);
    res.status(500).json({ error: 'Gagal memperbarui aplikasi.' });
  }
});

expansionRouter.delete('/app-directory/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!isMegaAdminRole(req)) return res.status(403).json({ error: 'Akses admin diperlukan.' });
    const id = Number(req.params.id);
    await db.delete(expansionAppDirectory).where(eq(expansionAppDirectory.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('[APP_DIRECTORY] delete error:', error);
    res.status(500).json({ error: 'Gagal menghapus aplikasi.' });
  }
});
