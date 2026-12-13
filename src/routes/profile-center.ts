import crypto from 'crypto';
import { Router, type NextFunction, type Response } from 'express';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  accountRecoveryRequests,
  membershipHistory,
  profileBadges,
  profileBanners,
  userMemberships,
  userNotificationSettings,
  userNotifications,
  userProfileItems,
  userProfiles,
  userReports,
  userSecurityCredentials,
  userSessions,
  users,
  verificationRequests,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  MEMBERSHIP_TIER_CATALOG,
  OFFICIAL_BADGE_LABELS,
  buildProfileCenterMePayload,
  createUserNotificationSafe,
  ensureProfileCenterBootstrap,
  ensureUserProfileBundle,
  getProfileCenterAdminOverview,
  hashUserPassword,
  sanitizeSafeMediaOrUrl,
  verifyUserPassword,
} from '../lib/profile-center-engine.ts';
import type {
  MembershipTierCode,
  NotificationCategoryKey,
  VerifiedBadgeCode,
} from '../types/ecosystem.ts';

export const profileCenterRouter = Router();

const rateBuckets = new Map<string, number[]>();
function rateLimitMutations(req: AuthRequest, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const key = `${req.ip || 'ip'}:${req.path}`;
  const now = Date.now();
  const hits = (rateBuckets.get(key) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 90) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan keamanan. Silakan tunggu sebentar.' });
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 1500) {
    for (const [k, arr] of rateBuckets.entries()) {
      if (!arr.some((t) => now - t < 60_000)) rateBuckets.delete(k);
    }
  }
  next();
}

profileCenterRouter.use(rateLimitMutations);

const VALID_BADGES: VerifiedBadgeCode[] = [
  'blue_verified',
  'gold_premium',
  'green_official',
  'creator',
  'business',
  'admin',
];

const VALID_TIERS: MembershipTierCode[] = [
  'FREE_MEMBER',
  'GENVAR_MEMBER',
  'GENVAR_PREMIUM',
  'GENVAR_VIP',
  'GENVAR_BUSINESS',
  'GENVAR_CREATOR',
];

const VALID_CATEGORIES = new Set([
  'my_profile',
  'my_posts',
  'my_gallery',
  'my_videos',
  'my_projects',
  'my_creations',
  'my_favorites',
  'my_collections',
  'my_followers',
  'following',
  'my_friends',
  'my_business',
  'my_achievements',
]);

// 1. Public Membership Benefits Catalog
profileCenterRouter.get('/membership/catalog', (_req, res) => {
  res.json({ tiers: MEMBERSHIP_TIER_CATALOG, badgeLabels: OFFICIAL_BADGE_LABELS });
});

// 2. Full authenticated user bundle (Dashboard + 20 Profile Categories + Security + Membership + Notifications)
profileCenterRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const payload = await buildProfileCenterMePayload(req.dbUser.id);
    if (!payload) return res.status(404).json({ error: 'Profil pengguna tidak ditemukan.' });
    res.json(payload);
  } catch (err) {
    console.error('[PROFILE_CENTER] /me error:', err);
    res.status(500).json({ error: 'Gagal memuat GENVAR Profile Center.' });
  }
});

