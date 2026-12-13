import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import { Pool } from 'pg';
import { eq, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  genmartAdminNotificationsAndLogs,
  genmartCategories,
  genmartLiveSessions,
  genmartProducts,
  genmartPromotions,
  genmartRoleAssignments,
  genmartStores,
  genmartVideos,
  megaModuleConfigs,
  users,
} from '../db/schema.ts';
import { OWNER_EMAILS } from '../middleware/auth.ts';
import type { GenmartRoleType } from '../types/ecosystem.ts';
import {
  GENMART_CATEGORIES_SEED,
  GENMART_HERO_IMG,
  GENMART_INITIAL_PRODUCTS,
  GENMART_INITIAL_PROMOS,
  GENMART_INITIAL_STORES,
  GENMART_INITIAL_VIDEOS,
} from './genmart-seed.ts';

let genmartBootstrapPromise: Promise<void> | null = null;

export const ALLOWED_GENMART_ROLES: GenmartRoleType[] = [
  'owner',
  'admin',
  'moderator',
  'seller',
  'buyer',
];

export function isValidGenmartSafeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data:text\/html|file):/i.test(trimmed)) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyGenmart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function makeGenmartUid(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

export async function resolveUserGenmartRole(dbUser?: {
  id?: number;
  email?: string | null;
  role?: string | null;
} | null): Promise<GenmartRoleType> {
  if (!dbUser) return 'buyer';
  const email = (dbUser.email || '').trim().toLowerCase();
  if (OWNER_EMAILS.includes(email)) return 'owner';
  if (
    dbUser.role === 'super_admin' ||
    dbUser.role === 'direktur' ||
    dbUser.role === 'admin_genvar_world'
  ) {
    return 'admin';
  }

  try {
    if (email) {
      const assignedRows = await db
        .select()
        .from(genmartRoleAssignments)
        .where(sql`lower(${genmartRoleAssignments.email}) = ${email}`)
        .limit(1);
      const assigned = assignedRows[0]?.genmartRole as GenmartRoleType | undefined;
      if (assigned && ALLOWED_GENMART_ROLES.includes(assigned)) {
        if (assigned === 'owner' && !OWNER_EMAILS.includes(email)) {
          return 'admin';
        }
        return assigned;
      }
    }

    if (dbUser.id) {
      const ownedStore = await db
        .select({ id: genmartStores.id })
        .from(genmartStores)
        .where(eq(genmartStores.ownerUserId, dbUser.id))
        .limit(1);
      if (ownedStore.length > 0) return 'seller';
    }
  } catch {
    // Safe fallback
  }
  return 'buyer';
}

export async function recordGenmartAdminEvent(params: {
  eventKind: string;
  severity?: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  actorEmail?: string;
  targetRef?: string;
  metaJson?: Record<string, unknown>;
}) {
  try {
    const [inserted] = await db
      .insert(genmartAdminNotificationsAndLogs)
      .values({
        eventKind: params.eventKind,
        severity: params.severity || 'info',
        title: params.title,
        message: params.message,
        actorEmail: params.actorEmail || '',
        targetRef: params.targetRef || '',
        metaJson: params.metaJson || {},
      })
      .returning();
    return inserted;
  } catch {
    return null;
  }
}

async function runGenmartMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.genmart_products') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // Continue
  }

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261128_026_genmart_global_marketplace.sql'
  );
  if (!fs.existsSync(sqlPath)) return;

  const ddl = fs.readFileSync(sqlPath, 'utf8');
  const adminUser = process.env.SQL_ADMIN_USER;
  const adminPassword = process.env.SQL_ADMIN_PASSWORD;
  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;

  if (adminUser && adminPassword && sqlHost && sqlDbName) {
    const isUnixSocket = sqlHost.trim().startsWith('/');
    const sslEnabled =
      !isUnixSocket &&
      String(process.env.SQL_SSL || 'true').toLowerCase() !== 'false';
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
      return;
    } finally {
      await adminPool.end();
    }
  } else {
    await pool.query(ddl);
  }
}

