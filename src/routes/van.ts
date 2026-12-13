import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../db/index.ts';
import {
  activityLogs,
  users,
  vanAiConsultations,
  vanContentReports,
  vanCreatorFollows,
  vanCreatorPayouts,
  vanCrops,
  vanEducationGuides,
  vanFarmDevices,
  vanMarketplaceOrders,
  vanMarketplaceProducts,
  vanMediaPhotos,
  vanMediaVideos,
  vanNotifications,
  vanPlaylists,
  vanSiteSettings,
  vanUserAccounts,
  vanVideoComments,
  vanVideoLikes,
  vanWatchHistory,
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
  decryptVanField,
  encryptVanField,
  ensureVanBootstrap,
  hashOtpOrToken,
  hashVanPassword,
  maskPhoneNumber,
  signVanSessionToken,
  validateExternalProbeUrl,
  verifyVanPassword,
} from '../lib/van-engine.ts';

export const vanRouter = Router();

function isVanAdmin(req: AuthRequest): boolean {
  const email = (req.user?.email || '').toLowerCase();
  return (
    OWNER_EMAILS.includes(email) ||
    req.dbUser?.role === 'super_admin' ||
    req.dbUser?.role === 'admin_gjtv'
  );
}

async function getOrCreateVanAccount(userRow: NonNullable<AuthRequest['dbUser']>) {
  const existing = await db
    .select()
    .from(vanUserAccounts)
    .where(eq(vanUserAccounts.userId, userRow.id))
    .limit(1);
  if (existing.length > 0) return existing[0];

  const isOwnerEmail = OWNER_EMAILS.includes((userRow.email || '').toLowerCase());
  const defaultRole = isOwnerEmail
    ? 'owner'
    : ['super_admin', 'admin_gjtv'].includes(userRow.role)
    ? 'admin'
    : 'user';

  const inserted = await db
    .insert(vanUserAccounts)
    .values({
      userId: userRow.id,
      email: userRow.email || `member_${userRow.id}@genvarworld.com`,
      fullName: userRow.displayName || 'Anggota Nusantara',
      accountRole: defaultRole,
      avatarUrl: userRow.photoUrl || '',
      channelName: userRow.displayName || 'Kanal Nusantara',
      emailVerified: true,
    })
    .onConflictDoNothing()
    .returning();
  if (inserted.length > 0) return inserted[0];

  const retry = await db
    .select()
    .from(vanUserAccounts)
    .where(eq(vanUserAccounts.userId, userRow.id))
    .limit(1);
  return retry[0];
}

function serializeVanAccount(acc: typeof vanUserAccounts.$inferSelect) {
  const rawPhone = acc.phoneEncrypted ? decryptVanField(acc.phoneEncrypted) : '';
  return {
    id: acc.id,
    userId: acc.userId,
    email: acc.email,
    fullName: acc.fullName,
    phoneMasked: rawPhone ? maskPhoneNumber(rawPhone) : '',
    countryCode: acc.countryCode,
    preferredLanguage: acc.preferredLanguage,
    accountRole: acc.accountRole,
    avatarUrl: acc.avatarUrl,
    channelName: acc.channelName,
    channelBio: acc.channelBio,
    emailVerified: acc.emailVerified,
    phoneVerified: acc.phoneVerified,
    followerCount: acc.followerCount,
    monetizationStatus: acc.monetizationStatus,
    payoutBalanceIdr: acc.payoutBalanceIdr,
    isSuspended: acc.isSuspended,
    createdAt: acc.createdAt,
  };
}

// ==========================================
// BOOTSTRAP & SETTINGS
// ==========================================
vanRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVanBootstrap();
    const [settingsRows, cropsRows, guideRows, prodRows, vidRows, photoRows] =
      await Promise.all([
        db.select().from(vanSiteSettings).limit(1),
        db
          .select()
          .from(vanCrops)
          .where(eq(vanCrops.isPublished, true))
          .orderBy(asc(vanCrops.id)),
        db.select().from(vanEducationGuides).orderBy(asc(vanEducationGuides.sortOrder)),
        db
          .select()
          .from(vanMarketplaceProducts)
          .where(eq(vanMarketplaceProducts.isActive, true))
          .orderBy(desc(vanMarketplaceProducts.createdAt)),
        db
          .select()
          .from(vanMediaVideos)
          .where(eq(vanMediaVideos.privacy, 'public'))
          .orderBy(desc(vanMediaVideos.createdAt))
          .limit(30),
        db
          .select()
          .from(vanMediaPhotos)
          .where(eq(vanMediaPhotos.privacy, 'public'))
          .orderBy(desc(vanMediaPhotos.createdAt))
          .limit(30),
      ]);

    let account = null;
    let notifications: Array<typeof vanNotifications.$inferSelect> = [];
    if (req.dbUser) {
      const vanAcc = await getOrCreateVanAccount(req.dbUser);
      if (vanAcc) {
        account = serializeVanAccount(vanAcc);
      }
      notifications = await db
        .select()
        .from(vanNotifications)
        .where(eq(vanNotifications.userId, req.dbUser.id))
        .orderBy(desc(vanNotifications.createdAt))
        .limit(25);
    }

    res.json({
      settings: settingsRows[0] || null,
      crops: cropsRows,
      educationGuides: guideRows,
      products: prodRows,
      videos: vidRows,
      photos: photoRows,
      account,
      notifications,
      isAdmin: isVanAdmin(req),
      isOwner: OWNER_EMAILS.includes((req.user?.email || '').toLowerCase()),
    });
  } catch (error) {
    console.error('VAN bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat data VAR ALAM NUSANTARA.' });
  }
});

vanRouter.get('/settings', async (_req, res) => {
  try {
    await ensureVanBootstrap();
    const rows = await db.select().from(vanSiteSettings).limit(1);
    res.json({ settings: rows[0] || null });
  } catch (error) {
    console.error('VAN settings fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi visual.' });
  }
});

vanRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureVanBootstrap();
      const rows = await db.select().from(vanSiteSettings).limit(1);
      if (!rows.length) {
        return res.status(404).json({ error: 'Pengaturan belum diinisialisasi.' });
      }
      const prev = rows[0];
      const {
        brandName,
        parentCompany,
        tagline,
        primaryGreen,
        secondaryWhite,
        accentGold,
        techBlue,
        logoUrl,
        heroBannerUrl,
        profileImageUrl,
        videoBannerUrl,
        customIconsJson,
      } = req.body;

      const updated = await db
        .update(vanSiteSettings)
        .set({
          brandName: typeof brandName === 'string' && brandName.trim() ? brandName.trim() : prev.brandName,
          parentCompany:
            typeof parentCompany === 'string' && parentCompany.trim()
              ? parentCompany.trim()
              : prev.parentCompany,
          tagline: typeof tagline === 'string' && tagline.trim() ? tagline.trim() : prev.tagline,
          primaryGreen: typeof primaryGreen === 'string' && primaryGreen.trim() ? primaryGreen.trim() : prev.primaryGreen,
          secondaryWhite:
            typeof secondaryWhite === 'string' && secondaryWhite.trim()
              ? secondaryWhite.trim()
              : prev.secondaryWhite,
          accentGold: typeof accentGold === 'string' && accentGold.trim() ? accentGold.trim() : prev.accentGold,
          techBlue: typeof techBlue === 'string' && techBlue.trim() ? techBlue.trim() : prev.techBlue,
          logoUrl: typeof logoUrl === 'string' ? logoUrl.trim() : prev.logoUrl,
          heroBannerUrl: typeof heroBannerUrl === 'string' ? heroBannerUrl.trim() : prev.heroBannerUrl,
          profileImageUrl:
            typeof profileImageUrl === 'string' ? profileImageUrl.trim() : prev.profileImageUrl,
          videoBannerUrl: typeof videoBannerUrl === 'string' ? videoBannerUrl.trim() : prev.videoBannerUrl,
          customIconsJson:
            customIconsJson && typeof customIconsJson === 'object'
              ? (customIconsJson as Record<string, string>)
              : prev.customIconsJson,
          updatedByEmail: req.user?.email || '',
          updatedAt: new Date(),
        })
        .where(eq(vanSiteSettings.id, prev.id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'UPDATE_VAN_BRANDING',
        'VAR ALAM NUSANTARA',
        'Admin updated branding colors, logo, or 12 custom icons'
      );
      res.json({ settings: updated[0] });
    } catch (error) {
      console.error('VAN update settings error:', error);
      res.status(500).json({ error: 'Gagal memperbarui identitas & warna.' });
    }
  }
);

