import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  genvarAdminSettings,
  genvarDownloadHistory,
  genvarLinkFolders,
  genvarLinks,
  megaModuleConfigs,
} from '../db/schema.ts';
import {
  URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS,
  URL_WORLD_DEFAULT_SEARCH_ENGINES,
  URL_WORLD_SEED_DOWNLOADS,
  URL_WORLD_SEED_FOLDERS,
  URL_WORLD_SEED_LINKS,
  URL_WORLD_SUPPORTED_COUNTRIES,
  URL_WORLD_SUPPORTED_LANGUAGES,
  type UrlWorldCategory,
} from './url-world-seed.ts';

let bootstrapPromise: Promise<void> | null = null;

export interface UrlSafetyInspection {
  valid: boolean;
  cleaned: string;
  domain: string;
  protocol: string;
  safetyStatus: 'safe' | 'caution' | 'blocked';
  safetyNotes: string;
  reason?: string;
}

const SUSPICIOUS_TLDS = ['.zip', '.mov', '.tk', '.ml', '.ga', '.cf', '.gq', '.click', '.top'];

export function validateUrlWorldTarget(
  raw: string,
  options: { allowEmpty?: boolean } = {}
): UrlSafetyInspection {
  const { allowEmpty = false } = options;
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    if (allowEmpty) {
      return {
        valid: true,
        cleaned: '',
        domain: '',
        protocol: '',
        safetyStatus: 'safe',
        safetyNotes: '',
      };
    }
    return {
      valid: false,
      cleaned: '',
      domain: '',
      protocol: '',
      safetyStatus: 'blocked',
      safetyNotes: 'URL wajib diisi.',
      reason: 'URL wajib diisi.',
    };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('data:')
  ) {
    return {
      valid: false,
      cleaned: '',
      domain: '',
      protocol: 'unsafe',
      safetyStatus: 'blocked',
      safetyNotes: 'Protokol berbahaya (javascript/data/file) diblokir.',
      reason: 'Protokol URL berbahaya tidak diizinkan.',
    };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return {
        valid: false,
        cleaned: '',
        domain: '',
        protocol: parsed.protocol,
        safetyStatus: 'blocked',
        safetyNotes: 'Hanya protokol http:// dan https:// yang diizinkan.',
        reason: 'Hanya URL https:// atau http:// yang diizinkan.',
      };
    }

    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local') ||
      host.endsWith('.localhost')
    ) {
      return {
        valid: false,
        cleaned: '',
        domain: host,
        protocol: parsed.protocol,
        safetyStatus: 'blocked',
        safetyNotes: 'Alamat jaringan lokal/internal diblokir demi proteksi SSRF.',
        reason: 'URL jaringan lokal atau internal diblokir demi keamanan.',
      };
    }

    const warnings: string[] = [];
    if (parsed.protocol === 'http:') {
      warnings.push('Koneksi belum terenkripsi (HTTP, bukan HTTPS).');
    }
    if (parsed.username || parsed.password || trimmed.includes('@')) {
      warnings.push('Terdapat simbol @ pada URL — waspadai spoofing domain.');
    }
    if (host.includes('xn--')) {
      warnings.push('Domain menggunakan Punycode (IDN) — periksa keaslian karakter domain.');
    }
    if (host.split('.').length >= 5) {
      warnings.push('Subdomain sangat dalam — verifikasi apakah domain resmi.');
    }
    if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
      warnings.push('Ekstensi domain berisiko tinggi terhadap phishing.');
    }

    const safetyStatus: 'safe' | 'caution' = warnings.length > 0 ? 'caution' : 'safe';
    const safetyNotes =
      warnings.length > 0
        ? warnings.join(' ')
        : 'HTTPS aktif dan lolos pemeriksaan heuristik keamanan tautan.';

    return {
      valid: true,
      cleaned: parsed.toString(),
      domain: host.replace(/^www\./, ''),
      protocol: parsed.protocol,
      safetyStatus,
      safetyNotes,
    };
  } catch {
    return {
      valid: false,
      cleaned: '',
      domain: '',
      protocol: '',
      safetyStatus: 'blocked',
      safetyNotes: 'Format URL tidak valid.',
      reason: 'Format URL tidak valid.',
    };
  }
}