// 3. Profile Customization Save
profileCenterRouter.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const bundle = await ensureUserProfileBundle(req.dbUser.id);
    if (!bundle) return res.status(404).json({ error: 'Profil tidak ditemukan.' });

    const body = req.body || {};
    const nextDisplayName =
      typeof body.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim().slice(0, 80)
        : bundle.profile.fullName || req.dbUser.displayName;

    let nextUsername = bundle.profile.username;
    if (typeof body.username === 'string' && body.username.trim()) {
      const cleaned = body.username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, '')
        .slice(0, 32);
      if (cleaned.length < 3) {
        return res.status(400).json({ error: 'Username minimal 3 karakter (huruf, angka, _, ., -).' });
      }
      if (cleaned !== bundle.profile.username) {
        const dup = await db
          .select({ id: userProfiles.id })
          .from(userProfiles)
          .where(and(eq(userProfiles.username, cleaned), ne(userProfiles.userId, req.dbUser.id)))
          .limit(1);
        if (dup.length) {
          return res.status(409).json({ error: 'Username tersebut sudah digunakan akun lain.' });
        }
        nextUsername = cleaned;
      }
    }

    let nextPhotoUrl = req.dbUser.photoUrl;
    if (body.photoUrl === '') {
      nextPhotoUrl = '';
    } else if (typeof body.photoUrl === 'string' && body.photoUrl.trim()) {
      const check = sanitizeSafeMediaOrUrl(body.photoUrl, { maxBytesLen: 2_800_000 });
      if (!check.ok) return res.status(400).json({ error: check.error });
      nextPhotoUrl = check.value;
    }

    const nextBio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 600) : bundle.profile.bio;
    const nextCountry =
      typeof body.country === 'string' && body.country.trim()
        ? body.country.trim().slice(0, 80)
        : bundle.profile.country;
    const nextCity = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : bundle.profile.city;
    const nextWhatsapp =
      typeof body.whatsappNumber === 'string'
        ? body.whatsappNumber.replace(/[^\d+\s-]/g, '').trim().slice(0, 24)
        : bundle.profile.whatsappNumber;

    const accentHex =
      typeof body.profileColorAccent === 'string' && /^#[0-9a-f]{6}$/i.test(body.profileColorAccent.trim())
        ? body.profileColorAccent.trim()
        : bundle.profile.profileColorAccent;

    await db
      .update(users)
      .set({
        displayName: nextDisplayName,
        bio: nextBio,
        photoUrl: nextPhotoUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser.id));

    await db
      .update(userProfiles)
      .set({
        username: nextUsername,
        fullName: nextDisplayName,
        bio: nextBio,
        country: nextCountry,
        city: nextCity,
        allowCityPublic:
          typeof body.allowCityPublic === 'boolean' ? body.allowCityPublic : bundle.profile.allowCityPublic,
        whatsappNumber: nextWhatsapp,
        avatarFrame:
          typeof body.avatarFrame === 'string' && body.avatarFrame.trim()
            ? body.avatarFrame.trim().slice(0, 40)
            : bundle.profile.avatarFrame,
        avatarStyle: body.avatarStyle === 'genvar_robot' ? 'genvar_robot' : 'photo',
        profileColorAccent: accentHex,
        profileTheme:
          typeof body.profileTheme === 'string' && body.profileTheme.trim()
            ? body.profileTheme.trim().slice(0, 40)
            : bundle.profile.profileTheme,
        bannerTheme:
          typeof body.bannerTheme === 'string' && body.bannerTheme.trim()
            ? body.bannerTheme.trim().slice(0, 40)
            : bundle.profile.bannerTheme,
        bannerPosition:
          typeof body.bannerPosition === 'string' && body.bannerPosition.trim()
            ? body.bannerPosition.trim().slice(0, 30)
            : bundle.profile.bannerPosition,
        publicVisibilityJson:
          body.publicVisibilityJson && typeof body.publicVisibilityJson === 'object'
            ? {
                showEmail: Boolean(body.publicVisibilityJson.showEmail),
                showWhatsapp: Boolean(body.publicVisibilityJson.showWhatsapp),
                showBio: body.publicVisibilityJson.showBio !== false,
                showCountry: body.publicVisibilityJson.showCountry !== false,
                showBadges: body.publicVisibilityJson.showBadges !== false,
              }
            : bundle.profile.publicVisibilityJson,
        privacySettingsJson:
          body.privacySettingsJson && typeof body.privacySettingsJson === 'object'
            ? {
                allowSearch: body.privacySettingsJson.allowSearch !== false,
                allowFollowers: body.privacySettingsJson.allowFollowers !== false,
                showActivityStatus: body.privacySettingsJson.showActivityStatus !== false,
              }
            : bundle.profile.privacySettingsJson,
        rememberSessionPref:
          typeof body.rememberSessionPref === 'boolean'
            ? body.rememberSessionPref
            : bundle.profile.rememberSessionPref,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, req.dbUser.id));

    await logActivity(
      req.user!.uid,
      req.dbUser.email,
      'UPDATE_PROFILE_CENTER',
      'ProfileCenter',
      `Updated profile @${nextUsername}`
    );

    const updated = await buildProfileCenterMePayload(req.dbUser.id);
    res.json(updated);
  } catch (err) {
    console.error('[PROFILE_CENTER] Update profile error:', err);
    res.status(500).json({ error: 'Gagal menyimpan pembaruan profil.' });
  }
});