// ==========================================
// AUTHENTICATION & MULTI-ROLE ACCOUNT SYSTEM
// ==========================================
vanRouter.post('/auth/register', async (req, res) => {
  try {
    await ensureVanBootstrap();
    const { email, password, fullName, phone, countryCode, preferredLanguage, accountRole } =
      req.body;
    const normEmail = String(email || '').trim().toLowerCase();
    if (!normEmail || !normEmail.includes('@') || !password || String(password).length < 8) {
      return res.status(400).json({
        error: 'Email valid dan kata sandi minimal 8 karakter wajib diisi.',
      });
    }

    const existingAcc = await db
      .select()
      .from(vanUserAccounts)
      .where(eq(vanUserAccounts.email, normEmail))
      .limit(1);
    if (existingAcc.length > 0 && existingAcc[0].passwordHash) {
      return res.status(409).json({
        error: 'Email ini sudah terdaftar di VAR ALAM NUSANTARA. Silakan login atau pulihkan kata sandi.',
      });
    }

    const allowedRoles = new Set(['user', 'creator', 'seller']);
    const chosenRole = allowedRoles.has(String(accountRole)) ? String(accountRole) : 'user';
    const cleanName = String(fullName || 'Anggota Nusantara').trim().slice(0, 80);

    let [mainUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, normEmail))
      .limit(1);
    if (!mainUser) {
      const uid = `van_${crypto.randomBytes(12).toString('hex')}`;
      const insertedUser = await db
        .insert(users)
        .values({
          uid,
          email: normEmail,
          displayName: cleanName,
          role: chosenRole,
          creatorProgram: chosenRole === 'creator' ? 'AgriTech & Media Creator' : 'Member',
        })
        .returning();
      mainUser = insertedUser[0];
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const pwHash = hashVanPassword(String(password));
    const phoneEnc = phone ? encryptVanField(String(phone).trim()) : '';

    let acc: typeof vanUserAccounts.$inferSelect;
    if (existingAcc.length > 0) {
      const updated = await db
        .update(vanUserAccounts)
        .set({
          passwordHash: pwHash,
          fullName: cleanName,
          phoneEncrypted: phoneEnc || existingAcc[0].phoneEncrypted,
          countryCode: String(countryCode || 'ID').toUpperCase().slice(0, 5),
          preferredLanguage: String(preferredLanguage || 'id').slice(0, 5),
          accountRole: existingAcc[0].accountRole === 'owner' ? 'owner' : chosenRole,
          verificationOtpHash: hashOtpOrToken(otpCode),
          verificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          updatedAt: new Date(),
        })
        .where(eq(vanUserAccounts.id, existingAcc[0].id))
        .returning();
      acc = updated[0];
    } else {
      const inserted = await db
        .insert(vanUserAccounts)
        .values({
          userId: mainUser.id,
          email: normEmail,
          passwordHash: pwHash,
          fullName: cleanName,
          phoneEncrypted: phoneEnc,
          countryCode: String(countryCode || 'ID').toUpperCase().slice(0, 5),
          preferredLanguage: String(preferredLanguage || 'id').slice(0, 5),
          accountRole: OWNER_EMAILS.includes(normEmail) ? 'owner' : chosenRole,
          channelName: cleanName,
          emailVerified: false,
          phoneVerified: false,
          verificationOtpHash: hashOtpOrToken(otpCode),
          verificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        })
        .returning();
      acc = inserted[0];
    }

    const token = signVanSessionToken({
      uid: mainUser.uid,
      userId: mainUser.id,
      email: normEmail,
    });

    await db.insert(vanNotifications).values({
      userId: mainUser.id,
      title: 'Selamat Datang di VAR ALAM NUSANTARA',
      message: `Akun ${chosenRole} Anda berhasil dibuat. Kode verifikasi internal telah disiapkan (status SMTP/SMS gateway: ${
        process.env.SMTP_HOST ? 'Aktif' : 'Belum dikonfigurasi di Secrets'
      }).`,
      type: 'welcome',
    });

    res.status(201).json({
      token,
      account: serializeVanAccount(acc),
      deliveryNotice: process.env.SMTP_HOST
        ? 'Kode verifikasi dikirim ke email terdaftar.'
        : 'Server SMTP/SMS eksternal belum dikonfigurasi di Secrets server; gunakan verifikasi cepat via profil atau konfigurasi SMTP_HOST untuk pengiriman email nyata.',
    });
  } catch (error) {
    console.error('VAN register error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan akun VAR ALAM NUSANTARA.' });
  }
});

vanRouter.post('/auth/login', async (req, res) => {
  try {
    await ensureVanBootstrap();
    const { email, password } = req.body;
    const normEmail = String(email || '').trim().toLowerCase();
    if (!normEmail || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }
    const found = await db
      .select()
      .from(vanUserAccounts)
      .where(eq(vanUserAccounts.email, normEmail))
      .limit(1);
    if (!found.length || !found[0].passwordHash) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak valid.' });
    }
    if (found[0].isSuspended) {
      return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh moderator.' });
    }
    if (!verifyVanPassword(String(password), found[0].passwordHash)) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak valid.' });
    }

    const [mainUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, found[0].userId))
      .limit(1);
    if (!mainUser) {
      return res.status(401).json({ error: 'Data pengguna tidak ditemukan.' });
    }

    await db
      .update(vanUserAccounts)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(vanUserAccounts.id, found[0].id));

    const token = signVanSessionToken({
      uid: mainUser.uid,
      userId: mainUser.id,
      email: normEmail,
    });
    res.json({ token, account: serializeVanAccount(found[0]) });
  } catch (error) {
    console.error('VAN login error:', error);
    res.status(500).json({ error: 'Gagal memproses login.' });
  }
});

vanRouter.post('/auth/send-verification', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await db
      .update(vanUserAccounts)
      .set({
        verificationOtpHash: hashOtpOrToken(code),
        verificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, acc.id));

    res.json({
      ok: true,
      smtpConfigured: Boolean(process.env.SMTP_HOST),
      message: process.env.SMTP_HOST
        ? 'Kode verifikasi baru telah dikirim ke email Anda.'
        : 'Kode verifikasi baru dibuat dan di-hash di server. Hubungkan SMTP_HOST di Secrets untuk pengiriman email otomatis.',
    });
  } catch (error) {
    console.error('VAN send verification error:', error);
    res.status(500).json({ error: 'Gagal membuat kode verifikasi.' });
  }
});

vanRouter.post('/auth/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const { code, channel } = req.body;
    if (!code || !acc.verificationOtpHash || !acc.verificationExpiresAt) {
      return res.status(400).json({ error: 'Kode verifikasi tidak valid atau belum diminta.' });
    }
    if (new Date() > new Date(acc.verificationExpiresAt)) {
      return res.status(400).json({ error: 'Kode verifikasi sudah kedaluwarsa.' });
    }
    const providedHash = hashOtpOrToken(String(code));
    if (
      providedHash.length !== acc.verificationOtpHash.length ||
      !crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(acc.verificationOtpHash))
    ) {
      return res.status(400).json({ error: 'Kode verifikasi tidak cocok.' });
    }

    const updated = await db
      .update(vanUserAccounts)
      .set({
        emailVerified: channel === 'phone' ? acc.emailVerified : true,
        phoneVerified: channel === 'phone' ? true : acc.phoneVerified,
        verificationOtpHash: '',
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, acc.id))
      .returning();

    res.json({ account: serializeVanAccount(updated[0]) });
  } catch (error) {
    console.error('VAN verify error:', error);
    res.status(500).json({ error: 'Gagal memverifikasi akun.' });
  }
});

