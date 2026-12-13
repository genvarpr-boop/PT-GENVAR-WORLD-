import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  accountRecoveryRequests,
  activityLogs,
  authLoginLogs,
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
import type {
  MembershipTierCode,
  NotificationCategoryKey,
  ProfileCenterAdminOverviewPayload,
  ProfileCenterMePayload,
  VerifiedBadgeCode,
} from '../types/ecosystem.ts';

let profileCenterBootstrapPromise: Promise<void> | null = null;

export const OFFICIAL_BADGE_LABELS: Record<VerifiedBadgeCode, string> = {
  blue_verified: 'Blue Verified Badge',
  gold_premium: 'Gold Premium Badge',
  green_official: 'Green Official Badge',
  creator: 'Creator Badge',
  business: 'Business Badge',
  admin: 'Admin Badge',
};

export const MEMBERSHIP_TIER_CATALOG: Array<{
  tier: MembershipTierCode;
  name: string;
  priceMonthlyLabel: string;
  targetAudience: string;
  badgeLabel: string;
  exclusiveFrame: string;
  exclusiveTheme: string;
  benefits: string[];
}> = [
  {
    tier: 'FREE_MEMBER',
    name: 'FREE MEMBER',
    priceMonthlyLabel: 'Gratis',
    targetAudience: 'Untuk anggota baru & penjelajah ekosistem PT GENVAR WORLD',
    badgeLabel: 'Anggota Dasar',
    exclusiveFrame: 'royal_neon',
    exclusiveTheme: 'obsidian_royal',
    benefits: [
      'Akses penuh ke Login Portal 3D & Profil Dasar',
      'Penyimpanan item profil & koleksi hingga 25 entri',
      'Notifikasi sistem & keamanan standar',
    ],
  },
  {
    tier: 'GENVAR_MEMBER',
    name: 'GENVAR MEMBER',
    priceMonthlyLabel: 'Rp 49.000 / bln',
    targetAudience: 'Untuk pengguna aktif harian lintas modul GJTV & GENVAR',
    badgeLabel: 'Member Resmi',
    exclusiveFrame: 'emerald_pulse',
    exclusiveTheme: 'emerald_matrix',
    benefits: [
      'Bingkai profil Emerald Neon & tema profil eksklusif',
      'Prioritas pengajuan verifikasi akun',
      'Penyimpanan galeri & proyek profil hingga 100 entri',
    ],
  },
  {
    tier: 'GENVAR_PREMIUM',
    name: 'GENVAR PREMIUM',
    priceMonthlyLabel: 'Rp 149.000 / bln',
    targetAudience: 'Untuk profesional yang membutuhkan produktivitas & kustomisasi lanjutan',
    badgeLabel: 'Premium Member',
    exclusiveFrame: 'cyan_hologram',
    exclusiveTheme: 'cyber_hologram',
    benefits: [
      'Semua manfaat GENVAR MEMBER',
      'Banner video pendek profil HD & bingkai hologram 3D',
      'Kapasitas proyek, galeri & koleksi tak terbatas',
    ],
  },
  {
    tier: 'GENVAR_VIP',
    name: 'GENVAR VIP',
    priceMonthlyLabel: 'Rp 499.000 / bln',
    targetAudience: 'Untuk eksekutif, tokoh publik & mitra utama PT GENVAR WORLD',
    badgeLabel: 'VIP Eksekutif',
    exclusiveFrame: 'gold_imperial',
    exclusiveTheme: 'gold_obsidian',
    benefits: [
      'Semua manfaat GENVAR PREMIUM',
      'Bingkai profil Gold Imperial & dukungan prioritas VIP',
      'Audit sesi & peringatan keamanan perangkat tingkat lanjut',
    ],
  },
  {
    tier: 'GENVAR_BUSINESS',
    name: 'GENVAR BUSINESS',
    priceMonthlyLabel: 'Rp 799.000 / bln',
    targetAudience: 'Untuk perusahaan, UMKM terverifikasi & operasional bisnis',
    badgeLabel: 'Mitra Bisnis',
    exclusiveFrame: 'royal_titanium',
    exclusiveTheme: 'corporate_midnight',
    benefits: [
      'Halaman bisnis & katalog usaha di GENVAR Profile Center',
      'Integrasi shortcut ke Finance World, Genmart & Private Vault',
      'Kelayakan pengajuan Business Verified Badge',
    ],
  },
  {
    tier: 'GENVAR_CREATOR',
    name: 'GENVAR CREATOR',
    priceMonthlyLabel: 'Rp 199.000 / bln',
    targetAudience: 'Untuk kreator konten GJTV, GJ Studio, Musik & Film',
    badgeLabel: 'Kreator Resmi',
    exclusiveFrame: 'aurora_prism',
    exclusiveTheme: 'aurora_studio',
    benefits: [
      'Portofolio video, kreasi & karya 3D terintegrasi GJ Studio',
      'Kelayakan pengajuan Creator Badge resmi',
      'Analitik pengikut, koleksi & interaksi profil lengkap',
    ],
  },
];

