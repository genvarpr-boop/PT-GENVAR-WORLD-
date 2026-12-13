import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  genvarAppCategories,
  genvarAppDevelopers,
  genvarAppUpdates,
  genvarApps,
  megaModuleConfigs,
} from '../db/schema.ts';
import {
  APP_WORLD_SEED_APPS,
  APP_WORLD_SEED_CATEGORIES,
  APP_WORLD_SEED_DEVELOPERS,
} from './app-world-seed.ts';

let bootstrapPromise: Promise<void> | null = null;

export function validateAppWorldUrl(
  raw: string,
  options: { allowDataImage?: boolean; allowEmpty?: boolean } = {}
): { valid: boolean; cleaned: string; reason?: string } {
  const { allowDataImage = false, allowEmpty = true } = options;
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return allowEmpty
      ? { valid: true, cleaned: '' }
      : { valid: false, cleaned: '', reason: 'URL wajib diisi.' };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) {
    return { valid: false, cleaned: '', reason: 'Protokol URL berbahaya tidak diizinkan.' };
  }

  if (lower.startsWith('data:')) {
    if (!allowDataImage) {
      return { valid: false, cleaned: '', reason: 'URL eksternal harus menggunakan https:// atau http://.' };
    }
    if (trimmed.length > 2_000_000) {
      return { valid: false, cleaned: '', reason: 'Ukuran gambar ikon melebihi batas 2 MB.' };
    }
    const match = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp|svg\+xml));base64,/i);
    if (!match) {
      return {
        valid: false,
        cleaned: '',
        reason: 'Hanya gambar PNG, JPG, WEBP, atau SVG valid yang diperbolehkan.',
      };
    }
    return { valid: true, cleaned: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { valid: false, cleaned: '', reason: 'Hanya URL https:// atau http:// yang diizinkan.' };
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
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return {
        valid: false,
        cleaned: '',
        reason: 'URL jaringan lokal atau internal diblokir demi keamanan SSRF.',
      };
    }
    return { valid: true, cleaned: parsed.toString() };
  } catch {
    return { valid: false, cleaned: '', reason: 'Format URL tidak valid.' };
  }
}

