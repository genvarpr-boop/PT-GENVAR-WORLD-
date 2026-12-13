import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { desc, eq, sql } from 'drizzle-orm';
import { db, getDatabaseTargetInfo } from '../db/index.ts';
import { newsArticles, users } from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import { getConfiguredAuthProviders } from '../lib/auth-portal-engine.ts';
import { hasStrongSessionSecretConfigured } from '../lib/connect-engine.ts';
import { type AuthRequest, optionalAuth, requireAuth, requireOwnerOrAdmin } from '../middleware/auth.ts';
import { hasGeminiConfigured, resolveGoogleMapsKey } from '../lib/api-center-engine.ts';

export const assetAuditRouter = Router();

const contactRateBuckets = new Map<string, number[]>();
function rateLimitContact(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'ip';
  const now = Date.now();
  const hits = (contactRateBuckets.get(key) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 10) {
    return res.status(429).json({
      error: 'Terlalu banyak pesan kontak dalam 1 menit. Silakan tunggu sebentar.',
    });
  }
  hits.push(now);
  contactRateBuckets.set(key, hits);
  if (contactRateBuckets.size > 1000) {
    for (const [k, arr] of contactRateBuckets.entries()) {
      if (!arr.some((t) => now - t < 60_000)) contactRateBuckets.delete(k);
    }
  }
  next();
}

const OFFICIAL_SHOWCASE_ASSETS = [
  {
    id: 'mega_ecosystem_2026',
    title: 'PT GENVAR WORLD — The One World Mega Ecosystem 2026',
    subtitle: 'Ekosistem Mega Digital Nasional & Global (Founder, Robot GENVA & NARA, GJTV, GJ STUDIO, GOVA, GFW, GENMART, GENVARCHET, VAR ALAM NUSANTARA)',
    publicUrl: '/assets/aistudio/Ekosistem_Mega_Genvar_World_2026_6fbe26ed.png',
    diskRelPath: 'public/assets/aistudio/Ekosistem_Mega_Genvar_World_2026_6fbe26ed.png',
  },
  {
    id: 'panorama_kreativitas_tanpa_batas',
    title: 'PT GENVAR WORLD — Kreativitas Tanpa Batas Panorama',
    subtitle: 'One World. One Vision. Unlimited Creativity — Kolaborasi Teknologi, Alam Nusantara, Transportasi GOVA, Penyiaran GJTV & Studio Kreatif',
    publicUrl: '/assets/aistudio/Panorama_Genvar_World__Kreativitas_Tanpa_Batas__1__c2ffb91d.png',
    diskRelPath: 'public/assets/aistudio/Panorama_Genvar_World__Kreativitas_Tanpa_Batas__1__c2ffb91d.png',
  },
] as const;

