import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { Router, type NextFunction, type Request, type Response } from 'express';
import QRCode from 'qrcode';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  genmartAdminNotificationsAndLogs,
  genmartAffiliateCommissions,
  genmartAffiliateProfiles,
  genmartCartItems,
  genmartCategories,
  genmartChatMessages,
  genmartDisputesAndReports,
  genmartLiveMessages,
  genmartLiveSessions,
  genmartOrderItems,
  genmartOrders,
  genmartPaymentTransactions,
  genmartProducts,
  genmartPromotions,
  genmartReviews,
  genmartRfqWholesale,
  genmartRoleAssignments,
  genmartStores,
  genmartUserAddresses,
  genmartUserEngagement,
  genmartVideoInteractions,
  genmartVideos,
  users,
} from '../db/schema.ts';
import { OWNER_EMAILS, type AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';
import {
  ALLOWED_GENMART_ROLES,
  calculateCourierShippingFeeIdr,
  ensureGenmartBootstrap,
  generateGenmartReportPdfBuffer,
  generateGenmartReportXlsxBuffer,
  isValidGenmartSafeUrl,
  makeGenmartUid,
  recordGenmartAdminEvent,
  resolveUserGenmartRole,
  slugifyGenmart,
} from '../lib/genmart-engine.ts';
import { computeGenmartFeatureStatuses, GENMART_HERO_IMG } from '../lib/genmart-seed.ts';
import { broadcastGenmartEvent } from '../lib/genmart-ws.ts';
import type { GenmartRoleType } from '../types/ecosystem.ts';

export const genmartRouter = Router();

const genmartRateBuckets = new Map<string, number[]>();
function createGenmartLimiter(maxReq: number, windowMs: number) {
  return (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (genmartRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan ke GENMART dalam waktu singkat. Mohon tunggu sebentar.',
      });
    }
    hits.push(now);
    genmartRateBuckets.set(key, hits);
    next();
  };
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function requireGenmartOwner(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  const email = (req.dbUser.email || '').trim().toLowerCase();
  const role = await resolveUserGenmartRole(req.dbUser);
  if (role !== 'owner' || !OWNER_EMAILS.includes(email)) {
    await recordGenmartAdminEvent({
      eventKind: 'system_security',
      severity: 'warning',
      title: 'Percobaan Akses Owner Control Center Ditolak',
      message: `Akun ${email || 'unknown'} mencoba mengakses endpoint GENMART Super Admin tanpa hak Owner.`,
      actorEmail: email,
      targetRef: req.path,
    });
    return res.status(403).json({
      error: 'Forbidden: Hanya Owner PT GENVAR WORLD yang diizinkan mengakses GENMART Super Admin.',
    });
  }
  next();
}

async function requireGenmartModeratorOrOwner(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  const role = await resolveUserGenmartRole(req.dbUser);
  if (!['owner', 'admin', 'moderator'].includes(role)) {
    return res.status(403).json({ error: 'Forbidden: Hak moderator/admin GENMART dibutuhkan.' });
  }
  next();
}

// ==================================================
// 1. BOOTSTRAP & DISCOVERY
// ==================================================
genmartRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGenmartBootstrap();
    const myGenmartRole = await resolveUserGenmartRole(req.dbUser);

    const [categories, stores, rawProducts, rawVideos, rawLives, promotions, rfqs] =
      await Promise.all([
        db
          .select()
          .from(genmartCategories)
          .where(eq(genmartCategories.isActive, true))
          .orderBy(asc(genmartCategories.sortOrder), asc(genmartCategories.id)),
        db
          .select()
          .from(genmartStores)
          .where(eq(genmartStores.isActive, true))
          .orderBy(desc(genmartStores.createdAt)),
        db
          .select()
          .from(genmartProducts)
          .where(
            and(
              eq(genmartProducts.status, 'active'),
              eq(genmartProducts.moderationStatus, 'approved')
            )
          )
          .orderBy(desc(genmartProducts.createdAt)),
        db
          .select()
          .from(genmartVideos)
          .where(eq(genmartVideos.moderationStatus, 'approved'))
          .orderBy(desc(genmartVideos.createdAt)),
        db
          .select()
          .from(genmartLiveSessions)
          .where(eq(genmartLiveSessions.moderationStatus, 'approved'))
          .orderBy(desc(genmartLiveSessions.createdAt)),
        db
          .select()
          .from(genmartPromotions)
          .where(eq(genmartPromotions.isActive, true))
          .orderBy(desc(genmartPromotions.createdAt)),
        db
          .select()
          .from(genmartRfqWholesale)
          .orderBy(desc(genmartRfqWholesale.createdAt))
          .limit(30),
      ]);

    const storeMap = new Map(stores.map((s) => [s.id, s]));
    const productMap = new Map(rawProducts.map((p) => [p.id, p]));

    const products = rawProducts.map((p) => {
      const s = storeMap.get(p.storeId);
      return {
        ...p,
        storeName: s?.name || 'Verified Seller',
        storeTier: s?.storeTier || 'retail',
        storeCity: s?.city || 'Indonesia',
        storeCountry: s?.country || 'Indonesia',
        storeVerified: s?.verificationStatus === 'verified',
      };
    });

    const videos = rawVideos.map((v) => {
      const s = storeMap.get(v.storeId);
      const p = v.productId ? productMap.get(v.productId) : undefined;
      return {
        ...v,
        storeName: s?.name || 'Seller Channel',
        productTitle: p?.title || '',
        productPriceIdr: p ? (p.discountPriceIdr > 0 ? p.discountPriceIdr : p.priceIdr) : 0,
      };
    });

    const liveSessions = rawLives.map((l) => ({
      ...l,
      storeName: storeMap.get(l.storeId)?.name || 'Seller Live',
    }));

    let cart: Array<Record<string, unknown>> = [];
    let addresses: Array<typeof genmartUserAddresses.$inferSelect> = [];
    let orders: Array<Record<string, unknown>> = [];
    let wishlistProductIds: number[] = [];
    let followedStoreIds: number[] = [];
    let recentlyViewedProductIds: number[] = [];
    let searchHistory: string[] = [];
    let affiliateProfile: typeof genmartAffiliateProfiles.$inferSelect | null = null;
    let myDisputes: Array<typeof genmartDisputesAndReports.$inferSelect> = [];
    let myStores: Array<typeof genmartStores.$inferSelect> = [];

    if (req.dbUser) {
      const [
        cartRows,
        addrRows,
        orderRows,
        engagementRows,
        affRows,
        disputeRows,
        ownedStores,
      ] = await Promise.all([
        db
          .select()
          .from(genmartCartItems)
          .where(eq(genmartCartItems.userId, req.dbUser.id))
          .orderBy(desc(genmartCartItems.updatedAt)),
        db
          .select()
          .from(genmartUserAddresses)
          .where(eq(genmartUserAddresses.userId, req.dbUser.id))
          .orderBy(desc(genmartUserAddresses.isDefault), desc(genmartUserAddresses.createdAt)),
        db
          .select()
          .from(genmartOrders)
          .where(eq(genmartOrders.buyerUserId, req.dbUser.id))
          .orderBy(desc(genmartOrders.createdAt)),
        db
          .select()
          .from(genmartUserEngagement)
          .where(eq(genmartUserEngagement.userId, req.dbUser.id))
          .orderBy(desc(genmartUserEngagement.createdAt))
          .limit(60),
        db
          .select()
          .from(genmartAffiliateProfiles)
          .where(eq(genmartAffiliateProfiles.userId, req.dbUser.id))
          .limit(1),
        db
          .select()
          .from(genmartDisputesAndReports)
          .where(eq(genmartDisputesAndReports.reporterUserId, req.dbUser.id))
          .orderBy(desc(genmartDisputesAndReports.createdAt)),
        db
          .select()
          .from(genmartStores)
          .where(eq(genmartStores.ownerUserId, req.dbUser.id))
          .orderBy(desc(genmartStores.createdAt)),
      ]);

      const enrichedProductMap = new Map(products.map((p) => [p.id, p]));
      cart = cartRows.map((c) => ({
        ...c,
        product: enrichedProductMap.get(c.productId),
      }));
      addresses = addrRows;

      const orderIds = orderRows.map((o) => o.id);
      const orderItemsRows =
        orderIds.length > 0
          ? await db.select().from(genmartOrderItems).orderBy(asc(genmartOrderItems.id))
          : [];
      const itemsByOrder = new Map<number, typeof orderItemsRows>();
      for (const item of orderItemsRows) {
        if (!orderIds.includes(item.orderId)) continue;
        const list = itemsByOrder.get(item.orderId) || [];
        list.push(item);
        itemsByOrder.set(item.orderId, list);
      }

      orders = orderRows.map((o) => ({
        ...o,
        storeName: storeMap.get(o.storeId)?.name || 'GENMART Store',
        items: itemsByOrder.get(o.id) || [],
      }));

      wishlistProductIds = Array.from(
        new Set(
          engagementRows
            .filter((e) => e.entryKind === 'wishlist' && e.targetId > 0)
            .map((e) => e.targetId)
        )
      );
      followedStoreIds = Array.from(
        new Set(
          engagementRows
            .filter((e) => e.entryKind === 'follow_store' && e.targetId > 0)
            .map((e) => e.targetId)
        )
      );
      recentlyViewedProductIds = Array.from(
        new Set(
          engagementRows
            .filter((e) => e.entryKind === 'recently_viewed' && e.targetId > 0)
            .map((e) => e.targetId)
        )
      ).slice(0, 12);
      searchHistory = Array.from(
        new Set(
          engagementRows
            .filter((e) => e.entryKind === 'search_history' && e.targetText.trim())
            .map((e) => e.targetText.trim())
        )
      ).slice(0, 10);

      affiliateProfile = affRows[0] || null;
      myDisputes = disputeRows;
      myStores = ownedStores;
    }

    const paymentGatewayConfigured = Boolean(
      process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim() ||
        process.env.GENMART_PAYMENT_WEBHOOK_SECRET?.trim()
    );
    const courierApiConfigured = Boolean(process.env.GENMART_COURIER_API_KEY?.trim());
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const liveRtmpConfigured = Boolean(process.env.GENMART_LIVE_RTMP_INGEST_KEY?.trim());

    res.json({
      categories,
      stores,
      products,
      videos,
      liveSessions,
      promotions,
      rfqs,
      cart,
      addresses,
      orders,
      wishlistProductIds,
      followedStoreIds,
      recentlyViewedProductIds,
      searchHistory,
      affiliateProfile,
      myDisputes,
      myGenmartRole,
      myStores,
      featureStatuses: computeGenmartFeatureStatuses(),
      paymentGatewayConfigured,
      courierApiConfigured,
      aiConfigured,
      liveRtmpConfigured,
    });
  } catch (error) {
    console.error('GENMART bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat data GENMART Marketplace.' });
  }
});

