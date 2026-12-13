import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  genvarAppCategories,
  genvarAppDevelopers,
  genvarAppFavorites,
  genvarAppReports,
  genvarAppReviews,
  genvarAppSubmissions,
  genvarAppUpdates,
  genvarAppUserPreferences,
  genvarApps,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import { ensureAppWorldBootstrap, validateAppWorldUrl } from '../lib/app-world-engine.ts';

export const appWorldRouter = Router();

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isUserOwnerOrAdmin(req: AuthRequest): boolean {
  const email = (req.user?.email || '').toLowerCase();
  const role = req.dbUser?.role || '';
  return (
    OWNER_EMAILS.includes(email) ||
    role === 'super_admin' ||
    role === 'admin_gjtv'
  );
}

function slugifyApp(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'app'}-${Date.now().toString(36).slice(-4)}`;
}

// 1. BOOTSTRAP CATALOG + USER STATE + INTEGRATION STATUS
appWorldRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureAppWorldBootstrap();

    const [categories, apps, developers, updates] = await Promise.all([
      db
        .select()
        .from(genvarAppCategories)
        .where(eq(genvarAppCategories.isActive, true))
        .orderBy(asc(genvarAppCategories.sortOrder)),
      db
        .select()
        .from(genvarApps)
        .where(eq(genvarApps.isActive, true))
        .orderBy(desc(genvarApps.isPopular), desc(genvarApps.ratingAvg), asc(genvarApps.name)),
      db.select().from(genvarAppDevelopers).orderBy(asc(genvarAppDevelopers.name)),
      db.select().from(genvarAppUpdates).orderBy(desc(genvarAppUpdates.releaseDate)).limit(60),
    ]);

    let userFavorites: Array<typeof genvarAppFavorites.$inferSelect> = [];
    let userPreferences: typeof genvarAppUserPreferences.$inferSelect | null = null;
    let mySubmissions: Array<typeof genvarAppSubmissions.$inferSelect> = [];
    let adminSubmissions: Array<typeof genvarAppSubmissions.$inferSelect> = [];
    let adminReports: Array<typeof genvarAppReports.$inferSelect> = [];
    let allAppsForAdmin: Array<typeof genvarApps.$inferSelect> = apps;

    if (req.dbUser) {
      const [favs, prefs, subs] = await Promise.all([
        db
          .select()
          .from(genvarAppFavorites)
          .where(eq(genvarAppFavorites.userId, req.dbUser.id))
          .orderBy(desc(genvarAppFavorites.updatedAt)),
        db
          .select()
          .from(genvarAppUserPreferences)
          .where(eq(genvarAppUserPreferences.userId, req.dbUser.id))
          .limit(1),
        db
          .select()
          .from(genvarAppSubmissions)
          .where(eq(genvarAppSubmissions.userId, req.dbUser.id))
          .orderBy(desc(genvarAppSubmissions.createdAt)),
      ]);
      userFavorites = favs;
      userPreferences = prefs[0] || null;
      mySubmissions = subs;

      if (isUserOwnerOrAdmin(req)) {
        const [allSubs, reports, allApps] = await Promise.all([
          db
            .select()
            .from(genvarAppSubmissions)
            .orderBy(desc(genvarAppSubmissions.createdAt))
            .limit(100),
          db
            .select()
            .from(genvarAppReports)
            .orderBy(desc(genvarAppReports.createdAt))
            .limit(100),
          db.select().from(genvarApps).orderBy(desc(genvarApps.createdAt)),
        ]);
        adminSubmissions = allSubs;
        adminReports = reports;
        allAppsForAdmin = allApps;
      }
    }

    res.json({
      categories,
      apps: isUserOwnerOrAdmin(req) ? allAppsForAdmin : apps,
      developers,
      updates,
      userFavorites,
      userPreferences,
      mySubmissions,
      adminSubmissions,
      adminReports,
      integrationStatus: {
        catalogDatabase: 'TERHUBUNG (PostgreSQL PT GENVAR WORLD)',
        googlePlayLiveApi: 'BELUM TERHUBUNG (Menggunakan Tautan Resmi Play Store)',
        appleAppStoreLiveApi: 'BELUM TERHUBUNG (Menggunakan Tautan Resmi App Store)',
        aiAssistantStatus: process.env.GEMINI_API_KEY
          ? 'TERHUBUNG (GENVAR AI — Gemini)'
          : 'BELUM TERHUBUNG (GEMINI_API_KEY belum disetel)',
      },
    });
  } catch (err: unknown) {
    console.error('[APP_WORLD] Bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data GENVAR APP WORLD.' });
  }
});

// 2. SINGLE APP DETAIL (Reviews + Update History)
appWorldRouter.get('/apps/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'ID aplikasi tidak valid.' });
    }
    const rows = await db.select().from(genvarApps).where(eq(genvarApps.id, appId)).limit(1);
    if (!rows.length) {
      return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
    }
    const [reviews, updates] = await Promise.all([
      db
        .select()
        .from(genvarAppReviews)
        .where(eq(genvarAppReviews.appId, appId))
        .orderBy(desc(genvarAppReviews.createdAt))
        .limit(50),
      db
        .select()
        .from(genvarAppUpdates)
        .where(eq(genvarAppUpdates.appId, appId))
        .orderBy(desc(genvarAppUpdates.releaseDate))
        .limit(20),
    ]);
    res.json({ app: rows[0], reviews, updates });
  } catch (err) {
    console.error('[APP_WORLD] Get detail error:', err);
    res.status(500).json({ error: 'Gagal memuat detail aplikasi.' });
  }
});

// 3. RECORD VIEW & RECENTLY OPENED HISTORY
appWorldRouter.post('/apps/:id/view', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'ID aplikasi tidak valid.' });
    }

    const updated = await db
      .update(genvarApps)
      .set({ viewCount: sql`${genvarApps.viewCount} + 1` })
      .where(eq(genvarApps.id, appId))
      .returning({ viewCount: genvarApps.viewCount });

    if (!updated.length) {
      return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
    }

    if (req.dbUser) {
      const existingPref = await db
        .select()
        .from(genvarAppUserPreferences)
        .where(eq(genvarAppUserPreferences.userId, req.dbUser.id))
        .limit(1);

      const prevIds = existingPref[0]?.recentAppIdsJson || [];
      const nextIds = [appId, ...prevIds.filter((id) => id !== appId)].slice(0, 15);

      if (existingPref.length) {
        await db
          .update(genvarAppUserPreferences)
          .set({ recentAppIdsJson: nextIds, updatedAt: new Date() })
          .where(eq(genvarAppUserPreferences.userId, req.dbUser.id));
      } else {
        await db.insert(genvarAppUserPreferences).values({
          userId: req.dbUser.id,
          recentAppIdsJson: nextIds,
        });
      }
    }

    res.json({ ok: true, viewCount: updated[0].viewCount });
  } catch (err) {
    console.error('[APP_WORLD] Record view error:', err);
    res.status(500).json({ error: 'Gagal mencatat riwayat aplikasi.' });
  }
});

// 4. FAVORITES / FOLDERS / WISHLIST
appWorldRouter.post('/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    const appId = Number(req.body?.appId);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'ID aplikasi tidak valid.' });
    }
    const appExists = await db
      .select({ id: genvarApps.id })
      .from(genvarApps)
      .where(eq(genvarApps.id, appId))
      .limit(1);
    if (!appExists.length) {
      return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
    }

    const folderName = String(req.body?.folderName || 'Favorit Utama').trim().slice(0, 60) || 'Favorit Utama';
    const listStatus = ['favorite', 'wishlist', 'installed_check'].includes(String(req.body?.listStatus))
      ? String(req.body.listStatus)
      : 'favorite';
    const personalNote = String(req.body?.personalNote || '').trim().slice(0, 300);

    const existing = await db
      .select()
      .from(genvarAppFavorites)
      .where(and(eq(genvarAppFavorites.userId, req.dbUser.id), eq(genvarAppFavorites.appId, appId)))
      .limit(1);

    let saved;
    if (existing.length) {
      const [row] = await db
        .update(genvarAppFavorites)
        .set({ folderName, listStatus, personalNote, updatedAt: new Date() })
        .where(eq(genvarAppFavorites.id, existing[0].id))
        .returning();
      saved = row;
    } else {
      const [row] = await db
        .insert(genvarAppFavorites)
        .values({
          userId: req.dbUser.id,
          appId,
          folderName,
          listStatus,
          personalNote,
        })
        .returning();
      saved = row;
    }

    res.json({ favorite: saved });
  } catch (err) {
    console.error('[APP_WORLD] Favorite error:', err);
    res.status(500).json({ error: 'Gagal menyimpan ke daftar favorit.' });
  }
});

appWorldRouter.delete('/favorites/:appId', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    const appId = Number(req.params.appId);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'ID aplikasi tidak valid.' });
    }

    await db
      .delete(genvarAppFavorites)
      .where(and(eq(genvarAppFavorites.userId, req.dbUser.id), eq(genvarAppFavorites.appId, appId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('[APP_WORLD] Delete favorite error:', err);
    res.status(500).json({ error: 'Gagal menghapus dari daftar favorit.' });
  }
});

// 5. USER REVIEWS & RATING
appWorldRouter.post('/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    const appId = Number(req.body?.appId);
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const comment = String(req.body?.comment || '').trim().slice(0, 1000);
    const platformUsed = String(req.body?.platformUsed || 'Android').trim().slice(0, 40);

    if (!Number.isInteger(appId) || appId <= 0 || !comment) {
      return res.status(400).json({ error: 'ID aplikasi dan isi ulasan wajib diisi.' });
    }

    const appRows = await db.select().from(genvarApps).where(eq(genvarApps.id, appId)).limit(1);
    if (!appRows.length) {
      return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
    }

    const [review] = await db
      .insert(genvarAppReviews)
      .values({
        appId,
        userId: req.dbUser.id,
        authorName: req.dbUser.displayName || req.dbUser.email.split('@')[0] || 'Pengguna GENVAR',
        rating,
        title: title || `Ulasan ${platformUsed}`,
        comment,
        platformUsed,
      })
      .returning();

    // Update rolling average rating on app
    const app = appRows[0];
    const nextCount = app.ratingCount + 1;
    const nextAvg = Number(((app.ratingAvg * app.ratingCount + rating) / nextCount).toFixed(2));
    await db
      .update(genvarApps)
      .set({ ratingAvg: nextAvg, ratingCount: nextCount, updatedAt: new Date() })
      .where(eq(genvarApps.id, appId));

    res.status(201).json({ review, ratingAvg: nextAvg, ratingCount: nextCount });
  } catch (err) {
    console.error('[APP_WORLD] Review error:', err);
    res.status(500).json({ error: 'Gagal menyimpan ulasan aplikasi.' });
  }
});

// 6. DEVELOPER APP SUBMISSION (Pending Admin Review Gate)
appWorldRouter.post('/submissions', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    const appName = String(req.body?.appName || '').trim().slice(0, 120);
    const developerName = String(req.body?.developerName || '').trim().slice(0, 120);
    const categorySlug = String(req.body?.categorySlug || '').trim().slice(0, 60);
    const tagline = String(req.body?.tagline || '').trim().slice(0, 200);
    const description = String(req.body?.description || '').trim().slice(0, 3000);

    if (!appName || !developerName || !categorySlug || !description) {
      return res.status(400).json({
        error: 'Nama aplikasi, nama pengembang, kategori, dan deskripsi lengkap wajib diisi.',
      });
    }

    const iconCheck = validateAppWorldUrl(String(req.body?.iconUrl || ''), {
      allowDataImage: true,
      allowEmpty: true,
    });
    if (!iconCheck.valid) return res.status(400).json({ error: `Ikon: ${iconCheck.reason}` });

    const webCheck = validateAppWorldUrl(String(req.body?.officialWebsiteUrl || ''), {
      allowEmpty: false,
    });
    if (!webCheck.valid) return res.status(400).json({ error: `Website Resmi: ${webCheck.reason}` });

    const gpCheck = validateAppWorldUrl(String(req.body?.googlePlayUrl || ''));
    if (!gpCheck.valid) return res.status(400).json({ error: `Google Play URL: ${gpCheck.reason}` });

    const asCheck = validateAppWorldUrl(String(req.body?.appStoreUrl || ''));
    if (!asCheck.valid) return res.status(400).json({ error: `App Store URL: ${asCheck.reason}` });

    const desktopCheck = validateAppWorldUrl(String(req.body?.desktopDownloadUrl || ''));
    if (!desktopCheck.valid) return res.status(400).json({ error: `Desktop URL: ${desktopCheck.reason}` });

    const webAppCheck = validateAppWorldUrl(String(req.body?.webAppUrl || ''));
    if (!webAppCheck.valid) return res.status(400).json({ error: `Web App URL: ${webAppCheck.reason}` });

    const rawScreenshots: string[] = Array.isArray(req.body?.screenshotsJson)
      ? req.body.screenshotsJson.slice(0, 6).map((s: unknown) => String(s || ''))
      : [];
    const cleanScreenshots: string[] = [];
    for (const s of rawScreenshots) {
      if (!s.trim()) continue;
      const sc = validateAppWorldUrl(s, { allowDataImage: true, allowEmpty: true });
      if (!sc.valid) return res.status(400).json({ error: `Screenshot: ${sc.reason}` });
      if (sc.cleaned) cleanScreenshots.push(sc.cleaned);
    }

    const platformsJson: string[] = Array.isArray(req.body?.platformsJson) && req.body.platformsJson.length
      ? req.body.platformsJson.map((p: unknown) => String(p).slice(0, 30))
      : ['Android'];
    const permissionsJson: string[] = Array.isArray(req.body?.permissionsJson)
      ? req.body.permissionsJson.slice(0, 15).map((p: unknown) => String(p).slice(0, 80))
      : [];
    const featuresJson: string[] = Array.isArray(req.body?.featuresJson)
      ? req.body.featuresJson.slice(0, 12).map((p: unknown) => String(p).slice(0, 100))
      : [];

    const pricingType = ['free', 'freemium', 'paid'].includes(String(req.body?.pricingType))
      ? String(req.body.pricingType)
      : 'free';
    const priceUsd = pricingType === 'free' ? 0 : Math.max(0, Number(req.body?.priceUsd) || 0);

    const [created] = await db
      .insert(genvarAppSubmissions)
      .values({
        userId: req.dbUser.id,
        submitterEmail: req.dbUser.email,
        appName,
        developerName,
        categorySlug,
        tagline,
        description,
        iconUrl: iconCheck.cleaned,
        screenshotsJson: cleanScreenshots,
        platformsJson,
        versionLabel: String(req.body?.versionLabel || '1.0.0').trim().slice(0, 30),
        sizeLabel: String(req.body?.sizeLabel || '25 MB').trim().slice(0, 40),
        pricingType,
        priceUsd,
        officialWebsiteUrl: webCheck.cleaned,
        googlePlayUrl: gpCheck.cleaned,
        appStoreUrl: asCheck.cleaned,
        desktopDownloadUrl: desktopCheck.cleaned,
        webAppUrl: webAppCheck.cleaned,
        permissionsJson,
        featuresJson,
        languagesJson: Array.isArray(req.body?.languagesJson)
          ? req.body.languagesJson.slice(0, 10).map((l: unknown) => String(l).slice(0, 40))
          : ['Indonesia', 'English'],
        countriesJson: Array.isArray(req.body?.countriesJson)
          ? req.body.countriesJson.slice(0, 15).map((c: unknown) => String(c).slice(0, 20))
          : ['ID', 'GLOBAL'],
        reviewStatus: 'pending_review',
      })
      .returning();

    await logActivity(
      req.dbUser.uid,
      req.dbUser.email,
      'APP_WORLD_SUBMISSION',
      'genvar_app_world',
      `Developer mengajukan aplikasi "${appName}" (${developerName}) untuk peninjauan admin.`
    );

    res.status(201).json({ submission: created });
  } catch (err) {
    console.error('[APP_WORLD] Submission error:', err);
    res.status(500).json({ error: 'Gagal mengirim pengajuan aplikasi.' });
  }
});

// 7. REPORT SUSPICIOUS / FAKE APP
appWorldRouter.post('/reports', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const appIdRaw = req.body?.appId ? Number(req.body.appId) : null;
    const appName = String(req.body?.appName || '').trim().slice(0, 120);
    const reasonCategory = String(req.body?.reasonCategory || 'suspicious_link').trim().slice(0, 60);
    const details = String(req.body?.details || '').trim().slice(0, 1200);

    if (!appName || !details) {
      return res.status(400).json({ error: 'Nama aplikasi dan rincian laporan wajib diisi.' });
    }

    const [report] = await db
      .insert(genvarAppReports)
      .values({
        appId: appIdRaw && Number.isInteger(appIdRaw) ? appIdRaw : null,
        appName,
        reporterUserId: req.dbUser?.id || null,
        reporterEmail: req.dbUser?.email || 'pengunjung@genvar.world',
        reasonCategory,
        details,
        status: 'open',
      })
      .returning();

    res.status(201).json({ report });
  } catch (err) {
    console.error('[APP_WORLD] Report error:', err);
    res.status(500).json({ error: 'Gagal mengirim laporan keamanan aplikasi.' });
  }
});

// 8. SAVE USER PREFERENCES (Country, Language, Currency, Preferred OS)
appWorldRouter.put('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    const preferredCountry = String(req.body?.preferredCountry || 'ID').trim().slice(0, 12);
    const preferredLanguage = String(req.body?.preferredLanguage || 'id').trim().slice(0, 12);
    const preferredCurrency = String(req.body?.preferredCurrency || 'IDR').trim().slice(0, 10);
    const preferredOs = String(req.body?.preferredOs || 'all').trim().slice(0, 30);

    const existing = await db
      .select()
      .from(genvarAppUserPreferences)
      .where(eq(genvarAppUserPreferences.userId, req.dbUser.id))
      .limit(1);

    let saved;
    if (existing.length) {
      const [row] = await db
        .update(genvarAppUserPreferences)
        .set({
          preferredCountry,
          preferredLanguage,
          preferredCurrency,
          preferredOs,
          updatedAt: new Date(),
        })
        .where(eq(genvarAppUserPreferences.userId, req.dbUser.id))
        .returning();
      saved = row;
    } else {
      const [row] = await db
        .insert(genvarAppUserPreferences)
        .values({
          userId: req.dbUser.id,
          preferredCountry,
          preferredLanguage,
          preferredCurrency,
          preferredOs,
        })
        .returning();
      saved = row;
    }

    res.json({ preferences: saved });
  } catch (err) {
    console.error('[APP_WORLD] Preferences error:', err);
    res.status(500).json({ error: 'Gagal menyimpan preferensi pengguna.' });
  }
});

// 9. GENVAR AI APP ASSISTANT (Server-Side @google/genai gemini-4-hydrogen)
appWorldRouter.post('/ai-assistant', requireAuth, async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GENVAR AI App Assistant belum terhubung karena GEMINI_API_KEY server belum disetel. Gunakan filter katalog manual di atas.',
      });
    }

    const mode = String(req.body?.mode || 'recommend');
    const query = String(req.body?.query || '').trim().slice(0, 1000);
    const deviceOs = String(req.body?.deviceOs || 'Android / Semua OS').trim().slice(0, 60);
    const compareAppIds: number[] = Array.isArray(req.body?.compareAppIds)
      ? req.body.compareAppIds.map((id: unknown) => Number(id)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    if (!query && compareAppIds.length === 0) {
      return res.status(400).json({ error: 'Tuliskan pertanyaan atau pilih aplikasi untuk dianalisis.' });
    }

    const catalogApps = await db
      .select({
        id: genvarApps.id,
        name: genvarApps.name,
        developerName: genvarApps.developerName,
        categoryLabel: genvarApps.categoryLabel,
        platformsJson: genvarApps.platformsJson,
        pricingType: genvarApps.pricingType,
        priceLabel: genvarApps.priceLabel,
        ratingAvg: genvarApps.ratingAvg,
        permissionsJson: genvarApps.permissionsJson,
        officialWebsiteUrl: genvarApps.officialWebsiteUrl,
      })
      .from(genvarApps)
      .where(eq(genvarApps.isActive, true))
      .limit(45);

    const compareRows = compareAppIds.length
      ? catalogApps.filter((a) => compareAppIds.includes(a.id))
      : [];

    const catalogContext = catalogApps
      .map(
        (a) =>
          `- ${a.name} (${a.developerName}) | Kategori: ${a.categoryLabel} | OS: ${a.platformsJson.join(', ')} | Harga: ${a.priceLabel} | Rating: ${a.ratingAvg}`
      )
      .join('\n');

    const modeInstructions: Record<string, string> = {
      recommend:
        'Berikan rekomendasi aplikasi terbaik berdasarkan kebutuhan pengguna, sebutkan platform yang didukung, status harga, dan alasan objektif.',
      compare:
        'Bandingkan aplikasi secara terstruktur (kelebihan, kekurangan, OS yang didukung, harga, dan saran siapa yang cocok memakainya).',
      alternatives:
        'Cari alternatif aplikasi gratis atau open-source yang aman, legal, dan memiliki fungsi setara.',
      compatibility:
        'Jelaskan kompatibilitas aplikasi terhadap sistem operasi pengguna (Android, iPhone/iPad iOS, Windows, macOS, Linux, Web). Ingatkan bahwa file APK Android tidak dapat dipasang di iPhone/iOS.',
      safety_check:
        'Analisis indikator keamanan aplikasi atau tautan yang ditanyakan pengguna: jelaskan tanda aplikasi resmi vs modifikasi/palsu, izin berisiko, serta langkah verifikasi melalui Google Play Protect / App Store resmi.',
    };

    const promptText = `