const PWA_ICON_FILES = [
  'public/icon.svg',
  'public/apple-touch-icon.png',
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
];

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function runAssetPreservationScan() {
  const rootDir = process.cwd();
  const srcImagesDir = path.join(rootDir, 'src', 'assets', 'images');
  const aistudioDir = path.join(rootDir, 'public', 'assets', 'aistudio');

  const srcImageFiles = fs.existsSync(srcImagesDir)
    ? fs
        .readdirSync(srcImagesDir)
        .filter((f) => /\.(png|jpe?g|webp|svg|gif)$/i.test(f))
        .map((name) => {
          const stat = fs.statSync(path.join(srcImagesDir, name));
          return {
            name,
            publicPath: `/src/assets/images/${name}`,
            sizeBytes: stat.size,
            intact: stat.size > 0,
          };
        })
    : [];

  const aistudioFiles = fs.existsSync(aistudioDir)
    ? fs
        .readdirSync(aistudioDir)
        .filter((f) => /\.(png|jpe?g|webp|svg|gif)$/i.test(f))
        .map((name) => {
          const stat = fs.statSync(path.join(aistudioDir, name));
          return {
            name,
            publicPath: `/assets/aistudio/${name}`,
            sizeBytes: stat.size,
            intact: stat.size > 0,
          };
        })
    : [];

  const sourceFiles = collectSourceFiles(path.join(rootDir, 'src'));
  const referencedSet = new Set<string>();
  const missingRefs: Array<{ refPath: string; sourceFile: string; reason: string }> = [];

  for (const filePath of sourceFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const matches =
      content.match(/(\/src\/assets\/images\/[A-Za-z0-9_.-]+|\/assets\/aistudio\/[A-Za-z0-9_.-]+)/g) ||
      [];
    for (const refPath of matches) {
      referencedSet.add(refPath);
      const diskPath = refPath.startsWith('/src/')
        ? path.join(rootDir, refPath.slice(1))
        : path.join(rootDir, 'public', refPath.slice(1));
      if (!fs.existsSync(diskPath)) {
        missingRefs.push({
          refPath,
          sourceFile: path.relative(rootDir, filePath),
          reason: 'FILE_NOT_FOUND',
        });
      } else {
        const st = fs.statSync(diskPath);
        if (st.size <= 0) {
          missingRefs.push({
            refPath,
            sourceFile: path.relative(rootDir, filePath),
            reason: 'EMPTY_FILE_ZERO_BYTES',
          });
        }
      }
    }
  }

  const officialShowcase = OFFICIAL_SHOWCASE_ASSETS.map((item) => {
    const abs = path.join(rootDir, item.diskRelPath);
    const exists = fs.existsSync(abs);
    const sizeBytes = exists ? fs.statSync(abs).size : 0;
    return {
      ...item,
      exists: exists && sizeBytes > 0,
      sizeBytes,
      preservedUntouched: exists && sizeBytes > 0,
    };
  });

  const pwaAssets = PWA_ICON_FILES.map((rel) => {
    const abs = path.join(rootDir, rel);
    const exists = fs.existsSync(abs);
    const sizeBytes = exists ? fs.statSync(abs).size : 0;
    return {
      file: rel,
      exists: exists && sizeBytes > 0,
      sizeBytes,
    };
  });

  return {
    scannedAt: new Date().toISOString(),
    preservationPolicy: 'STRICT_NO_OVERWRITE_NO_PLACEHOLDER',
    srcImagesCount: srcImageFiles.length,
    aistudioAssetsCount: aistudioFiles.length,
    referencedCount: referencedSet.size,
    missingCount: missingRefs.length,
    missingRefs,
    officialShowcase,
    pwaAssets,
    srcImagesSample: srcImageFiles.slice(0, 60),
    aistudioAssetsList: aistudioFiles,
  };
}

assetAuditRouter.get('/asset-preservation', optionalAuth, (_req: AuthRequest, res) => {
  try {
    const scan = runAssetPreservationScan();
    const providers = getConfiguredAuthProviders();
    res.json({
      company: 'PT GENVAR WORLD',
      tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
      ...scan,
      systemReadiness: {
        database: getDatabaseTargetInfo(),
        hasStrongSessionSecret: hasStrongSessionSecretConfigured(),
        hasGeminiKey: hasGeminiConfigured(),
        hasMapsKey: Boolean(resolveGoogleMapsKey()),
        authProviders: {
          google: { configured: providers.google, status: providers.google ? 'AKTIF' : 'BELUM DIKONFIGURASI' },
          qr: { configured: providers.qr, status: providers.qr ? 'AKTIF' : 'BELUM DIKONFIGURASI' },
          whatsapp: {
            configured: providers.whatsapp,
            status: providers.whatsapp ? 'AKTIF' : 'BELUM DIKONFIGURASI',
          },
          sms: { configured: providers.sms, status: providers.sms ? 'AKTIF' : 'BELUM DIKONFIGURASI' },
          facebook: {
            configured: providers.facebook,
            status: providers.facebook ? 'AKTIF' : 'BELUM DIKONFIGURASI',
          },
          instagram: {
            configured: providers.instagram,
            status: providers.instagram ? 'AKTIF' : 'BELUM DIKONFIGURASI',
          },
          tiktok: {
            configured: providers.tiktok,
            status: providers.tiktok ? 'AKTIF' : 'BELUM DIKONFIGURASI',
          },
        },
        environmentMode: process.env.NODE_ENV || 'development',
      },
    });
  } catch (err) {
    console.error('[ASSET_PRESERVATION] Scan failed:', err);
    res.status(500).json({ error: 'Gagal menjalankan audit preservasi aset.' });
  }
});