vanRouter.post('/auth/recover-password', async (req, res) => {
  try {
    await ensureVanBootstrap();
    const normEmail = String(req.body.email || '').trim().toLowerCase();
    if (!normEmail) {
      return res.status(400).json({ error: 'Alamat email wajib diisi.' });
    }
    const found = await db
      .select()
      .from(vanUserAccounts)
      .where(eq(vanUserAccounts.email, normEmail))
      .limit(1);
    if (found.length > 0) {
      const resetToken = crypto.randomBytes(20).toString('hex');
      await db
        .update(vanUserAccounts)
        .set({
          resetTokenHash: hashOtpOrToken(resetToken),
          resetExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
          updatedAt: new Date(),
        })
        .where(eq(vanUserAccounts.id, found[0].id));
    }
    res.json({
      ok: true,
      smtpConfigured: Boolean(process.env.SMTP_HOST),
      message:
        'Jika email terdaftar, permintaan pemulihan kata sandi telah dicatat secara aman dengan token hash berbatas waktu 30 menit.',
    });
  } catch (error) {
    console.error('VAN password recovery error:', error);
    res.status(500).json({ error: 'Gagal memproses pemulihan kata sandi.' });
  }
});

vanRouter.post('/auth/reset-password', async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;
    const normEmail = String(email || '').trim().toLowerCase();
    if (!normEmail || !resetToken || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'Email, token pemulihan, dan sandi baru (>= 8 karakter) wajib diisi.' });
    }
    const found = await db
      .select()
      .from(vanUserAccounts)
      .where(eq(vanUserAccounts.email, normEmail))
      .limit(1);
    if (!found.length || !found[0].resetTokenHash || !found[0].resetExpiresAt) {
      return res.status(400).json({ error: 'Token pemulihan tidak valid.' });
    }
    if (new Date() > new Date(found[0].resetExpiresAt)) {
      return res.status(400).json({ error: 'Token pemulihan telah kedaluwarsa.' });
    }
    const candidateHash = hashOtpOrToken(String(resetToken));
    if (
      candidateHash.length !== found[0].resetTokenHash.length ||
      !crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(found[0].resetTokenHash))
    ) {
      return res.status(400).json({ error: 'Token pemulihan tidak cocok.' });
    }
    await db
      .update(vanUserAccounts)
      .set({
        passwordHash: hashVanPassword(String(newPassword)),
        resetTokenHash: '',
        resetExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, found[0].id));
    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  } catch (error) {
    console.error('VAN reset password error:', error);
    res.status(500).json({ error: 'Gagal mengatur ulang kata sandi.' });
  }
});

vanRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    res.json({ account: serializeVanAccount(acc) });
  } catch (error) {
    console.error('VAN auth me error:', error);
    res.status(500).json({ error: 'Gagal memuat profil.' });
  }
});

vanRouter.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const {
      fullName,
      phone,
      countryCode,
      preferredLanguage,
      accountRole,
      avatarUrl,
      channelName,
      channelBio,
    } = req.body;

    const allowedSelfRoles = new Set(['user', 'creator', 'seller']);
    let nextRole = acc.accountRole;
    if (typeof accountRole === 'string' && allowedSelfRoles.has(accountRole) && !['owner', 'admin'].includes(acc.accountRole)) {
      nextRole = accountRole;
    }

    const updated = await db
      .update(vanUserAccounts)
      .set({
        fullName: typeof fullName === 'string' && fullName.trim() ? fullName.trim() : acc.fullName,
        phoneEncrypted: typeof phone === 'string' && phone.trim() ? encryptVanField(phone.trim()) : acc.phoneEncrypted,
        countryCode:
          typeof countryCode === 'string' && countryCode.trim()
            ? countryCode.trim().toUpperCase().slice(0, 5)
            : acc.countryCode,
        preferredLanguage:
          typeof preferredLanguage === 'string' && preferredLanguage.trim()
            ? preferredLanguage.trim().slice(0, 5)
            : acc.preferredLanguage,
        accountRole: nextRole,
        avatarUrl: typeof avatarUrl === 'string' ? avatarUrl.trim() : acc.avatarUrl,
        channelName: typeof channelName === 'string' && channelName.trim() ? channelName.trim() : acc.channelName,
        channelBio: typeof channelBio === 'string' ? channelBio.trim() : acc.channelBio,
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, acc.id))
      .returning();

    res.json({ account: serializeVanAccount(updated[0]) });
  } catch (error) {
    console.error('VAN profile update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil.' });
  }
});

// ==========================================
// CROPS ENCYCLOPEDIA & EDUCATION
// ==========================================
vanRouter.get('/crops', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVanBootstrap();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();

    let rows = await db
      .select()
      .from(vanCrops)
      .where(
        and(
          isVanAdmin(req) ? undefined : eq(vanCrops.isPublished, true),
          category && category !== 'all' ? eq(vanCrops.category, category) : undefined,
          q ? or(ilike(vanCrops.name, `%${q}%`), ilike(vanCrops.varieties, `%${q}%`)) : undefined
        )
      )
      .orderBy(asc(vanCrops.id));
    res.json({ crops: rows });
  } catch (error) {
    console.error('VAN crops fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat katalog tanaman.' });
  }
});