// ==================================================
// 2. SEARCH, QR PRODUCT SCANNER, RECENTLY VIEWED & WISHLIST
// ==================================================
genmartRouter.get('/products', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGenmartBootstrap();
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const segment = String(req.query.segment || '').trim(); // flash_sale | international | local_umkm | wholesale | premium | digital

    const allStores = await db.select().from(genmartStores);
    const storeMap = new Map(allStores.map((s) => [s.id, s]));

    let rows = await db
      .select()
      .from(genmartProducts)
      .where(
        and(
          eq(genmartProducts.status, 'active'),
          eq(genmartProducts.moderationStatus, 'approved')
        )
      )
      .orderBy(desc(genmartProducts.createdAt));

    if (category && category !== 'all') {
      rows = rows.filter((p) => p.categorySlug === category);
    }
    if (q) {
      const ql = q.toLowerCase();
      rows = rows.filter(
        (p) =>
          p.title.toLowerCase().includes(ql) ||
          p.sku.toLowerCase().includes(ql) ||
          p.qrCodeUid.toLowerCase().includes(ql) ||
          p.subcategory.toLowerCase().includes(ql) ||
          (storeMap.get(p.storeId)?.name || '').toLowerCase().includes(ql)
      );
      if (req.dbUser) {
        await db
          .insert(genmartUserEngagement)
          .values({
            userId: req.dbUser.id,
            entryKind: 'search_history',
            targetId: 0,
            targetText: q.slice(0, 80),
          })
          .catch(() => {});
      }
    }

    if (segment === 'flash_sale') rows = rows.filter((p) => p.isFlashSale);
    else if (segment === 'international') rows = rows.filter((p) => p.isInternational);
    else if (segment === 'local_umkm') rows = rows.filter((p) => p.isLocalUmkm);
    else if (segment === 'wholesale') rows = rows.filter((p) => p.wholesaleMinQty > 0);
    else if (segment === 'premium') rows = rows.filter((p) => p.isPremium);
    else if (segment === 'digital') rows = rows.filter((p) => p.isDigital);

    res.json({
      products: rows.map((p) => {
        const s = storeMap.get(p.storeId);
        return {
          ...p,
          storeName: s?.name || 'Verified Seller',
          storeTier: s?.storeTier || 'retail',
          storeCity: s?.city || 'Indonesia',
          storeCountry: s?.country || 'Indonesia',
          storeVerified: s?.verificationStatus === 'verified',
        };
      }),
    });
  } catch (error) {
    console.error('GENMART search products error:', error);
    res.status(500).json({ error: 'Gagal mencari produk GENMART.' });
  }
});

genmartRouter.get('/products/scan/:qrUid', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGenmartBootstrap();
    const code = String(req.params.qrUid || '').trim();
    if (!code) return res.status(400).json({ error: 'Kode QR atau SKU produk wajib diisi.' });

    const [product] = await db
      .select()
      .from(genmartProducts)
      .where(
        or(
          ilike(genmartProducts.qrCodeUid, code),
          ilike(genmartProducts.productUid, code),
          ilike(genmartProducts.sku, code)
        )
      )
      .limit(1);

    if (!product) {
      return res.status(404).json({
        error: `Produk dengan kode QR/SKU "${code}" tidak ditemukan di registri GENMART.`,
      });
    }

    const [store] = await db
      .select()
      .from(genmartStores)
      .where(eq(genmartStores.id, product.storeId))
      .limit(1);

    await db
      .update(genmartProducts)
      .set({ viewCount: product.viewCount + 1 })
      .where(eq(genmartProducts.id, product.id))
      .catch(() => {});

    if (req.dbUser) {
      await db
        .insert(genmartUserEngagement)
        .values({
          userId: req.dbUser.id,
          entryKind: 'recently_viewed',
          targetId: product.id,
          targetText: product.title,
        })
        .catch(() => {});
    }

    res.json({
      product: {
        ...product,
        storeName: store?.name || 'GENMART Store',
        storeVerified: store?.verificationStatus === 'verified',
      },
    });
  } catch (error) {
    console.error('GENMART scan QR error:', error);
    res.status(500).json({ error: 'Gagal memindai produk QR.' });
  }
});

genmartRouter.get('/products/:id/qr', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [product] = await db
      .select()
      .from(genmartProducts)
      .where(eq(genmartProducts.id, id))
      .limit(1);
    if (!product) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    const dataUrl = await QRCode.toDataURL(product.qrCodeUid, { width: 280, margin: 1 });
    res.json({ qrCodeUid: product.qrCodeUid, qrDataUrl: dataUrl });
  } catch (error) {
    console.error('GENMART generate QR error:', error);
    res.status(500).json({ error: 'Gagal membuat QR produk.' });
  }
});

genmartRouter.post('/engagement/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { entryKind, targetId, targetText } = req.body;
    const validKinds = ['wishlist', 'follow_store', 'recently_viewed', 'search_history'];
    if (!validKinds.includes(entryKind)) {
      return res.status(400).json({ error: 'Jenis interaksi tidak valid.' });
    }
    const idNum = Number(targetId) || 0;

    if (entryKind === 'wishlist' || entryKind === 'follow_store') {
      const existing = await db
        .select()
        .from(genmartUserEngagement)
        .where(
          and(
            eq(genmartUserEngagement.userId, req.dbUser.id),
            eq(genmartUserEngagement.entryKind, entryKind),
            eq(genmartUserEngagement.targetId, idNum)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db
          .delete(genmartUserEngagement)
          .where(eq(genmartUserEngagement.id, existing[0].id));
        if (entryKind === 'follow_store' && idNum > 0) {
          await db
            .update(genmartStores)
            .set({ followerCount: sql`GREATEST(0, ${genmartStores.followerCount} - 1)` })
            .where(eq(genmartStores.id, idNum));
        }
        return res.json({ active: false });
      }

      await db.insert(genmartUserEngagement).values({
        userId: req.dbUser.id,
        entryKind,
        targetId: idNum,
        targetText: String(targetText || '').slice(0, 120),
      });
      if (entryKind === 'follow_store' && idNum > 0) {
        await db
          .update(genmartStores)
          .set({ followerCount: sql`${genmartStores.followerCount} + 1` })
          .where(eq(genmartStores.id, idNum));
      }
      return res.json({ active: true });
    }

    await db.insert(genmartUserEngagement).values({
      userId: req.dbUser.id,
      entryKind,
      targetId: idNum,
      targetText: String(targetText || '').slice(0, 120),
    });
    res.json({ active: true });
  } catch (error) {
    console.error('GENMART engagement toggle error:', error);
    res.status(500).json({ error: 'Gagal memperbarui preferensi pengguna.' });
  }
});

// ==================================================
// 3. SELLER CENTER (STORES & PRODUCT CRUD)
// ==================================================
genmartRouter.post('/stores', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { name, tagline, description, logoUrl, bannerUrl, city, country, address, storeTier } =
      req.body;
    if (!name || String(name).trim().length < 3) {
      return res.status(400).json({ error: 'Nama toko minimal 3 karakter.' });
    }
    if (!isValidGenmartSafeUrl(logoUrl || '') || !isValidGenmartSafeUrl(bannerUrl || '')) {
      return res.status(400).json({ error: 'URL logo atau banner tidak aman/valid.' });
    }

    const myRole = await resolveUserGenmartRole(req.dbUser);
    const isOwner = myRole === 'owner';
    const storeSlug = `${slugifyGenmart(String(name))}-${Date.now().toString(36).slice(-4)}`;

    const [created] = await db
      .insert(genmartStores)
      .values({
        storeSlug,
        ownerUserId: req.dbUser.id,
        name: String(name).trim(),
        tagline: String(tagline || '').trim(),
        description: String(description || '').trim(),
        logoUrl: String(logoUrl || GENMART_HERO_IMG).trim(),
        bannerUrl: String(bannerUrl || GENMART_HERO_IMG).trim(),
        city: String(city || 'Jakarta').trim(),
        country: String(country || 'Indonesia').trim(),
        address: String(address || '').trim(),
        storeTier: ['retail', 'official_brand', 'umkm', 'wholesale', 'supplier', 'factory', 'importer', 'exporter'].includes(
          String(storeTier)
        )
          ? String(storeTier)
          : 'retail',
        verificationStatus: isOwner ? 'verified' : 'pending',
        verifiedByEmail: isOwner ? req.dbUser.email || '' : '',
      })
      .returning();

    const alert = await recordGenmartAdminEvent({
      eventKind: 'new_seller',
      severity: 'info',
      title: `Penjual / Toko Baru Terdaftar: ${created.name}`,
      message: `${req.dbUser.email} mendaftarkan toko (${created.storeTier}) di ${created.city}, ${created.country}. Status verifikasi: ${created.verificationStatus}.`,
      actorEmail: req.dbUser.email || '',
      targetRef: created.storeSlug,
    });
    if (alert) broadcastGenmartEvent('owner:alerts', { type: 'owner:alert', alert });

    res.status(201).json({ store: created });
  } catch (error) {
    console.error('GENMART create store error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan toko GENMART.' });
  }
});

genmartRouter.patch('/stores/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const storeId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(genmartStores)
      .where(eq(genmartStores.id, storeId))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Toko tidak ditemukan.' });

    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (existing.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Anda bukan pemilik toko ini.' });
    }

    const { name, tagline, description, logoUrl, bannerUrl, city, country, address, storeTier } =
      req.body;
    if (!isValidGenmartSafeUrl(logoUrl || '') || !isValidGenmartSafeUrl(bannerUrl || '')) {
      return res.status(400).json({ error: 'URL media toko tidak valid.' });
    }

    const [updated] = await db
      .update(genmartStores)
      .set({
        name: name ? String(name).trim() : existing.name,
        tagline: tagline !== undefined ? String(tagline).trim() : existing.tagline,
        description: description !== undefined ? String(description).trim() : existing.description,
        logoUrl: logoUrl ? String(logoUrl).trim() : existing.logoUrl,
        bannerUrl: bannerUrl ? String(bannerUrl).trim() : existing.bannerUrl,
        city: city ? String(city).trim() : existing.city,
        country: country ? String(country).trim() : existing.country,
        address: address !== undefined ? String(address).trim() : existing.address,
        storeTier: storeTier ? String(storeTier) : existing.storeTier,
        updatedAt: new Date(),
      })
      .where(eq(genmartStores.id, storeId))
      .returning();

    res.json({ store: updated });
  } catch (error) {
    console.error('GENMART update store error:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil toko.' });
  }
});

genmartRouter.post('/products', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      storeId,
      categorySlug,
      subcategory,
      title,
      sku,
      priceIdr,
      discountPriceIdr,
      wholesaleMinQty,
      wholesalePriceIdr,
      stock,
      weightGrams,
      variationsJson,
      photosJson,
      videoUrl,
      description,
      shippingOptionsJson,
      isInternational,
      isLocalUmkm,
      isPremium,
      isDigital,
      isFlashSale,
    } = req.body;

    const sId = Number(storeId);
    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, sId)).limit(1);
    if (!store) return res.status(404).json({ error: 'Toko penjual tidak ditemukan.' });

    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Anda tidak berhak menambah produk di toko ini.' });
    }

    const priceNum = Math.round(Number(priceIdr));
    const stockNum = Math.round(Number(stock));
    if (!title || !categorySlug || !Number.isFinite(priceNum) || priceNum <= 0 || stockNum < 0) {
      return res.status(400).json({ error: 'Judul, kategori, harga positif, dan stok valid wajib diisi.' });
    }

    const photoList = Array.isArray(photosJson)
      ? photosJson.map(String).filter((u) => isValidGenmartSafeUrl(u))
      : [GENMART_HERO_IMG];
    if (videoUrl && !isValidGenmartSafeUrl(videoUrl)) {
      return res.status(400).json({ error: 'URL video produk tidak valid.' });
    }

    const productUid = makeGenmartUid('GM-PRD');
    const qrCodeUid = makeGenmartUid('GENMART-QR');
    const slug = `${slugifyGenmart(String(title))}-${Date.now().toString(36).slice(-4)}`;

    const [created] = await db
      .insert(genmartProducts)
      .values({
        productUid,
        storeId: store.id,
        categorySlug: String(categorySlug),
        subcategory: String(subcategory || ''),
        title: String(title).trim(),
        slug,
        sku: String(sku || productUid).trim(),
        qrCodeUid,
        priceIdr: priceNum,
        discountPriceIdr: Math.max(0, Math.round(Number(discountPriceIdr) || 0)),
        wholesaleMinQty: Math.max(0, Math.round(Number(wholesaleMinQty) || 0)),
        wholesalePriceIdr: Math.max(0, Math.round(Number(wholesalePriceIdr) || 0)),
        currency: 'IDR',
        stock: stockNum,
        weightGrams: Math.max(0, Math.round(Number(weightGrams) || 500)),
        variationsJson: Array.isArray(variationsJson) ? variationsJson : [],
        photosJson: photoList.length > 0 ? photoList : [GENMART_HERO_IMG],
        videoUrl: String(videoUrl || '').trim(),
        description: String(description || '').trim(),
        shippingOptionsJson: Array.isArray(shippingOptionsJson) && shippingOptionsJson.length > 0
          ? shippingOptionsJson.map(String)
          : ['Reguler', 'Express', 'Same Day'],
        isInternational: Boolean(isInternational),
        isLocalUmkm: Boolean(isLocalUmkm),
        isPremium: Boolean(isPremium),
        isDigital: Boolean(isDigital),
        isFlashSale: Boolean(isFlashSale),
        status: 'active',
        moderationStatus: store.verificationStatus === 'verified' || myRole === 'owner' ? 'approved' : 'pending',
      })
      .returning();

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('GENMART create product error:', error);
    res.status(500).json({ error: 'Gagal menambahkan produk GENMART.' });
  }
});

