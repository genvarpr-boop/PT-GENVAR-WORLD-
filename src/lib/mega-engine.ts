import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  futureCalendarEvents,
  futureDreams,
  megaCloudFiles,
  megaGlobalAppearance,
  megaModuleConfigs,
  megaModuleRecords,
  megaNotifications,
  megaSpaceScenes,
  users,
} from '../db/schema.ts';
import {
  DEFAULT_MEGA_WIDGETS,
  MEGA_ALL_CORE_MODULES_SEED,
  MEGA_SEED_RECORDS,
  MEGA_SUPER_SEED_RECORDS,
} from './mega-seed-data.ts';

let megaBootstrapped = false;

export function validateSafeMegaUrl(rawUrl: string): { valid: boolean; cleaned: string; reason?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, cleaned: '' };
  if (trimmed.startsWith('/')) {
    return { valid: true, cleaned: trimmed };
  }
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('data:audio/') ||
    trimmed.startsWith('data:application/pdf') ||
    trimmed.startsWith('data:text/plain') ||
    trimmed.startsWith('data:application/json') ||
    trimmed.startsWith('data:application/msword') ||
    trimmed.startsWith('data:application/vnd.openxmlformats-officedocument')
  ) {
    return { valid: true, cleaned: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, cleaned: '', reason: 'Hanya protokol http/https atau path internal yang diizinkan.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal')
    ) {
      return { valid: false, cleaned: '', reason: 'URL jaringan lokal/internal diblokir demi keamanan SSRF.' };
    }
    return { valid: true, cleaned: parsed.toString() };
  } catch {
    return { valid: false, cleaned: '', reason: 'Format URL tidak valid.' };
  }
}