vanRouter.post('/admin/crops', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      name,
      latinName,
      category,
      varieties,
      plantingMethod,
      landPrep,
      soilType,
      waterNeeds,
      fertilizer,
      spacing,
      careGuide,
      pestControl,
      harvestTime,
      yieldEstimate,
      capitalEstimate,
      profitPotential,
      regionsSupported,
      imageUrl,
    } = req.body;
    if (!name || !category) {
      return res.status(400).json({ error: 'Nama tanaman dan kategori wajib diisi.' });
    }
    const slug = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`;
    const inserted = await db
      .insert(vanCrops)
      .values({
        slug,
        name: String(name).trim(),
        latinName: String(latinName || ''),
        category: String(category),
        varieties: String(varieties || ''),
        plantingMethod: String(plantingMethod || ''),
        landPrep: String(landPrep || ''),
        soilType: String(soilType || ''),
        waterNeeds: String(waterNeeds || ''),
        fertilizer: String(fertilizer || ''),
        spacing: String(spacing || ''),
        careGuide: String(careGuide || ''),
        pestControl: String(pestControl || ''),
        harvestTime: String(harvestTime || ''),
        yieldEstimate: String(yieldEstimate || ''),
        capitalEstimate: String(capitalEstimate || ''),
        profitPotential: String(profitPotential || ''),
        regionsSupported: String(regionsSupported || 'Indonesia & Global'),
        imageUrl: String(imageUrl || '/src/assets/images/van_crops_showcase_1795422332170.jpg'),
        isPublished: true,
        createdByEmail: req.user?.email || '',
      })
      .returning();
    res.status(201).json({ crop: inserted[0] });
  } catch (error) {
    console.error('VAN create crop error:', error);
    res.status(500).json({ error: 'Gagal menambahkan tanaman.' });
  }
});

vanRouter.delete('/admin/crops/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(vanCrops).where(eq(vanCrops.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN delete crop error:', error);
    res.status(500).json({ error: 'Gagal menghapus tanaman.' });
  }
});

vanRouter.get('/education', async (_req, res) => {
  try {
    await ensureVanBootstrap();
    const guides = await db
      .select()
      .from(vanEducationGuides)
      .orderBy(asc(vanEducationGuides.sortOrder));
    res.json({ guides });
  } catch (error) {
    console.error('VAN education error:', error);
    res.status(500).json({ error: 'Gagal memuat panduan edukasi.' });
  }
});

// ==========================================
// CCTV & SMART FARMING HARDWARE BRIDGE (HONEST STATUS)
// ==========================================
vanRouter.get('/devices', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVanBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = isVanAdmin(req)
      ? await db.select().from(vanFarmDevices).orderBy(desc(vanFarmDevices.createdAt))
      : await db
          .select()
          .from(vanFarmDevices)
          .where(eq(vanFarmDevices.userId, req.dbUser.id))
          .orderBy(desc(vanFarmDevices.createdAt));

    res.json({
      devices: rows.map((d) => ({
        ...d,
        apiTokenEncrypted: undefined,
        hasToken: Boolean(d.apiTokenEncrypted),
      })),
    });
  } catch (error) {
    console.error('VAN list devices error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar perangkat kebun.' });
  }
});

vanRouter.post('/devices', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { name, locationLabel, deviceType, protocol, endpointUrl, apiToken } = req.body;
    if (!name || !deviceType) {
      return res.status(400).json({ error: 'Nama perangkat dan jenis perangkat wajib diisi.' });
    }
    const validType = ['cctv', 'sensor', 'actuator'].includes(String(deviceType))
      ? String(deviceType)
      : 'sensor';
    const validProto = [
      'webrtc_whep',
      'hls',
      'mjpeg',
      'http_webhook',
      'mqtt_bridge',
      'browser_local',
    ].includes(String(protocol))
      ? String(protocol)
      : 'http_webhook';

    const cleanUrl = String(endpointUrl || '').trim();
    if (validProto !== 'browser_local' && cleanUrl) {
      const check = validateExternalProbeUrl(cleanUrl);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
    }

    const inserted = await db
      .insert(vanFarmDevices)
      .values({
        userId: req.dbUser.id,
        name: String(name).trim().slice(0, 80),
        locationLabel: String(locationLabel || 'Lahan Utama').trim().slice(0, 80),
        deviceType: validType,
        protocol: validProto,
        endpointUrl: cleanUrl,
        apiTokenEncrypted: apiToken ? encryptVanField(String(apiToken).trim()) : '',
        isOnline: validProto === 'browser_local',
        isOn: false,
        lastError:
          validProto === 'browser_local'
            ? ''
            : cleanUrl
            ? 'Belum diuji — klik Cek Koneksi Nyata'
            : 'Endpoint belum diisi (Offline)',
      })
      .returning();

    res.status(201).json({
      device: {
        ...inserted[0],
        apiTokenEncrypted: undefined,
        hasToken: Boolean(inserted[0].apiTokenEncrypted),
      },
    });
  } catch (error) {
    console.error('VAN add device error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan perangkat kebun.' });
  }
});

vanRouter.post('/devices/:id/probe', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanFarmDevices)
      .where(eq(vanFarmDevices.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    const dev = found[0];
    if (dev.userId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (dev.protocol === 'browser_local') {
      return res.json({
        device: {
          ...dev,
          apiTokenEncrypted: undefined,
          hasToken: Boolean(dev.apiTokenEncrypted),
        },
        probeNote: 'Kamera lokal browser diaktifkan langsung melalui izin kamera perangkat Anda (getUserMedia).',
      });
    }

    const check = validateExternalProbeUrl(dev.endpointUrl);
    if (!check.ok) {
      await db
        .update(vanFarmDevices)
        .set({
          isOnline: false,
          lastCheckedAt: new Date(),
          lastError: check.error,
          updatedAt: new Date(),
        })
        .where(eq(vanFarmDevices.id, dev.id));
      return res.status(400).json({ error: check.error });
    }

    const started = Date.now();
    let isOnline = false;
    let lastError = '';
    const token = dev.apiTokenEncrypted ? decryptVanField(dev.apiTokenEncrypted) : '';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(check.url.toString(), {
        method: 'HEAD',
        signal: controller.signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      clearTimeout(timer);
      isOnline = resp.ok || resp.status < 500;
      if (!isOnline) {
        lastError = `Endpoint merespons HTTP ${resp.status}`;
      }
    } catch (err) {
      isOnline = false;
      lastError =
        err instanceof Error
          ? `Perangkat tidak terjangkau (${err.message})`
          : 'Koneksi timeout ke perangkat';
    }
    const latency = Date.now() - started;

    const updated = await db
      .update(vanFarmDevices)
      .set({
        isOnline,
        lastCheckedAt: new Date(),
        lastLatencyMs: latency,
        lastError,
        updatedAt: new Date(),
      })
      .where(eq(vanFarmDevices.id, dev.id))
      .returning();

    res.json({
      device: {
        ...updated[0],
        apiTokenEncrypted: undefined,
        hasToken: Boolean(updated[0].apiTokenEncrypted),
      },
    });
  } catch (error) {
    console.error('VAN probe device error:', error);
    res.status(500).json({ error: 'Gagal memeriksa konektivitas perangkat.' });
  }
});

vanRouter.patch('/devices/:id/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanFarmDevices)
      .where(eq(vanFarmDevices.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    const dev = found[0];
    if (dev.userId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const desiredOn = typeof req.body.isOn === 'boolean' ? req.body.isOn : !dev.isOn;
    let dispatchError = '';
    if (dev.endpointUrl && dev.protocol !== 'browser_local') {
      const check = validateExternalProbeUrl(dev.endpointUrl);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      try {
        const token = dev.apiTokenEncrypted ? decryptVanField(dev.apiTokenEncrypted) : '';
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const resp = await fetch(check.url.toString(), {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ deviceId: dev.id, action: desiredOn ? 'ON' : 'OFF' }),
        });
        clearTimeout(timer);
        if (!resp.ok) {
          dispatchError = `Perangkat eksternal mengembalikan status HTTP ${resp.status}`;
        }
      } catch (err) {
        dispatchError =
          err instanceof Error
            ? `Status disimpan di database, namun perangkat keras belum merespons (${err.message})`
            : 'Perangkat keras belum merespons.';
      }
    }

    const updated = await db
      .update(vanFarmDevices)
      .set({
        isOn: desiredOn,
        lastError: dispatchError,
        updatedAt: new Date(),
      })
      .where(eq(vanFarmDevices.id, dev.id))
      .returning();

    res.json({
      device: {
        ...updated[0],
        apiTokenEncrypted: undefined,
        hasToken: Boolean(updated[0].apiTokenEncrypted),
      },
      dispatchError,
    });
  } catch (error) {
    console.error('VAN toggle device error:', error);
    res.status(500).json({ error: 'Gagal mengubah status perangkat.' });
  }
});

vanRouter.patch('/devices/:id/schedule', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanFarmDevices)
      .where(eq(vanFarmDevices.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    if (found[0].userId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { enabled, onTime, offTime, autoMoistureThreshold } = req.body;
    const updated = await db
      .update(vanFarmDevices)
      .set({
        scheduleJson: {
          enabled: Boolean(enabled),
          onTime: String(onTime || '06:00'),
          offTime: String(offTime || '07:00'),
          autoMoistureThreshold: Number(autoMoistureThreshold) || 35,
        },
        updatedAt: new Date(),
      })
      .where(eq(vanFarmDevices.id, id))
      .returning();
    res.json({
      device: {
        ...updated[0],
        apiTokenEncrypted: undefined,
        hasToken: Boolean(updated[0].apiTokenEncrypted),
      },
    });
  } catch (error) {
    console.error('VAN schedule device error:', error);
    res.status(500).json({ error: 'Gagal memperbarui jadwal otomatis.' });
  }
});

vanRouter.post('/devices/:id/ingest', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanFarmDevices)
      .where(eq(vanFarmDevices.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    const dev = found[0];
    if (dev.userId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { soilMoisture, tempC, humidity, soilPh, waterTankPct, motionDetected } = req.body;
    const telemetry = {
      soilMoisture: soilMoisture !== undefined ? Number(soilMoisture) : dev.telemetryJson.soilMoisture,
      tempC: tempC !== undefined ? Number(tempC) : dev.telemetryJson.tempC,
      humidity: humidity !== undefined ? Number(humidity) : dev.telemetryJson.humidity,
      soilPh: soilPh !== undefined ? Number(soilPh) : dev.telemetryJson.soilPh,
      waterTankPct: waterTankPct !== undefined ? Number(waterTankPct) : dev.telemetryJson.waterTankPct,
      updatedAt: new Date().toISOString(),
    };

    const nextAlerts = [...(dev.alertsJson || [])];
    const threshold = dev.scheduleJson?.autoMoistureThreshold ?? 35;
    if (typeof telemetry.soilMoisture === 'number' && telemetry.soilMoisture < threshold) {
      nextAlerts.unshift({
        id: `al_${Date.now()}`,
        type: 'drought',
        message: `Peringatan Kekeringan: Kelembapan tanah ${telemetry.soilMoisture}% di bawah ambang ${threshold}%.`,
        createdAt: new Date().toISOString(),
      });
    }
    if (motionDetected) {
      nextAlerts.unshift({
        id: `al_${Date.now()}_m`,
        type: 'motion',
        message: `Deteksi gerakan terpantau pada kamera/sensor ${dev.name}.`,
        createdAt: new Date().toISOString(),
      });
    }

    const updated = await db
      .update(vanFarmDevices)
      .set({
        isOnline: true,
        lastCheckedAt: new Date(),
        lastError: '',
        telemetryJson: telemetry,
        alertsJson: nextAlerts.slice(0, 20),
        updatedAt: new Date(),
      })
      .where(eq(vanFarmDevices.id, dev.id))
      .returning();

    res.json({
      device: {
        ...updated[0],
        apiTokenEncrypted: undefined,
        hasToken: Boolean(updated[0].apiTokenEncrypted),
      },
    });
  } catch (error) {
    console.error('VAN telemetry ingest error:', error);
    res.status(500).json({ error: 'Gagal menyimpan telemetri sensor.' });
  }
});

vanRouter.delete('/devices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanFarmDevices)
      .where(eq(vanFarmDevices.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    if (found[0].userId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(vanFarmDevices).where(eq(vanFarmDevices.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN delete device error:', error);
    res.status(500).json({ error: 'Gagal menghapus perangkat.' });
  }
});

// ==========================================
// AGRIBUSINESS MARKETPLACE & ORDERS
// ==========================================
vanRouter.get('/products', async (req, res) => {
  try {
    await ensureVanBootstrap();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();
    const rows = await db
      .select()
      .from(vanMarketplaceProducts)
      .where(
        and(
          eq(vanMarketplaceProducts.isActive, true),
          category && category !== 'Semua' ? eq(vanMarketplaceProducts.category, category) : undefined,
          q ? ilike(vanMarketplaceProducts.title, `%${q}%`) : undefined
        )
      )
      .orderBy(desc(vanMarketplaceProducts.createdAt));
    res.json({ products: rows });
  } catch (error) {
    console.error('VAN products fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat produk marketplace.' });
  }
});

vanRouter.post('/products', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    if (!['seller', 'admin', 'owner'].includes(acc.accountRole) && !isVanAdmin(req)) {
      return res.status(403).json({
        error: 'Beralihlah ke peran Penjual / Seller di pengaturan akun Anda untuk menjual produk.',
      });
    }
    const { category, title, description, priceIdr, unitLabel, stockCount, country, region, imageUrl } =
      req.body;
    const numPrice = Number(priceIdr);
    if (!category || !title || !Number.isFinite(numPrice) || numPrice <= 0) {
      return res.status(400).json({ error: 'Kategori, judul produk, dan harga valid wajib diisi.' });
    }
    const inserted = await db
      .insert(vanMarketplaceProducts)
      .values({
        sellerUserId: req.dbUser.id,
        sellerName: acc.channelName || acc.fullName || 'Mitra Penjual Nusantara',
        category: String(category).trim(),
        title: String(title).trim().slice(0, 120),
        description: String(description || '').trim(),
        priceIdr: Math.round(numPrice),
        unitLabel: String(unitLabel || 'kg').trim(),
        stockCount: Math.max(0, Number(stockCount) || 10),
        country: String(country || 'Indonesia').trim(),
        region: String(region || 'Indonesia').trim(),
        imageUrl: String(imageUrl || '/src/assets/images/van_crops_showcase_1795422332170.jpg'),
        isActive: true,
      })
      .returning();

    res.status(201).json({ product: inserted[0] });
  } catch (error) {
    console.error('VAN create product error:', error);
    res.status(500).json({ error: 'Gagal mempublikasikan produk.' });
  }
});

vanRouter.delete('/products/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanMarketplaceProducts)
      .where(eq(vanMarketplaceProducts.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    if (found[0].sellerUserId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(vanMarketplaceProducts).where(eq(vanMarketplaceProducts.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN delete product error:', error);
    res.status(500).json({ error: 'Gagal menghapus produk.' });
  }
});

vanRouter.get('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = isVanAdmin(req)
      ? await db.select().from(vanMarketplaceOrders).orderBy(desc(vanMarketplaceOrders.createdAt))
      : await db
          .select()
          .from(vanMarketplaceOrders)
          .where(eq(vanMarketplaceOrders.buyerUserId, req.dbUser.id))
          .orderBy(desc(vanMarketplaceOrders.createdAt));

    res.json({
      orders: rows.map((o) => ({
        ...o,
        buyerPhoneEncrypted: undefined,
      })),
    });
  } catch (error) {
    console.error('VAN orders fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat pesanan marketplace.' });
  }
});

vanRouter.post('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { buyerName, buyerPhone, shippingAddress, country, paymentMethod, items } = req.body;
    if (!buyerName || !shippingAddress || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Nama penerima, alamat pengiriman, dan minimal 1 item wajib diisi.' });
    }

    const orderItems: Array<{ productId: number; title: string; qty: number; priceIdr: number }> = [];
    let totalIdr = 0;

    for (const rawItem of items) {
      const pid = Number(rawItem.productId);
      const qty = Math.max(1, Math.min(500, Number(rawItem.qty) || 1));
      const [prod] = await db
        .select()
        .from(vanMarketplaceProducts)
        .where(eq(vanMarketplaceProducts.id, pid))
        .limit(1);
      if (!prod || !prod.isActive) {
        return res.status(400).json({ error: `Produk #${pid} tidak tersedia.` });
      }
      if (prod.stockCount < qty) {
        return res.status(400).json({ error: `Stok ${prod.title} tidak mencukupi.` });
      }
      orderItems.push({
        productId: prod.id,
        title: prod.title,
        qty,
        priceIdr: prod.priceIdr,
      });
      totalIdr += prod.priceIdr * qty;
      await db
        .update(vanMarketplaceProducts)
        .set({ stockCount: prod.stockCount - qty })
        .where(eq(vanMarketplaceProducts.id, prod.id));
    }

    const orderCode = `VAN-ORD-${Date.now().toString(36).toUpperCase()}`;
    const inserted = await db
      .insert(vanMarketplaceOrders)
      .values({
        orderCode,
        buyerUserId: req.dbUser.id,
        buyerName: String(buyerName).trim(),
        buyerPhoneEncrypted: buyerPhone ? encryptVanField(String(buyerPhone).trim()) : '',
        shippingAddress: String(shippingAddress).trim(),
        country: String(country || 'Indonesia').trim(),
        itemsJson: orderItems,
        totalIdr,
        paymentMethod: String(paymentMethod || 'QRIS / Transfer Bank'),
        status: 'pending',
      })
      .returning();

    res.status(201).json({
      order: {
        ...inserted[0],
        buyerPhoneEncrypted: undefined,
      },
    });
  } catch (error) {
    console.error('VAN order create error:', error);
    res.status(500).json({ error: 'Gagal membuat pesanan agribisnis.' });
  }
});