genmartRouter.patch('/products/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const [existing] = await db.select().from(genmartProducts).where(eq(genmartProducts.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, existing.storeId)).limit(1);
    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store?.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { title, priceIdr, discountPriceIdr, stock, description, status, isFlashSale } = req.body;
    const [updated] = await db
      .update(genmartProducts)
      .set({
        title: title ? String(title).trim() : existing.title,
        priceIdr: priceIdr !== undefined ? Math.max(100, Math.round(Number(priceIdr))) : existing.priceIdr,
        discountPriceIdr:
          discountPriceIdr !== undefined
            ? Math.max(0, Math.round(Number(discountPriceIdr)))
            : existing.discountPriceIdr,
        stock: stock !== undefined ? Math.max(0, Math.round(Number(stock))) : existing.stock,
        description: description !== undefined ? String(description).trim() : existing.description,
        status: ['active', 'draft', 'inactive'].includes(String(status)) ? String(status) : existing.status,
        isFlashSale: typeof isFlashSale === 'boolean' ? isFlashSale : existing.isFlashSale,
        updatedAt: new Date(),
      })
      .where(eq(genmartProducts.id, id))
      .returning();

    res.json({ product: updated });
  } catch (error) {
    console.error('GENMART update product error:', error);
    res.status(500).json({ error: 'Gagal memperbarui produk.' });
  }
});

genmartRouter.delete('/products/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const [existing] = await db.select().from(genmartProducts).where(eq(genmartProducts.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, existing.storeId)).limit(1);
    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store?.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await db.update(genmartProducts).set({ status: 'inactive' }).where(eq(genmartProducts.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('GENMART delete product error:', error);
    res.status(500).json({ error: 'Gagal menonaktifkan produk.' });
  }
});

// ==================================================
// 4. GENMART VIDEO (SOCIAL COMMERCE)
// ==================================================
genmartRouter.post('/videos', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { storeId, productId, title, videoKind, videoUrl, thumbnailUrl, caption } = req.body;
    const sId = Number(storeId);
    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, sId)).limit(1);
    if (!store) return res.status(404).json({ error: 'Toko tidak ditemukan.' });

    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!title || !isValidGenmartSafeUrl(videoUrl || '') || !isValidGenmartSafeUrl(thumbnailUrl || '')) {
      return res.status(400).json({ error: 'Judul & URL video/thumbnail tidak valid.' });
    }

    const [created] = await db
      .insert(genmartVideos)
      .values({
        videoUid: makeGenmartUid('GM-VID'),
        storeId: store.id,
        productId: productId ? Number(productId) : null,
        creatorUserId: req.dbUser.id,
        title: String(title).trim(),
        videoKind: String(videoKind || 'product'),
        videoUrl: String(videoUrl || '').trim(),
        thumbnailUrl: String(thumbnailUrl || GENMART_HERO_IMG).trim(),
        caption: String(caption || '').trim(),
      })
      .returning();

    res.status(201).json({ video: created });
  } catch (error) {
    console.error('GENMART create video error:', error);
    res.status(500).json({ error: 'Gagal mengunggah video commerce.' });
  }
});

genmartRouter.get('/videos/:id/comments', async (req, res) => {
  try {
    const videoId = Number(req.params.id);
    const rows = await db
      .select()
      .from(genmartVideoInteractions)
      .where(
        and(
          eq(genmartVideoInteractions.videoId, videoId),
          eq(genmartVideoInteractions.interactionKind, 'comment')
        )
      )
      .orderBy(desc(genmartVideoInteractions.createdAt))
      .limit(50);
    res.json({ comments: rows });
  } catch (error) {
    console.error('GENMART fetch video comments error:', error);
    res.status(500).json({ error: 'Gagal memuat komentar video.' });
  }
});

genmartRouter.post('/videos/:id/interact', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const videoId = Number(req.params.id);
    const { interactionKind, commentText } = req.body;
    const [video] = await db.select().from(genmartVideos).where(eq(genmartVideos.id, videoId)).limit(1);
    if (!video) return res.status(404).json({ error: 'Video tidak ditemukan.' });

    if (!['like', 'save', 'comment', 'share'].includes(String(interactionKind))) {
      return res.status(400).json({ error: 'Aksi interaksi tidak valid.' });
    }

    if (interactionKind === 'like' || interactionKind === 'save') {
      const existing = await db
        .select()
        .from(genmartVideoInteractions)
        .where(
          and(
            eq(genmartVideoInteractions.videoId, videoId),
            eq(genmartVideoInteractions.userId, req.dbUser.id),
            eq(genmartVideoInteractions.interactionKind, interactionKind)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db.delete(genmartVideoInteractions).where(eq(genmartVideoInteractions.id, existing[0].id));
        if (interactionKind === 'like') {
          await db
            .update(genmartVideos)
            .set({ likesCount: sql`GREATEST(0, ${genmartVideos.likesCount} - 1)` })
            .where(eq(genmartVideos.id, videoId));
        } else {
          await db
            .update(genmartVideos)
            .set({ savesCount: sql`GREATEST(0, ${genmartVideos.savesCount} - 1)` })
            .where(eq(genmartVideos.id, videoId));
        }
        return res.json({ active: false });
      }
    }

    if (interactionKind === 'comment' && !String(commentText || '').trim()) {
      return res.status(400).json({ error: 'Isi komentar wajib diisi.' });
    }

    await db.insert(genmartVideoInteractions).values({
      videoId,
      userId: req.dbUser.id,
      senderName: req.dbUser.displayName || 'GENMART Member',
      interactionKind: String(interactionKind),
      commentText: String(commentText || '').trim().slice(0, 400),
    });

    if (interactionKind === 'like') {
      await db
        .update(genmartVideos)
        .set({ likesCount: sql`${genmartVideos.likesCount} + 1` })
        .where(eq(genmartVideos.id, videoId));
    } else if (interactionKind === 'save') {
      await db
        .update(genmartVideos)
        .set({ savesCount: sql`${genmartVideos.savesCount} + 1` })
        .where(eq(genmartVideos.id, videoId));
    } else if (interactionKind === 'share') {
      await db
        .update(genmartVideos)
        .set({ sharesCount: sql`${genmartVideos.sharesCount} + 1` })
        .where(eq(genmartVideos.id, videoId));
    } else if (interactionKind === 'comment') {
      await db
        .update(genmartVideos)
        .set({ commentsCount: sql`${genmartVideos.commentsCount} + 1` })
        .where(eq(genmartVideos.id, videoId));
    }

    res.json({ active: true });
  } catch (error) {
    console.error('GENMART video interact error:', error);
    res.status(500).json({ error: 'Gagal menyimpan interaksi video.' });
  }
});

// ==================================================
// 5. LIVE SHOPPING (REAL-TIME WS + MODERATION)
// ==================================================
genmartRouter.post('/live', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      storeId,
      title,
      description,
      streamProvider,
      streamUrl,
      scheduledAt,
      featuredProductIdsJson,
      promoVoucherCode,
      status,
    } = req.body;
    const sId = Number(storeId);
    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, sId)).limit(1);
    if (!store) return res.status(404).json({ error: 'Toko tidak ditemukan.' });

    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!title || (streamUrl && !isValidGenmartSafeUrl(streamUrl))) {
      return res.status(400).json({ error: 'Judul sesi live & URL stream resmi harus valid.' });
    }

    const [created] = await db
      .insert(genmartLiveSessions)
      .values({
        sessionUid: makeGenmartUid('GM-LIVE'),
        storeId: store.id,
        hostUserId: req.dbUser.id,
        title: String(title).trim(),
        description: String(description || '').trim(),
        streamProvider: streamUrl ? String(streamProvider || 'hls_official') : 'unconfigured',
        streamUrl: String(streamUrl || '').trim(),
        thumbnailUrl: store.bannerUrl || GENMART_HERO_IMG,
        status: ['scheduled', 'live', 'ended'].includes(String(status)) ? String(status) : 'scheduled',
        scheduledAt: String(scheduledAt || new Date().toISOString()),
        featuredProductIdsJson: Array.isArray(featuredProductIdsJson)
          ? featuredProductIdsJson.map(Number).filter(Number.isFinite)
          : [],
        promoVoucherCode: String(promoVoucherCode || '').trim().toUpperCase(),
      })
      .returning();

    res.status(201).json({ session: created });
  } catch (error) {
    console.error('GENMART create live session error:', error);
    res.status(500).json({ error: 'Gagal membuat sesi Live Shopping.' });
  }
});

genmartRouter.get('/live/:id/messages', async (req, res) => {
  try {
    const sessionId = Number(req.params.id);
    const rows = await db
      .select()
      .from(genmartLiveMessages)
      .where(
        and(
          eq(genmartLiveMessages.sessionId, sessionId),
          eq(genmartLiveMessages.isModRemoved, false)
        )
      )
      .orderBy(asc(genmartLiveMessages.createdAt))
      .limit(100);
    res.json({ messages: rows });
  } catch (error) {
    console.error('GENMART live messages error:', error);
    res.status(500).json({ error: 'Gagal memuat obrolan live.' });
  }
});

genmartRouter.post('/live/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const sessionId = Number(req.params.id);
    const { messageText } = req.body;
    const text = String(messageText || '').trim().slice(0, 400);
    if (!text) return res.status(400).json({ error: 'Pesan live tidak boleh kosong.' });

    const [created] = await db
      .insert(genmartLiveMessages)
      .values({
        sessionId,
        userId: req.dbUser.id,
        senderName: req.dbUser.displayName || 'Pembeli GENMART',
        messageText: text,
      })
      .returning();

    broadcastGenmartEvent(`live:${sessionId}`, {
      type: 'live:message',
      message: created,
    });
    res.status(201).json({ message: created });
  } catch (error) {
    console.error('GENMART post live message error:', error);
    res.status(500).json({ error: 'Gagal mengirim pesan live.' });
  }
});

