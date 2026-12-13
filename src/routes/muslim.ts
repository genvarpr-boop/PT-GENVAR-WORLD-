import { Router } from 'express';
import { and, asc, count, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  muslimAsmaulHusna,
  muslimAudioMedia,
  muslimCategories,
  muslimDuas,
  muslimHadiths,
  muslimHistory,
  muslimKidsQuizzes,
  muslimNgajiLessons,
  muslimPrayersGuide,
  muslimReports,
  muslimSiteSettings,
  muslimTasbihHistory,
  muslimUserPreferences,
} from '../db/schema.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  convertHijriGregorian,
  ensureMuslimBootstrap,
  fetchHijriCalendar,
  fetchNearbyMosques,
  fetchPrayerTimes,
  fetchQuranJuz,
  fetchQuranSurahDetail,
  fetchQuranSurahList,
  searchQuranText,
  validateSafeMuslimMediaUrl,
} from '../lib/muslim-engine.ts';

export const muslimRouter = Router();

muslimRouter.use(async (_req, _res, next) => {
  try {
    await ensureMuslimBootstrap();
    next();
  } catch (err) {
    next(err);
  }
});

// ========================
// PUBLIC BOOTSTRAP & CATALOG
// ========================
muslimRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const [
      settingsRows,
      categories,
      prayers,
      ngajiLessons,
      mediaList,
      duas,
      hadiths,
      history,
      asmaulHusna,
      quizzes,
    ] = await Promise.all([
      db.select().from(muslimSiteSettings).limit(1),
      db
        .select()
        .from(muslimCategories)
        .where(eq(muslimCategories.isActive, true))
        .orderBy(asc(muslimCategories.sortOrder), asc(muslimCategories.id)),
      db.select().from(muslimPrayersGuide).orderBy(asc(muslimPrayersGuide.sortOrder)),
      db.select().from(muslimNgajiLessons).orderBy(asc(muslimNgajiLessons.sortOrder)),
      db.select().from(muslimAudioMedia).orderBy(asc(muslimAudioMedia.id)),
      db.select().from(muslimDuas).orderBy(asc(muslimDuas.sortOrder), asc(muslimDuas.id)),
      db.select().from(muslimHadiths).orderBy(asc(muslimHadiths.id)),
      db
        .select()
        .from(muslimHistory)
        .orderBy(asc(muslimHistory.eraGroup), asc(muslimHistory.chronologyOrder)),
      db.select().from(muslimAsmaulHusna).orderBy(asc(muslimAsmaulHusna.number)),
      db
        .select()
        .from(muslimKidsQuizzes)
        .where(eq(muslimKidsQuizzes.isPublished, true))
        .orderBy(asc(muslimKidsQuizzes.id)),
    ]);

    let userState: {
      preferences: typeof muslimUserPreferences.$inferSelect | null;
      tasbihHistory: Array<typeof muslimTasbihHistory.$inferSelect>;
    } | null = null;

    if (req.dbUser) {
      let [prefs] = await db
        .select()
        .from(muslimUserPreferences)
        .where(eq(muslimUserPreferences.userId, req.dbUser.id))
        .limit(1);

      if (!prefs) {
        const inserted = await db
          .insert(muslimUserPreferences)
          .values({ userId: req.dbUser.id })
          .returning();
        prefs = inserted[0];
      }

      const tasbih = await db
        .select()
        .from(muslimTasbihHistory)
        .where(eq(muslimTasbihHistory.userId, req.dbUser.id))
        .orderBy(desc(muslimTasbihHistory.recordedAt))
        .limit(40);

      userState = {
        preferences: prefs || null,
        tasbihHistory: tasbih,
      };
    }

    res.json({
      settings: settingsRows[0] || null,
      categories,
      prayers,
      ngajiLessons,
      mediaList,
      duas,
      hadiths,
      history,
      asmaulHusna,
      quizzes,
      userState,
    });
  } catch (error) {
    console.error('Muslim bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat data GENVAR MUSLIM CENTER.' });
  }
});