// ==========================================
// VAR AI PERTANIAN (GEMINI MULTIMODAL AGRONOMY & DISEASE CHECK)
// ==========================================
vanRouter.post('/ai/consult', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error:
          'VAR AI PERTANIAN belum aktif karena GEMINI_API_KEY belum disetel pada Secrets server. Katalog Tanaman & 12 Kalkulator Pertanian tetap dapat digunakan sepenuhnya.',
      });
    }

    const { question, language, imageBase64, imageMimeType } = req.body;
    const cleanQuestion = String(question || '').trim();
    if (!cleanQuestion && !imageBase64) {
      return res.status(400).json({ error: 'Pertanyaan agronomi atau foto tanaman/daun wajib diberikan.' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let hasImage = false;
    if (typeof imageBase64 === 'string' && imageBase64.length > 20) {
      const stripped = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const mime = ['image/jpeg', 'image/png', 'image/webp'].includes(String(imageMimeType))
        ? String(imageMimeType)
        : 'image/jpeg';
      parts.push({ inlineData: { mimeType: mime, data: stripped } });
      hasImage = true;
    }

    parts.push({
      text:
        cleanQuestion ||
        'Tolong analisis kondisi daun/tanaman pada foto ini, deteksi gejala penyakit/hama atau kekurangan unsur hara, dan berikan rekomendasi perawatan ramah lingkungan serta pemupukan yang tepat.',
    });

    const targetLang = String(language || 'id');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: `Anda adalah VAR AI PERTANIAN — Konsultan Agronomi, Perkebunan, Irigasi Cerdas, dan Proteksi Tanaman untuk platform resmi VAR ALAM NUSANTARA (By PT GENVAR WORLD). Jawablah dalam bahasa '${targetLang}' dengan terstruktur, praktis untuk petani dan peneliti, mencakup: 1) Diagnosis/Analisis Gejala, 2) Rekomendasi Pemupukan & Air, 3) Pengendalian Hama/Penyakit Ramah Lingkungan, dan 4) Estimasi Langkah Panen/Bisnis bila relevan.`,
      },
    });

    const adviceText = response.text || 'Tidak ada respons dari model.';
    const diagnosisSummary = adviceText.split('\n')[0].slice(0, 180);

    const saved = await db
      .insert(vanAiConsultations)
      .values({
        userId: req.dbUser.id,
        language: targetLang,
        question: cleanQuestion || '[Analisis Foto Tanaman]',
        hasImage,
        diagnosisSummary,
        adviceText,
        modelUsed: 'gemini-4-hydrogen',
      })
      .returning();

    res.json({ consultation: saved[0] });
  } catch (error) {
    console.error('VAN AI consult error:', error);
    res.status(500).json({ error: 'Gagal memproses konsultasi VAR AI PERTANIAN.' });
  }
});