// 4. Fullscreen Profile Banner Upload / Switch / Delete
profileCenterRouter.post('/banners', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureUserProfileBundle(req.dbUser.id);

    const mediaType = req.body?.mediaType === 'video' ? 'video' : 'image';
    const check = sanitizeSafeMediaOrUrl(req.body?.mediaUrl, {
      allowVideoData: mediaType === 'video',
      maxBytesLen: 6_000_000,
    });
    if (!check.ok || !check.value) {
      return res.status(400).json({ error: !check.ok ? check.error : 'File atau URL banner wajib diisi.' });
    }

    const theme = String(req.body?.theme || 'neon_royal_emerald').slice(0, 40);
    const positionCss = String(req.body?.positionCss || '50% 50%').slice(0, 30);
    const title = String(req.body?.title || 'Banner Profil Resmi').trim().slice(0, 80);

    await db
      .update(profileBanners)
      .set({ isActive: false })
      .where(eq(profileBanners.userId, req.dbUser.id));

    const [created] = await db
      .insert(profileBanners)
      .values({
        userId: req.dbUser.id,
        mediaType,
        mediaUrl: check.value,
        title,
        theme,
        positionCss,
        isActive: true,
      })
      .returning();

    await db
      .update(userProfiles)
      .set({
        activeBannerUrl: check.value,
        activeBannerType: mediaType,
        bannerTheme: theme,
        bannerPosition: positionCss,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, req.dbUser.id));

    await logActivity(req.user!.uid, req.dbUser.email, 'UPLOAD_BANNER', 'ProfileCenter', title);
    const updated = await buildProfileCenterMePayload(req.dbUser.id);
    res.json({ banner: created, payload: updated });
  } catch (err) {
    console.error('[PROFILE_CENTER] Banner upload error:', err);
    res.status(500).json({ error: 'Gagal menyimpan banner profil.' });
  }
});

profileCenterRouter.patch('/banners/:id/activate', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const found = await db
      .select()
      .from(profileBanners)
      .where(and(eq(profileBanners.id, id), eq(profileBanners.userId, req.dbUser.id)))
      .limit(1);
    if (!found.length) return res.status(404).json({ error: 'Banner tidak ditemukan.' });

    const bn = found[0];
    await db.update(profileBanners).set({ isActive: false }).where(eq(profileBanners.userId, req.dbUser.id));
    await db.update(profileBanners).set({ isActive: true }).where(eq(profileBanners.id, id));
    await db
      .update(userProfiles)
      .set({
        activeBannerUrl: bn.mediaUrl,
        activeBannerType: bn.mediaType,
        bannerTheme: bn.theme,
        bannerPosition: bn.positionCss,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, req.dbUser.id));

    const updated = await buildProfileCenterMePayload(req.dbUser.id);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Gagal mengaktifkan banner.' });
  }
});

profileCenterRouter.delete('/banners/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const deleted = await db
      .delete(profileBanners)
      .where(and(eq(profileBanners.id, id), eq(profileBanners.userId, req.dbUser.id)))
      .returning();
    if (!deleted.length) return res.status(404).json({ error: 'Banner tidak ditemukan.' });

    if (deleted[0].isActive) {
      await db
        .update(userProfiles)
        .set({ activeBannerUrl: '', activeBannerType: 'image', updatedAt: new Date() })
        .where(eq(userProfiles.userId, req.dbUser.id));
    }
    const updated = await buildProfileCenterMePayload(req.dbUser.id);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Gagal menghapus banner.' });
  }
});

// 5. Profile Category Items CRUD (+ Add Content across Profile Categories)
profileCenterRouter.post('/items', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureUserProfileBundle(req.dbUser.id);
    const categoryKey = String(req.body?.categoryKey || '').trim();
    if (!VALID_CATEGORIES.has(categoryKey)) {
      return res.status(400).json({ error: 'Kategori profil tidak valid.' });
    }
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!title) return res.status(400).json({ error: 'Judul konten wajib diisi.' });
    const description = String(req.body?.description || '').trim().slice(0, 2000);
    const mediaType = ['text', 'image', 'video', 'link'].includes(String(req.body?.mediaType))
      ? String(req.body.mediaType)
      : 'text';
    const mediaCheck = sanitizeSafeMediaOrUrl(req.body?.mediaUrl || '', {
      allowVideoData: mediaType === 'video',
      maxBytesLen: 4_500_000,
    });
    if (!mediaCheck.ok) return res.status(400).json({ error: mediaCheck.error });

    const visibility = ['public', 'followers', 'private'].includes(String(req.body?.visibility))
      ? String(req.body.visibility)
      : 'public';

    const [created] = await db
      .insert(userProfileItems)
      .values({
        userId: req.dbUser.id,
        categoryKey,
        title,
        description,
        mediaUrl: mediaCheck.value,
        mediaType,
        externalRef: String(req.body?.externalRef || '').trim().slice(0, 240),
        visibility,
      })
      .returning();

    await logActivity(req.user!.uid, req.dbUser.email, 'ADD_PROFILE_ITEM', categoryKey, title);
    res.json({ item: created });
  } catch (err) {
    console.error('[PROFILE_CENTER] Add item error:', err);
    res.status(500).json({ error: 'Gagal menambahkan item profil.' });
  }
});

profileCenterRouter.delete('/items/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const deleted = await db
      .delete(userProfileItems)
      .where(and(eq(userProfileItems.id, id), eq(userProfileItems.userId, req.dbUser.id)))
      .returning();
    if (!deleted.length) return res.status(404).json({ error: 'Item tidak ditemukan atau bukan milik Anda.' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus item profil.' });
  }
});