genmartRouter.patch('/live/messages/:msgId', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const msgId = Number(req.params.msgId);
    const { isPinned, isModRemoved } = req.body;
    const [msg] = await db
      .select()
      .from(genmartLiveMessages)
      .where(eq(genmartLiveMessages.id, msgId))
      .limit(1);
    if (!msg) return res.status(404).json({ error: 'Pesan tidak ditemukan.' });

    const [session] = await db
      .select()
      .from(genmartLiveSessions)
      .where(eq(genmartLiveSessions.id, msg.sessionId))
      .limit(1);
    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (
      session?.hostUserId !== req.dbUser.id &&
      !['owner', 'admin', 'moderator'].includes(myRole)
    ) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [updated] = await db
      .update(genmartLiveMessages)
      .set({
        isPinned: typeof isPinned === 'boolean' ? isPinned : msg.isPinned,
        isModRemoved: typeof isModRemoved === 'boolean' ? isModRemoved : msg.isModRemoved,
      })
      .where(eq(genmartLiveMessages.id, msgId))
      .returning();

    broadcastGenmartEvent(`live:${msg.sessionId}`, {
      type: 'live:message_updated',
      message: updated,
    });
    res.json({ message: updated });
  } catch (error) {
    console.error('GENMART moderate live message error:', error);
    res.status(500).json({ error: 'Gagal memoderasi pesan live.' });
  }
});

// ==================================================
// 6. CART, ADDRESSES, SHIPPING ESTIMATE & SECURE CHECKOUT
// ==================================================
genmartRouter.post('/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { productId, selectedVariation, qty } = req.body;
    const pId = Number(productId);
    const qtyNum = Math.max(1, Math.min(999, Math.round(Number(qty) || 1)));

    const [product] = await db
      .select()
      .from(genmartProducts)
      .where(eq(genmartProducts.id, pId))
      .limit(1);
    if (!product || product.status !== 'active') {
      return res.status(404).json({ error: 'Produk tidak tersedia.' });
    }
    if (product.stock < qtyNum) {
      return res.status(400).json({ error: `Stok tersisa hanya ${product.stock} unit.` });
    }

    const variation = String(selectedVariation || 'Standard').trim() || 'Standard';
    const existing = await db
      .select()
      .from(genmartCartItems)
      .where(
        and(
          eq(genmartCartItems.userId, req.dbUser.id),
          eq(genmartCartItems.productId, pId),
          eq(genmartCartItems.selectedVariation, variation)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const nextQty = Math.min(product.stock, existing[0].qty + qtyNum);
      const [updated] = await db
        .update(genmartCartItems)
        .set({ qty: nextQty, updatedAt: new Date() })
        .where(eq(genmartCartItems.id, existing[0].id))
        .returning();
      return res.json({ item: updated });
    }

    const [inserted] = await db
      .insert(genmartCartItems)
      .values({
        userId: req.dbUser.id,
        productId: pId,
        selectedVariation: variation,
        qty: qtyNum,
      })
      .returning();
    res.status(201).json({ item: inserted });
  } catch (error) {
    console.error('GENMART add cart error:', error);
    res.status(500).json({ error: 'Gagal menambahkan ke keranjang.' });
  }
});

genmartRouter.patch('/cart/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const qtyNum = Math.round(Number(req.body.qty));

    const [existing] = await db
      .select()
      .from(genmartCartItems)
      .where(and(eq(genmartCartItems.id, id), eq(genmartCartItems.userId, req.dbUser.id)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Item keranjang tidak ditemukan.' });

    if (qtyNum <= 0) {
      await db.delete(genmartCartItems).where(eq(genmartCartItems.id, id));
      return res.json({ deleted: true });
    }

    const [product] = await db
      .select()
      .from(genmartProducts)
      .where(eq(genmartProducts.id, existing.productId))
      .limit(1);
    if (!product || qtyNum > product.stock) {
      return res.status(400).json({ error: `Stok maksimal tersedia: ${product?.stock || 0} unit.` });
    }

    const [updated] = await db
      .update(genmartCartItems)
      .set({ qty: qtyNum, updatedAt: new Date() })
      .where(eq(genmartCartItems.id, id))
      .returning();
    res.json({ item: updated });
  } catch (error) {
    console.error('GENMART update cart error:', error);
    res.status(500).json({ error: 'Gagal memperbarui keranjang.' });
  }
});

genmartRouter.delete('/cart/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(genmartCartItems)
      .where(and(eq(genmartCartItems.id, id), eq(genmartCartItems.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('GENMART delete cart error:', error);
    res.status(500).json({ error: 'Gagal menghapus item keranjang.' });
  }
});

genmartRouter.post('/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { label, recipientName, phone, country, city, fullAddress, postalCode, isDefault } =
      req.body;
    if (!recipientName || !phone || !city || !fullAddress) {
      return res.status(400).json({ error: 'Nama penerima, telepon, kota, dan alamat lengkap wajib diisi.' });
    }
    if (isDefault) {
      await db
        .update(genmartUserAddresses)
        .set({ isDefault: false })
        .where(eq(genmartUserAddresses.userId, req.dbUser.id));
    }
    const [created] = await db
      .insert(genmartUserAddresses)
      .values({
        userId: req.dbUser.id,
        label: String(label || 'Rumah').trim(),
        recipientName: String(recipientName).trim(),
        phone: String(phone).trim(),
        country: String(country || 'Indonesia').trim(),
        city: String(city).trim(),
        fullAddress: String(fullAddress).trim(),
        postalCode: String(postalCode || '').trim(),
        isDefault: Boolean(isDefault),
      })
      .returning();
    res.status(201).json({ address: created });
  } catch (error) {
    console.error('GENMART add address error:', error);
    res.status(500).json({ error: 'Gagal menyimpan alamat pengiriman.' });
  }
});

genmartRouter.post('/checkout', requireAuth, createGenmartLimiter(20, 60000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      addressId,
      addressOverride,
      courierCode,
      courierService,
      promoCode,
      paymentMethod,
      affiliateCode,
      buyerNote,
    } = req.body;

    const cartRows = await db
      .select()
      .from(genmartCartItems)
      .where(eq(genmartCartItems.userId, req.dbUser.id));

    if (cartRows.length === 0) {
      return res.status(400).json({ error: 'Keranjang belanja masih kosong.' });
    }

    let addressSnapshot: Record<string, string> | null = null;
    if (addressId) {
      const [addr] = await db
        .select()
        .from(genmartUserAddresses)
        .where(
          and(
            eq(genmartUserAddresses.id, Number(addressId)),
            eq(genmartUserAddresses.userId, req.dbUser.id)
          )
        )
        .limit(1);
      if (addr) {
        addressSnapshot = {
          label: addr.label,
          recipientName: addr.recipientName,
          phone: addr.phone,
          country: addr.country,
          city: addr.city,
          fullAddress: addr.fullAddress,
          postalCode: addr.postalCode,
        };
      }
    } else if (addressOverride && addressOverride.recipientName && addressOverride.fullAddress) {
      addressSnapshot = {
        label: String(addressOverride.label || 'Utama'),
        recipientName: String(addressOverride.recipientName),
        phone: String(addressOverride.phone || ''),
        country: String(addressOverride.country || 'Indonesia'),
        city: String(addressOverride.city || 'Jakarta'),
        fullAddress: String(addressOverride.fullAddress),
        postalCode: String(addressOverride.postalCode || ''),
      };
    }

    if (!addressSnapshot) {
      return res.status(400).json({ error: 'Alamat pengiriman wajib dipilih atau diisi lengkap.' });
    }

    const allowedMethods = [
      'bank_transfer',
      'virtual_account',
      'qris',
      'ewallet',
      'debit_card',
      'credit_card',
      'international_payment',
    ];
    const cleanMethod = allowedMethods.includes(String(paymentMethod))
      ? String(paymentMethod)
      : 'bank_transfer';

    const hasGateway = Boolean(
      process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim() ||
        process.env.GENMART_PAYMENT_WEBHOOK_SECRET?.trim()
    );
    const gatewayProvider = hasGateway ? 'verified_payment_gateway' : 'manual_owner_reconciliation';

    const result = await db.transaction(async (tx) => {
      let subtotalIdr = 0;
      let totalWeightGrams = 0;
      let isDigitalOnly = true;
      const storeTotals = new Map<number, number>();
      const preparedItems: Array<{
        productId: number;
        storeId: number;
        productTitle: string;
        sku: string;
        selectedVariation: string;
        unitPriceIdr: number;
        qty: number;
        lineTotalIdr: number;
      }> = [];

      for (const c of cartRows) {
        const [prod] = await tx
          .select()
          .from(genmartProducts)
          .where(eq(genmartProducts.id, c.productId))
          .limit(1);

        if (!prod || prod.status !== 'active' || prod.moderationStatus !== 'approved') {
          throw new Error(`Produk #${c.productId} tidak tersedia untuk checkout.`);
        }
        if (prod.stock < c.qty) {
          throw new Error(`Stok "${prod.title}" tidak mencukupi (tersisa ${prod.stock}).`);
        }

        let unitPrice = prod.discountPriceIdr > 0 ? prod.discountPriceIdr : prod.priceIdr;
        if (prod.wholesaleMinQty > 0 && c.qty >= prod.wholesaleMinQty && prod.wholesalePriceIdr > 0) {
          unitPrice = prod.wholesalePriceIdr;
        }
        const lineTotal = unitPrice * c.qty;
        subtotalIdr += lineTotal;
        totalWeightGrams += prod.weightGrams * c.qty;
        if (!prod.isDigital) isDigitalOnly = false;
        storeTotals.set(prod.storeId, (storeTotals.get(prod.storeId) || 0) + lineTotal);

        await tx
          .update(genmartProducts)
          .set({ stock: prod.stock - c.qty, updatedAt: new Date() })
          .where(eq(genmartProducts.id, prod.id));

        preparedItems.push({
          productId: prod.id,
          storeId: prod.storeId,
          productTitle: prod.title,
          sku: prod.sku,
          selectedVariation: c.selectedVariation,
          unitPriceIdr: unitPrice,
          qty: c.qty,
          lineTotalIdr: lineTotal,
        });
      }

      let discountIdr = 0;
      let appliedPromo = '';
      if (promoCode && String(promoCode).trim()) {
        const cleanCode = String(promoCode).trim().toUpperCase();
        const [promo] = await tx
          .select()
          .from(genmartPromotions)
          .where(
            and(
              eq(genmartPromotions.promoCode, cleanCode),
              eq(genmartPromotions.isActive, true)
            )
          )
          .limit(1);
        if (!promo) throw new Error(`Kode promo "${cleanCode}" tidak ditemukan atau nonaktif.`);
        if (promo.usedCount >= promo.usageLimit) throw new Error(`Kuota promo "${cleanCode}" sudah habis.`);
        if (subtotalIdr < promo.minSpendIdr) {
          throw new Error(
            `Minimal belanja Rp ${promo.minSpendIdr.toLocaleString('id-ID')} untuk memakai promo "${cleanCode}".`
          );
        }
        if (promo.discountPct > 0) {
          discountIdr = Math.round((subtotalIdr * promo.discountPct) / 100);
          if (promo.maxDiscountIdr > 0) discountIdr = Math.min(discountIdr, promo.maxDiscountIdr);
        } else if (promo.discountFlatIdr > 0) {
          discountIdr = promo.discountFlatIdr;
        }
        appliedPromo = cleanCode;
        await tx
          .update(genmartPromotions)
          .set({ usedCount: promo.usedCount + 1 })
          .where(eq(genmartPromotions.id, promo.id));
      }

      const shippingFeeIdr = calculateCourierShippingFeeIdr({
        courierCode: String(courierCode || 'jne'),
        courierService: String(courierService || 'Reguler'),
        totalWeightGrams,
        isDigitalOnly,
        country: addressSnapshot.country || 'Indonesia',
      });

      const taxable = Math.max(0, subtotalIdr - discountIdr);
      const taxIdr = Math.round(taxable * 0.11); // PPN 11% transparansi pajak resmi
      const totalIdr = Math.max(0, taxable + shippingFeeIdr + taxIdr);

      let primaryStoreId = preparedItems[0].storeId;
      let topStoreAmt = -1;
      for (const [sId, amt] of storeTotals.entries()) {
        if (amt > topStoreAmt) {
          topStoreAmt = amt;
          primaryStoreId = sId;
        }
      }

      const orderNumber = makeGenmartUid('GM-ORD');
      const trackingNumber = isDigitalOnly ? 'DIGITAL-INSTANT' : '';

      const [order] = await tx
        .insert(genmartOrders)
        .values({
          orderNumber,
          buyerUserId: req.dbUser!.id,
          storeId: primaryStoreId,
          addressSnapshotJson: addressSnapshot,
          courierCode: isDigitalOnly ? 'digital' : String(courierCode || 'jne'),
          courierService: isDigitalOnly
            ? 'Pengiriman Digital Instan'
            : String(courierService || 'Reguler'),
          trackingNumber,
          deliveryStatus: 'awaiting_payment',
          deliveryHistoryJson: [
            {
              time: new Date().toISOString(),
              status: 'Pesanan dibuat — menunggu verifikasi pembayaran resmi',
              location: addressSnapshot.city || 'Indonesia',
            },
          ],
          subtotalIdr,
          discountIdr,
          shippingFeeIdr,
          taxIdr,
          totalIdr,
          promoCode: appliedPromo,
          affiliateCode: String(affiliateCode || '').trim().toUpperCase(),
          paymentMethod: cleanMethod,
          paymentProvider: gatewayProvider,
          paymentStatus: 'pending_payment',
          orderStatus: 'pending',
          buyerNote: String(buyerNote || '').trim().slice(0, 300),
        })
        .returning();

      for (const item of preparedItems) {
        await tx.insert(genmartOrderItems).values({
          orderId: order.id,
          productId: item.productId,
          productTitle: item.productTitle,
          sku: item.sku,
          selectedVariation: item.selectedVariation,
          unitPriceIdr: item.unitPriceIdr,
          qty: item.qty,
          lineTotalIdr: item.lineTotalIdr,
        });
      }

      const [paymentTx] = await tx
        .insert(genmartPaymentTransactions)
        .values({
          referenceCode: makeGenmartUid('GM-PAY'),
          orderId: order.id,
          buyerUserId: req.dbUser!.id,
          amountIdr: totalIdr,
          currency: 'IDR',
          paymentMethod: cleanMethod,
          gatewayProvider,
          verificationStatus: 'pending_gateway',
          safeMetaJson: {
            note: 'Menunggu verifikasi gateway/webhook atau audit manual Owner PT GENVAR WORLD.',
          },
        })
        .returning();

      if (affiliateCode && String(affiliateCode).trim()) {
        const cleanAff = String(affiliateCode).trim().toUpperCase();
        const [aff] = await tx
          .select()
          .from(genmartAffiliateProfiles)
          .where(eq(genmartAffiliateProfiles.referralCode, cleanAff))
          .limit(1);
        if (aff && aff.userId !== req.dbUser!.id) {
          const commissionIdr = Math.round((taxable * aff.commissionRatePct) / 100);
          await tx.insert(genmartAffiliateCommissions).values({
            affiliateUserId: aff.userId,
            orderId: order.id,
            orderNumber: order.orderNumber,
            orderTotalIdr: totalIdr,
            commissionIdr,
            status: 'pending_order_payment',
          });
        }
      }

      await tx.delete(genmartCartItems).where(eq(genmartCartItems.userId, req.dbUser!.id));
      return { order, paymentTx };
    });

    const alert = await recordGenmartAdminEvent({
      eventKind: 'new_order',
      severity: 'info',
      title: `Pesanan Baru ${result.order.orderNumber}`,
      message: `Pembeli ${req.dbUser.email} membuat pesanan senilai Rp ${result.order.totalIdr.toLocaleString(
        'id-ID'
      )} (${result.order.paymentMethod}) — menunggu verifikasi pembayaran.`,
      actorEmail: req.dbUser.email || '',
      targetRef: result.order.orderNumber,
    });
    if (alert) broadcastGenmartEvent('owner:alerts', { type: 'owner:alert', alert });

    res.status(201).json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Checkout gagal diproses.';
    res.status(400).json({ error: msg });
  }
});