// ========================
// REAL PRAYER TIMES, CALENDAR & MOSQUES
// ========================
muslimRouter.get('/prayer-times', async (req, res) => {
  try {
    const lat = Number(req.query.lat ?? -6.2088);
    const lng = Number(req.query.lng ?? 106.8456);
    const method = Number(req.query.method ?? 20);
    const timeZone = String(req.query.tz || 'Asia/Jakarta');
    const tune = String(req.query.tune || '0,0,0,0,0,0,0,0,0');
    const dateStr = req.query.date ? String(req.query.date) : undefined;
    const data = await fetchPrayerTimes({ lat, lng, method, timeZone, tune, dateStr });
    res.json({ data });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal menghubungi layanan jadwal salat.',
    });
  }
});

muslimRouter.get('/calendar', async (req, res) => {
  try {
    const now = new Date();
    const lat = Number(req.query.lat ?? -6.2088);
    const lng = Number(req.query.lng ?? 106.8456);
    const method = Number(req.query.method ?? 20);
    const month = Number(req.query.month ?? now.getMonth() + 1);
    const year = Number(req.query.year ?? now.getFullYear());
    const days = await fetchHijriCalendar({ lat, lng, method, month, year });
    res.json({ month, year, days });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal memuat kalender Hijriah.',
    });
  }
});

muslimRouter.get('/calendar/convert', async (req, res) => {
  try {
    const dateStr = String(req.query.date || '').trim();
    const direction = req.query.direction === 'hToG' ? 'hToG' : 'gToH';
    const data = await convertHijriGregorian(dateStr, direction);
    res.json({ data });
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Konversi tanggal gagal.',
    });
  }
});

muslimRouter.get('/mosques', async (req, res) => {
  try {
    const lat = Number(req.query.lat ?? -6.2088);
    const lng = Number(req.query.lng ?? 106.8456);
    const radius = Number(req.query.radius ?? 5000);
    const items = await fetchNearbyMosques(lat, lng, radius);
    res.json({ items });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal mencari masjid terdekat.',
    });
  }
});

// ========================
// AL-QUR'AN DIGITAL (30 JUZ, 114 SURAH, TAFSIR, SEARCH)
// ========================
muslimRouter.get('/quran/surahs', async (_req, res) => {
  try {
    const items = await fetchQuranSurahList();
    res.json({ items });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal memuat daftar surah.',
    });
  }
});

muslimRouter.get('/quran/surah/:number', async (req, res) => {
  try {
    const surahNo = Number(req.params.number);
    if (!Number.isInteger(surahNo) || surahNo < 1 || surahNo > 114) {
      return res.status(400).json({ error: 'Nomor surah harus antara 1 dan 114.' });
    }
    const qari = String(req.query.qari || 'ar.alafasy');
    const data = await fetchQuranSurahDetail(surahNo, qari);
    res.json({ surah: data });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal memuat isi surah.',
    });
  }
});

muslimRouter.get('/quran/juz/:number', async (req, res) => {
  try {
    const juzNo = Number(req.params.number);
    if (!Number.isInteger(juzNo) || juzNo < 1 || juzNo > 30) {
      return res.status(400).json({ error: 'Nomor Juz harus antara 1 dan 30.' });
    }
    const data = await fetchQuranJuz(juzNo);
    res.json({ juz: data });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Gagal memuat Juz Al-Qur’an.',
    });
  }
});

muslimRouter.get('/quran/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const matches = await searchQuranText(q);
    res.json({ matches });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Pencarian ayat gagal.',
    });
  }
});