export function sanitizeSafeMediaOrUrl(
  raw: unknown,
  opts: { allowVideoData?: boolean; maxBytesLen?: number } = {}
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'Format media/URL tidak valid.' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  const maxLen = opts.maxBytesLen ?? 4_500_000;
  if (trimmed.length > maxLen) {
    return { ok: false, error: 'Ukuran file terlalu besar. Maksimal sekitar 3 MB.' };
  }
  if (/^(javascript|vbscript|file|data:text\/html):/i.test(trimmed)) {
    return { ok: false, error: 'Skema URL tidak diizinkan demi keamanan.' };
  }
  if (trimmed.startsWith('data:image/')) {
    const match = trimmed.match(/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) return { ok: false, error: 'Format gambar harus PNG, JPG, WEBP, GIF, atau SVG aman.' };
    if (match[1].toLowerCase() === 'svg+xml') {
      const decoded = Buffer.from(match[2], 'base64').toString('utf8');
      if (/<script\b|<foreignObject\b|\bon[a-z]+\s*=|javascript:/i.test(decoded)) {
        return { ok: false, error: 'File SVG mengandung skrip yang tidak aman.' };
      }
    }
    return { ok: true, value: trimmed };
  }
  if (opts.allowVideoData && trimmed.startsWith('data:video/')) {
    const match = trimmed.match(/^data:video\/(mp4|webm);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) return { ok: false, error: 'Video pendek harus berformat MP4 atau WebM.' };
    return { ok: true, value: trimmed };
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { ok: true, value: trimmed };
    }
  } catch {
    // invalid
  }
  return { ok: false, error: 'URL tidak valid. Gunakan HTTPS atau unggah berkas resmi.' };
}

export function hashUserPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyUserPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hex] = parts;
  const candidate = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hex, 'hex');
  return candidate.length === storedBuf.length && crypto.timingSafeEqual(candidate, storedBuf);
}

export function parseDeviceLabel(userAgent: string): string {
  const ua = String(userAgent || '');
  if (!ua) return 'Browser / Aplikasi Ekosistem';
  const os = /android/i.test(ua)
    ? 'Android'
    : /iphone|ipad|ios/i.test(ua)
    ? 'iPhone / iPad'
    : /windows/i.test(ua)
    ? 'Windows PC'
    : /mac os x|macintosh/i.test(ua)
    ? 'Mac'
    : /linux/i.test(ua)
    ? 'Linux'
    : 'Perangkat Web';
  const browser = /edg/i.test(ua)
    ? 'Edge'
    : /chrome|crios/i.test(ua)
    ? 'Chrome'
    : /firefox/i.test(ua)
    ? 'Firefox'
    : /safari/i.test(ua)
    ? 'Safari'
    : 'Browser';
  return `${browser} · ${os}`;
}