// ==================================================
// 7. PAYMENT VERIFICATION & GATEWAY WEBHOOK (ZERO FAKE AUTO-PAID)
// ==================================================
genmartRouter.post('/payments/submit-proof', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { orderId, gatewayTraceId, senderBankOrChannel } = req.body;
    const oId = Number(orderId);
    const trace = String(gatewayTraceId || '').trim();
    if (!trace || trace.length < 4) {
      return res.status(400).json({
        error: 'Nomor referensi transfer / bukti transaksi gateway yang valid wajib diisi.',
      });
    }

    const [order] = await db
      .select()
      .from(genmartOrders)
      .where(and(eq(genmartOrders.id, oId), eq(genmartOrders.buyerUserId, req.dbUser.id)))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    if (order.paymentStatus === 'paid_verified') {
      return res.status(400).json({ error: 'Pesanan ini sudah terverifikasi lunas.' });
    }

    await db
      .update(genmartOrders)
      .set({
        paymentStatus: 'awaiting_gateway_verification',
        updatedAt: new Date(),
      })
      .where(eq(genmartOrders.id, order.id));

    const [updatedTx] = await db
      .update(genmartPaymentTransactions)
      .set({
        verificationStatus: 'awaiting_manual_audit',
        gatewayTraceId: trace.slice(0, 80),
        safeMetaJson: {
          senderChannel: String(senderBankOrChannel || order.paymentMethod).slice(0, 60),
          submittedAt: new Date().toISOString(),
        },
        updatedAt: new Date(),
      })
      .where(eq(genmartPaymentTransactions.orderId, order.id))
      .returning();

    const alert = await recordGenmartAdminEvent({
      eventKind: 'payment_verification',
      severity: 'warning',
      title: `Verifikasi Pembayaran Dibutuhkan: ${order.orderNumber}`,
      message: `Pembeli mengirimkan referensi "${trace}" senilai Rp ${order.totalIdr.toLocaleString(
        'id-ID'
      )}. Menunggu verifikasi gateway/Owner.`,
      actorEmail: req.dbUser.email || '',
      targetRef: order.orderNumber,
    });
    if (alert) broadcastGenmartEvent('owner:alerts', { type: 'owner:alert', alert });

    res.json({
      transaction: updatedTx,
      statusMessage:
        'Bukti referensi diterima. Status saat ini MENUNGGU VERIFIKASI GATEWAY / OWNER — belum otomatis lunas.',
    });
  } catch (error) {
    console.error('GENMART submit proof error:', error);
    res.status(500).json({ error: 'Gagal mengirim referensi pembayaran.' });
  }
});

async function finalizeVerifiedPayment(params: {
  orderId: number;
  verifiedByEmail: string;
  traceId: string;
}) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(genmartOrders)
      .where(eq(genmartOrders.id, params.orderId))
      .limit(1);
    if (!order) throw new Error('Order not found');
    if (order.paymentStatus === 'paid_verified') return order;

    const nextHistory = [
      ...(order.deliveryHistoryJson || []),
      {
        time: new Date().toISOString(),
        status: 'Pembayaran terverifikasi resmi — pesanan sedang dikemas',
        location: 'GENMART Payment Reconciliation',
      },
    ];

    const [updatedOrder] = await tx
      .update(genmartOrders)
      .set({
        paymentStatus: 'paid_verified',
        orderStatus: 'processing',
        deliveryStatus: 'packed',
        deliveryHistoryJson: nextHistory,
        updatedAt: new Date(),
      })
      .where(eq(genmartOrders.id, order.id))
      .returning();

    await tx
      .update(genmartPaymentTransactions)
      .set({
        verificationStatus: 'verified_paid',
        gatewayTraceId: params.traceId || undefined,
        webhookVerifiedAt: new Date(),
        verifiedByEmail: params.verifiedByEmail,
        updatedAt: new Date(),
      })
      .where(eq(genmartPaymentTransactions.orderId, order.id));

    const items = await tx
      .select()
      .from(genmartOrderItems)
      .where(eq(genmartOrderItems.orderId, order.id));
    for (const item of items) {
      await tx
        .update(genmartProducts)
        .set({ soldCount: sql`${genmartProducts.soldCount} + ${item.qty}` })
        .where(eq(genmartProducts.id, item.productId));
    }

    const pendingAff = await tx
      .select()
      .from(genmartAffiliateCommissions)
      .where(
        and(
          eq(genmartAffiliateCommissions.orderId, order.id),
          eq(genmartAffiliateCommissions.status, 'pending_order_payment')
        )
      );
    for (const comm of pendingAff) {
      await tx
        .update(genmartAffiliateCommissions)
        .set({ status: 'approved' })
        .where(eq(genmartAffiliateCommissions.id, comm.id));
      await tx
        .update(genmartAffiliateProfiles)
        .set({
          totalVerifiedSales: sql`${genmartAffiliateProfiles.totalVerifiedSales} + 1`,
          approvedCommissionIdr: sql`${genmartAffiliateProfiles.approvedCommissionIdr} + ${comm.commissionIdr}`,
        })
        .where(eq(genmartAffiliateProfiles.userId, comm.affiliateUserId));
    }

    return updatedOrder;
  });
}