// ========================
// UNIVERSAL SEARCH
// ========================
muslimRouter.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    if (q.length < 2) {
      return res.json({
        duas: [],
        hadiths: [],
        media: [],
        history: [],
        prayers: [],
        ngaji: [],
        asmaulHusna: [],
      });
    }
    const pattern = `%${q}%`;
    const [duas, hadiths, media, history, prayers, ngaji, asmaulHusna] = await Promise.all([
      db
        .select()
        .from(muslimDuas)
        .where(
          or(
            ilike(muslimDuas.title, pattern),
            ilike(muslimDuas.translationId, pattern),
            ilike(muslimDuas.categoryName, pattern)
          )
        )
        .limit(15),
      db
        .select()
        .from(muslimHadiths)
        .where(
          or(
            ilike(muslimHadiths.translationId, pattern),
            ilike(muslimHadiths.collectionName, pattern),
            ilike(muslimHadiths.topicCategory, pattern)
          )
        )
        .limit(15),
      db
        .select()
        .from(muslimAudioMedia)
        .where(
          or(
            ilike(muslimAudioMedia.title, pattern),
            ilike(muslimAudioMedia.speakerOrQari, pattern),
            ilike(muslimAudioMedia.description, pattern)
          )
        )
        .limit(15),
      db
        .select()
        .from(muslimHistory)
        .where(
          or(
            ilike(muslimHistory.title, pattern),
            ilike(muslimHistory.keyFigures, pattern),
            ilike(muslimHistory.summary, pattern)
          )
        )
        .limit(15),
      db
        .select()
        .from(muslimPrayersGuide)
        .where(
          or(
            ilike(muslimPrayersGuide.title, pattern),
            ilike(muslimPrayersGuide.summary, pattern)
          )
        )
        .limit(10),
      db
        .select()
        .from(muslimNgajiLessons)
        .where(
          or(
            ilike(muslimNgajiLessons.title, pattern),
            ilike(muslimNgajiLessons.explanation, pattern)
          )
        )
        .limit(10),
      db
        .select()
        .from(muslimAsmaulHusna)
        .where(
          or(
            ilike(muslimAsmaulHusna.latin, pattern),
            ilike(muslimAsmaulHusna.meaningId, pattern)
          )
        )
        .limit(15),
    ]);

    res.json({ duas, hadiths, media, history, prayers, ngaji, asmaulHusna });
  } catch (error) {
    console.error('Muslim universal search error:', error);
    res.status(500).json({ error: 'Pencarian gagal dijalankan.' });
  }
});