export async function ensureGenmartBootstrap(): Promise<void> {
  if (genmartBootstrapPromise) return genmartBootstrapPromise;
  genmartBootstrapPromise = (async () => {
    await runGenmartMigrationIfNeeded();

    for (const cat of GENMART_CATEGORIES_SEED) {
      await db
        .insert(genmartCategories)
        .values({
          slug: cat.slug,
          name: cat.name,
          iconKey: cat.iconKey,
          subcategoriesJson: cat.subcategoriesJson,
          isCore: cat.isCore,
          isActive: true,
          sortOrder: cat.sortOrder,
        })
        .onConflictDoNothing();
    }

    const existingStores = await db.select().from(genmartStores).limit(1);
    if (existingStores.length === 0) {
      let [systemOwner] = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${OWNER_EMAILS[0]}`)
        .limit(1);

      if (!systemOwner) {
        [systemOwner] = await db
          .select()
          .from(users)
          .limit(1);
      }

      if (!systemOwner) {
        const [created] = await db
          .insert(users)
          .values({
            uid: 'system-genvar-owner',
            email: OWNER_EMAILS[0],
            displayName: 'PT GENVAR WORLD Official',
            role: 'super_admin',
          })
          .onConflictDoNothing()
          .returning();
        systemOwner = created;
      }

      if (systemOwner) {
        const storeIdBySlug = new Map<string, number>();
        for (const s of GENMART_INITIAL_STORES) {
          const [insertedStore] = await db
            .insert(genmartStores)
            .values({
              storeSlug: s.storeSlug,
              ownerUserId: systemOwner.id,
              name: s.name,
              tagline: s.tagline,
              description: s.description,
              logoUrl: s.logoUrl,
              bannerUrl: s.bannerUrl,
              city: s.city,
              country: s.country,
              address: s.address,
              storeTier: s.storeTier,
              verificationStatus: s.verificationStatus,
              verifiedByEmail: OWNER_EMAILS[0],
              ratingAvg: 0,
              followerCount: 0,
              isActive: true,
            })
            .onConflictDoNothing()
            .returning();
          if (insertedStore) {
            storeIdBySlug.set(s.storeSlug, insertedStore.id);
          }
        }

        const productIdByUid = new Map<string, number>();
        for (const p of GENMART_INITIAL_PRODUCTS) {
          const storeId = storeIdBySlug.get(p.storeSlug);
          if (!storeId) continue;
          const [insertedProd] = await db
            .insert(genmartProducts)
            .values({
              productUid: p.productUid,
              storeId,
              categorySlug: p.categorySlug,
              subcategory: p.subcategory,
              title: p.title,
              slug: p.slug,
              sku: p.sku,
              qrCodeUid: p.qrCodeUid,
              priceIdr: p.priceIdr,
              discountPriceIdr: p.discountPriceIdr,
              wholesaleMinQty: p.wholesaleMinQty,
              wholesalePriceIdr: p.wholesalePriceIdr,
              currency: 'IDR',
              stock: p.stock,
              weightGrams: p.weightGrams,
              variationsJson: p.variationsJson,
              photosJson: p.photosJson,
              description: p.description,
              shippingOptionsJson: p.shippingOptionsJson,
              isInternational: p.isInternational,
              isLocalUmkm: p.isLocalUmkm,
              isPremium: p.isPremium,
              isDigital: p.isDigital,
              isFlashSale: p.isFlashSale,
              flashSaleEndsAt: p.flashSaleEndsAt,
              status: 'active',
              moderationStatus: 'approved',
              ratingAvg: 0,
              soldCount: 0,
              viewCount: 0,
            })
            .onConflictDoNothing()
            .returning();
          if (insertedProd) {
            productIdByUid.set(p.productUid, insertedProd.id);
          }
        }

        for (const v of GENMART_INITIAL_VIDEOS) {
          const storeId = storeIdBySlug.get(v.storeSlug);
          if (!storeId) continue;
          await db
            .insert(genmartVideos)
            .values({
              videoUid: v.videoUid,
              storeId,
              productId: productIdByUid.get(v.productUid) || null,
              creatorUserId: systemOwner.id,
              title: v.title,
              videoKind: v.videoKind,
              videoUrl: v.videoUrl,
              thumbnailUrl: v.thumbnailUrl,
              caption: v.caption,
              likesCount: 0,
              commentsCount: 0,
              sharesCount: 0,
              savesCount: 0,
              viewsCount: 0,
              moderationStatus: 'approved',
            })
            .onConflictDoNothing();
        }

        const flagshipId = storeIdBySlug.get('genvar-official-flagship');
        if (flagshipId) {
          await db
            .insert(genmartLiveSessions)
            .values({
              sessionUid: 'GM-LIVE-MAIN01',
              storeId: flagshipId,
              hostUserId: systemOwner.id,
              title: 'GENMART Official Flagship Live Showcase — Electronics & Smart Commerce',
              description: 'Sesi tanya jawab produk resmi dan klaim voucher LIVE eksklusif. Hubungkan URL stream YouTube/HLS resmi atau aktifkan RTMP server.',
              streamProvider: 'unconfigured',
              streamUrl: '',
              thumbnailUrl: GENMART_HERO_IMG,
              status: 'scheduled',
              scheduledAt: '2026-12-01T19:00:00+07:00',
              featuredProductIdsJson: Array.from(productIdByUid.values()).slice(0, 3),
              promoVoucherCode: 'LIVESHOP15',
              viewerCount: 0,
              moderationStatus: 'approved',
            })
            .onConflictDoNothing();
        }
      }
    }

    for (const promo of GENMART_INITIAL_PROMOS) {
      await db
        .insert(genmartPromotions)
        .values({
          promoCode: promo.promoCode,
          title: promo.title,
          scope: promo.scope,
          promoType: promo.promoType,
          discountPct: promo.discountPct,
          discountFlatIdr: promo.discountFlatIdr,
          maxDiscountIdr: promo.maxDiscountIdr,
          minSpendIdr: promo.minSpendIdr,
          usageLimit: promo.usageLimit,
          usedCount: 0,
          startsAt: promo.startsAt,
          endsAt: promo.endsAt,
          isActive: promo.isActive,
          createdByEmail: OWNER_EMAILS[0],
        })
        .onConflictDoNothing();
    }

    await db
      .insert(megaModuleConfigs)
      .values({
        slug: 'genmart',
        name: 'GENMART — GLOBAL MARKETPLACE WORLD',
        tagline: 'ONE WORLD. ONE MARKET. UNLIMITED POSSIBILITIES.',
        description:
          'Pusat perdagangan digital internasional PT GENVAR WORLD: Marketplace, Live Shopping, Social Commerce Video, Grosir B2B, Affiliasi, Pembayaran Terverifikasi & Owner Control Center.',
        categoryGroup: 'Bisnis, Keuangan & Ekonomi',
        iconKey: 'shopping-bag',
        primaryColor: '#1D4ED8',
        accentColor: '#059669',
        sortOrder: 83,
        isEnabled: true,
        isCorePermanent: true,
      })
      .onConflictDoNothing();
  })().catch((err) => {
    genmartBootstrapPromise = null;
    throw err;
  });
  return genmartBootstrapPromise;
}

export function calculateCourierShippingFeeIdr(params: {
  courierCode: string;
  courierService: string;
  totalWeightGrams: number;
  isDigitalOnly: boolean;
  country: string;
}): number {
  if (params.isDigitalOnly || params.totalWeightGrams <= 0) return 0;
  const kg = Math.max(1, Math.ceil(params.totalWeightGrams / 1000));
  const isIntl = params.country.trim().toLowerCase() !== 'indonesia';
  if (isIntl || params.courierService.toLowerCase().includes('international')) {
    return 185000 + (kg - 1) * 95000;
  }
  const baseByService: Record<string, number> = {
    reguler: 14000,
    express: 28000,
    'same day': 38000,
    instant: 52000,
    'kargo grosir': 45000,
  };
  const key = params.courierService.trim().toLowerCase();
  const base = baseByService[key] ?? 18000;
  const perKg = key === 'kargo grosir' ? 7500 : 10000;
  return base + (kg - 1) * perKg;
}

export async function generateGenmartReportPdfBuffer(params: {
  periodLabel: string;
  generatedByEmail: string;
  summary: {
    totalUsers: number;
    totalStores: number;
    totalProducts: number;
    totalOrders: number;
    paidRevenueIdr: number;
    pendingOrders: number;
    totalCommissionsIdr: number;
    openDisputes: number;
  };
  orders: Array<{
    orderNumber: string;
    createdAt: string;
    paymentStatus: string;
    orderStatus: string;
    totalIdr: number;
  }>;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 46, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(Buffer.from(c)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc
      .fontSize(18)
      .fillColor('#0F172A')
      .text('PT GENVAR WORLD — GENMART GLOBAL MARKETPLACE REPORT', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(
        `Period: ${params.periodLabel} | Generated: ${new Date().toISOString()} | Authorized Owner: ${params.generatedByEmail}`
      );
    doc.moveDown(1);

    doc.fontSize(13).fillColor('#1D4ED8').text('Executive Real-Time Database Summary');
    doc.moveDown(0.4);
    const lines = [
      `Registered Ecosystem Users: ${params.summary.totalUsers}`,
      `Registered Marketplace Stores: ${params.summary.totalStores}`,
      `Active Listed Products: ${params.summary.totalProducts}`,
      `Total Real Orders Recorded: ${params.summary.totalOrders}`,
      `Verified Paid Revenue (IDR): Rp ${params.summary.paidRevenueIdr.toLocaleString('id-ID')}`,
      `Orders Awaiting Verification/Processing: ${params.summary.pendingOrders}`,
      `Verified Affiliate Commissions (IDR): Rp ${params.summary.totalCommissionsIdr.toLocaleString('id-ID')}`,
      `Open Trust & Safety Disputes: ${params.summary.openDisputes}`,
    ];
    doc.fontSize(10).fillColor('#0F172A');
    for (const line of lines) {
      doc.text(`• ${line}`);
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor('#1D4ED8').text('Order Ledger Snapshot (Latest 30)');
    doc.moveDown(0.4);
    if (params.orders.length === 0) {
      doc
        .fontSize(10)
        .fillColor('#64748B')
        .text('No real marketplace orders have been placed yet (0 fake transactions enforced).');
    } else {
      doc.fontSize(9).fillColor('#0F172A');
      for (const o of params.orders.slice(0, 30)) {
        doc.text(
          `${o.orderNumber} | ${o.createdAt.slice(0, 10)} | Payment: ${o.paymentStatus} | Order: ${o.orderStatus} | Rp ${o.totalIdr.toLocaleString('id-ID')}`
        );
      }
    }

    doc.moveDown(1.5);
    doc
      .fontSize(8)
      .fillColor('#64748B')
      .text('Official Audit Report generated directly from PostgreSQL by GENMART Owner Control Center — PT GENVAR WORLD.');
    doc.end();
  });
}

function escapeXml(val: string | number | boolean): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export async function generateGenmartReportXlsxBuffer(params: {
  summaryRows: Array<Array<string | number>>;
  orderRows: Array<Array<string | number>>;
}): Promise<Buffer> {
  const buildSheetXml = (rows: Array<Array<string | number>>) => {
    const rowXml = rows
      .map((row, rIdx) => {
        const cells = row
          .map((cell, cIdx) => {
            const ref = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            if (typeof cell === 'number' && Number.isFinite(cell)) {
              return `<c r="${ref}"><v>${cell}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
          })
          .join('');
        return `<row r="${rIdx + 1}">${cells}</row>`;
      })
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData>${rowXml}</sheetData>
</worksheet>`;
  };

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>
<sheet name="Summary" sheetId="1" r:id="rId1"/>
<sheet name="Orders" sheetId="2" r:id="rId2"/>
</sheets>
</workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
</Relationships>`
  );
  zip.file('xl/worksheets/sheet1.xml', buildSheetXml(params.summaryRows));
  zip.file('xl/worksheets/sheet2.xml', buildSheetXml(params.orderRows));

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