genmartRouter.post('/payments/webhook', async (req, res) => {
  try {
    const secret =
      process.env.GENMART_PAYMENT_WEBHOOK_SECRET?.trim() ||
      process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim();
    if (!secret) {
      return res.status(503).json({
        error: 'INTEGRATION REQUIRED: Secret webhook gateway pembayaran belum dikonfigurasi.',
      });
    }
    const sig = String(req.headers['x-genmart-signature'] || '');
    const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    const { orderNumber, status, traceId } = req.body;
    const [order] = await db
      .select()
      .from(genmartOrders)
      .where(eq(genmartOrders.orderNumber, String(orderNumber || '')))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (status === 'paid' || status === 'settlement') {
      const updated = await finalizeVerifiedPayment({
        orderId: order.id,
        verifiedByEmail: 'gateway-webhook@genvarworld.com',
        traceId: String(traceId || ''),
      });
      return res.json({ ok: true, order: updated });
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('GENMART webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// ==================================================
// 8. DELIVERY & TRACKING
// ==================================================
genmartRouter.get('/delivery/track/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    const [order] = await db
      .select()
      .from(genmartOrders)
      .where(
        or(
          ilike(genmartOrders.trackingNumber, code),
          ilike(genmartOrders.orderNumber, code)
        )
      )
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Nomor resi atau pesanan tidak ditemukan.' });

    res.json({
      tracking: {
        orderNumber: order.orderNumber,
        courierCode: order.courierCode,
        courierService: order.courierService,
        trackingNumber: order.trackingNumber || 'Belum diterbitkan penjual',
        deliveryStatus: order.deliveryStatus,
        paymentStatus: order.paymentStatus,
        destinationCity: order.addressSnapshotJson?.city || 'Indonesia',
        history: order.deliveryHistoryJson,
      },
    });
  } catch (error) {
    console.error('GENMART track error:', error);
    res.status(500).json({ error: 'Gagal melacak resi pengiriman.' });
  }
});

genmartRouter.patch('/orders/:id/shipping', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);
    const { trackingNumber, deliveryStatus, locationNote } = req.body;
    const [order] = await db.select().from(genmartOrders).where(eq(genmartOrders.id, orderId)).limit(1);
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, order.storeId)).limit(1);
    const myRole = await resolveUserGenmartRole(req.dbUser);
    if (store?.ownerUserId !== req.dbUser.id && myRole !== 'owner' && myRole !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (order.paymentStatus !== 'paid_verified') {
      return res.status(400).json({
        error: 'Pengiriman belum dapat dikirim sebelum pembayaran diverifikasi lunas.',
      });
    }

    const nextStatus = ['packed', 'in_transit', 'delivered'].includes(String(deliveryStatus))
      ? String(deliveryStatus)
      : 'in_transit';
    const nextHistory = [
      ...(order.deliveryHistoryJson || []),
      {
        time: new Date().toISOString(),
        status: `Status pengiriman: ${nextStatus}${trackingNumber ? ` (Resi: ${trackingNumber})` : ''}`,
        location: String(locationNote || store?.city || 'Hub Logistik GENMART'),
      },
    ];

    const [updated] = await db
      .update(genmartOrders)
      .set({
        trackingNumber: trackingNumber ? String(trackingNumber).trim() : order.trackingNumber,
        deliveryStatus: nextStatus,
        orderStatus: nextStatus === 'in_transit' ? 'shipped' : order.orderStatus,
        deliveryHistoryJson: nextHistory,
        updatedAt: new Date(),
      })
      .where(eq(genmartOrders.id, orderId))
      .returning();
    res.json({ order: updated });
  } catch (error) {
    console.error('GENMART update shipping error:', error);
    res.status(500).json({ error: 'Gagal memperbarui resi pengiriman.' });
  }
});

genmartRouter.post('/orders/:id/confirm-receipt', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);
    const [order] = await db
      .select()
      .from(genmartOrders)
      .where(and(eq(genmartOrders.id, orderId), eq(genmartOrders.buyerUserId, req.dbUser.id)))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    if (order.paymentStatus !== 'paid_verified') {
      return res.status(400).json({ error: 'Pembayaran belum terverifikasi.' });
    }

    const nextHistory = [
      ...(order.deliveryHistoryJson || []),
      {
        time: new Date().toISOString(),
        status: 'Pesanan diterima & dikonfirmasi oleh pembeli',
        location: order.addressSnapshotJson?.city || 'Alamat Pembeli',
      },
    ];
    const [updated] = await db
      .update(genmartOrders)
      .set({
        deliveryStatus: 'delivered',
        orderStatus: 'completed',
        deliveryHistoryJson: nextHistory,
        updatedAt: new Date(),
      })
      .where(eq(genmartOrders.id, orderId))
      .returning();
    res.json({ order: updated });
  } catch (error) {
    console.error('GENMART confirm receipt error:', error);
    res.status(500).json({ error: 'Gagal mengkonfirmasi penerimaan pesanan.' });
  }
});

// ==================================================
// 9. AFFILIATE PROGRAM
// ==================================================
genmartRouter.post('/affiliate/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const existing = await db
      .select()
      .from(genmartAffiliateProfiles)
      .where(eq(genmartAffiliateProfiles.userId, req.dbUser.id))
      .limit(1);
    if (existing.length > 0) return res.json({ profile: existing[0] });

    const base = slugifyGenmart(req.dbUser.displayName || 'GENMART').toUpperCase().replace(/-/g, '').slice(0, 6);
    const code = `${base || 'GM'}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const [created] = await db
      .insert(genmartAffiliateProfiles)
      .values({
        userId: req.dbUser.id,
        referralCode: code,
        commissionRatePct: 5,
      })
      .returning();
    res.status(201).json({ profile: created });
  } catch (error) {
    console.error('GENMART affiliate register error:', error);
    res.status(500).json({ error: 'Gagal mendaftar program affiliasi GENMART.' });
  }
});

genmartRouter.post('/affiliate/track-click', async (req, res) => {
  try {
    const code = String(req.body.referralCode || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Kode affiliasi wajib diisi.' });
    await db
      .update(genmartAffiliateProfiles)
      .set({ totalClicks: sql`${genmartAffiliateProfiles.totalClicks} + 1` })
      .where(eq(genmartAffiliateProfiles.referralCode, code));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal mencatat klik affiliasi.' });
  }
});

genmartRouter.post('/affiliate/payout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const [aff] = await db
      .select()
      .from(genmartAffiliateProfiles)
      .where(eq(genmartAffiliateProfiles.userId, req.dbUser.id))
      .limit(1);
    if (!aff) return res.status(404).json({ error: 'Profil affiliasi tidak ditemukan.' });
    const available = aff.approvedCommissionIdr - aff.paidOutIdr;
    if (available < 50000) {
      return res.status(400).json({
        error: `Saldo komisi terverifikasi minimal Rp 50.000 untuk pencairan (saat ini: Rp ${available.toLocaleString('id-ID')}).`,
      });
    }

    await recordGenmartAdminEvent({
      eventKind: 'payment_verification',
      severity: 'info',
      title: `Permintaan Pencairan Komisi Affiliasi (${aff.referralCode})`,
      message: `${req.dbUser.email} mengajukan pencairan komisi Rp ${available.toLocaleString('id-ID')}.`,
      actorEmail: req.dbUser.email || '',
      targetRef: aff.referralCode,
    });
    res.json({ ok: true, requestedAmountIdr: available });
  } catch (error) {
    console.error('GENMART affiliate payout error:', error);
    res.status(500).json({ error: 'Gagal mengajukan pencairan komisi.' });
  }
});

// ==================================================
// 10. REVIEWS, BUYER-SELLER CHAT, DISPUTES & B2B RFQ
// ==================================================
genmartRouter.get('/products/:id/reviews', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const rows = await db
      .select()
      .from(genmartReviews)
      .where(
        and(
          eq(genmartReviews.productId, productId),
          eq(genmartReviews.moderationStatus, 'approved')
        )
      )
      .orderBy(desc(genmartReviews.createdAt))
      .limit(50);
    res.json({ reviews: rows });
  } catch (error) {
    console.error('GENMART reviews fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat ulasan produk.' });
  }
});

genmartRouter.post('/products/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const productId = Number(req.params.id);
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body.rating) || 5)));
    const reviewText = String(req.body.reviewText || '').trim().slice(0, 600);

    const [created] = await db
      .insert(genmartReviews)
      .values({
        productId,
        userId: req.dbUser.id,
        reviewerName: req.dbUser.displayName || 'Pembeli Terverifikasi',
        rating,
        reviewText,
      })
      .returning();

    const allRevs = await db
      .select({ rating: genmartReviews.rating })
      .from(genmartReviews)
      .where(eq(genmartReviews.productId, productId));
    const avg =
      allRevs.length > 0
        ? Number((allRevs.reduce((s, r) => s + r.rating, 0) / allRevs.length).toFixed(2))
        : 0;
    await db.update(genmartProducts).set({ ratingAvg: avg }).where(eq(genmartProducts.id, productId));

    res.status(201).json({ review: created, ratingAvg: avg });
  } catch (error) {
    console.error('GENMART review create error:', error);
    res.status(500).json({ error: 'Gagal mengirim ulasan produk.' });
  }
});

genmartRouter.get('/chat/:storeId', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const storeId = Number(req.params.storeId);
    const buyerId = req.query.buyerId ? Number(req.query.buyerId) : req.dbUser.id;
    const roomKey = `store:${storeId}:buyer:${buyerId}`;
    const rows = await db
      .select()
      .from(genmartChatMessages)
      .where(eq(genmartChatMessages.roomKey, roomKey))
      .orderBy(asc(genmartChatMessages.createdAt))
      .limit(100);
    res.json({ roomKey, messages: rows });
  } catch (error) {
    console.error('GENMART chat fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat obrolan penjual.' });
  }
});

genmartRouter.post('/chat/:storeId', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const storeId = Number(req.params.storeId);
    const { messageText, productId, buyerId } = req.body;
    const text = String(messageText || '').trim().slice(0, 600);
    if (!text) return res.status(400).json({ error: 'Isi pesan wajib diisi.' });

    const [store] = await db.select().from(genmartStores).where(eq(genmartStores.id, storeId)).limit(1);
    if (!store) return res.status(404).json({ error: 'Toko tidak ditemukan.' });

    const isStoreOwner = store.ownerUserId === req.dbUser.id;
    const targetBuyerId = isStoreOwner && buyerId ? Number(buyerId) : req.dbUser.id;
    const roomKey = `store:${storeId}:buyer:${targetBuyerId}`;

    const [created] = await db
      .insert(genmartChatMessages)
      .values({
        roomKey,
        storeId,
        buyerUserId: targetBuyerId,
        senderUserId: req.dbUser.id,
        senderName: isStoreOwner ? store.name : req.dbUser.displayName || 'Pembeli',
        senderRole: isStoreOwner ? 'seller' : 'buyer',
        messageText: text,
        productId: productId ? Number(productId) : null,
      })
      .returning();

    broadcastGenmartEvent(`chat:${roomKey}`, { type: 'chat:message', message: created });
    res.status(201).json({ message: created });
  } catch (error) {
    console.error('GENMART chat send error:', error);
    res.status(500).json({ error: 'Gagal mengirim pesan ke penjual.' });
  }
});

genmartRouter.post('/disputes', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { targetKind, targetId, reason, details, requestedResolution } = req.body;
    if (!targetKind || !reason) {
      return res.status(400).json({ error: 'Jenis laporan dan alasan wajib diisi.' });
    }
    const [created] = await db
      .insert(genmartDisputesAndReports)
      .values({
        ticketUid: makeGenmartUid('GM-RPT'),
        reporterUserId: req.dbUser.id,
        targetKind: String(targetKind),
        targetId: Number(targetId) || 0,
        reason: String(reason).trim(),
        details: String(details || '').trim(),
        requestedResolution: String(requestedResolution || 'moderation'),
        status: 'open',
      })
      .returning();

    const alert = await recordGenmartAdminEvent({
      eventKind: 'report_alert',
      severity: 'warning',
      title: `Laporan Keamanan / Komplain Baru (${created.ticketUid})`,
      message: `${req.dbUser.email} melaporkan ${created.targetKind} #${created.targetId}: ${created.reason}`,
      actorEmail: req.dbUser.email || '',
      targetRef: created.ticketUid,
    });
    if (alert) broadcastGenmartEvent('owner:alerts', { type: 'owner:alert', alert });

    res.status(201).json({ dispute: created });
  } catch (error) {
    console.error('GENMART dispute create error:', error);
    res.status(500).json({ error: 'Gagal mengirim laporan / pengajuan komplain.' });
  }
});