export async function ensureMegaBootstrap() {
  if (megaBootstrapped) return;
  try {
    // 1. Seed All Core & Super Ecosystem Modules idempotently
    for (const mod of MEGA_ALL_CORE_MODULES_SEED) {
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: mod.slug,
          name: mod.name,
          tagline: mod.tagline,
          description: mod.description,
          categoryGroup: mod.categoryGroup,
          iconKey: mod.iconKey,
          bannerUrl: mod.bannerUrl,
          primaryColor: mod.primaryColor,
          accentColor: mod.accentColor,
          sortOrder: mod.sortOrder,
          isEnabled: true,
          isCorePermanent: true,
          parentSlug: '',
          allowedRolesJson: [
            'super_admin',
            'direktur',
            'admin_genvar_world',
            'admin_gjtv',
            'admin_modul',
            'manager',
            'staff',
            'partner',
            'mitra',
            'member',
            'moderator',
            'editor',
            'user',
            'pengunjung',
          ],
          subcategoriesJson: mod.subcategoriesJson,
          extraPagesJson: mod.extraPagesJson,
          settingsJson: mod.settingsJson,
        })
        .onConflictDoNothing({ target: megaModuleConfigs.slug });
    }

    // 2. Seed Reference Records for original 20 modules if empty
    const existingRecords = await db.select({ id: megaModuleRecords.id }).from(megaModuleRecords).limit(1);
    if (existingRecords.length === 0) {
      for (const rec of MEGA_SEED_RECORDS) {
        await db.insert(megaModuleRecords).values({
          moduleSlug: rec.moduleSlug,
          recordKind: rec.recordKind,
          category: rec.category,
          subcategory: rec.subcategory,
          title: rec.title,
          subtitle: rec.subtitle,
          description: rec.description,
          amountValue: rec.amountValue,
          currency: rec.currency,
          locationLabel: rec.locationLabel,
          latitude: rec.latitude,
          longitude: rec.longitude,
          mediaUrl: rec.mediaUrl,
          videoUrl: rec.videoUrl,
          externalUrl: rec.externalUrl,
          status: rec.status,
          isPrivate: rec.isPrivate,
          ownerName: 'PT GENVAR WORLD',
          metadataJson: rec.metadataJson,
        });
      }
    }

    // 2b. Seed New Super Modules idempotently per moduleSlug (non-destructive)
    const slugCountsRaw = await db
      .select({
        moduleSlug: megaModuleRecords.moduleSlug,
        count: sql<number>`count(*)::int`,
      })
      .from(megaModuleRecords)
      .groupBy(megaModuleRecords.moduleSlug);
    const existingBySlug = new Set(slugCountsRaw.map((r) => r.moduleSlug));

    for (const rec of MEGA_SUPER_SEED_RECORDS) {
      if (!existingBySlug.has(rec.moduleSlug)) {
        await db.insert(megaModuleRecords).values({
          moduleSlug: rec.moduleSlug,
          recordKind: rec.recordKind,
          category: rec.category,
          subcategory: rec.subcategory,
          title: rec.title,
          subtitle: rec.subtitle,
          description: rec.description,
          amountValue: rec.amountValue,
          currency: rec.currency,
          locationLabel: rec.locationLabel,
          latitude: rec.latitude,
          longitude: rec.longitude,
          mediaUrl: rec.mediaUrl,
          videoUrl: rec.videoUrl,
          externalUrl: rec.externalUrl,
          status: rec.status,
          isPrivate: rec.isPrivate,
          ownerName: 'PT GENVAR WORLD',
          metadataJson: rec.metadataJson,
        });
      }
    }

    // 3. Seed Global Appearance if missing
    await db
      .insert(megaGlobalAppearance)
      .values({
        configKey: 'default',
        brandName: 'PT GENVAR WORLD',
        slogan: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
        parentCompany: 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
        companyEmail: 'genvarpr@gmail.com',
        companyWebsite: 'https://genvarworld.com',
        companyAddress: 'Jakarta, Indonesia — Global Digital Headquarters',
        heroBannerUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
        themeMode: 'dark_navy',
        royalBlueColor: '#1D4ED8',
        electricBlueColor: '#2563EB',
        emeraldGreenColor: '#059669',
        silverColor: '#E2E8F0',
        fontFamily: 'Plus Jakarta Sans',
        layoutMode: 'sidebar_classic',
        customMenuJson: [],
        customPagesJson: [],
      })
      .onConflictDoNothing({ target: megaGlobalAppearance.configKey });

    // 4. Seed GENVAR SPACE 3D Plaza Landmarks if empty
    const existingSpace = await db.select({ id: megaSpaceScenes.id }).from(megaSpaceScenes).limit(1);
    if (existingSpace.length === 0) {
      const plazaBuildings = [
        { roomSlug: 'plaza_utama', label: 'Menara Siaran GJTV HD', posX: 0, posY: 0, posZ: -10, colorHex: '#1D4ED8' },
        { roomSlug: 'kampus_edukasi', label: 'Kampus GENVAR Education', posX: -12, posY: 0, posZ: 2, colorHex: '#059669' },
        { roomSlug: 'pameran_tech', label: 'Expo Teknologi & AI Hub', posX: 12, posY: 0, posZ: 2, colorHex: '#2563EB' },
        { roomSlug: 'lounge_komunitas', label: 'Paviliun Komunitas Global', posX: 0, posY: 0, posZ: 12, colorHex: '#0EA5E9' },
      ];
      for (const b of plazaBuildings) {
        await db.insert(megaSpaceScenes).values({
          sceneKind: 'building',
          roomSlug: b.roomSlug,
          label: b.label,
          posX: b.posX,
          posY: b.posY,
          posZ: b.posZ,
          colorHex: b.colorHex,
          message: `Zona virtual interaktif: ${b.label}`,
          metadataJson: { enterable: true },
        });
      }
    }

    // 5. Seed initial Welcome Notification if empty
    const existingNotif = await db.select({ id: megaNotifications.id }).from(megaNotifications).limit(1);
    if (existingNotif.length === 0) {
      await db.insert(megaNotifications).values({
        userId: null,
        category: 'announcement',
        moduleSlug: 'mega_dashboard_3d',
        title: 'PT GENVAR WORLD — Mega Digital Ecosystem Aktif',
        message: '20 Modul Besar, Dashboard 3D Real-Time, GENVAR SPACE 3D, Kalkulator & Kalender Terpadu kini tersedia permanen.',
        actionUrl: 'mega_dashboard_3d',
        isRead: false,
      });
    }

    megaBootstrapped = true;
  } catch (error) {
    console.error('[MEGA] Bootstrap error:', error);
  }
}

