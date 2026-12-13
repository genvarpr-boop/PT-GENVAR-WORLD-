import fs from 'fs';
import path from 'path';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { desc, eq, sql } from 'drizzle-orm';
import { db, getDatabaseTargetInfo } from '../db/index.ts';
import { newsArticles, users } from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import { getConfiguredAuthProviders } from '../lib/auth-portal-engine.ts';
import { hasStrongSessionSecretConfigured } from '../lib/connect-engine.ts';
import { type AuthRequest, optionalAuth, requireAuth, requireOwnerOrAdmin } from '../middleware/auth.ts';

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
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
        hasMapsKey: Boolean(
          (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim()
        ),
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