Mode Asisten: ${mode}
Instruksi Khusus: ${modeInstructions[mode] || modeInstructions.recommend}
Perangkat/OS Pengguna: ${deviceOs}
${compareRows.length ? `Aplikasi yang Dibandingkan:\n${JSON.stringify(compareRows, null, 2)}` : ''}
Permintaan Pengguna: ${query || 'Bandingkan aplikasi yang dipilih'}

Katalog Terkurasi GENVAR APP WORLD saat ini:
${catalogContext}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction:
          'Anda adalah GENVAR AI APP ASSISTANT di dalam GENVAR APP WORLD (PT GENVAR WORLD). Jawab dalam Bahasa Indonesia yang jelas, terstruktur, jujur, dan mengutamakan keamanan digital pengguna. Jangan pernah merekomendasikan aplikasi bajakan, APK modifikasi ilegal, atau situs tidak resmi. Jangan mengklaim aplikasi Android APK dapat berjalan di iOS. Jika aplikasi tidak ada di katalog GENVAR saat ini, katakan secara jujur dan sarankan mengecek toko aplikasi resmi Google Play / App Store / situs resmi pengembang.',
        temperature: 0.4,
      },
    });

    res.json({
      answer: response.text || '',
      model: 'gemini-4-hydrogen',
    });
  } catch (err: unknown) {
    console.error('[APP_WORLD] AI assistant error:', err);
    const msg = err instanceof Error ? err.message : 'Gagal menghubungi layanan GENVAR AI.';
    res.status(502).json({ error: msg });
  }
});