// 6. Account Verification Apply (Never auto-approves; requires Admin review!)
profileCenterRouter.post('/verification/apply', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureUserProfileBundle(req.dbUser.id);
    const requestedBadge = VALID_BADGES.includes(req.body?.requestedBadge)
      ? (req.body.requestedBadge as VerifiedBadgeCode)
      : 'blue_verified';

    if (requestedBadge === 'admin') {
      return res.status(403).json({ error: 'Admin Badge hanya dapat diberikan langsung oleh Administrator.' });
    }

    const fullName = String(req.body?.fullName || req.dbUser.displayName || '').trim().slice(0, 120);
    const documentSummary = String(req.body?.documentSummary || '').trim().slice(0, 500);
    const notes = String(req.body?.notes || '').trim().slice(0, 1000);
    if (!fullName || !documentSummary) {
      return res.status(400).json({ error: 'Nama lengkap dan ringkasan bukti/identitas wajib diisi.' });
    }

    const existingPending = await db
      .select({ id: verificationRequests.id })
      .from(verificationRequests)
      .where(
        and(
          eq(verificationRequests.userId, req.dbUser.id),
          eq(verificationRequests.requestedBadge, requestedBadge),
          eq(verificationRequests.status, 'pending')
        )
      )
      .limit(1);
    if (existingPending.length) {
      return res.status(409).json({
        error: 'Pengajuan verifikasi untuk lencana ini masih menunggu pemeriksaan Administrator.',
      });
    }

    const proofLinks: string[] = Array.isArray(req.body?.proofLinks)
      ? (req.body.proofLinks as unknown[])
          .map((u) => sanitizeSafeMediaOrUrl(u))
          .filter((r): r is { ok: true; value: string } => r.ok && Boolean(r.value))
          .map((r) => r.value)
          .slice(0, 5)
      : [];

    const [created] = await db
      .insert(verificationRequests)
      .values({
        userId: req.dbUser.id,
        requestedBadge,
        fullName,
        documentSummary,
        proofLinksJson: proofLinks,
        notes,
        status: 'pending',
      })
      .returning();

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'verification',
      title: `Pengajuan ${OFFICIAL_BADGE_LABELS[requestedBadge]} Diterima`,
      message: 'Permohonan verifikasi Anda telah masuk antrean pemeriksaan Administrator PT GENVAR WORLD.',
      actionModule: 'profile_center',
    });

    await logActivity(req.user!.uid, req.dbUser.email, 'APPLY_VERIFICATION', 'ProfileVerification', requestedBadge);
    res.json({ verificationRequest: created });
  } catch (err) {
    console.error('[PROFILE_CENTER] Verification apply error:', err);
    res.status(500).json({ error: 'Gagal mengirim pengajuan verifikasi.' });
  }
});

// 7. Membership Tier Selection (Honest Payment Verification — Never fabricates paid status!)
profileCenterRouter.post('/membership/select', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const bundle = await ensureUserProfileBundle(req.dbUser.id);
    if (!bundle) return res.status(404).json({ error: 'Profil tidak ditemukan.' });

    const tier = VALID_TIERS.includes(req.body?.tier) ? (req.body.tier as MembershipTierCode) : null;
    if (!tier) return res.status(400).json({ error: 'Paket membership tidak valid.' });

    const catalogItem = MEMBERSHIP_TIER_CATALOG.find((c) => c.tier === tier)!;
    const isFree = tier === 'FREE_MEMBER';
    const paymentReference = String(req.body?.paymentReference || '').trim().slice(0, 120);

    if (!isFree && !paymentReference) {
      return res.status(400).json({
        error: 'Untuk paket berbayar, sertakan kode/referensi pembayaran agar dapat diverifikasi oleh Admin Keuangan PT GENVAR WORLD.',
      });
    }

    const fromTier = bundle.membership.tier;
    // Never falsely claim paid tier is paymentVerified without admin/gateway verification!
    const nextPaymentVerified = isFree ? false : false;

    const [updatedMem] = await db
      .update(userMemberships)
      .set({
        tier,
        paymentVerified: nextPaymentVerified,
        paymentReference: isFree ? '' : paymentReference,
        selectedFrame: catalogItem.exclusiveFrame,
        selectedTheme: catalogItem.exclusiveTheme,
        updatedAt: new Date(),
      })
      .where(eq(userMemberships.userId, req.dbUser.id))
      .returning();

    await db.insert(membershipHistory).values({
      userId: req.dbUser.id,
      fromTier,
      toTier: tier,
      paymentVerified: nextPaymentVerified,
      paymentReference: isFree ? '' : paymentReference,
      note: isFree
        ? 'Beralih ke paket FREE MEMBER.'
        : 'Permintaan aktivasi paket diajukan (Menunggu verifikasi pembayaran resmi).',
      changedByEmail: req.dbUser.email,
    });

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'account',
      title: `Pembaruan Keanggotaan: ${catalogItem.name}`,
      message: isFree
        ? 'Status keanggotaan Anda kini menggunakan paket FREE MEMBER.'
        : `Pengajuan paket ${catalogItem.name} (Ref: ${paymentReference}) tercatat dengan status MENUNGGU VERIFIKASI PEMBAYARAN.`,
      actionModule: 'membership_center',
    });

    res.json({ membership: updatedMem });
  } catch (err) {
    console.error('[PROFILE_CENTER] Membership select error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pilihan membership.' });
  }
});