assetAuditRouter.get('/admin/audit-report', requireAuth, requireOwnerOrAdmin, (_req: AuthRequest, res) => {
  try {
    const scan = runAssetPreservationScan();
    res.json({
      ok: scan.missingCount === 0 && scan.officialShowcase.every((s) => s.preservedUntouched),
      ...scan,
    });
  } catch (err) {
    console.error('[ASSET_PRESERVATION] Admin report failed:', err);
    res.status(500).json({ error: 'Gagal menyusun laporan audit aset.' });
  }
});

assetAuditRouter.get('/corporate-summary', async (_req, res) => {
  try {
    const [announcements, userCountRows] = await Promise.all([
      db
        .select({
          id: newsArticles.id,
          title: newsArticles.title,
          subtitle: newsArticles.subtitle,
          slug: newsArticles.slug,
          category: newsArticles.category,
          journalistName: newsArticles.journalistName,
          sourceInfo: newsArticles.sourceInfo,
          publishedAt: newsArticles.publishedAt,
        })
        .from(newsArticles)
        .where(eq(newsArticles.status, 'published'))
        .orderBy(desc(newsArticles.publishedAt))
        .limit(12),
      db.select({ total: sql<number>`count(*)::int` }).from(users),
    ]);

    res.json({
      company: {
        name: 'PT GENVAR WORLD',
        classification: 'Global Digital Technology & Media Ecosystem',
        tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
        secondarySlogan: 'YOUR WORLD, YOUR STORY, YOUR TELEVISION.',
        headquarters: 'Jakarta, Indonesia — Global Digital Hub',
        officialEmail: 'genvarpr@gmail.com',
        registeredUsersCount: userCountRows[0]?.total ?? 0,
        integratedModulesCount: 95,
      },
      announcements,
    });
  } catch (err) {
    console.error('[CORPORATE_SUMMARY] Error:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan korporasi PT GENVAR WORLD.' });
  }
});

assetAuditRouter.post('/contact', rateLimitContact, optionalAuth, async (req: AuthRequest, res) => {
  try {
    const fullName = String(req.body?.fullName || '').trim().slice(0, 100);
    const email = String(req.body?.email || '').trim().slice(0, 140);
    const category = String(req.body?.category || 'General Inquiry').trim().slice(0, 60);
    const subject = String(req.body?.subject || '').trim().slice(0, 160);
    const message = String(req.body?.message || '').trim().slice(0, 2000);

    if (!fullName || !email || !subject || !message) {
      return res.status(400).json({
        error: 'Nama lengkap, email, subjek, dan pesan wajib diisi.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        error: 'Format alamat email tidak valid.',
      });
    }

    const ticketCode = `PGW-INQ-${Date.now().toString(36).toUpperCase()}`;
    await logActivity(
      req.user?.uid || 'public_visitor',
      email,
      'CORPORATE_CONTACT_INQUIRY',
      'PT GENVAR WORLD Contact Center',
      `[${ticketCode}] (${category}) ${subject} — ${fullName}`
    );

    res.status(201).json({
      ok: true,
      ticketCode,
      receivedAt: new Date().toISOString(),
      message: `Pesan Anda telah tercatat dengan nomor referensi ${ticketCode}.`,
    });
  } catch (err) {
    console.error('[CONTACT_CENTER] Submit error:', err);
    res.status(500).json({ error: 'Gagal mengirim pesan ke Contact Center PT GENVAR WORLD.' });
  }
});

