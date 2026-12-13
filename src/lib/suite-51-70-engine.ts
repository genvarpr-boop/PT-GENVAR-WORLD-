import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  megaModuleConfigs,
  suiteActivityLogs,
  suiteModuleItems,
  suiteModuleSettings,
} from '../db/schema.ts';
import { SUITE_51_70_CATALOG } from './suite-51-70-catalog.ts';
import { SUITE_51_70_SEED_ITEMS } from './suite-51-70-seed.ts';

let suite51BootstrapPromise: Promise<void> | null = null;

function isPrivateOrDisallowedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80:') ||
      lower.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export async function validatePublicWebsiteUrl(
  rawUrl: string
): Promise<{ valid: boolean; cleanedUrl?: string; hostname?: string; reason?: string }> {
  let candidate = String(rawUrl || '').trim();
  if (!candidate) {
    return { valid: false, reason: 'URL situs web wajib diisi.' };
  }
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, reason: 'Format URL tidak valid.' };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { valid: false, reason: 'Hanya protokol http:// atau https:// yang diizinkan.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return {
      valid: false,
      reason: 'Alamat jaringan lokal atau internal diblokir demi keamanan SSRF.',
    };
  }
  if (net.isIP(hostname) && isPrivateOrDisallowedIp(hostname)) {
    return {
      valid: false,
      reason: 'Alamat IP privat, loopback, atau metadata cloud tidak diperbolehkan.',
    };
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      return { valid: false, reason: 'Nama domain tidak dapat diselesaikan melalui DNS.' };
    }
    for (const rec of records) {
      if (isPrivateOrDisallowedIp(rec.address)) {
        return {
          valid: false,
          reason: 'Domain mengarah ke IP privat/lokal dan diblokir demi keamanan SSRF.',
        };
      }
    }
  } catch {
    return { valid: false, reason: 'Gagal melakukan resolusi DNS pada domain tersebut.' };
  }
  return { valid: true, cleanedUrl: parsed.toString(), hostname };
}

export function validateSuiteMediaOrDocUrl(
  rawUrl: string,
  kind: 'image' | 'document' | 'link'
): { valid: boolean; cleaned: string; reason?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, cleaned: '' };
  if (trimmed.startsWith('/')) {
    return { valid: true, cleaned: trimmed };
  }
  if (trimmed.length > 6_000_000) {
    return { valid: false, cleaned: '', reason: 'Ukuran berkas melebihi batas aman (maks ~4 MB).' };
  }
  if (kind === 'image' && trimmed.startsWith('data:image/')) {
    return { valid: true, cleaned: trimmed };
  }
  if (
    kind === 'document' &&
    (trimmed.startsWith('data:application/pdf') ||
      trimmed.startsWith('data:text/plain') ||
      trimmed.startsWith('data:text/csv') ||
      trimmed.startsWith('data:application/json') ||
      trimmed.startsWith('data:application/msword') ||
      trimmed.startsWith('data:application/vnd.openxmlformats-officedocument') ||
      trimmed.startsWith('data:image/'))
  ) {
    return { valid: true, cleaned: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, cleaned: '', reason: 'Hanya tautan http/https yang diizinkan.' };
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
      return { valid: false, cleaned: '', reason: 'URL lokal/internal ditolak demi keamanan SSRF.' };
    }
    return { valid: true, cleaned: parsed.toString() };
  } catch {
    return { valid: false, cleaned: '', reason: 'Format URL atau berkas tidak valid.' };
  }
}

export async function logSuiteActivity(params: {
  userId?: number | null;
  userEmail?: string;
  moduleSlug: string;
  action: string;
  targetTitle?: string;
  details?: string;
}) {
  try {
    await db.insert(suiteActivityLogs).values({
      userId: params.userId || null,
      userEmail: params.userEmail || 'guest',
      moduleSlug: params.moduleSlug,
      action: params.action,
      targetTitle: (params.targetTitle || '').slice(0, 200),
      details: (params.details || '').slice(0, 600),
    });
  } catch {
    // Non-fatal log insert
  }
}

export async function ensureSuite51Bootstrap(): Promise<void> {
  if (suite51BootstrapPromise) return suite51BootstrapPromise;
  suite51BootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.suite_module_items')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261125_016_genvar_modules_51_70.sql'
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

      // Register all 20 modules (51-70) into mega_module_configs for Master Control Center management
      for (const mod of SUITE_51_70_CATALOG) {
        await db
          .insert(megaModuleConfigs)
          .values({
            slug: mod.slug,
            name: mod.name,
            tagline: mod.tagline,
            description: mod.description,
            categoryGroup: mod.categoryGroup,
            iconKey: mod.iconKey,
            bannerUrl: '',
            primaryColor: mod.primaryColor,
            accentColor: mod.accentColor,
            sortOrder: mod.moduleNumber + 100,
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
            subcategoriesJson: mod.categories.filter((c) => c !== 'Semua'),
            extraPagesJson: [
              {
                slug: 'dashboard',
                title: `Dashboard ${mod.shortLabel}`,
                template: 'catalog',
                summary: mod.tagline,
              },
            ],
            settingsJson: { moduleNumber: mod.moduleNumber, suite: '51-70' },
          })
          .onConflictDoNothing({ target: megaModuleConfigs.slug });

        await db
          .insert(suiteModuleSettings)
          .values({
            moduleSlug: mod.slug,
            displayName: mod.name,
            tagline: mod.tagline,
            accentColor: mod.accentColor,
            defaultView: 'grid',
            showDisclaimer: true,
            allowUserContributions: true,
            notes: mod.disclaimer || '',
            updatedByEmail: 'system',
          })
          .onConflictDoNothing({ target: suiteModuleSettings.moduleSlug });
      }

      // Seed starter items idempotently per moduleSlug
      const existingCounts = await db
        .select({
          moduleSlug: suiteModuleItems.moduleSlug,
          count: sql<number>`count(*)::int`,
        })
        .from(suiteModuleItems)
        .groupBy(suiteModuleItems.moduleSlug);
      const populatedSlugs = new Set(existingCounts.map((r) => r.moduleSlug));

      for (const item of SUITE_51_70_SEED_ITEMS) {
        if (!populatedSlugs.has(item.moduleSlug)) {
          await db.insert(suiteModuleItems).values({
            moduleSlug: item.moduleSlug,
            category: item.category,
            itemKind: item.itemKind,
            title: item.title,
            subtitle: item.subtitle,
            summary: item.summary,
            body: item.body,
            countryCode: item.countryCode,
            region: item.region,
            periodLabel: item.periodLabel,
            sourceName: item.sourceName,
            sourceUrl: item.sourceUrl,
            verificationStatus: 'verified_reference',
            isPinned: Boolean(item.isPinned),
            isPrivate: false,
            ownerName: 'PT GENVAR WORLD',
            ownerEmail: 'genvarpr@gmail.com',
            metadataJson: item.metadataJson,
          });
        }
      }
    } catch (err) {
      suite51BootstrapPromise = null;
      throw err;
    }
  })();
  return suite51BootstrapPromise;
}