// 8. Notification Center Endpoints
profileCenterRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .update(userNotifications)
      .set({ isRead: true })
      .where(and(eq(userNotifications.id, id), eq(userNotifications.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menandai notifikasi.' });
  }
});

profileCenterRouter.post('/notifications/mark-all-read', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await db.update(userNotifications).set({ isRead: true }).where(eq(userNotifications.userId, req.dbUser.id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menandai semua notifikasi.' });
  }
});

profileCenterRouter.delete('/notifications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(userNotifications)
      .where(and(eq(userNotifications.id, id), eq(userNotifications.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus notifikasi.' });
  }
});

profileCenterRouter.delete('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await db.delete(userNotifications).where(eq(userNotifications.userId, req.dbUser.id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal membersihkan notifikasi.' });
  }
});

profileCenterRouter.put('/notifications/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const bundle = await ensureUserProfileBundle(req.dbUser.id);
    if (!bundle) return res.status(404).json({ error: 'Profil tidak ditemukan.' });
    const b = req.body || {};
    const cur = bundle.notificationSettings;
    const [updated] = await db
      .update(userNotificationSettings)
      .set({
        accountEnabled: typeof b.accountEnabled === 'boolean' ? b.accountEnabled : cur.accountEnabled,
        securityEnabled: typeof b.securityEnabled === 'boolean' ? b.securityEnabled : cur.securityEnabled,
        followersEnabled: typeof b.followersEnabled === 'boolean' ? b.followersEnabled : cur.followersEnabled,
        verificationEnabled:
          typeof b.verificationEnabled === 'boolean' ? b.verificationEnabled : cur.verificationEnabled,
        systemEnabled: typeof b.systemEnabled === 'boolean' ? b.systemEnabled : cur.systemEnabled,
        genvarAiEnabled: typeof b.genvarAiEnabled === 'boolean' ? b.genvarAiEnabled : cur.genvarAiEnabled,
        gjtvEnabled: typeof b.gjtvEnabled === 'boolean' ? b.gjtvEnabled : cur.gjtvEnabled,
        genvarChatEnabled: typeof b.genvarChatEnabled === 'boolean' ? b.genvarChatEnabled : cur.genvarChatEnabled,
        soundEnabled: typeof b.soundEnabled === 'boolean' ? b.soundEnabled : cur.soundEnabled,
        updatedAt: new Date(),
      })
      .where(eq(userNotificationSettings.userId, req.dbUser.id))
      .returning();
    res.json({ notificationSettings: updated });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui pengaturan notifikasi.' });
  }
});

// 9. Account Security Center Endpoints
profileCenterRouter.post('/security/change-password', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const bundle = await ensureUserProfileBundle(req.dbUser.id);
    if (!bundle) return res.status(404).json({ error: 'Profil tidak ditemukan.' });

    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter untuk keamanan standar.' });
    }
    if (bundle.securityCreds.passwordHash) {
      if (!verifyUserPassword(currentPassword, bundle.securityCreds.passwordHash)) {
        return res.status(401).json({ error: 'Kata sandi saat ini tidak cocok.' });
      }
    }

    const nextHash = hashUserPassword(newPassword);
    await db
      .update(userSecurityCredentials)
      .set({
        passwordHash: nextHash,
        lastPasswordChangedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userSecurityCredentials.userId, req.dbUser.id));

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'security',
      title: 'Kata Sandi Akun Diperbarui',
      message: 'Kata sandi keamanan akun Anda berhasil disimpan secara terenkripsi.',
      actionModule: 'security_center',
    });

    res.json({ ok: true, message: 'Kata sandi keamanan akun berhasil diperbarui.' });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui kata sandi.' });
  }
});