genmartRouter.post('/wholesale/rfq', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      storeId,
      companyName,
      productTitle,
      categorySlug,
      quantityNeeded,
      targetUnitPriceIdr,
      destinationCountry,
      notes,
    } = req.body;
    if (!companyName || !productTitle || Number(quantityNeeded) <= 0) {
      return res.status(400).json({ error: 'Nama perusahaan, nama barang, dan jumlah kebutuhan grosir wajib diisi.' });
    }

    const [created] = await db
      .insert(genmartRfqWholesale)
      .values({
        rfqUid: makeGenmartUid('GM-RFQ'),
        buyerUserId: req.dbUser.id,
        storeId: storeId ? Number(storeId) : null,
        companyName: String(companyName).trim(),
        productTitle: String(productTitle).trim(),
        categorySlug: String(categorySlug || 'industrial-business'),
        quantityNeeded: Math.round(Number(quantityNeeded)),
        targetUnitPriceIdr: Math.max(0, Math.round(Number(targetUnitPriceIdr) || 0)),
        destinationCountry: String(destinationCountry || 'Indonesia').trim(),
        notes: String(notes || '').trim(),
        status: 'open',
      })
      .returning();

    res.status(201).json({ rfq: created });
  } catch (error) {
    console.error('GENMART create RFQ error:', error);
    res.status(500).json({ error: 'Gagal mengirim permintaan penawaran grosir (RFQ).' });
  }
});

// ==================================================
// 11. GENMART AI ASSISTANT (GEMINI SERVER-SIDE)
// ==================================================
genmartRouter.post('/ai/ask', requireAuth, createGenmartLimiter(15, 60000), async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GENMART AI belum dikonfigurasi (GEMINI_API_KEY belum tersedia di server).',
      });
    }
    const { mode, prompt } = req.body;
    const textPrompt = String(prompt || '').trim();
    if (!textPrompt) return res.status(400).json({ error: 'Pertanyaan atau instruksi wajib diisi.' });

    const topProducts = await db
      .select({
        title: genmartProducts.title,
        categorySlug: genmartProducts.categorySlug,
        priceIdr: genmartProducts.priceIdr,
        discountPriceIdr: genmartProducts.discountPriceIdr,
        wholesaleMinQty: genmartProducts.wholesaleMinQty,
        wholesalePriceIdr: genmartProducts.wholesalePriceIdr,
        sku: genmartProducts.sku,
      })
      .from(genmartProducts)
      .where(eq(genmartProducts.status, 'active'))
      .limit(20);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: textPrompt,
      config: {
        systemInstruction: `Anda adalah GENMART AI ASSISTANT resmi di dalam PT GENVAR WORLD (Mode: ${String(
          mode || 'buyer_guide'
        )}).
Tugas Anda:
- Membantu pembeli mencari, membandingkan, dan memilih produk yang relevan dari katalog GENMART.
- Membantu penjual menulis judul produk SEO, deskripsi jujur, saran kategori, dan strategi promo tanpa klaim palsu.
- Memberi layanan pelanggan yang ramah, akurat, berbahasa Indonesia profesional (atau sesuai bahasa pengguna).
- Jangan pernah mengarang transaksi, harga palsu, atau menjanjikan pembayaran otomatis di luar prosedur GENMART.

Ringkasan katalog aktif saat ini (JSON):
${JSON.stringify(topProducts)}`,
      },
    });

    res.json({ text: response.text || '' });
  } catch (error) {
    console.error('GENMART AI error:', error);
    res.status(500).json({ error: 'GENMART AI sedang sibuk, silakan coba kembali.' });
  }
});

// ==================================================
// 12. GENMART SUPER ADMIN — OWNER CONTROL CENTER
// ==================================================
genmartRouter.get('/owner/overview', requireAuth, requireGenmartOwner, async (_req: AuthRequest, res) => {
  try {
    await ensureGenmartBootstrap();
    const [
      allUsers,
      stores,
      products,
      orders,
      payments,
      affiliates,
      disputes,
      logs,
      roles,
      categories,
      promotions,
    ] = await Promise.all([
      db.select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role, createdAt: users.createdAt }).from(users),
      db.select().from(genmartStores).orderBy(desc(genmartStores.createdAt)),
      db.select().from(genmartProducts).orderBy(desc(genmartProducts.createdAt)),
      db.select().from(genmartOrders).orderBy(desc(genmartOrders.createdAt)),
      db.select().from(genmartPaymentTransactions).orderBy(desc(genmartPaymentTransactions.createdAt)),
      db.select().from(genmartAffiliateProfiles).orderBy(desc(genmartAffiliateProfiles.createdAt)),
      db.select().from(genmartDisputesAndReports).orderBy(desc(genmartDisputesAndReports.createdAt)),
      db.select().from(genmartAdminNotificationsAndLogs).orderBy(desc(genmartAdminNotificationsAndLogs.createdAt)).limit(60),
      db.select().from(genmartRoleAssignments).orderBy(desc(genmartRoleAssignments.updatedAt)),
      db.select().from(genmartCategories).orderBy(asc(genmartCategories.sortOrder)),
      db.select().from(genmartPromotions).orderBy(desc(genmartPromotions.createdAt)),
    ]);

    const verifiedOrders = orders.filter((o) => o.paymentStatus === 'paid_verified');
    const paidRevenueIdr = verifiedOrders.reduce((sum, o) => sum + o.totalIdr, 0);
    const pendingRevenueIdr = orders
      .filter((o) => o.paymentStatus !== 'paid_verified' && o.orderStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.totalIdr, 0);
    const totalApprovedCommissionsIdr = affiliates.reduce((s, a) => s + a.approvedCommissionIdr, 0);
    const unreadAlertsCount = logs.filter((l) => !l.isReadByOwner).length;

    const categoryBreakdown: Record<string, number> = {};
    for (const p of products) {
      categoryBreakdown[p.categorySlug] = (categoryBreakdown[p.categorySlug] || 0) + 1;
    }

    res.json({
      stats: {
        totalUsers: allUsers.length,
        totalBuyers: allUsers.length,
        totalSellers: new Set(stores.map((s) => s.ownerUserId)).size,
        totalStores: stores.length,
        verifiedStores: stores.filter((s) => s.verificationStatus === 'verified').length,
        totalProducts: products.length,
        totalOrders: orders.length,
        verifiedPaidOrders: verifiedOrders.length,
        pendingOrders: orders.filter((o) => o.orderStatus === 'pending' || o.orderStatus === 'processing').length,
        refundedOrders: orders.filter((o) => o.paymentStatus === 'refunded').length,
        paidRevenueIdr,
        pendingRevenueIdr,
        totalApprovedCommissionsIdr,
        openDisputes: disputes.filter((d) => d.status === 'open' || d.status === 'under_review').length,
        unreadAlertsCount,
      },
      categoryBreakdown,
      users: allUsers,
      stores,
      products,
      orders,
      payments,
      affiliates,
      disputes,
      logs,
      roles,
      categories,
      promotions,
      featureStatuses: computeGenmartFeatureStatuses(),
    });
  } catch (error) {
    console.error('GENMART owner overview error:', error);
    res.status(500).json({ error: 'Gagal memuat Owner Control Center.' });
  }
});

genmartRouter.patch('/owner/stores/:id/verify', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const storeId = Number(req.params.id);
    const { verificationStatus } = req.body;
    if (!['pending', 'verified', 'suspended'].includes(String(verificationStatus))) {
      return res.status(400).json({ error: 'Status verifikasi toko tidak valid.' });
    }
    const [updated] = await db
      .update(genmartStores)
      .set({
        verificationStatus: String(verificationStatus),
        verifiedByEmail: req.dbUser!.email || '',
        updatedAt: new Date(),
      })
      .where(eq(genmartStores.id, storeId))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Toko tidak ditemukan.' });

    await recordGenmartAdminEvent({
      eventKind: 'audit',
      severity: 'info',
      title: `Status Verifikasi Toko Diperbarui (${updated.name})`,
      message: `Owner mengubah status menjadi ${updated.verificationStatus}.`,
      actorEmail: req.dbUser!.email || '',
      targetRef: updated.storeSlug,
    });
    res.json({ store: updated });
  } catch (error) {
    console.error('GENMART owner verify store error:', error);
    res.status(500).json({ error: 'Gagal memperbarui verifikasi toko.' });
  }
});

genmartRouter.patch('/owner/products/:id/moderate', requireAuth, requireGenmartModeratorOrOwner, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const { moderationStatus } = req.body;
    if (!['approved', 'pending', 'flagged', 'removed'].includes(String(moderationStatus))) {
      return res.status(400).json({ error: 'Status moderasi tidak valid.' });
    }
    const [updated] = await db
      .update(genmartProducts)
      .set({ moderationStatus: String(moderationStatus), updatedAt: new Date() })
      .where(eq(genmartProducts.id, productId))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

    await recordGenmartAdminEvent({
      eventKind: 'audit',
      severity: 'info',
      title: `Moderasi Produk #${productId}`,
      message: `${req.dbUser!.email} menetapkan moderationStatus=${updated.moderationStatus}.`,
      actorEmail: req.dbUser!.email || '',
      targetRef: updated.productUid,
    });
    res.json({ product: updated });
  } catch (error) {
    console.error('GENMART moderate product error:', error);
    res.status(500).json({ error: 'Gagal memoderasi produk.' });
  }
});

genmartRouter.post('/owner/payments/:txId/verify', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const txId = Number(req.params.txId);
    const { action, traceId } = req.body; // 'approve' | 'reject' | 'refund'
    const [txRow] = await db
      .select()
      .from(genmartPaymentTransactions)
      .where(eq(genmartPaymentTransactions.id, txId))
      .limit(1);
    if (!txRow) return res.status(404).json({ error: 'Transaksi pembayaran tidak ditemukan.' });

    if (action === 'approve') {
      const order = await finalizeVerifiedPayment({
        orderId: txRow.orderId,
        verifiedByEmail: req.dbUser!.email || OWNER_EMAILS[0],
        traceId: String(traceId || txRow.gatewayTraceId || 'OWNER-AUDIT'),
      });
      await recordGenmartAdminEvent({
        eventKind: 'audit',
        severity: 'info',
        title: `Pembayaran Diverifikasi Manual oleh Owner (${order.orderNumber})`,
        message: `Nominal Rp ${txRow.amountIdr.toLocaleString('id-ID')} disetujui oleh ${req.dbUser!.email}.`,
        actorEmail: req.dbUser!.email || '',
        targetRef: txRow.referenceCode,
      });
      return res.json({ ok: true, order });
    }

    const nextPayStatus = action === 'refund' ? 'refunded' : 'failed';
    const nextTxStatus = action === 'refund' ? 'refunded' : 'rejected';
    await db
      .update(genmartPaymentTransactions)
      .set({
        verificationStatus: nextTxStatus,
        verifiedByEmail: req.dbUser!.email || '',
        updatedAt: new Date(),
      })
      .where(eq(genmartPaymentTransactions.id, txId));
    await db
      .update(genmartOrders)
      .set({
        paymentStatus: nextPayStatus,
        orderStatus: action === 'refund' ? 'disputed' : 'cancelled',
        updatedAt: new Date(),
      })
      .where(eq(genmartOrders.id, txRow.orderId));

    res.json({ ok: true, verificationStatus: nextTxStatus });
  } catch (error) {
    console.error('GENMART owner verify payment error:', error);
    res.status(500).json({ error: 'Gagal memproses verifikasi pembayaran.' });
  }
});

genmartRouter.patch('/owner/disputes/:id/resolve', requireAuth, requireGenmartModeratorOrOwner, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, resolutionNote } = req.body;
    if (!['open', 'under_review', 'resolved', 'rejected'].includes(String(status))) {
      return res.status(400).json({ error: 'Status sengketa tidak valid.' });
    }
    const [updated] = await db
      .update(genmartDisputesAndReports)
      .set({
        status: String(status),
        resolutionNote: String(resolutionNote || '').trim(),
        resolvedByEmail: req.dbUser!.email || '',
        updatedAt: new Date(),
      })
      .where(eq(genmartDisputesAndReports.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    res.json({ dispute: updated });
  } catch (error) {
    console.error('GENMART resolve dispute error:', error);
    res.status(500).json({ error: 'Gagal memperbarui sengketa/laporan.' });
  }
});