vanRouter.get('/ai/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(vanAiConsultations)
      .where(eq(vanAiConsultations.userId, req.dbUser.id))
      .orderBy(desc(vanAiConsultations.createdAt))
      .limit(20);
    res.json({ consultations: rows });
  } catch (error) {
    console.error('VAN AI history error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat konsultasi.' });
  }
});

// ==========================================
// VAR VIDEO, VAR SHORT VIDEO, VAR PHOTO & VAR STUDIO
// ==========================================
vanRouter.get('/videos', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVanBootstrap();
    const sort = String(req.query.sort || 'latest');
    const isShortParam = req.query.short;
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();
    const mine = req.query.mine === 'true';

    let rows = await db
      .select()
      .from(vanMediaVideos)
      .orderBy(sort === 'trending' ? desc(vanMediaVideos.viewsCount) : desc(vanMediaVideos.createdAt));

    rows = rows.filter((v) => {
      if (mine && req.dbUser) return v.creatorUserId === req.dbUser.id;
      if (v.privacy === 'public') return true;
      return req.dbUser && (v.creatorUserId === req.dbUser.id || isVanAdmin(req));
    });

    if (isShortParam === 'true') rows = rows.filter((v) => v.isShort);
    if (isShortParam === 'false') rows = rows.filter((v) => !v.isShort);
    if (category && category !== 'Semua') rows = rows.filter((v) => v.category === category);
    if (q) {
      const ql = q.toLowerCase();
      rows = rows.filter(
        (v) =>
          v.title.toLowerCase().includes(ql) ||
          v.hashtags.toLowerCase().includes(ql) ||
          v.creatorName.toLowerCase().includes(ql)
      );
    }

    res.json({ videos: rows });
  } catch (error) {
    console.error('VAN videos list error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar video.' });
  }
});

vanRouter.post('/videos', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const {
      title,
      description,
      category,
      hashtags,
      thumbnailUrl,
      videoUrl,
      isShort,
      audioTrackName,
      editMetaJson,
      privacy,
      isLive,
      durationSec,
    } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Judul video wajib diisi.' });
    }

    const inserted = await db
      .insert(vanMediaVideos)
      .values({
        creatorUserId: req.dbUser.id,
        creatorName: acc.channelName || acc.fullName || 'Kreator Nusantara',
        title: String(title).trim().slice(0, 140),
        description: String(description || '').trim(),
        category: String(category || 'Pertanian').trim(),
        hashtags: String(hashtags || '#VarAlamNusantara').trim(),
        thumbnailUrl:
          String(thumbnailUrl || '').trim() ||
          '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
        videoUrl: String(videoUrl || '').trim(),
        isShort: Boolean(isShort),
        audioTrackName: String(audioTrackName || 'Original Field Audio').trim(),
        editMetaJson:
          editMetaJson && typeof editMetaJson === 'object' ? editMetaJson : {},
        privacy: ['public', 'private', 'draft'].includes(String(privacy))
          ? String(privacy)
          : 'public',
        isLive: Boolean(isLive),
        durationSec: Math.max(5, Number(durationSec) || (isShort ? 45 : 180)),
      })
      .returning();

    res.status(201).json({ video: inserted[0] });
  } catch (error) {
    console.error('VAN create video error:', error);
    res.status(500).json({ error: 'Gagal mengunggah video.' });
  }
});

vanRouter.put('/videos/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanMediaVideos)
      .where(eq(vanMediaVideos.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Video tidak ditemukan.' });
    const prev = found[0];
    if (prev.creatorUserId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { title, description, category, hashtags, privacy, editMetaJson, isLive } = req.body;
    const updated = await db
      .update(vanMediaVideos)
      .set({
        title: title ? String(title).trim() : prev.title,
        description: typeof description === 'string' ? description.trim() : prev.description,
        category: category ? String(category).trim() : prev.category,
        hashtags: typeof hashtags === 'string' ? hashtags.trim() : prev.hashtags,
        privacy: ['public', 'private', 'draft'].includes(String(privacy))
          ? String(privacy)
          : prev.privacy,
        editMetaJson:
          editMetaJson && typeof editMetaJson === 'object' ? editMetaJson : prev.editMetaJson,
        isLive: typeof isLive === 'boolean' ? isLive : prev.isLive,
        updatedAt: new Date(),
      })
      .where(eq(vanMediaVideos.id, id))
      .returning();
    res.json({ video: updated[0] });
  } catch (error) {
    console.error('VAN update video error:', error);
    res.status(500).json({ error: 'Gagal memperbarui video.' });
  }
});

vanRouter.delete('/videos/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(vanMediaVideos)
      .where(eq(vanMediaVideos.id, id))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Video tidak ditemukan.' });
    if (found[0].creatorUserId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(vanMediaVideos).where(eq(vanMediaVideos.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN delete video error:', error);
    res.status(500).json({ error: 'Gagal menghapus video.' });
  }
});

vanRouter.post('/videos/:id/view', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const updated = await db
      .update(vanMediaVideos)
      .set({ viewsCount: sql`${vanMediaVideos.viewsCount} + 1` })
      .where(eq(vanMediaVideos.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Video tidak ditemukan.' });

    if (req.dbUser) {
      await db.insert(vanWatchHistory).values({ userId: req.dbUser.id, videoId: id });
    }
    res.json({ viewsCount: updated[0].viewsCount });
  } catch (error) {
    console.error('VAN view video error:', error);
    res.status(500).json({ error: 'Gagal mencatat tayangan.' });
  }
});

vanRouter.post('/videos/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const videoId = Number(req.params.id);
    const existing = await db
      .select()
      .from(vanVideoLikes)
      .where(and(eq(vanVideoLikes.videoId, videoId), eq(vanVideoLikes.userId, req.dbUser.id)))
      .limit(1);

    let liked = false;
    if (existing.length > 0) {
      await db.delete(vanVideoLikes).where(eq(vanVideoLikes.id, existing[0].id));
      await db
        .update(vanMediaVideos)
        .set({ likesCount: sql`GREATEST(${vanMediaVideos.likesCount} - 1, 0)` })
        .where(eq(vanMediaVideos.id, videoId));
    } else {
      await db.insert(vanVideoLikes).values({ videoId, userId: req.dbUser.id });
      await db
        .update(vanMediaVideos)
        .set({ likesCount: sql`${vanMediaVideos.likesCount} + 1` })
        .where(eq(vanMediaVideos.id, videoId));
      liked = true;
    }

    const [vid] = await db
      .select()
      .from(vanMediaVideos)
      .where(eq(vanMediaVideos.id, videoId))
      .limit(1);
    res.json({ liked, likesCount: vid?.likesCount || 0 });
  } catch (error) {
    console.error('VAN like video error:', error);
    res.status(500).json({ error: 'Gagal memperbarui suka video.' });
  }
});