// ========================
// AUTHENTICATED USER FEATURES (PREFERENCES, TASBIH, REPORTS)
// ========================
muslimRouter.put('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};

    let [existing] = await db
      .select()
      .from(muslimUserPreferences)
      .where(eq(muslimUserPreferences.userId, req.dbUser.id))
      .limit(1);

    if (!existing) {
      const inserted = await db
        .insert(muslimUserPreferences)
        .values({ userId: req.dbUser.id })
        .returning();
      existing = inserted[0];
    }

    const updated = await db
      .update(muslimUserPreferences)
      .set({
        cityLabel:
          typeof body.cityLabel === 'string' ? body.cityLabel.trim().slice(0, 120) : existing.cityLabel,
        countryCode:
          typeof body.countryCode === 'string'
            ? body.countryCode.trim().slice(0, 10)
            : existing.countryCode,
        latitude: Number.isFinite(Number(body.latitude)) ? Number(body.latitude) : existing.latitude,
        longitude: Number.isFinite(Number(body.longitude))
          ? Number(body.longitude)
          : existing.longitude,
        calculationMethod: Number.isFinite(Number(body.calculationMethod))
          ? Math.max(0, Math.min(24, Number(body.calculationMethod)))
          : existing.calculationMethod,
        timeZone:
          typeof body.timeZone === 'string' ? body.timeZone.trim().slice(0, 64) : existing.timeZone,
        tuneOffsets:
          typeof body.tuneOffsets === 'string'
            ? body.tuneOffsets.trim().slice(0, 64)
            : existing.tuneOffsets,
        adzanEnabled:
          typeof body.adzanEnabled === 'boolean' ? body.adzanEnabled : existing.adzanEnabled,
        selectedMuadzin:
          typeof body.selectedMuadzin === 'string'
            ? body.selectedMuadzin.trim().slice(0, 64)
            : existing.selectedMuadzin,
        silentMode: typeof body.silentMode === 'boolean' ? body.silentMode : existing.silentMode,
        adzanVolume: Number.isFinite(Number(body.adzanVolume))
          ? Math.max(0, Math.min(100, Number(body.adzanVolume)))
          : existing.adzanVolume,
        fontSizePx: Number.isFinite(Number(body.fontSizePx))
          ? Math.max(18, Math.min(44, Number(body.fontSizePx)))
          : existing.fontSizePx,
        nightReadMode:
          typeof body.nightReadMode === 'boolean' ? body.nightReadMode : existing.nightReadMode,
        lastReadSurah: Number.isFinite(Number(body.lastReadSurah))
          ? Math.max(1, Math.min(114, Number(body.lastReadSurah)))
          : existing.lastReadSurah,
        lastReadAyah: Number.isFinite(Number(body.lastReadAyah))
          ? Math.max(1, Math.min(300, Number(body.lastReadAyah)))
          : existing.lastReadAyah,
        favoritesJson: Array.isArray(body.favoritesJson)
          ? body.favoritesJson.slice(0, 200).map((x: unknown) => String(x))
          : existing.favoritesJson,
        historyJson: Array.isArray(body.historyJson)
          ? body.historyJson.slice(0, 80)
          : existing.historyJson,
        notificationsEnabled:
          typeof body.notificationsEnabled === 'boolean'
            ? body.notificationsEnabled
            : existing.notificationsEnabled,
        languageCode:
          typeof body.languageCode === 'string'
            ? body.languageCode.trim().slice(0, 12)
            : existing.languageCode,
        updatedAt: new Date(),
      })
      .where(eq(muslimUserPreferences.id, existing.id))
      .returning();

    res.json({ preferences: updated[0] });
  } catch (error) {
    console.error('Muslim preferences update error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan pengguna.' });
  }
});

muslimRouter.post('/tasbih', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const dhikrLabel = String(req.body?.dhikrLabel || '').trim();
    const arabicText = String(req.body?.arabicText || '').trim();
    const targetCount = Math.max(1, Math.min(100000, Number(req.body?.targetCount) || 33));
    const completedCount = Math.max(1, Math.min(100000, Number(req.body?.completedCount) || 1));

    if (!dhikrLabel) {
      return res.status(400).json({ error: 'Nama bacaan dzikir wajib diisi.' });
    }

    const inserted = await db
      .insert(muslimTasbihHistory)
      .values({
        userId: req.dbUser.id,
        dhikrLabel: dhikrLabel.slice(0, 120),
        arabicText: arabicText.slice(0, 300),
        targetCount,
        completedCount,
      })
      .returning();

    res.json({ entry: inserted[0] });
  } catch (error) {
    console.error('Save tasbih error:', error);
    res.status(500).json({ error: 'Gagal menyimpan riwayat tasbih.' });
  }
});