async function runProfileCenterMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.user_profiles') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // proceed to migration
  }

  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261129_029_profile_dashboard_security.sql');
  if (!fs.existsSync(sqlPath)) return;
  const ddl = fs.readFileSync(sqlPath, 'utf8');

  const adminUser = process.env.SQL_ADMIN_USER;
  const adminPassword = process.env.SQL_ADMIN_PASSWORD;
  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;
  const runtimeUser = process.env.SQL_USER;

  if (adminUser && adminPassword && sqlHost && sqlDbName) {
    const isUnixSocket = sqlHost.trim().startsWith('/');
    const sslEnabled = !isUnixSocket && String(process.env.SQL_SSL || 'true').toLowerCase() !== 'false';
    const adminPool = new Pool({
      host: sqlHost,
      port: isUnixSocket ? undefined : Number(process.env.SQL_PORT || 5432),
      database: sqlDbName,
      user: adminUser,
      password: adminPassword,
      ssl: sslEnabled ? { rejectUnauthorized: false } : false,
      max: 2,
    });
    try {
      await adminPool.query(ddl);
      if (runtimeUser && /^[a-zA-Z0-9_-]+$/.test(runtimeUser)) {
        await adminPool.query(`
          GRANT SELECT, INSERT, UPDATE, DELETE ON
            user_profiles, profile_banners, profile_badges, verification_requests,
            user_profile_items, user_security_credentials, user_sessions,
            user_memberships, membership_history, user_notifications,
            user_notification_settings, account_recovery_requests, user_reports
          TO "${runtimeUser}";
          GRANT USAGE, SELECT ON SEQUENCE
            user_profiles_id_seq, profile_banners_id_seq, profile_badges_id_seq, verification_requests_id_seq,
            user_profile_items_id_seq, user_security_credentials_id_seq, user_sessions_id_seq,
            user_memberships_id_seq, membership_history_id_seq, user_notifications_id_seq,
            user_notification_settings_id_seq, account_recovery_requests_id_seq, user_reports_id_seq
          TO "${runtimeUser}";
        `);
      }
      return;
    } finally {
      await adminPool.end();
    }
  } else {
    await pool.query(ddl);
  }
}

export async function ensureProfileCenterBootstrap(): Promise<void> {
  if (!profileCenterBootstrapPromise) {
    profileCenterBootstrapPromise = runProfileCenterMigrationIfNeeded().catch((err) => {
      profileCenterBootstrapPromise = null;
      throw err;
    });
  }
  await profileCenterBootstrapPromise;
}