profileCenterRouter.post('/security/2fa', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureUserProfileBundle(req.dbUser.id);
    const enabled = Boolean(req.body?.enabled);
    const method = enabled
      ? ['authenticator_pin', 'email_otp', 'whatsapp_otp'].includes(String(req.body?.method))
        ? String(req.body.method)
        : 'authenticator_pin'
      : 'none';
    const recoveryEmail =
      typeof req.body?.recoveryEmail === 'string' && req.body.recoveryEmail.includes('@')
        ? req.body.recoveryEmail.trim().slice(0, 120)
        : undefined;

    await db
      .update(userSecurityCredentials)
      .set({
        twoFactorEnabled: enabled,
        twoFactorMethod: method,
        ...(recoveryEmail !== undefined ? { recoveryEmail } : {}),
        updatedAt: new Date(),
      })
      .where(eq(userSecurityCredentials.userId, req.dbUser.id));

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'security',
      title: enabled ? 'Two-Factor Authentication Diaktifkan' : 'Two-Factor Authentication Dinonaktifkan',
      message: enabled
        ? `Perlindungan 2FA aktif menggunakan metode ${method}.`
        : 'Two-Factor Authentication dinonaktifkan pada akun Anda.',
      actionModule: 'security_center',
    });

    res.json({ ok: true, twoFactorEnabled: enabled, twoFactorMethod: method });
  } catch {
    res.status(500).json({ error: 'Gagal mengatur Two-Factor Authentication.' });
  }
});

profileCenterRouter.patch('/security/sessions/:id/trust', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const isTrusted = Boolean(req.body?.isTrusted);
    const updated = await db
      .update(userSessions)
      .set({ isTrusted })
      .where(and(eq(userSessions.id, id), eq(userSessions.userId, req.dbUser.id)))
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Sesi perangkat tidak ditemukan.' });
    res.json({ session: updated[0] });
  } catch {
    res.status(500).json({ error: 'Gagal mengubah status perangkat tepercaya.' });
  }
});

profileCenterRouter.delete('/security/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const updated = await db
      .update(userSessions)
      .set({ isRevoked: true })
      .where(and(eq(userSessions.id, id), eq(userSessions.userId, req.dbUser.id)))
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Sesi perangkat tidak ditemukan.' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal mencabut sesi perangkat.' });
  }
});

profileCenterRouter.post('/security/sessions/logout-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await db
      .update(userSessions)
      .set({ isRevoked: true })
      .where(eq(userSessions.userId, req.dbUser.id));

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'security',
      title: 'Semua Sesi Perangkat Dikeluarkan',
      message: 'Seluruh token sesi perangkat aktif telah dicabut atas perintah Anda.',
      actionModule: 'security_center',
    });

    res.json({ ok: true, message: 'Seluruh sesi perangkat lain telah dicabut.' });
  } catch {
    res.status(500).json({ error: 'Gagal keluar dari semua perangkat.' });
  }
});

profileCenterRouter.post('/security/recovery-request', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const requestType = req.body?.requestType === 'delete_account' ? 'delete_account' : 'recovery';
    const email = String(req.body?.email || req.dbUser.email || '').trim().slice(0, 140);
    const reason = String(req.body?.reason || '').trim().slice(0, 1000);
    if (!email || !reason) {
      return res.status(400).json({ error: 'Email kontak dan alasan permohonan wajib diisi.' });
    }
    const [created] = await db
      .insert(accountRecoveryRequests)
      .values({
        userId: req.dbUser.id,
        requestType,
        email,
        reason,
        status: 'pending',
      })
      .returning();

    await createUserNotificationSafe({
      userId: req.dbUser.id,
      category: 'security',
      title:
        requestType === 'delete_account'
          ? 'Permintaan Penghapusan Akun Tercatat'
          : 'Permintaan Pemulihan Akun Tercatat',
      message: 'Tim Keamanan PT GENVAR WORLD akan meninjau permohonan Anda.',
      actionModule: 'security_center',
    });

    res.json({ request: created });
  } catch {
    res.status(500).json({ error: 'Gagal mengirim permintaan pemulihan/penghapusan akun.' });
  }
});

// 10. Submit User Report
profileCenterRouter.post('/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const reason = String(req.body?.reason || '').trim().slice(0, 140);
    const details = String(req.body?.details || '').trim().slice(0, 1200);
    if (!reason) return res.status(400).json({ error: 'Alasan laporan wajib diisi.' });
    const targetUserId = Number(req.body?.targetUserId) > 0 ? Number(req.body.targetUserId) : null;
    const [created] = await db
      .insert(userReports)
      .values({
        reporterUserId: req.dbUser.id,
        targetUserId,
        reason,
        details,
        status: 'open',
      })
      .returning();
    res.json({ report: created });
  } catch {
    res.status(500).json({ error: 'Gagal mengirim laporan.' });
  }
});