muslimRouter.delete('/tasbih/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db
      .delete(muslimTasbihHistory)
      .where(and(eq(muslimTasbihHistory.id, id), eq(muslimTasbihHistory.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus riwayat tasbih.' });
  }
});

muslimRouter.post('/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const targetType = String(req.body?.targetType || 'general').trim().slice(0, 40);
    const targetId = Math.max(0, Number(req.body?.targetId) || 0);
    const reason = String(req.body?.reason || '').trim().slice(0, 200);
    const details = String(req.body?.details || '').trim().slice(0, 1000);
    if (!reason) {
      return res.status(400).json({ error: 'Alasan laporan / koreksi wajib diisi.' });
    }
    const inserted = await db
      .insert(muslimReports)
      .values({
        reporterUserId: req.dbUser.id,
        targetType,
        targetId,
        reason,
        details,
      })
      .returning();
    res.json({ report: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Gagal mengirim laporan.' });
  }
});

// ========================
// ADMIN & OWNER GOVERNANCE ROUTES
// ========================
muslimRouter.get(
  '/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const [
        [{ totalCategories }],
        [{ totalMedia }],
        [{ totalDuas }],
        [{ totalHistory }],
        [{ totalHadiths }],
        [{ totalQuizzes }],
        [{ totalUsersPrefs }],
        [{ totalTasbihSessions }],
        reports,
      ] = await Promise.all([
        db.select({ totalCategories: count() }).from(muslimCategories),
        db.select({ totalMedia: count() }).from(muslimAudioMedia),
        db.select({ totalDuas: count() }).from(muslimDuas),
        db.select({ totalHistory: count() }).from(muslimHistory),
        db.select({ totalHadiths: count() }).from(muslimHadiths),
        db.select({ totalQuizzes: count() }).from(muslimKidsQuizzes),
        db.select({ totalUsersPrefs: count() }).from(muslimUserPreferences),
        db.select({ totalTasbihSessions: count() }).from(muslimTasbihHistory),
        db.select().from(muslimReports).orderBy(desc(muslimReports.createdAt)).limit(50),
      ]);

      res.json({
        stats: {
          totalCategories,
          totalMedia,
          totalDuas,
          totalHistory,
          totalHadiths,
          totalQuizzes,
          totalUsersPrefs,
          totalTasbihSessions,
          openReports: reports.filter((r) => r.status === 'open').length,
        },
        reports,
      });
    } catch (error) {
      console.error('Muslim admin overview error:', error);
      res.status(500).json({ error: 'Gagal memuat statistik admin Muslim Center.' });
    }
  }
);

muslimRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const body = req.body || {};
      const [current] = await db.select().from(muslimSiteSettings).limit(1);
      if (!current) return res.status(404).json({ error: 'Pengaturan belum tersedia.' });

      const heroBannerUrl =
        typeof body.heroBannerUrl === 'string'
          ? validateSafeMuslimMediaUrl(body.heroBannerUrl, { allowDataMedia: true }) ||
            current.heroBannerUrl
          : current.heroBannerUrl;
      const logoUrl =
        typeof body.logoUrl === 'string'
          ? validateSafeMuslimMediaUrl(body.logoUrl, { allowDataMedia: true })
          : current.logoUrl;

      let customIconsJson = current.customIconsJson;
      if (body.customIconsJson && typeof body.customIconsJson === 'object') {
        const cleaned: Record<string, string> = {};
        for (const [k, v] of Object.entries(body.customIconsJson)) {
          if (typeof v === 'string' && v.trim()) {
            cleaned[k] = validateSafeMuslimMediaUrl(v, { allowDataMedia: true });
          }
        }
        customIconsJson = cleaned;
      }

      const updated = await db
        .update(muslimSiteSettings)
        .set({
          brandName:
            typeof body.brandName === 'string' && body.brandName.trim()
              ? body.brandName.trim().slice(0, 120)
              : current.brandName,
          subtitle:
            typeof body.subtitle === 'string' && body.subtitle.trim()
              ? body.subtitle.trim().slice(0, 240)
              : current.subtitle,
          parentCompany:
            typeof body.parentCompany === 'string' && body.parentCompany.trim()
              ? body.parentCompany.trim().slice(0, 120)
              : current.parentCompany,
          primaryColor:
            typeof body.primaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.primaryColor)
              ? body.primaryColor
              : current.primaryColor,
          accentColor:
            typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor)
              ? body.accentColor
              : current.accentColor,
          heroBannerUrl,
          logoUrl,
          customIconsJson,
          updatedByEmail: req.user?.email || '',
          updatedAt: new Date(),
        })
        .where(eq(muslimSiteSettings.id, current.id))
        .returning();

      res.json({ settings: updated[0] });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Gagal memperbarui tampilan Muslim Center.',
      });
    }
  }
);