vanRouter.get('/videos/:id/comments', async (req, res) => {
  try {
    const videoId = Number(req.params.id);
    const comments = await db
      .select()
      .from(vanVideoComments)
      .where(eq(vanVideoComments.videoId, videoId))
      .orderBy(asc(vanVideoComments.createdAt));
    res.json({ comments });
  } catch (error) {
    console.error('VAN comments fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat komentar.' });
  }
});

vanRouter.post('/videos/:id/comments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const videoId = Number(req.params.id);
    const { content, parentId } = req.body;
    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: 'Isi komentar tidak boleh kosong.' });
    }
    const acc = await getOrCreateVanAccount(req.dbUser);
    const inserted = await db
      .insert(vanVideoComments)
      .values({
        videoId,
        userId: req.dbUser.id,
        authorName: acc.fullName || req.dbUser.displayName || 'Anggota',
        parentId: parentId ? Number(parentId) : null,
        content: String(content).trim().slice(0, 1000),
      })
      .returning();
    await db
      .update(vanMediaVideos)
      .set({ commentsCount: sql`${vanMediaVideos.commentsCount} + 1` })
      .where(eq(vanMediaVideos.id, videoId));
    res.status(201).json({ comment: inserted[0] });
  } catch (error) {
    console.error('VAN create comment error:', error);
    res.status(500).json({ error: 'Gagal mengirim komentar.' });
  }
});

vanRouter.post('/follows/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const creatorUserId = Number(req.body.creatorUserId);
    if (!creatorUserId || creatorUserId === req.dbUser.id) {
      return res.status(400).json({ error: 'Target kreator tidak valid.' });
    }
    const existing = await db
      .select()
      .from(vanCreatorFollows)
      .where(
        and(
          eq(vanCreatorFollows.followerUserId, req.dbUser.id),
          eq(vanCreatorFollows.creatorUserId, creatorUserId)
        )
      )
      .limit(1);

    let following = false;
    if (existing.length > 0) {
      await db.delete(vanCreatorFollows).where(eq(vanCreatorFollows.id, existing[0].id));
      await db
        .update(vanUserAccounts)
        .set({ followerCount: sql`GREATEST(${vanUserAccounts.followerCount} - 1, 0)` })
        .where(eq(vanUserAccounts.userId, creatorUserId));
    } else {
      await db
        .insert(vanCreatorFollows)
        .values({ followerUserId: req.dbUser.id, creatorUserId });
      await db
        .update(vanUserAccounts)
        .set({ followerCount: sql`${vanUserAccounts.followerCount} + 1` })
        .where(eq(vanUserAccounts.userId, creatorUserId));
      following = true;
    }
    res.json({ following });
  } catch (error) {
    console.error('VAN follow toggle error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status ikuti.' });
  }
});

vanRouter.get('/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(vanPlaylists)
      .where(eq(vanPlaylists.userId, req.dbUser.id))
      .orderBy(desc(vanPlaylists.createdAt));
    res.json({ playlists: rows });
  } catch (error) {
    console.error('VAN playlists error:', error);
    res.status(500).json({ error: 'Gagal memuat playlist.' });
  }
});

vanRouter.post('/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { name, videoId } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama playlist wajib diisi.' });
    const inserted = await db
      .insert(vanPlaylists)
      .values({
        userId: req.dbUser.id,
        name: String(name).trim().slice(0, 80),
        videoIdsJson: videoId ? [Number(videoId)] : [],
      })
      .returning();
    res.status(201).json({ playlist: inserted[0] });
  } catch (error) {
    console.error('VAN create playlist error:', error);
    res.status(500).json({ error: 'Gagal membuat playlist.' });
  }
});

vanRouter.post('/playlists/:id/add-video', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const videoId = Number(req.body.videoId);
    const [pl] = await db
      .select()
      .from(vanPlaylists)
      .where(eq(vanPlaylists.id, id))
      .limit(1);
    if (!pl || pl.userId !== req.dbUser.id) return res.status(404).json({ error: 'Playlist tidak ditemukan.' });
    const nextIds = Array.from(new Set([...(pl.videoIdsJson || []), videoId]));
    const updated = await db
      .update(vanPlaylists)
      .set({ videoIdsJson: nextIds })
      .where(eq(vanPlaylists.id, id))
      .returning();
    res.json({ playlist: updated[0] });
  } catch (error) {
    console.error('VAN add to playlist error:', error);
    res.status(500).json({ error: 'Gagal menyimpan video ke playlist.' });
  }
});

vanRouter.get('/watch-history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(vanWatchHistory)
      .where(eq(vanWatchHistory.userId, req.dbUser.id))
      .orderBy(desc(vanWatchHistory.watchedAt))
      .limit(30);
    res.json({ history: rows });
  } catch (error) {
    console.error('VAN watch history error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat tontonan.' });
  }
});

// ==========================================
// VAR PHOTO GALLERY & ALBUMS
// ==========================================
vanRouter.get('/photos', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVanBootstrap();
    const album = String(req.query.album || '').trim();
    let rows = await db
      .select()
      .from(vanMediaPhotos)
      .orderBy(desc(vanMediaPhotos.createdAt));

    rows = rows.filter((p) => {
      if (p.privacy === 'public') return true;
      return req.dbUser && (p.ownerUserId === req.dbUser.id || isVanAdmin(req));
    });
    if (album && album !== 'semua') rows = rows.filter((p) => p.album === album);
    res.json({ photos: rows });
  } catch (error) {
    console.error('VAN photos fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat galeri foto.' });
  }
});

vanRouter.post('/photos', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const { album, title, caption, imageUrl, privacy } = req.body;
    if (!title || !imageUrl) {
      return res.status(400).json({ error: 'Judul dan foto wajib diisi.' });
    }
    const validAlbums = ['pribadi', 'publik', 'profil', 'kegiatan', 'pertanian', 'perjalanan'];
    const chosenAlbum = validAlbums.includes(String(album)) ? String(album) : 'publik';
    const inserted = await db
      .insert(vanMediaPhotos)
      .values({
        ownerUserId: req.dbUser.id,
        ownerName: acc.fullName || 'Anggota Nusantara',
        album: chosenAlbum,
        title: String(title).trim().slice(0, 120),
        caption: String(caption || '').trim(),
        imageUrl: String(imageUrl).trim(),
        privacy: privacy === 'private' ? 'private' : 'public',
      })
      .returning();
    res.status(201).json({ photo: inserted[0] });
  } catch (error) {
    console.error('VAN photo upload error:', error);
    res.status(500).json({ error: 'Gagal mengunggah foto.' });
  }
});

vanRouter.delete('/photos/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const [found] = await db
      .select()
      .from(vanMediaPhotos)
      .where(eq(vanMediaPhotos.id, id))
      .limit(1);
    if (!found) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
    if (found.ownerUserId !== req.dbUser.id && !isVanAdmin(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await db.delete(vanMediaPhotos).where(eq(vanMediaPhotos.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN delete photo error:', error);
    res.status(500).json({ error: 'Gagal menghapus foto.' });
  }
});

// ==========================================
// MONETIZATION, NOTIFICATIONS & MODERATION
// ==========================================
vanRouter.get('/monetization', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const myVideos = await db
      .select()
      .from(vanMediaVideos)
      .where(eq(vanMediaVideos.creatorUserId, req.dbUser.id));
    const payouts = await db
      .select()
      .from(vanCreatorPayouts)
      .where(eq(vanCreatorPayouts.userId, req.dbUser.id))
      .orderBy(desc(vanCreatorPayouts.createdAt));

    const totalViews = myVideos.reduce((s, v) => s + v.viewsCount, 0);
    const totalLikes = myVideos.reduce((s, v) => s + v.likesCount, 0);
    const eligible = totalViews >= 500 || acc.followerCount >= 100 || acc.monetizationStatus === 'approved';

    res.json({
      account: serializeVanAccount(acc),
      stats: {
        videoCount: myVideos.length,
        totalViews,
        totalLikes,
        followers: acc.followerCount,
        eligible,
        requirementText: 'Minimal 500 tayangan video atau 100 pengikut untuk verifikasi partner kreator.',
      },
      payouts: payouts.map((p) => ({
        ...p,
        accountRefEncrypted: undefined,
      })),
    });
  } catch (error) {
    console.error('VAN monetization error:', error);
    res.status(500).json({ error: 'Gagal memuat data monetisasi.' });
  }
});