// 10. ADMIN ROUTES (Require Owner or Admin Role)
appWorldRouter.post('/admin/categories', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase().slice(0, 8);
    const nameId = String(req.body?.nameId || '').trim().slice(0, 80);
    const nameEn = String(req.body?.nameEn || nameId).trim().slice(0, 80);
    const description = String(req.body?.description || '').trim().slice(0, 300);
    const navGroup = String(req.body?.navGroup || 'general').trim().slice(0, 40);

    if (!code || !nameId) {
      return res.status(400).json({ error: 'Kode kategori dan nama kategori wajib diisi.' });
    }
    const slug = slugifyApp(nameEn || nameId);

    const [created] = await db
      .insert(genvarAppCategories)
      .values({
        code,
        slug,
        nameId,
        nameEn,
        description,
        navGroup,
        iconName: 'Layers',
        sortOrder: 99,
        isActive: true,
      })
      .returning();

    res.status(201).json({ category: created });
  } catch (err) {
    console.error('[APP_WORLD] Admin create category error:', err);
    res.status(500).json({ error: 'Gagal menambahkan kategori aplikasi baru.' });
  }
});

appWorldRouter.post('/admin/apps', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const developerName = String(req.body?.developerName || 'PT GENVAR WORLD').trim().slice(0, 120);
    const categorySlug = String(req.body?.categorySlug || '').trim().slice(0, 60);
    const tagline = String(req.body?.tagline || '').trim().slice(0, 200);
    const description = String(req.body?.description || '').trim().slice(0, 3000);

    if (!name || !categorySlug || !description) {
      return res.status(400).json({ error: 'Nama aplikasi, kategori, dan deskripsi wajib diisi.' });
    }

    const iconCheck = validateAppWorldUrl(String(req.body?.iconUrl || ''), {
      allowDataImage: true,
      allowEmpty: true,
    });
    if (!iconCheck.valid) return res.status(400).json({ error: iconCheck.reason });

    const webCheck = validateAppWorldUrl(String(req.body?.officialWebsiteUrl || ''));
    if (!webCheck.valid) return res.status(400).json({ error: webCheck.reason });
    const gpCheck = validateAppWorldUrl(String(req.body?.googlePlayUrl || ''));
    if (!gpCheck.valid) return res.status(400).json({ error: gpCheck.reason });
    const asCheck = validateAppWorldUrl(String(req.body?.appStoreUrl || ''));
    if (!asCheck.valid) return res.status(400).json({ error: asCheck.reason });
    const deskCheck = validateAppWorldUrl(String(req.body?.desktopDownloadUrl || ''));
    if (!deskCheck.valid) return res.status(400).json({ error: deskCheck.reason });

    const catRow = await db
      .select()
      .from(genvarAppCategories)
      .where(eq(genvarAppCategories.slug, categorySlug))
      .limit(1);

    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'AP';

    const pricingType = ['free', 'freemium', 'paid'].includes(String(req.body?.pricingType))
      ? String(req.body.pricingType)
      : 'free';
    const priceUsd = pricingType === 'free' ? 0 : Math.max(0, Number(req.body?.priceUsd) || 0);

    const [created] = await db
      .insert(genvarApps)
      .values({
        slug: slugifyApp(name),
        name,
        tagline,
        description,
        categorySlug,
        categoryLabel: catRow[0]?.nameId || categorySlug,
        developerName,
        developerVerified: true,
        iconUrl: iconCheck.cleaned,
        iconBgColor: String(req.body?.iconBgColor || '#2563EB').slice(0, 20),
        iconInitials: initials,
        platformsJson: Array.isArray(req.body?.platformsJson) && req.body.platformsJson.length
          ? req.body.platformsJson.map((p: unknown) => String(p).slice(0, 30))
          : ['Android', 'iPhone', 'Web'],
        versionLabel: String(req.body?.versionLabel || '1.0.0').slice(0, 30),
        sizeLabel: String(req.body?.sizeLabel || 'Varies').slice(0, 40),
        pricingType,
        priceUsd,
        priceLabel: pricingType === 'free' ? 'Gratis' : pricingType === 'freemium' ? 'Gratis / Pro' : `$${priceUsd}`,
        officialWebsiteUrl: webCheck.cleaned,
        googlePlayUrl: gpCheck.cleaned,
        appStoreUrl: asCheck.cleaned,
        desktopDownloadUrl: deskCheck.cleaned,
        isPopular: Boolean(req.body?.isPopular),
        isFeatured: Boolean(req.body?.isFeatured),
        isGenvarPick: Boolean(req.body?.isGenvarPick),
        isGenvarOfficial: Boolean(req.body?.isGenvarOfficial),
        isActive: true,
        lastUpdatedDate: new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json({ app: created });
  } catch (err) {
    console.error('[APP_WORLD] Admin create app error:', err);
    res.status(500).json({ error: 'Gagal menambahkan aplikasi ke katalog.' });
  }
});