// ========================
// OFFICIAL APP LINK, RELEASE KIT ZIP & OWNER GITHUB SOURCE ZIP EXPORT
// ========================
const CANONICAL_SHARED_APP_URL =
  'https://ais-pre-jtjf6rgvmwneh3emnpyk43-268625111878.asia-east1.run.app';
const OFFICIAL_WHATSAPP_DISPLAY = '083805786807';
const OFFICIAL_WHATSAPP_E164 = '6283805786807';
const OFFICIAL_CORPORATE_EMAIL = 'genvarpr@gmail.com';

const zipRateBuckets = new Map<string, number[]>();
function rateLimitZipExport(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'ip';
  const now = Date.now();
  const hits = (zipRateBuckets.get(key) || []).filter((t) => now - t < 5 * 60_000);
  if (hits.length >= 6) {
    return res.status(429).json({
      error: 'Terlalu banyak permintaan unduhan ZIP. Silakan tunggu beberapa menit.',
    });
  }
  hits.push(now);
  zipRateBuckets.set(key, hits);
  if (zipRateBuckets.size > 500) {
    for (const [k, arr] of zipRateBuckets.entries()) {
      if (!arr.some((t) => now - t < 5 * 60_000)) zipRateBuckets.delete(k);
    }
  }
  next();
}

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.vite',
  '.next',
  '.aistudio',
  'tmp',
  'coverage',
]);

function isExcludedRelativePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, '/');
  const parts = normalized.split('/').filter(Boolean);
  for (const seg of parts) {
    if (EXCLUDED_DIRS.has(seg)) return true;
  }
  const baseName = parts[parts.length - 1] || '';
  if (baseName === '.DS_Store' || baseName.endsWith('.log')) return true;
  // Strictly block any .env secret files except .env.example
  if (baseName.startsWith('.env') && baseName !== '.env.example') return true;
  if (/\.(pem|key|p12|pfx|keystore|jks)$/i.test(baseName)) return true;
  if (/service[-_]?account.*\.json$/i.test(baseName)) return true;
  return false;
}

function collectSafeProjectFiles(rootRealDir: string, currentDir: string, zip: JSZip): number {
  let count = 0;
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isSymbolicLink()) continue;
    const realPath = fs.realpathSync(fullPath);
    const rel = path.relative(rootRealDir, realPath);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) continue;
    const relPosix = rel.split(path.sep).join('/');
    if (isExcludedRelativePath(relPosix)) continue;

    if (entry.isDirectory()) {
      count += collectSafeProjectFiles(rootRealDir, realPath, zip);
    } else if (entry.isFile()) {
      const stat = fs.statSync(realPath);
      if (stat.size <= 15 * 1024 * 1024) {
        zip.file(relPosix, fs.readFileSync(realPath));
        count += 1;
      }
    }
  }
  return count;
}

function resolveOfficialOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
  const proto = req.protocol || 'https';
  const host = req.get('host');
  if (host) return `${proto}://${host}`;
  return CANONICAL_SHARED_APP_URL;
}

assetAuditRouter.get('/download-info', optionalAuth, (req: AuthRequest, res) => {
  const activeOrigin = resolveOfficialOrigin(req);
  const officialDownloadUrl = `${CANONICAL_SHARED_APP_URL}/download`;
  const activeDownloadUrl = `${activeOrigin}/download`;
  const smtpActive = Boolean(
    (process.env.SMTP_HOST || '').trim() ||
      (process.env.RESEND_API_KEY || '').trim() ||
      (process.env.SENDGRID_API_KEY || '').trim()
  );
  res.json({
    ok: true,
    company: 'PT GENVAR WORLD',
    tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
    officialAppUrl: CANONICAL_SHARED_APP_URL,
    officialDownloadUrl,
    activeOrigin,
    activeDownloadUrl,
    whatsapp: {
      display: OFFICIAL_WHATSAPP_DISPLAY,
      e164: OFFICIAL_WHATSAPP_E164,
      waLink: `https://wa.me/${OFFICIAL_WHATSAPP_E164}`,
    },
    officialEmail: OFFICIAL_CORPORATE_EMAIL,
    smtpConfigured: smtpActive,
    pwaReady: true,
    nativeApkStatus: 'NOT CONFIGURED',
    githubZipAccess: 'owner_admin_only',
  });
});