export async function ensureAppWorldBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.genvar_app_categories')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261126_018_genvar_app_world.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, 'utf8');
          const adminUser = process.env.SQL_ADMIN_USER;
          const adminPassword = process.env.SQL_ADMIN_PASSWORD;
          const sqlHost = process.env.SQL_HOST;
          const sqlDbName = process.env.SQL_DB_NAME;
          if (adminUser && adminPassword && sqlHost && sqlDbName) {
            const isUnixSocket = sqlHost.trim().startsWith('/');
            const sslEnabled =
              !isUnixSocket &&
              (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
            const adminPool = new Pool({
              host: sqlHost,
              port: Number(process.env.SQL_PORT) || 5432,
              user: adminUser,
              password: adminPassword,
              database: sqlDbName,
              ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
              max: 2,
              connectionTimeoutMillis: 15000,
            });
            try {
              await adminPool.query(ddl);
            } finally {
              await adminPool.end().catch(() => {});
            }
          }
        }
      }

      // 1. Seed Categories A-M idempotently
      for (const cat of APP_WORLD_SEED_CATEGORIES) {
        await db
          .insert(genvarAppCategories)
          .values({
            code: cat.code,
            slug: cat.slug,
            nameId: cat.nameId,
            nameEn: cat.nameEn,
            description: cat.description,
            navGroup: cat.navGroup,
            iconName: cat.iconName,
            sortOrder: cat.sortOrder,
            isActive: true,
          })
          .onConflictDoNothing({ target: genvarAppCategories.slug });
      }

      // 2. Seed Developers idempotently
      for (const dev of APP_WORLD_SEED_DEVELOPERS) {
        await db
          .insert(genvarAppDevelopers)
          .values({
            slug: dev.slug,
            name: dev.name,
            country: dev.country,
            websiteUrl: dev.websiteUrl,
            supportEmail: dev.supportEmail,
            isVerified: dev.isVerified,
            verificationNote: dev.verificationNote,
            totalAppsCount: 1,
          })
          .onConflictDoNothing({ target: genvarAppDevelopers.slug });
      }

      const devRows = await db.select().from(genvarAppDevelopers);
      const devIdBySlug = new Map(devRows.map((d) => [d.slug, d.id]));

      // 3. Seed Catalog Apps idempotently
      for (const app of APP_WORLD_SEED_APPS) {
        const devId = devIdBySlug.get(app.developerSlug) ?? null;
        const existing = await db
          .select({ id: genvarApps.id })
          .from(genvarApps)
          .where(eq(genvarApps.slug, app.slug))
          .limit(1);

        if (!existing.length) {
          const [inserted] = await db
            .insert(genvarApps)
            .values({
              slug: app.slug,
              name: app.name,
              tagline: app.tagline,
              description: app.description,
              categorySlug: app.categorySlug,
              categoryLabel: app.categoryLabel,
              developerId: devId,
              developerName: app.developerName,
              developerVerified: true,
              iconUrl: '',
              iconBgColor: app.iconBgColor,
              iconInitials: app.iconInitials,
              screenshotsJson: [],
              platformsJson: app.platformsJson,
              osCompatibilityJson: app.osCompatibilityJson,
              versionLabel: app.versionLabel,
              sizeLabel: app.sizeLabel,
              ageRating: app.ageRating,
              pricingType: app.pricingType,
              priceUsd: app.priceUsd,
              priceLabel: app.priceLabel,
              countriesJson: app.countriesJson,
              languagesJson: app.languagesJson,
              regionalNotes: app.regionalNotes,
              officialWebsiteUrl: app.officialWebsiteUrl,
              googlePlayUrl: app.googlePlayUrl,
              appStoreUrl: app.appStoreUrl,
              desktopDownloadUrl: app.desktopDownloadUrl,
              webAppUrl: app.webAppUrl,
              officialApkUrl: app.officialApkUrl,
              apkSafetyNote: app.apkSafetyNote,
              sourceStatus: app.sourceStatus,
              permissionsJson: app.permissionsJson,
              featuresJson: app.featuresJson,
              ratingAvg: app.ratingAvg,
              ratingCount: app.ratingCount,
              viewCount: app.viewCount,
              isPopular: app.isPopular,
              isFeatured: app.isFeatured,
              isGenvarPick: app.isGenvarPick,
              isGenvarOfficial: app.isGenvarOfficial,
              isActive: true,
              lastUpdatedDate: app.lastUpdatedDate,
            })
            .returning({ id: genvarApps.id });

          if (inserted) {
            await db.insert(genvarAppUpdates).values({
              appId: inserted.id,
              versionLabel: app.versionLabel,
              releaseDate: app.lastUpdatedDate,
              changelog: app.changelogNote,
              securityPatchNote: 'Tautan sumber & identitas pengembang terverifikasi.',
            });
          }
        }
      }

      // 4. Register module in mega_module_configs (M78)
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: 'genvar_app_world',
          name: 'GENVAR APP WORLD',
          tagline: 'ALL YOUR APPS. ONE WORLD. ONE DESTINATION.',
          description:
            'Pusat direktori, katalog, pencarian, informasi, dan tautan resmi aplikasi Android, iPhone, tablet, komputer, serta web dari seluruh dunia.',
          categoryGroup: 'Teknologi & Ekosistem',
          iconKey: 'app-window',
          primaryColor: '#2563EB',
          accentColor: '#10B981',
          sortOrder: 108,
          isEnabled: true,
          isCorePermanent: true,
          subcategoriesJson: [
            'Android Apps',
            'iPhone & Apple Apps',
            'PC & Desktop Apps',
            'AI Applications',
            'Developer Center',
          ],
        })
        .onConflictDoNothing({ target: megaModuleConfigs.slug });
    } catch (err) {
      console.error('[APP_WORLD] Bootstrap error:', err);
    }
  })();
  return bootstrapPromise;
}