muslimRouter.post(
  '/admin/categories',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const sectionGroup = String(req.body?.sectionGroup || 'ceramah').trim();
      const description = String(req.body?.description || '').trim();
      if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      const baseSlug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const slug = `${baseSlug || 'kategori'}-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimCategories)
        .values({
          slug,
          name,
          sectionGroup,
          description,
          sortOrder: Number(req.body?.sortOrder) || 99,
        })
        .returning();
      res.json({ category: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah kategori.' });
    }
  }
);

muslimRouter.delete(
  '/admin/categories/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimCategories).where(eq(muslimCategories.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/media',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const mediaKind = String(req.body?.mediaKind || 'ceramah').trim();
      const categorySlug = String(req.body?.categorySlug || 'ceramah-harian').trim();
      const speakerOrQari = String(req.body?.speakerOrQari || 'Tim Kajian PT GENVAR WORLD').trim();
      const sourceAttribution = String(req.body?.sourceAttribution || 'Rujukan Resmi PT GENVAR WORLD').trim();
      const description = String(req.body?.description || '').trim();
      const transcript = String(req.body?.transcript || '').trim();
      const durationLabel = String(req.body?.durationLabel || '05:00').trim();
      const audioUrl = validateSafeMuslimMediaUrl(String(req.body?.audioUrl || ''), {
        allowDataMedia: true,
      });
      const videoUrl = validateSafeMuslimMediaUrl(String(req.body?.videoUrl || ''), {
        allowDataMedia: false,
      });

      if (!title) return res.status(400).json({ error: 'Judul audio/video wajib diisi.' });

      const slug = `${mediaKind}-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimAudioMedia)
        .values({
          slug,
          mediaKind,
          categorySlug,
          title,
          speakerOrQari,
          sourceAttribution,
          description,
          transcript,
          audioUrl,
          videoUrl,
          durationLabel,
          isVerifiedSource: true,
        })
        .returning();

      res.json({ media: inserted[0] });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Gagal menambahkan media.',
      });
    }
  }
);

muslimRouter.delete(
  '/admin/media/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimAudioMedia).where(eq(muslimAudioMedia.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/duas',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const categoryName = String(req.body?.categoryName || 'Doa Harian').trim();
      const arabicText = String(req.body?.arabicText || '').trim();
      const latinText = String(req.body?.latinText || '').trim();
      const translationId = String(req.body?.translationId || '').trim();
      const sourceRef = String(req.body?.sourceRef || '').trim();
      if (!title || !arabicText || !translationId || !sourceRef) {
        return res
          .status(400)
          .json({ error: 'Judul, teks Arab, terjemahan, dan sumber rujukan doa wajib diisi.' });
      }
      const slug = `doa-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimDuas)
        .values({
          slug,
          categoryName,
          title,
          arabicText,
          latinText,
          translationId,
          sourceRef,
          sortOrder: Number(req.body?.sortOrder) || 99,
        })
        .returning();
      res.json({ dua: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah doa.' });
    }
  }
);

muslimRouter.delete(
  '/admin/duas/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimDuas).where(eq(muslimDuas.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/ngaji',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const levelGroup = String(req.body?.levelGroup || 'Iqra 1–6').trim();
      const arabicSample = String(req.body?.arabicSample || '').trim();
      const latinSample = String(req.body?.latinSample || '').trim();
      const pronunciationTip = String(req.body?.pronunciationTip || '').trim();
      const explanation = String(req.body?.explanation || '').trim();
      if (!title || !arabicSample) {
        return res.status(400).json({ error: 'Judul dan contoh huruf Arab wajib diisi.' });
      }
      const slug = `ngaji-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimNgajiLessons)
        .values({
          slug,
          levelGroup,
          title,
          arabicSample,
          latinSample,
          pronunciationTip,
          explanation,
          sortOrder: Number(req.body?.sortOrder) || 99,
        })
        .returning();
      res.json({ lesson: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah materi ngaji.' });
    }
  }
);