// 11. ADMIN CONTROL CENTER (Strictly Protected RBAC)
profileCenterRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const overview = await getProfileCenterAdminOverview();
    res.json(overview);
  } catch (err) {
    console.error('[PROFILE_CENTER] Admin overview error:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan admin profil.' });
  }
});

profileCenterRouter.post(
  '/admin/verifications/:id/decision',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureProfileCenterBootstrap();
      const id = Number(req.params.id);
      const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'rejected' ? 'rejected' : null;
      if (!decision) return res.status(400).json({ error: 'Keputusan harus "approved" atau "rejected".' });

      const rejectionReason = String(req.body?.rejectionReason || '').trim().slice(0, 500);
      if (decision === 'rejected' && !rejectionReason) {
        return res.status(400).json({ error: 'Alasan penolakan (Rejection Reason) wajib diisi saat menolak verifikasi.' });
      }

      const found = await db
        .select()
        .from(verificationRequests)
        .where(eq(verificationRequests.id, id))
        .limit(1);
      if (!found.length) return res.status(404).json({ error: 'Pengajuan verifikasi tidak ditemukan.' });
      const vr = found[0];

      const [updated] = await db
        .update(verificationRequests)
        .set({
          status: decision,
          rejectionReason: decision === 'rejected' ? rejectionReason : '',
          reviewedByEmail: req.dbUser?.email || 'admin',
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(verificationRequests.id, id))
        .returning();

      const badgeCode = VALID_BADGES.includes(vr.requestedBadge as VerifiedBadgeCode)
        ? (vr.requestedBadge as VerifiedBadgeCode)
        : 'blue_verified';

      if (decision === 'approved') {
        await db
          .insert(profileBadges)
          .values({
            userId: vr.userId,
            badgeCode,
            label: OFFICIAL_BADGE_LABELS[badgeCode],
            grantedByAdminEmail: req.dbUser?.email || 'admin',
            note: 'Disetujui melalui Verification Center',
            isActive: true,
          })
          .onConflictDoUpdate({
            target: [profileBadges.userId, profileBadges.badgeCode],
            set: {
              isActive: true,
              grantedByAdminEmail: req.dbUser?.email || 'admin',
              grantedAt: new Date(),
            },
          });
      }

      await createUserNotificationSafe({
        userId: vr.userId,
        category: 'verification',
        title:
          decision === 'approved'
            ? `Verifikasi Disetujui: ${OFFICIAL_BADGE_LABELS[badgeCode]}`
            : `Pengajuan Verifikasi Ditolak`,
        message:
          decision === 'approved'
            ? `Selamat! Lencana resmi ${OFFICIAL_BADGE_LABELS[badgeCode]} kini aktif di profil Anda.`
            : `Pengajuan Anda ditolak dengan alasan: ${rejectionReason}`,
        actionModule: 'profile_center',
      });

      res.json({ verificationRequest: updated });
    } catch (err) {
      console.error('[PROFILE_CENTER] Admin verification decision error:', err);
      res.status(500).json({ error: 'Gagal memproses keputusan verifikasi.' });
    }
  }
);

profileCenterRouter.post('/admin/badges', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureProfileCenterBootstrap();
    const userId = Number(req.body?.userId);
    const badgeCode = VALID_BADGES.includes(req.body?.badgeCode) ? (req.body.badgeCode as VerifiedBadgeCode) : null;
    const action = req.body?.action === 'revoke' ? 'revoke' : 'grant';
    if (!Number.isInteger(userId) || userId <= 0 || !badgeCode) {
      return res.status(400).json({ error: 'ID pengguna atau kode lencana tidak valid.' });
    }

    if (action === 'revoke') {
      await db
        .update(profileBadges)
        .set({ isActive: false })
        .where(and(eq(profileBadges.userId, userId), eq(profileBadges.badgeCode, badgeCode)));
      return res.json({ ok: true, action: 'revoked' });
    }

    await db
      .insert(profileBadges)
      .values({
        userId,
        badgeCode,
        label: OFFICIAL_BADGE_LABELS[badgeCode],
        grantedByAdminEmail: req.dbUser?.email || 'admin',
        note: String(req.body?.note || 'Diberikan oleh Administrator').slice(0, 240),
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [profileBadges.userId, profileBadges.badgeCode],
        set: {
          isActive: true,
          grantedByAdminEmail: req.dbUser?.email || 'admin',
          grantedAt: new Date(),
        },
      });

    await createUserNotificationSafe({
      userId,
      category: 'verification',
      title: `Anda Menerima ${OFFICIAL_BADGE_LABELS[badgeCode]}`,
      message: `Administrator PT GENVAR WORLD telah menyematkan lencana resmi ${OFFICIAL_BADGE_LABELS[badgeCode]} pada akun Anda.`,
      actionModule: 'profile_center',
    });

    res.json({ ok: true, action: 'granted' });
  } catch (err) {
    console.error('[PROFILE_CENTER] Admin badge error:', err);
    res.status(500).json({ error: 'Gagal mengelola badge resmi pengguna.' });
  }
});