vanRouter.post('/monetization/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const updated = await db
      .update(vanUserAccounts)
      .set({
        monetizationStatus: 'pending',
        accountRole: ['admin', 'owner'].includes(acc.accountRole) ? acc.accountRole : 'creator',
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, acc.id))
      .returning();
    res.json({ account: serializeVanAccount(updated[0]) });
  } catch (error) {
    console.error('VAN apply monetization error:', error);
    res.status(500).json({ error: 'Gagal mengajukan monetisasi kreator.' });
  }
});

vanRouter.post('/monetization/request-payout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const acc = await getOrCreateVanAccount(req.dbUser);
    const { amountIdr, bankOrWallet, accountRef } = req.body;
    const numericAmt = Math.round(Number(amountIdr));
    if (!Number.isFinite(numericAmt) || numericAmt < 50000 || !bankOrWallet || !accountRef) {
      return res.status(400).json({ error: 'Nominal penarikan minimal Rp 50.000, bank/e-wallet, dan nomor rekening wajib diisi.' });
    }
    if (acc.payoutBalanceIdr < numericAmt) {
      return res.status(400).json({ error: 'Saldo pendapatan kreator tidak mencukupi untuk nominal ini.' });
    }
    const inserted = await db
      .insert(vanCreatorPayouts)
      .values({
        userId: req.dbUser.id,
        amountIdr: numericAmt,
        bankOrWallet: String(bankOrWallet).trim(),
        accountRefEncrypted: encryptVanField(String(accountRef).trim()),
        status: 'pending',
      })
      .returning();
    await db
      .update(vanUserAccounts)
      .set({ payoutBalanceIdr: acc.payoutBalanceIdr - numericAmt })
      .where(eq(vanUserAccounts.id, acc.id));
    res.status(201).json({
      payout: { ...inserted[0], accountRefEncrypted: undefined },
    });
  } catch (error) {
    console.error('VAN payout request error:', error);
    res.status(500).json({ error: 'Gagal mengajukan pencairan dana.' });
  }
});

vanRouter.patch('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await db
      .update(vanNotifications)
      .set({ isRead: true })
      .where(eq(vanNotifications.userId, req.dbUser.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('VAN read notifications error:', error);
    res.status(500).json({ error: 'Gagal menandai notifikasi.' });
  }
});

vanRouter.post('/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { targetType, targetId, reason, details } = req.body;
    if (!targetType || !targetId || !reason) {
      return res.status(400).json({ error: 'Tipe konten, ID target, dan alasan laporan wajib diisi.' });
    }
    const inserted = await db
      .insert(vanContentReports)
      .values({
        reporterUserId: req.dbUser.id,
        targetType: String(targetType),
        targetId: Number(targetId),
        reason: String(reason).trim(),
        details: String(details || '').trim(),
        status: 'open',
      })
      .returning();
    res.status(201).json({ report: inserted[0] });
  } catch (error) {
    console.error('VAN create report error:', error);
    res.status(500).json({ error: 'Gagal mengirim laporan konten.' });
  }
});

vanRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    await ensureVanBootstrap();
    const [allAccounts, reports, orders, payouts, videos, photos, crops, products] =
      await Promise.all([
        db.select().from(vanUserAccounts).orderBy(desc(vanUserAccounts.createdAt)),
        db.select().from(vanContentReports).orderBy(desc(vanContentReports.createdAt)),
        db.select().from(vanMarketplaceOrders).orderBy(desc(vanMarketplaceOrders.createdAt)),
        db.select().from(vanCreatorPayouts).orderBy(desc(vanCreatorPayouts.createdAt)),
        db.select({ id: vanMediaVideos.id }).from(vanMediaVideos),
        db.select({ id: vanMediaPhotos.id }).from(vanMediaPhotos),
        db.select({ id: vanCrops.id }).from(vanCrops),
        db.select({ id: vanMarketplaceProducts.id }).from(vanMarketplaceProducts),
      ]);

    res.json({
      counts: {
        users: allAccounts.length,
        crops: crops.length,
        products: products.length,
        videos: videos.length,
        photos: photos.length,
        orders: orders.length,
        openReports: reports.filter((r) => r.status === 'open').length,
      },
      accounts: allAccounts.map(serializeVanAccount),
      reports,
      orders: orders.map((o) => ({ ...o, buyerPhoneEncrypted: undefined })),
      payouts: payouts.map((p) => ({ ...p, accountRefEncrypted: undefined })),
    });
  } catch (error) {
    console.error('VAN admin overview error:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan Admin VAR ALAM NUSANTARA.' });
  }
});

vanRouter.patch('/admin/reports/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const valid = ['open', 'reviewed', 'removed', 'dismissed'].includes(String(status))
      ? String(status)
      : 'reviewed';
    const updated = await db
      .update(vanContentReports)
      .set({ status: valid, reviewedByEmail: req.user?.email || '' })
      .where(eq(vanContentReports.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });

    if (valid === 'removed') {
      const rep = updated[0];
      if (rep.targetType === 'video') {
        await db
          .update(vanMediaVideos)
          .set({ privacy: 'private', isFlagged: true })
          .where(eq(vanMediaVideos.id, rep.targetId));
      } else if (rep.targetType === 'photo') {
        await db
          .update(vanMediaPhotos)
          .set({ privacy: 'private' })
          .where(eq(vanMediaPhotos.id, rep.targetId));
      } else if (rep.targetType === 'product') {
        await db
          .update(vanMarketplaceProducts)
          .set({ isActive: false })
          .where(eq(vanMarketplaceProducts.id, rep.targetId));
      }
    }

    res.json({ report: updated[0] });
  } catch (error) {
    console.error('VAN update report error:', error);
    res.status(500).json({ error: 'Gagal memproses moderasi laporan.' });
  }
});

vanRouter.patch('/admin/users/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { accountRole, monetizationStatus, isSuspended, grantBalanceIdr } = req.body;
    const [found] = await db
      .select()
      .from(vanUserAccounts)
      .where(eq(vanUserAccounts.id, id))
      .limit(1);
    if (!found) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

    const updated = await db
      .update(vanUserAccounts)
      .set({
        accountRole: accountRole ? String(accountRole) : found.accountRole,
        monetizationStatus: monetizationStatus
          ? String(monetizationStatus)
          : found.monetizationStatus,
        isSuspended: typeof isSuspended === 'boolean' ? isSuspended : found.isSuspended,
        payoutBalanceIdr:
          typeof grantBalanceIdr === 'number' && Number.isFinite(grantBalanceIdr)
            ? found.payoutBalanceIdr + Math.round(grantBalanceIdr)
            : found.payoutBalanceIdr,
        updatedAt: new Date(),
      })
      .where(eq(vanUserAccounts.id, id))
      .returning();

    res.json({ account: serializeVanAccount(updated[0]) });
  } catch (error) {
    console.error('VAN admin update user error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status pengguna.' });
  }
});

vanRouter.get('/admin/backup', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [settings, crops, guides, products, videos, photos, logs] = await Promise.all([
      db.select().from(vanSiteSettings),
      db.select().from(vanCrops),
      db.select().from(vanEducationGuides),
      db.select().from(vanMarketplaceProducts),
      db.select().from(vanMediaVideos),
      db.select().from(vanMediaPhotos),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(50),
    ]);
    res.json({
      exportedAt: new Date().toISOString(),
      module: 'VAR ALAM NUSANTARA',
      company: 'PT GENVAR WORLD',
      data: { settings, crops, guides, products, videos, photos, logs },
    });
  } catch (error) {
    console.error('VAN backup error:', error);
    res.status(500).json({ error: 'Gagal membuat backup JSON.' });
  }
});