export async function createMegaNotification(params: {
  userId?: number | null;
  category: string;
  moduleSlug: string;
  title: string;
  message: string;
  actionUrl?: string;
}) {
  try {
    await db.insert(megaNotifications).values({
      userId: params.userId ?? null,
      category: params.category,
      moduleSlug: params.moduleSlug,
      title: params.title,
      message: params.message,
      actionUrl: params.actionUrl || params.moduleSlug,
      isRead: false,
    });
  } catch (err) {
    console.error('[MEGA] Notification insert warning:', err);
  }
}

export async function computeMegaDashboardStats(userId?: number | null) {
  const [modulesList, recordCountsRaw, totalUsersRaw, recentLogs, cloudRows, unreadNotifRows, dreamsRows, upcomingEvents] =
    await Promise.all([
      db.select().from(megaModuleConfigs).orderBy(megaModuleConfigs.sortOrder),
      db
        .select({
          moduleSlug: megaModuleRecords.moduleSlug,
          count: sql<number>`count(*)::int`,
        })
        .from(megaModuleRecords)
        .where(
          userId
            ? or(eq(megaModuleRecords.isPrivate, false), eq(megaModuleRecords.ownerUserId, userId))
            : eq(megaModuleRecords.isPrivate, false)
        )
        .groupBy(megaModuleRecords.moduleSlug),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(12),
      userId
        ? db
            .select({
              count: sql<number>`count(*)::int`,
              totalBytes: sql<number>`coalesce(sum(${megaCloudFiles.sizeBytes}), 0)::int`,
            })
            .from(megaCloudFiles)
            .where(eq(megaCloudFiles.userId, userId))
        : Promise.resolve([{ count: 0, totalBytes: 0 }]),
      userId
        ? db
            .select({ count: sql<number>`count(*)::int` })
            .from(megaNotifications)
            .where(
              and(
                eq(megaNotifications.isRead, false),
                or(eq(megaNotifications.userId, userId), isNull(megaNotifications.userId))
              )
            )
        : db
            .select({ count: sql<number>`count(*)::int` })
            .from(megaNotifications)
            .where(and(eq(megaNotifications.isRead, false), isNull(megaNotifications.userId))),
      userId
        ? db
            .select({ count: sql<number>`count(*)::int` })
            .from(futureDreams)
            .where(eq(futureDreams.userId, userId))
        : Promise.resolve([{ count: 0 }]),
      userId
        ? db
            .select()
            .from(futureCalendarEvents)
            .where(eq(futureCalendarEvents.userId, userId))
            .orderBy(desc(futureCalendarEvents.id))
            .limit(8)
        : Promise.resolve([]),
    ]);

  const countsMap: Record<string, number> = {};
  let totalPublicRecords = 0;
  for (const row of recordCountsRaw) {
    countsMap[row.moduleSlug] = Number(row.count) || 0;
    totalPublicRecords += Number(row.count) || 0;
  }

  return {
    totalModules: modulesList.filter((m) => m.isEnabled).length,
    totalRegisteredUsers: totalUsersRaw[0]?.count || 0,
    totalEcosystemRecords: totalPublicRecords,
    userCloudFilesCount: cloudRows[0]?.count || 0,
    userCloudUsedBytes: cloudRows[0]?.totalBytes || 0,
    unreadNotifications: unreadNotifRows[0]?.count || 0,
    userFutureDreamsCount: dreamsRows[0]?.count || 0,
    moduleCounts: modulesList.map((m) => ({
      slug: m.slug,
      name: m.name,
      categoryGroup: m.categoryGroup,
      primaryColor: m.primaryColor,
      accentColor: m.accentColor,
      count: countsMap[m.slug] || 0,
      isEnabled: m.isEnabled,
    })),
    recentActivities: recentLogs,
    upcomingEvents,
    defaultWidgets: DEFAULT_MEGA_WIDGETS,
  };
}