export function detectCategoryFromUrl(urlOrDomain: string): UrlWorldCategory {
  const s = urlOrDomain.toLowerCase();
  if (/shopee|tokopedia|lazada|amazon|ebay|aliexpress|bukalapak/.test(s)) return 'Marketplace';
  if (/blibli|walmart|tiktok.*shop|zalora|sociolla|ecommerce/.test(s)) return 'Toko online';
  if (/instagram|facebook|twitter|x\.com|threads|tiktok|pinterest|reddit/.test(s)) return 'Media sosial';
  if (/youtube|vimeo|twitch|vidio|netflix|disney|gjtv/.test(s)) return 'Video dan streaming';
  if (/spotify|soundcloud|apple\.com.*music|joox|music/.test(s)) return 'Musik';
  if (/kompas|detik|cnn|bbc|reuters|tempo|liputan6|news/.test(s)) return 'Berita';
  if (/wikipedia|mit\.edu|coursera|udemy|khanacademy|kemdikbud|\.edu|\.ac\.id/.test(s)) return 'Pendidikan';
  if (/steam|playstation|xbox|nintendo|epicgames|roblox|game/.test(s)) return 'Game';
  if (/play\.google|apps\.apple|app-world|apk|softpedia/.test(s)) return 'Aplikasi';
  if (/maps|openstreetmap|traveloka|booking|airbnb|tripadvisor/.test(s)) return 'Peta dan perjalanan';
  if (/github|mozilla|openai|cloud|tech|ai|engineering|gj-studio/.test(s)) return 'Teknologi';
  if (/\.go\.id|\.gov|indonesia\.go|kemkes|kemenkeu/.test(s)) return 'Pemerintahan';
  if (/bi\.go\.id|ojk|bca|mandiri|bri|bni|paypal|wise|bank/.test(s)) return 'Perbankan';
  if (/linkedin|stripe|shopify|biz|enterprise/.test(s)) return 'Bisnis';
  if (/un\.org|who\.int|worldbank|unesco|imf\.org/.test(s)) return 'Layanan internasional';
  if (/hulu|cinema|entertainment/.test(s)) return 'Hiburan';
  return 'Website';
}

export interface ParsedMarketplaceInfo {
  marketplace: string;
  countryOrigin: string;
  productSlugGuess: string;
  isMarketplaceUrl: boolean;
}