appWorldRouter.patch('/admin/apps/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({ error: 'ID aplikasi tidak valid.' });
    }

    const patch: Partial<typeof genvarApps.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.isPopular === 'boolean') patch.isPopular = req.body.isPopular;
    if (typeof req.body?.isFeatured === 'boolean') patch.isFeatured = req.body.isFeatured;
    if (typeof req.body?.isGenvarPick === 'boolean') patch.isGenvarPick = req.body.isGenvarPick;
    if (typeof req.body?.isActive === 'boolean') patch.isActive = req.body.isActive;
    if (typeof req.body?.tagline === 'string') patch.tagline = req.body.tagline.trim().slice(0, 200);
    if (typeof req.body?.versionLabel === 'string') patch.versionLabel = req.body.versionLabel.trim().slice(0, 30);

    const [updated] = await db
      .update(genvarApps)
      .set(patch)
      .where(eq(genvarApps.id, appId))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Aplikasi tidak ditemukan.' });
    res.json({ app: updated });
  } catch (err) {
    console.error('[APP_WORLD] Admin update app error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status aplikasi.' });
  }
});

appWorldRouter.patch('/admin/submissions/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const subId = Number(req.params.id);
    if (!Number.isInteger(subId) || subId <= 0) {
      return res.status(400).json({ error: 'ID pengajuan tidak valid.' });
    }
    const decision = req.body?.decision === 'approve' ? 'approved' : 'rejected';
    const adminNotes = String(req.body?.adminNotes || '').trim().slice(0, 500);

    const subRows = await db
      .select()
      .from(genvarAppSubmissions)
      .where(eq(genvarAppSubmissions.id, subId))
      .limit(1);
    if (!subRows.length) return res.status(404).json({ error: 'Pengajuan tidak ditemukan.' });
    const sub = subRows[0];

    let approvedAppId = sub.approvedAppId;
    if (decision === 'approved' && !approvedAppId) {
      const catRows = await db
        .select()
        .from(genvarAppCategories)
        .where(eq(genvarAppCategories.slug, sub.categorySlug))
        .limit(1);

      const devSlug = slugifyApp(sub.developerName);
      const [dev] = await db
        .insert(genvarAppDevelopers)
        .values({
          slug: devSlug,
          name: sub.developerName,
          websiteUrl: sub.officialWebsiteUrl,
          supportEmail: sub.submitterEmail,
          isVerified: true,
          verificationNote: 'Pengembang disetujui oleh Admin PT GENVAR WORLD.',
          totalAppsCount: 1,
          ownerUserId: sub.userId,
        })
        .onConflictDoNothing({ target: genvarAppDevelopers.slug })
        .returning();

      const initials = sub.appName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'AP';

      const [newApp] = await db
        .insert(genvarApps)
        .values({
          slug: slugifyApp(sub.appName),
          name: sub.appName,
          tagline: sub.tagline || `Aplikasi resmi oleh ${sub.developerName}`,
          description: sub.description,
          categorySlug: sub.categorySlug,
          categoryLabel: catRows[0]?.nameId || sub.categorySlug,
          developerId: dev?.id || null,
          developerName: sub.developerName,
          developerVerified: true,
          iconUrl: sub.iconUrl,
          iconBgColor: '#2563EB',
          iconInitials: initials,
          screenshotsJson: sub.screenshotsJson,
          platformsJson: sub.platformsJson,
          versionLabel: sub.versionLabel,
          sizeLabel: sub.sizeLabel,
          pricingType: sub.pricingType,
          priceUsd: sub.priceUsd,
          priceLabel: sub.pricingType === 'free' ? 'Gratis' : sub.pricingType === 'freemium' ? 'Gratis / Pro' : `$${sub.priceUsd}`,
          countriesJson: sub.countriesJson,
          languagesJson: sub.languagesJson,
          officialWebsiteUrl: sub.officialWebsiteUrl,
          googlePlayUrl: sub.googlePlayUrl,
          appStoreUrl: sub.appStoreUrl,
          desktopDownloadUrl: sub.desktopDownloadUrl,
          webAppUrl: sub.webAppUrl,
          permissionsJson: sub.permissionsJson,
          featuresJson: sub.featuresJson,
          sourceStatus: 'official_verified',
          isActive: true,
          lastUpdatedDate: new Date().toISOString().slice(0, 10),
        })
        .returning();

      approvedAppId = newApp.id;
      await db.insert(genvarAppUpdates).values({
        appId: newApp.id,
        versionLabel: sub.versionLabel,
        releaseDate: new Date().toISOString().slice(0, 10),
        changelog: 'Rilis awal terverifikasi di direktori GENVAR APP WORLD.',
        securityPatchNote: 'Disetujui melalui moderasi PT GENVAR WORLD.',
      });
    }

    const [updatedSub] = await db
      .update(genvarAppSubmissions)
      .set({
        reviewStatus: decision,
        adminNotes,
        approvedAppId,
        reviewedByEmail: req.dbUser?.email || 'admin@genvar.world',
        updatedAt: new Date(),
      })
      .where(eq(genvarAppSubmissions.id, subId))
      .returning();

    res.json({ submission: updatedSub });
  } catch (err) {
    console.error('[APP_WORLD] Admin review submission error:', err);
    res.status(500).json({ error: 'Gagal memproses moderasi pengajuan aplikasi.' });
  }
});

appWorldRouter.patch('/admin/reports/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'ID laporan tidak valid.' });
    }
    const status = ['resolved', 'dismissed', 'investigating'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'resolved';
    const resolutionNote = String(req.body?.resolutionNote || '').trim().slice(0, 500);
    const deactivateApp = Boolean(req.body?.deactivateApp);

    const [updated] = await db
      .update(genvarAppReports)
      .set({
        status,
        resolutionNote,
        reviewedByEmail: req.dbUser?.email || 'admin@genvar.world',
        updatedAt: new Date(),
      })
      .where(eq(genvarAppReports.id, reportId))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    if (deactivateApp && updated.appId) {
      await db
        .update(genvarApps)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(genvarApps.id, updated.appId));
    }

    res.json({ report: updated });
  } catch (err) {
    console.error('[APP_WORLD] Admin report error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status laporan.' });
  }
});