muslimRouter.delete(
  '/admin/ngaji/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimNgajiLessons).where(eq(muslimNgajiLessons.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/history',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const eraGroup = String(req.body?.eraGroup || 'peradaban_islam').trim();
      const periodLabel = String(req.body?.periodLabel || '').trim();
      const keyFigures = String(req.body?.keyFigures || '').trim();
      const locationLabel = String(req.body?.locationLabel || '').trim();
      const summary = String(req.body?.summary || '').trim();
      const historicalReference = String(req.body?.historicalReference || '').trim();
      const authenticityNote = String(
        req.body?.authenticityNote || 'Rujukan Sejarah Islam Terverifikasi'
      ).trim();

      if (!title || !summary || !historicalReference) {
        return res
          .status(400)
          .json({ error: 'Judul, ringkasan peristiwa, dan sumber referensi wajib diisi.' });
      }
      const slug = `hist-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimHistory)
        .values({
          slug,
          eraGroup,
          chronologyOrder: Number(req.body?.chronologyOrder) || 99,
          title,
          periodLabel,
          keyFigures,
          locationLabel,
          summary,
          historicalReference,
          authenticityNote,
        })
        .returning();
      res.json({ article: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah artikel sejarah.' });
    }
  }
);

muslimRouter.delete(
  '/admin/history/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimHistory).where(eq(muslimHistory.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/hadiths',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const collectionName = String(req.body?.collectionName || 'Sahih Bukhari').trim();
      const topicCategory = String(req.body?.topicCategory || 'Akhlak').trim();
      const hadithNumber = String(req.body?.hadithNumber || '').trim();
      const gradeStatus = String(req.body?.gradeStatus || 'Sahih').trim();
      const arabicText = String(req.body?.arabicText || '').trim();
      const translationId = String(req.body?.translationId || '').trim();
      const narratorInfo = String(req.body?.narratorInfo || '').trim();
      const notes = String(req.body?.notes || '').trim();
      if (!translationId || !hadithNumber) {
        return res.status(400).json({ error: 'Nomor hadis dan terjemahan wajib diisi.' });
      }
      const slug = `hadis-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimHadiths)
        .values({
          slug,
          collectionName,
          topicCategory,
          hadithNumber,
          gradeStatus,
          arabicText,
          translationId,
          narratorInfo,
          notes,
        })
        .returning();
      res.json({ hadith: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah hadis.' });
    }
  }
);

muslimRouter.delete(
  '/admin/hadiths/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimHadiths).where(eq(muslimHadiths.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.post(
  '/admin/quizzes',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const categoryName = String(req.body?.categoryName || 'Anak Muslim').trim();
      const question = String(req.body?.question || '').trim();
      const optionsJson = Array.isArray(req.body?.optionsJson)
        ? req.body.optionsJson.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      const correctIndex = Math.max(0, Number(req.body?.correctIndex) || 0);
      const explanation = String(req.body?.explanation || '').trim();
      if (!question || optionsJson.length < 2) {
        return res.status(400).json({ error: 'Pertanyaan dan minimal 2 pilihan jawaban wajib diisi.' });
      }
      const slug = `quiz-${Date.now().toString(36)}`;
      const inserted = await db
        .insert(muslimKidsQuizzes)
        .values({
          slug,
          categoryName,
          question,
          optionsJson,
          correctIndex: Math.min(optionsJson.length - 1, correctIndex),
          explanation,
          isPublished: true,
        })
        .returning();
      res.json({ quiz: inserted[0] });
    } catch {
      res.status(500).json({ error: 'Gagal menambah kuis anak.' });
    }
  }
);

muslimRouter.delete(
  '/admin/quizzes/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    await db.delete(muslimKidsQuizzes).where(eq(muslimKidsQuizzes.id, id));
    res.json({ ok: true });
  }
);

muslimRouter.patch(
  '/admin/reports/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.status || 'reviewed').trim();
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID laporan tidak valid.' });
      const updated = await db
        .update(muslimReports)
        .set({ status, reviewedByEmail: req.user?.email || '' })
        .where(eq(muslimReports.id, id))
        .returning();
      res.json({ report: updated[0] });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui status laporan.' });
    }
  }
);