export function parseMarketplaceUrl(rawUrl: string): ParsedMarketplaceInfo {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const pathTokens = u.pathname
      .split(/[\/\-_\.]+/)
      .filter((t) => t.length >= 2 && !/^(i|dp|gp|product|item|p|s|itm|www|html)$/i.test(t) && !/^\d{5,}$/.test(t));
    const guess = pathTokens.slice(0, 8).join(' ').trim();

    if (host.includes('shopee')) {
      return { marketplace: 'Shopee', countryOrigin: host.endsWith('.co.id') ? 'ID' : 'SEA', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('tokopedia')) {
      return { marketplace: 'Tokopedia', countryOrigin: 'ID', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('lazada')) {
      return { marketplace: 'Lazada', countryOrigin: 'ID / SEA', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('blibli')) {
      return { marketplace: 'Blibli', countryOrigin: 'ID', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('tiktok')) {
      return { marketplace: 'TikTok Shop', countryOrigin: 'ID / GLOBAL', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('amazon')) {
      return { marketplace: 'Amazon', countryOrigin: 'US / GLOBAL', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('aliexpress')) {
      return { marketplace: 'AliExpress', countryOrigin: 'CN / GLOBAL', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('ebay')) {
      return { marketplace: 'eBay', countryOrigin: 'US / GLOBAL', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    if (host.includes('walmart')) {
      return { marketplace: 'Walmart', countryOrigin: 'US', productSlugGuess: guess, isMarketplaceUrl: true };
    }
    return { marketplace: host.replace(/^www\./, ''), countryOrigin: 'GLOBAL', productSlugGuess: guess, isMarketplaceUrl: false };
  } catch {
    return { marketplace: '', countryOrigin: 'GLOBAL', productSlugGuess: '', isMarketplaceUrl: false };
  }
}

export function generateShortCode(seedTitle: string): string {
  const clean = seedTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 12);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${clean || 'gv'}-${rand}`;
}

export async function ensureUrlWorldBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.genvar_link_folders')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261126_019_genvar_url_world.sql'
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
          } else {
            await pool.query(ddl);
          }
        }
      }

      // 1. Seed system folders idempotently
      const existingFolders = await db.select().from(genvarLinkFolders);
      const folderIdByName = new Map(existingFolders.map((f) => [f.name, f.id]));

      for (const folder of URL_WORLD_SEED_FOLDERS) {
        if (!folderIdByName.has(folder.name)) {
          const [inserted] = await db
            .insert(genvarLinkFolders)
            .values({
              userId: null,
              name: folder.name,
              description: folder.description,
              colorHex: folder.colorHex,
              isSystem: true,
            })
            .returning();
          if (inserted) folderIdByName.set(inserted.name, inserted.id);
        }
      }

      // 2. Seed official links idempotently
      for (const link of URL_WORLD_SEED_LINKS) {
        const existing = await db
          .select({ id: genvarLinks.id })
          .from(genvarLinks)
          .where(eq(genvarLinks.shortCode, link.shortCode))
          .limit(1);

        if (!existing.length) {
          const parsedInfo = validateUrlWorldTarget(link.url);
          await db
            .insert(genvarLinks)
            .values({
              userId: null,
              folderId: folderIdByName.get(link.folderName) ?? null,
              title: link.title,
              url: link.url,
              domain: parsedInfo.domain || 'genvar.world',
              category: link.category,
              country: link.country,
              language: link.language,
              description: link.description,
              shortCode: link.shortCode,
              faviconInitials: link.faviconInitials,
              faviconColor: link.faviconColor,
              safetyStatus: 'safe',
              safetyNotes: 'Tautan terverifikasi resmi PT GENVAR WORLD.',
              isReachable: true,
              lastCheckedAt: new Date(),
              isRecommended: Boolean(link.isRecommended),
              isFavorite: false,
              isPublic: true,
              ecosystemModuleId: link.ecosystemModuleId || '',
              visitCount: 0,
            })
            .onConflictDoNothing({ target: genvarLinks.shortCode });
        }
      }

      // 3. Seed legal sample downloads if none exist
      const existingDownloads = await db.select({ id: genvarDownloadHistory.id }).from(genvarDownloadHistory).limit(1);
      if (!existingDownloads.length) {
        for (const dl of URL_WORLD_SEED_DOWNLOADS) {
          await db.insert(genvarDownloadHistory).values({
            userId: null,
            fileName: dl.fileName,
            fileUrl: dl.fileUrl,
            sourceDomain: dl.sourceDomain,
            fileType: dl.fileType,
            fileSizeLabel: dl.fileSizeLabel,
            progressPct: dl.progressPct,
            status: dl.status,
            safetyWarning: dl.safetyWarning,
            isUserCreated: dl.isUserCreated,
          });
        }
      }

      // 4. Seed default admin settings idempotently
      await db
        .insert(genvarAdminSettings)
        .values({
          settingKey: 'default',
          searchEnginesJson: URL_WORLD_DEFAULT_SEARCH_ENGINES,
          marketplaceConnectorsJson: URL_WORLD_DEFAULT_MARKETPLACE_CONNECTORS,
          supportedCountriesJson: URL_WORLD_SUPPORTED_COUNTRIES,
          supportedLanguagesJson: URL_WORLD_SUPPORTED_LANGUAGES,
          announcements:
            'Selamat datang di GENVAR URL WORLD — Global Internet & Smart Link Center PT GENVAR WORLD. Tempel URL, cari produk via screenshot, dan kelola tautan global Anda dengan aman.',
          dangerReportsJson: [],
          updatedByEmail: 'genvarpr@gmail.com',
        })
        .onConflictDoNothing({ target: genvarAdminSettings.settingKey });

      // 5. Register module M79 in mega_module_configs
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: 'genvar_url_world',
          name: 'GENVAR URL WORLD',
          tagline: 'ONE WORLD. ONE LINK. UNLIMITED ACCESS.',
          description:
            'Global Internet & Smart Link Center — Browser internal multi-tab, 17 kategori Link Center, QR & Short Link, Smart Shopping Comparator, Image Search, Download Center, Creator Link & GENVAR AI Link Assistant.',
          categoryGroup: 'Teknologi & Ekosistem',
          iconKey: 'globe',
          primaryColor: '#2563EB',
          accentColor: '#10B981',
          sortOrder: 109,
          isEnabled: true,
          isCorePermanent: true,
          subcategoriesJson: [
            'Browser Multi-Tab',
            'Smart Shopping',
            'Cari Dari Screenshot',
            'Link Center 17 Kategori',
            'Creator Link & AI Assistant',
          ],
        })
        .onConflictDoNothing({ target: megaModuleConfigs.slug });
    } catch (err) {
      console.error('[URL_WORLD] Bootstrap error:', err);
    }
  })();
  return bootstrapPromise;
}