// Public safe Release Kit ZIP (contains official links, PWA install card, and public brand icons; ZERO source/secrets)
assetAuditRouter.get('/download-release-kit', rateLimitZipExport, async (req: Request, res: Response) => {
  try {
    const rootDir = process.cwd();
    const activeOrigin = resolveOfficialOrigin(req);
    const zip = new JSZip();

    const launcherHtml = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>PT GENVAR WORLD — Link Resmi Download Aplikasi</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#071224;color:#f8fafc;margin:0;padding:32px;display:flex;justify-content:center}
    .card{max-width:640px;width:100%;background:#0B1A33;border:1px solid #1e3a8a;border-radius:18px;padding:28px}
    .tag{color:#34d399;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
    h1{margin:8px 0 12px;font-size:24px}
    p,li{color:#cbd5e1;font-size:14px;line-height:1.6}
    .btn{display:inline-block;margin:8px 8px 8px 0;padding:12px 18px;border-radius:12px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;font-size:14px}
    .btn-wa{background:#059669}
    .btn-mail{background:#0f172a;border:1px solid #334155}
    code{background:#071224;padding:3px 6px;border-radius:6px;color:#34d399}
  </style>
</head>
<body>
  <div class="card">
    <div class="tag">PT GENVAR WORLD · ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.</div>
    <h1>Link Resmi &amp; Panduan Instalasi Aplikasi</h1>
    <p>Website dan Aplikasi (PWA) PT GENVAR WORLD menggunakan satu akun login, satu profil, dan satu database terpadu.</p>
    <p>
      <a class="btn" href="${CANONICAL_SHARED_APP_URL}/download">Buka Halaman Download Resmi</a>
      <a class="btn btn-wa" href="https://wa.me/${OFFICIAL_WHATSAPP_E164}?text=${encodeURIComponent(`Halo PT GENVAR WORLD, ini Link Resmi Download Aplikasi & Website: ${CANONICAL_SHARED_APP_URL}/download`)}">WhatsApp Resmi (${OFFICIAL_WHATSAPP_DISPLAY})</a>
      <a class="btn btn-mail" href="mailto:${OFFICIAL_CORPORATE_EMAIL}?subject=${encodeURIComponent('[PT GENVAR WORLD] Link Resmi Aplikasi')}">Email ${OFFICIAL_CORPORATE_EMAIL}</a>
    </p>
    <h3>Cara Instal di HP &amp; Laptop:</h3>
    <ol>
      <li>Buka <code>${CANONICAL_SHARED_APP_URL}/download</code> (atau <code>${activeOrigin}/download</code>).</li>
      <li>Android Chrome/Edge: ketuk <strong>Pasang Aplikasi Sekarang</strong> atau menu ⋮ &rarr; <strong>Install app</strong>.</li>
      <li>iPhone/iPad Safari: ketuk ikon <strong>Share</strong> &rarr; <strong>Add to Home Screen</strong>.</li>
      <li>Desktop Chrome/Edge: klik ikon <strong>Install</strong> di ujung kanan address bar.</li>
    </ol>
  </div>
</body>
</html>`;

    const readmeTxt = [
      'PT GENVAR WORLD — OFFICIAL RELEASE & DOWNLOAD KIT',
      'Tagline: ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
      '',
      `Official App & Download Link : ${CANONICAL_SHARED_APP_URL}/download`,
      `Active Runtime Link          : ${activeOrigin}/download`,
      `Official WhatsApp            : +${OFFICIAL_WHATSAPP_E164} (${OFFICIAL_WHATSAPP_DISPLAY})`,
      `Official Corporate Email     : ${OFFICIAL_CORPORATE_EMAIL}`,
      '',
      'Cara Pemasangan Cepat:',
      '1. Buka file PT_GENVAR_WORLD_LINK_RESMI.html atau akses URL resmi di atas.',
      '2. Pasang langsung sebagai Aplikasi Mandiri (PWA) untuk Android, iPhone, Tablet, dan Desktop.',
      '3. Untuk mengunduh full GitHub Source Code (.ZIP), Owner dapat login di /login lalu buka /download.',
    ].join('\n');

    zip.file('PT_GENVAR_WORLD_LINK_RESMI.html', launcherHtml);
    zip.file('README_DOWNLOAD_RESMI.txt', readmeTxt);

    for (const iconRel of ['public/icon.svg', 'public/pwa-192x192.png', 'public/pwa-512x512.png']) {
      const absIcon = path.join(rootDir, iconRel);
      if (fs.existsSync(absIcon)) {
        zip.file(`icons/${path.basename(iconRel)}`, fs.readFileSync(absIcon));
      }
    }

    const buffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="pt-genvar-world-official-release-kit.zip"'
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (err) {
    console.error('[DOWNLOAD_RELEASE_KIT] Error:', err);
    res.status(500).json({ error: 'Gagal membuat paket rilis resmi (.ZIP).' });
  }
});

// Owner / Admin ONLY: Export full secret-scrubbed project ZIP ready for GitHub repository upload
assetAuditRouter.get(
  '/download-github-zip',
  rateLimitZipExport,
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const rootRealDir = fs.realpathSync(process.cwd());
      const zip = new JSZip();
      const totalFiles = collectSafeProjectFiles(rootRealDir, rootRealDir, zip);

      const githubGuide = [
        '# PT GENVAR WORLD — Panduan Upload ke GitHub',
        '',
        `Diekspor oleh: ${req.user?.email || OFFICIAL_CORPORATE_EMAIL}`,
        `Tanggal Ekspor: ${new Date().toISOString()}`,
        `Total Berkas Aman: ${totalFiles}`,
        `Link Resmi Ekosistem: ${CANONICAL_SHARED_APP_URL}/download`,
        `WhatsApp Resmi: ${OFFICIAL_WHATSAPP_DISPLAY}`,
        `Email Resmi: ${OFFICIAL_CORPORATE_EMAIL}`,
        '',
        '## Keamanan Secrets (Penting)',
        'Arsip ZIP ini sengaja mengecualikan file .env, kunci privat (.pem/.key), node_modules, dan dist/',
        'agar aman diunggah ke repositori GitHub. Salin `.env.example` ke `.env` (atau isi Secrets hosting)',
        'sebelum menjalankan server.',
        '',
        '## Langkah Push ke GitHub:',
        '```bash',
        'git init',
        'git branch -M main',
        'git add .',
        'git commit -m "PT GENVAR WORLD Ecosystem Release"',
        'git remote add origin https://github.com/USERNAME_ANDA/pt-genvar-world.git',
        'git push -u origin main',
        '```',
      ].join('\n');

      zip.file('GITHUB_SETUP_PT_GENVAR_WORLD.md', githubGuide);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || OFFICIAL_CORPORATE_EMAIL,
        'EXPORT_GITHUB_SOURCE_ZIP',
        'Download & GitHub Release Center',
        `Exported ${totalFiles} sanitized files (${buffer.length} bytes)`
      );

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="pt-genvar-world-github-release.zip"'
      );
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Export-File-Count', String(totalFiles));
      res.send(buffer);
    } catch (err) {
      console.error('[GITHUB_ZIP_EXPORT] Error:', err);
      res.status(500).json({ error: 'Gagal membuat arsip ZIP GitHub.' });
    }
  }
);