genmartRouter.post('/owner/categories', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const { name, iconKey, subcategories } = req.body;
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Nama kategori wajib diisi.' });
    }
    const slug = slugifyGenmart(String(name));
    const subArr = Array.isArray(subcategories)
      ? subcategories.map(String).filter(Boolean)
      : String(subcategories || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const [created] = await db
      .insert(genmartCategories)
      .values({
        slug,
        name: String(name).trim(),
        iconKey: String(iconKey || 'tag'),
        subcategoriesJson: subArr,
        isCore: false,
        isActive: true,
        sortOrder: 99,
        createdByEmail: req.dbUser!.email || '',
      })
      .returning();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('GENMART create category error:', error);
    res.status(500).json({ error: 'Gagal menambahkan kategori baru.' });
  }
});

genmartRouter.post('/owner/promotions', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const {
      promoCode,
      title,
      promoType,
      discountPct,
      discountFlatIdr,
      maxDiscountIdr,
      minSpendIdr,
      usageLimit,
      endsAt,
    } = req.body;
    const cleanCode = String(promoCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || !title) {
      return res.status(400).json({ error: 'Kode promo dan judul wajib diisi.' });
    }
    const [created] = await db
      .insert(genmartPromotions)
      .values({
        promoCode: cleanCode,
        title: String(title).trim(),
        scope: 'platform',
        promoType: String(promoType || 'discount'),
        discountPct: Math.max(0, Math.min(90, Math.round(Number(discountPct) || 0))),
        discountFlatIdr: Math.max(0, Math.round(Number(discountFlatIdr) || 0)),
        maxDiscountIdr: Math.max(0, Math.round(Number(maxDiscountIdr) || 0)),
        minSpendIdr: Math.max(0, Math.round(Number(minSpendIdr) || 0)),
        usageLimit: Math.max(1, Math.round(Number(usageLimit) || 100)),
        startsAt: new Date().toISOString().slice(0, 10),
        endsAt: String(endsAt || '2027-12-31'),
        createdByEmail: req.dbUser!.email || '',
      })
      .returning();
    res.status(201).json({ promotion: created });
  } catch (error) {
    console.error('GENMART create promo error:', error);
    res.status(500).json({ error: 'Gagal membuat kode promo baru.' });
  }
});

genmartRouter.patch('/owner/roles', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const { email, genmartRole } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !ALLOWED_GENMART_ROLES.includes(genmartRole as GenmartRoleType)) {
      return res.status(400).json({ error: 'Email atau role GENMART tidak valid.' });
    }
    if (genmartRole === 'owner' && !OWNER_EMAILS.includes(cleanEmail)) {
      return res.status(400).json({ error: 'Role Owner dikunci eksklusif untuk akun Owner PT GENVAR WORLD.' });
    }
    const [existing] = await db
      .select()
      .from(genmartRoleAssignments)
      .where(sql`lower(${genmartRoleAssignments.email}) = ${cleanEmail}`)
      .limit(1);

    const [saved] = existing
      ? await db
          .update(genmartRoleAssignments)
          .set({
            genmartRole,
            assignedByEmail: req.dbUser!.email || '',
            updatedAt: new Date(),
          })
          .where(eq(genmartRoleAssignments.id, existing.id))
          .returning()
      : await db
          .insert(genmartRoleAssignments)
          .values({
            email: cleanEmail,
            genmartRole,
            assignedByEmail: req.dbUser!.email || '',
          })
          .returning();

    await recordGenmartAdminEvent({
      eventKind: 'system_security',
      severity: 'info',
      title: `Perubahan Hak Akses Role GENMART (${cleanEmail})`,
      message: `Owner menetapkan role "${genmartRole}" untuk ${cleanEmail}.`,
      actorEmail: req.dbUser!.email || '',
      targetRef: cleanEmail,
    });
    res.json({ assignment: saved });
  } catch (error) {
    console.error('GENMART role assign error:', error);
    res.status(500).json({ error: 'Gagal mengubah role pengguna.' });
  }
});

genmartRouter.post('/owner/notifications/read-all', requireAuth, requireGenmartOwner, async (_req: AuthRequest, res) => {
  try {
    await db
      .update(genmartAdminNotificationsAndLogs)
      .set({ isReadByOwner: true })
      .where(eq(genmartAdminNotificationsAndLogs.isReadByOwner, false));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal menandai notifikasi telah dibaca.' });
  }
});

genmartRouter.post('/owner/announcements', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const { title, message, severity } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Judul & pesan pengumuman wajib diisi.' });
    const created = await recordGenmartAdminEvent({
      eventKind: 'announcement',
      severity: ['info', 'warning', 'critical'].includes(String(severity)) ? (severity as 'info' | 'warning' | 'critical') : 'info',
      title: String(title).trim(),
      message: String(message).trim(),
      actorEmail: req.dbUser!.email || '',
      targetRef: 'global_announcement',
    });
    res.status(201).json({ announcement: created });
  } catch {
    res.status(500).json({ error: 'Gagal menerbitkan pengumuman resmi.' });
  }
});

genmartRouter.get('/owner/backup', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const [categories, stores, products, orders, payments, affiliates, disputes, promotions] =
      await Promise.all([
        db.select().from(genmartCategories),
        db.select().from(genmartStores),
        db.select().from(genmartProducts),
        db.select().from(genmartOrders),
        db.select().from(genmartPaymentTransactions),
        db.select().from(genmartAffiliateProfiles),
        db.select().from(genmartDisputesAndReports),
        db.select().from(genmartPromotions),
      ]);

    await recordGenmartAdminEvent({
      eventKind: 'system_security',
      severity: 'info',
      title: 'Backup Database GENMART Diekspor',
      message: `Owner ${req.dbUser!.email} mengunduh snapshot cadangan JSON seluruh tabel GENMART.`,
      actorEmail: req.dbUser!.email || '',
      targetRef: 'backup-json',
    });

    res.setHeader('Content-Disposition', `attachment; filename="genmart-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({
      company: 'PT GENVAR WORLD',
      module: 'GENMART (M83)',
      exportedAt: new Date().toISOString(),
      exportedBy: req.dbUser!.email,
      data: { categories, stores, products, orders, payments, affiliates, disputes, promotions },
    });
  } catch (error) {
    console.error('GENMART backup error:', error);
    res.status(500).json({ error: 'Gagal mengekspor cadangan database.' });
  }
});

genmartRouter.get('/owner/report/pdf', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const periodLabel = String(req.query.period || 'monthly');
    const [allUsers, stores, products, orders, affiliates, disputes] = await Promise.all([
      db.select({ id: users.id }).from(users),
      db.select({ id: genmartStores.id }).from(genmartStores),
      db.select({ id: genmartProducts.id }).from(genmartProducts),
      db.select().from(genmartOrders).orderBy(desc(genmartOrders.createdAt)),
      db.select().from(genmartAffiliateProfiles),
      db.select().from(genmartDisputesAndReports),
    ]);

    const paidRevenueIdr = orders
      .filter((o) => o.paymentStatus === 'paid_verified')
      .reduce((s, o) => s + o.totalIdr, 0);
    const totalCommissionsIdr = affiliates.reduce((s, a) => s + a.approvedCommissionIdr, 0);

    const pdfBuf = await generateGenmartReportPdfBuffer({
      periodLabel,
      generatedByEmail: req.dbUser!.email || OWNER_EMAILS[0],
      summary: {
        totalUsers: allUsers.length,
        totalStores: stores.length,
        totalProducts: products.length,
        totalOrders: orders.length,
        paidRevenueIdr,
        pendingOrders: orders.filter((o) => o.orderStatus === 'pending' || o.orderStatus === 'processing').length,
        totalCommissionsIdr,
        openDisputes: disputes.filter((d) => d.status === 'open' || d.status === 'under_review').length,
      },
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        createdAt: o.createdAt.toISOString(),
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
        totalIdr: o.totalIdr,
      })),
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="genmart-report-${periodLabel}-${new Date().toISOString().slice(0, 10)}.pdf"`);
    res.send(pdfBuf);
  } catch (error) {
    console.error('GENMART PDF report error:', error);
    res.status(500).json({ error: 'Gagal membuat laporan PDF GENMART.' });
  }
});

genmartRouter.get('/owner/report/xlsx', requireAuth, requireGenmartOwner, async (req: AuthRequest, res) => {
  try {
    const periodLabel = String(req.query.period || 'monthly');
    const [allUsers, stores, products, orders, affiliates, disputes] = await Promise.all([
      db.select({ id: users.id }).from(users),
      db.select({ id: genmartStores.id }).from(genmartStores),
      db.select({ id: genmartProducts.id }).from(genmartProducts),
      db.select().from(genmartOrders).orderBy(desc(genmartOrders.createdAt)),
      db.select().from(genmartAffiliateProfiles),
      db.select().from(genmartDisputesAndReports),
    ]);

    const paidRevenueIdr = orders
      .filter((o) => o.paymentStatus === 'paid_verified')
      .reduce((s, o) => s + o.totalIdr, 0);
    const totalCommissionsIdr = affiliates.reduce((s, a) => s + a.approvedCommissionIdr, 0);

    const summaryRows: Array<Array<string | number>> = [
      ['PT GENVAR WORLD — GENMART OFFICIAL REPORT', `Period: ${periodLabel}`],
      ['Generated At', new Date().toISOString()],
      ['Authorized Owner', req.dbUser!.email || OWNER_EMAILS[0]],
      ['Metric', 'Real Database Value'],
      ['Total Ecosystem Users', allUsers.length],
      ['Total Marketplace Stores', stores.length],
      ['Total Active Products', products.length],
      ['Total Real Orders', orders.length],
      ['Verified Paid Revenue (IDR)', paidRevenueIdr],
      ['Pending / Processing Orders', orders.filter((o) => o.orderStatus === 'pending' || o.orderStatus === 'processing').length],
      ['Approved Affiliate Commissions (IDR)', totalCommissionsIdr],
      ['Open Disputes & Reports', disputes.filter((d) => d.status === 'open').length],
    ];

    const orderRows: Array<Array<string | number>> = [
      ['Order Number', 'Created At', 'Payment Method', 'Payment Status', 'Order Status', 'Subtotal IDR', 'Discount IDR', 'Shipping IDR', 'Tax IDR', 'Total IDR'],
      ...orders.map((o) => [
        o.orderNumber,
        o.createdAt.toISOString(),
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
        o.subtotalIdr,
        o.discountIdr,
        o.shippingFeeIdr,
        o.taxIdr,
        o.totalIdr,
      ]),
    ];

    const xlsxBuf = await generateGenmartReportXlsxBuffer({ summaryRows, orderRows });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="genmart-report-${periodLabel}-${new Date().toISOString().slice(0, 10)}.xlsx"`
    );
    res.send(xlsxBuf);
  } catch (error) {
    console.error('GENMART XLSX report error:', error);
    res.status(500).json({ error: 'Gagal membuat laporan Excel (.xlsx) GENMART.' });
  }
});

// Expose public announcements for storefront banner
genmartRouter.get('/announcements', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(genmartAdminNotificationsAndLogs)
      .where(eq(genmartAdminNotificationsAndLogs.eventKind, 'announcement'))
      .orderBy(desc(genmartAdminNotificationsAndLogs.createdAt))
      .limit(5);
    res.json({ announcements: rows });
  } catch {
    res.json({ announcements: [] });
  }
});