export async function ensureUserProfileBundle(userId: number) {
  await ensureProfileCenterBootstrap();
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!userRows.length) return null;
  const user = userRows[0];

  // 1. Ensure user_profiles row
  let profRows = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
  if (!profRows.length) {
    const baseHandle = (user.email.split('@')[0] || user.displayName || `user${userId}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 20) || `genvar_${userId}`;
    const candidateUsername = `${baseHandle}_${userId}`;
    await db
      .insert(userProfiles)
      .values({
        userId,
        username: candidateUsername,
        fullName: user.displayName || 'Anggota PT GENVAR WORLD',
        bio: user.bio || 'Anggota resmi ekosistem digital PT GENVAR WORLD.',
        country: 'Indonesia',
        emailVerified: Boolean(user.email && !user.email.endsWith('.internal')),
      })
      .onConflictDoNothing();
    profRows = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
  } else {
    await db
      .update(userProfiles)
      .set({ lastOnlineAt: new Date(), activityStatus: 'online' })
      .where(eq(userProfiles.userId, userId));
  }

  // 2. Ensure user_memberships
  let memRows = await db.select().from(userMemberships).where(eq(userMemberships.userId, userId)).limit(1);
  if (!memRows.length) {
    await db
      .insert(userMemberships)
      .values({ userId, tier: 'FREE_MEMBER', paymentVerified: false })
      .onConflictDoNothing();
    memRows = await db.select().from(userMemberships).where(eq(userMemberships.userId, userId)).limit(1);
  }

  // 3. Ensure user_notification_settings + welcome notification if brand new
  let notifSettingsRows = await db
    .select()
    .from(userNotificationSettings)
    .where(eq(userNotificationSettings.userId, userId))
    .limit(1);
  if (!notifSettingsRows.length) {
    await db.insert(userNotificationSettings).values({ userId }).onConflictDoNothing();
    notifSettingsRows = await db
      .select()
      .from(userNotificationSettings)
      .where(eq(userNotificationSettings.userId, userId))
      .limit(1);

    await db.insert(userNotifications).values([
      {
        userId,
        category: 'account',
        title: 'Selamat Datang di GENVAR Profile Center',
        message: 'Lengkapi profil, banner fullscreen, serta amankan akun Anda melalui Account Security Center.',
        actionModule: 'profile_center',
      },
      {
        userId,
        category: 'system',
        title: 'Ekosistem PT GENVAR WORLD Siap Digunakan',
        message: 'Jelajahi GENVAR AI, GJTV, GJ Studio, GENVAR Chat, dan GENVAR Connect dari Dashboard 3D.',
        actionModule: 'user_dashboard',
      },
    ]);
  }

  // 4. Ensure user_security_credentials
  let secRows = await db
    .select()
    .from(userSecurityCredentials)
    .where(eq(userSecurityCredentials.userId, userId))
    .limit(1);
  if (!secRows.length) {
    await db
      .insert(userSecurityCredentials)
      .values({ userId, recoveryEmail: user.email || '' })
      .onConflictDoNothing();
    secRows = await db
      .select()
      .from(userSecurityCredentials)
      .where(eq(userSecurityCredentials.userId, userId))
      .limit(1);
  }

  return {
    user,
    profile: profRows[0],
    membership: memRows[0],
    notificationSettings: notifSettingsRows[0],
    securityCreds: secRows[0],
  };
}

export async function createUserNotificationSafe(params: {
  userId: number;
  category: NotificationCategoryKey;
  title: string;
  message: string;
  actionModule?: string;
}) {
  await ensureProfileCenterBootstrap();
  await db.insert(userNotifications).values({
    userId: params.userId,
    category: params.category,
    title: params.title.slice(0, 180),
    message: params.message.slice(0, 800),
    actionModule: params.actionModule || '',
  });
}

export async function recordTrackedUserSession(params: {
  sessionTokenId: string;
  userId: number;
  method: string;
  userAgent: string;
  ipAddress: string;
  rememberSession: boolean;
  ttlMinutes: number;
}) {
  await ensureProfileCenterBootstrap();
  const expiresAt = new Date(Date.now() + Math.max(5, params.ttlMinutes) * 60 * 1000);
  await db
    .insert(userSessions)
    .values({
      sessionTokenId: params.sessionTokenId,
      userId: params.userId,
      method: params.method,
      deviceLabel: parseDeviceLabel(params.userAgent),
      userAgent: params.userAgent.slice(0, 300),
      ipAddress: params.ipAddress.slice(0, 100),
      rememberSession: params.rememberSession,
      expiresAt,
    })
    .onConflictDoNothing();
}

export async function isSessionTokenRevoked(sessionTokenId: string): Promise<boolean> {
  if (!sessionTokenId) return false;
  try {
    await ensureProfileCenterBootstrap();
    const rows = await db
      .select({ isRevoked: userSessions.isRevoked, expiresAt: userSessions.expiresAt })
      .from(userSessions)
      .where(eq(userSessions.sessionTokenId, sessionTokenId))
      .limit(1);
    if (!rows.length) return false;
    if (rows[0].isRevoked) return true;
    if (rows[0].expiresAt.getTime() < Date.now()) return true;
    return false;
  } catch {
    return false;
  }
}

export async function buildProfileCenterMePayload(userId: number): Promise<ProfileCenterMePayload | null> {
  const base = await ensureUserProfileBundle(userId);
  if (!base) return null;

  const [
    badges,
    banners,
    verifs,
    items,
    memHist,
    notifs,
    sessions,
    loginLogs,
    actLogs,
    recoveries,
  ] = await Promise.all([
    db
      .select()
      .from(profileBadges)
      .where(and(eq(profileBadges.userId, userId), eq(profileBadges.isActive, true)))
      .orderBy(desc(profileBadges.grantedAt)),
    db.select().from(profileBanners).where(eq(profileBanners.userId, userId)).orderBy(desc(profileBanners.createdAt)),
    db
      .select()
      .from(verificationRequests)
      .where(eq(verificationRequests.userId, userId))
      .orderBy(desc(verificationRequests.createdAt)),
    db
      .select()
      .from(userProfileItems)
      .where(eq(userProfileItems.userId, userId))
      .orderBy(desc(userProfileItems.createdAt))
      .limit(150),
    db
      .select()
      .from(membershipHistory)
      .where(eq(membershipHistory.userId, userId))
      .orderBy(desc(membershipHistory.createdAt))
      .limit(30),
    db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, userId))
      .orderBy(desc(userNotifications.createdAt))
      .limit(100),
    db
      .select()
      .from(userSessions)
      .where(eq(userSessions.userId, userId))
      .orderBy(desc(userSessions.lastActiveAt))
      .limit(30),
    db
      .select()
      .from(authLoginLogs)
      .where(eq(authLoginLogs.userId, userId))
      .orderBy(desc(authLoginLogs.createdAt))
      .limit(30),
    db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.actorEmail, base.user.email))
      .orderBy(desc(activityLogs.createdAt))
      .limit(30),
    db
      .select()
      .from(accountRecoveryRequests)
      .where(eq(accountRecoveryRequests.userId, userId))
      .orderBy(desc(accountRecoveryRequests.createdAt))
      .limit(15),
  ]);

  const lastSuccess = loginLogs.find((l) => l.status === 'success');

  return {
    user: {
      ...base.user,
      createdAt: base.user.createdAt.toISOString(),
      lastLoginAt: lastSuccess ? lastSuccess.createdAt.toISOString() : null,
      lastLoginMethod: lastSuccess ? lastSuccess.method : null,
    },
    profile: {
      ...base.profile,
      activeBannerType: base.profile.activeBannerType === 'video' ? 'video' : 'image',
      avatarStyle: base.profile.avatarStyle === 'genvar_robot' ? 'genvar_robot' : 'photo',
      lastOnlineAt: base.profile.lastOnlineAt.toISOString(),
      createdAt: base.profile.createdAt.toISOString(),
      updatedAt: base.profile.updatedAt.toISOString(),
    },
    badges: badges.map((b) => ({
      ...b,
      badgeCode: b.badgeCode as VerifiedBadgeCode,
      grantedAt: b.grantedAt.toISOString(),
    })),
    banners: banners.map((bn) => ({
      ...bn,
      mediaType: bn.mediaType === 'video' ? 'video' : 'image',
      createdAt: bn.createdAt.toISOString(),
    })),
    verificationRequests: verifs.map((v) => ({
      ...v,
      requestedBadge: v.requestedBadge as VerifiedBadgeCode,
      status: (v.status as 'pending' | 'approved' | 'rejected') || 'pending',
      reviewedAt: v.reviewedAt ? v.reviewedAt.toISOString() : null,
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
    })),
    items: items.map((it) => ({
      ...it,
      mediaType: (it.mediaType as 'text' | 'image' | 'video' | 'link') || 'text',
      createdAt: it.createdAt.toISOString(),
      updatedAt: it.updatedAt.toISOString(),
    })),
    membership: {
      ...base.membership,
      tier: (base.membership.tier as MembershipTierCode) || 'FREE_MEMBER',
      startedAt: base.membership.startedAt.toISOString(),
      expiresAt: base.membership.expiresAt ? base.membership.expiresAt.toISOString() : null,
      updatedAt: base.membership.updatedAt.toISOString(),
    },
    membershipHistory: memHist.map((mh) => ({
      ...mh,
      createdAt: mh.createdAt.toISOString(),
    })),
    notifications: notifs.map((n) => ({
      ...n,
      category: n.category as NotificationCategoryKey,
      createdAt: n.createdAt.toISOString(),
    })),
    notificationSettings: {
      ...base.notificationSettings,
      updatedAt: base.notificationSettings.updatedAt.toISOString(),
    },
    sessions: sessions.map((s) => ({
      ...s,
      lastActiveAt: s.lastActiveAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
    })),
    loginLogs: loginLogs.map((l) => ({
      ...l,
      status: (l.status as 'success' | 'failed' | 'locked') || 'success',
      createdAt: l.createdAt.toISOString(),
    })),
    activityLogs: actLogs.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    recoveryRequests: recoveries.map((r) => ({
      ...r,
      requestType: r.requestType === 'delete_account' ? 'delete_account' : 'recovery',
      status: (r.status as 'pending' | 'in_review' | 'approved' | 'rejected') || 'pending',
      createdAt: r.createdAt.toISOString(),
    })),
    securitySummary: {
      hasCustomPassword: Boolean(base.securityCreds.passwordHash),
      twoFactorEnabled: base.securityCreds.twoFactorEnabled,
      twoFactorMethod: base.securityCreds.twoFactorMethod,
      recoveryEmail: base.securityCreds.recoveryEmail,
      suspiciousAlertCount: base.securityCreds.suspiciousAlertCount,
      lastPasswordChangedAt: base.securityCreds.lastPasswordChangedAt
        ? base.securityCreds.lastPasswordChangedAt.toISOString()
        : null,
    },
  };
}

export async function getProfileCenterAdminOverview(): Promise<ProfileCenterAdminOverviewPayload> {
  await ensureProfileCenterBootstrap();

  const [
    allUsers,
    profCountRes,
    verifs,
    badges,
    memberships,
    reports,
    recoveries,
    sessions,
  ] = await Promise.all([
    db.select({ id: users.id, email: users.email, displayName: users.displayName }).from(users),
    db.select({ c: sql<number>`count(*)::int` }).from(userProfiles),
    db.select().from(verificationRequests).orderBy(desc(verificationRequests.createdAt)).limit(80),
    db.select().from(profileBadges).where(eq(profileBadges.isActive, true)).orderBy(desc(profileBadges.grantedAt)).limit(100),
    db.select().from(userMemberships).orderBy(desc(userMemberships.updatedAt)).limit(100),
    db.select().from(userReports).orderBy(desc(userReports.createdAt)).limit(80),
    db.select().from(accountRecoveryRequests).orderBy(desc(accountRecoveryRequests.createdAt)).limit(80),
    db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.isRevoked, false), ne(userSessions.sessionTokenId, '')))
      .orderBy(desc(userSessions.lastActiveAt))
      .limit(60),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));

  return {
    stats: {
      totalProfiles: profCountRes[0]?.c || 0,
      pendingVerifications: verifs.filter((v) => v.status === 'pending').length,
      approvedBadgesCount: badges.length,
      verifiedMembershipsCount: memberships.filter((m) => m.paymentVerified).length,
      openReportsCount: reports.filter((r) => r.status === 'open').length,
      pendingRecoveryCount: recoveries.filter((r) => r.status === 'pending').length,
      activeSessionsCount: sessions.length,
    },
    verificationQueue: verifs.map((v) => {
      const u = userMap.get(v.userId);
      return {
        ...v,
        requestedBadge: v.requestedBadge as VerifiedBadgeCode,
        status: (v.status as 'pending' | 'approved' | 'rejected') || 'pending',
        reviewedAt: v.reviewedAt ? v.reviewedAt.toISOString() : null,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
        userEmail: u?.email || '',
        userDisplayName: u?.displayName || `User #${v.userId}`,
      };
    }),
    allBadges: badges.map((b) => {
      const u = userMap.get(b.userId);
      return {
        ...b,
        badgeCode: b.badgeCode as VerifiedBadgeCode,
        grantedAt: b.grantedAt.toISOString(),
        userEmail: u?.email || '',
        userDisplayName: u?.displayName || `User #${b.userId}`,
      };
    }),
    memberships: memberships.map((m) => {
      const u = userMap.get(m.userId);
      return {
        ...m,
        tier: (m.tier as MembershipTierCode) || 'FREE_MEMBER',
        startedAt: m.startedAt.toISOString(),
        expiresAt: m.expiresAt ? m.expiresAt.toISOString() : null,
        updatedAt: m.updatedAt.toISOString(),
        userEmail: u?.email || '',
        userDisplayName: u?.displayName || `User #${m.userId}`,
      };
    }),
    reports: reports.map((r) => ({
      ...r,
      status: (r.status as 'open' | 'resolved' | 'dismissed') || 'open',
      createdAt: r.createdAt.toISOString(),
    })),
    recoveryRequests: recoveries.map((rc) => ({
      ...rc,
      requestType: rc.requestType === 'delete_account' ? 'delete_account' : 'recovery',
      status: (rc.status as 'pending' | 'in_review' | 'approved' | 'rejected') || 'pending',
      createdAt: rc.createdAt.toISOString(),
    })),
    recentSessions: sessions.map((s) => {
      const u = userMap.get(s.userId);
      return {
        ...s,
        lastActiveAt: s.lastActiveAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        createdAt: s.createdAt.toISOString(),
        userEmail: u?.email || '',
        userDisplayName: u?.displayName || `User #${s.userId}`,
      };
    }),
  };
}