profileCenterRouter.patch(
  '/admin/users/:id/membership',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureProfileCenterBootstrap();
      const userId = Number(req.params.id);
      const tier = VALID_TIERS.includes(req.body?.tier) ? (req.body.tier as MembershipTierCode) : null;
      if (!Number.isInteger(userId) || userId <= 0 || !tier) {
        return res.status(400).json({ error: 'ID pengguna atau paket membership tidak valid.' });
      }
      const catalogItem = MEMBERSHIP_TIER_CATALOG.find((c) => c.tier === tier)!;
      const paymentVerified = Boolean(req.body?.paymentVerified);
      const paymentReference = String(req.body?.paymentReference || '').trim().slice(0, 120);

      await ensureUserProfileBundle(userId);
      const cur = await db.select().from(userMemberships).where(eq(userMemberships.userId, userId)).limit(1);
      const fromTier = cur[0]?.tier || 'FREE_MEMBER';

      const [updated] = await db
        .update(userMemberships)
        .set({
          tier,
          paymentVerified,
          paymentReference,
          selectedFrame: catalogItem.exclusiveFrame,
          selectedTheme: catalogItem.exclusiveTheme,
          updatedAt: new Date(),
        })
        .where(eq(userMemberships.userId, userId))
        .returning();

      await db.insert(membershipHistory).values({
        userId,
        fromTier,
        toTier: tier,
        paymentVerified,
        paymentReference,
        note: `Diperbarui oleh Admin (${req.dbUser?.email || 'admin'})`,
        changedByEmail: req.dbUser?.email || 'admin',
      });

      res.json({ membership: updated });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui membership pengguna.' });
    }
  }
);

profileCenterRouter.post(
  '/admin/notifications/broadcast',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureProfileCenterBootstrap();
      const title = String(req.body?.title || '').trim().slice(0, 180);
      const message = String(req.body?.message || '').trim().slice(0, 800);
      const category = (String(req.body?.category || 'system') as NotificationCategoryKey) || 'system';
      const targetUserId = req.body?.targetUserId === 'all' ? 'all' : Number(req.body?.targetUserId);

      if (!title || !message) {
        return res.status(400).json({ error: 'Judul dan isi notifikasi wajib diisi.' });
      }

      if (targetUserId === 'all') {
        const allUsers = await db.select({ id: users.id }).from(users).limit(500);
        if (allUsers.length) {
          await db.insert(userNotifications).values(
            allUsers.map((u) => ({
              userId: u.id,
              category,
              title,
              message,
              actionModule: 'notification_center',
            }))
          );
        }
        return res.json({ ok: true, sentCount: allUsers.length });
      }

      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: 'Target pengguna tidak valid.' });
      }
      await createUserNotificationSafe({
        userId: targetUserId,
        category,
        title,
        message,
        actionModule: 'notification_center',
      });
      res.json({ ok: true, sentCount: 1 });
    } catch {
      res.status(500).json({ error: 'Gagal mengirim notifikasi.' });
    }
  }
);

profileCenterRouter.patch('/admin/reports/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = ['open', 'resolved', 'dismissed'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'resolved';
    const [updated] = await db
      .update(userReports)
      .set({
        status,
        adminNote: String(req.body?.adminNote || '').slice(0, 500),
        reviewedByEmail: req.dbUser?.email || 'admin',
        updatedAt: new Date(),
      })
      .where(eq(userReports.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    res.json({ report: updated });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui laporan.' });
  }
});

profileCenterRouter.patch('/admin/recovery/:id', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = ['pending', 'in_review', 'approved', 'rejected'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'in_review';
    const [updated] = await db
      .update(accountRecoveryRequests)
      .set({
        status,
        adminNote: String(req.body?.adminNote || '').slice(0, 500),
        reviewedByEmail: req.dbUser?.email || 'admin',
        updatedAt: new Date(),
      })
      .where(eq(accountRecoveryRequests.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
    res.json({ recoveryRequest: updated });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui permintaan pemulihan.' });
  }
});

profileCenterRouter.put('/admin/users/:id/banner', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params.id);
    const check = sanitizeSafeMediaOrUrl(req.body?.mediaUrl || '');
    if (!check.ok) return res.status(400).json({ error: check.error });
    await ensureUserProfileBundle(userId);
    await db
      .update(userProfiles)
      .set({
        activeBannerUrl: check.value,
        bannerTheme: String(req.body?.theme || 'neon_royal_emerald').slice(0, 40),
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, userId));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal mengelola banner pengguna.' });
  }
});
