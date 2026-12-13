import { Router } from 'express';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  beautyCategories,
  beautyEquipment,
  beautyFavorites,
  beautyGallery,
  beautyOrders,
  beautyProducts,
  beautyServices,
  beautySettings,
  beautyTutorials,
  beautyUsers,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  ensureBeautyBootstrap,
  getConfiguredPaymentGateways,
  runBeautyAiConsult,
  validateSafeBeautyUrl,
} from '../lib/beauty-engine.ts';
import type { BeautyDesignItem, BeautyOrderLineItem } from '../types/ecosystem.ts';

export const beautyRouter = Router();

beautyRouter.use(async (_req, _res, next) => {
  try {
    await ensureBeautyBootstrap();
    next();
  } catch (err) {
    next(err);
  }
});

function makeSlug(prefix: string, name: string): string {
  const base = String(name || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return `${prefix}-${base || 'item'}-${Date.now().toString(36)}`;
}

// ========================
// PUBLIC / AUTH BOOTSTRAP
// ========================
beautyRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const [
      settingsRows,
      categories,
      products,
      equipment,
      services,
      tutorials,
      gallery,
    ] = await Promise.all([
      db.select().from(beautySettings).limit(1),
      db
        .select()
        .from(beautyCategories)
        .where(eq(beautyCategories.isActive, true))
        .orderBy(asc(beautyCategories.sortOrder), asc(beautyCategories.id)),
      db
        .select()
        .from(beautyProducts)
        .where(eq(beautyProducts.isActive, true))
        .orderBy(desc(beautyProducts.isFeatured), asc(beautyProducts.id)),
      db
        .select()
        .from(beautyEquipment)
        .where(eq(beautyEquipment.isActive, true))
        .orderBy(asc(beautyEquipment.id)),
      db
        .select()
        .from(beautyServices)
        .where(eq(beautyServices.isActive, true))
        .orderBy(asc(beautyServices.id)),
      db
        .select()
        .from(beautyTutorials)
        .where(eq(beautyTutorials.isPublished, true))
        .orderBy(asc(beautyTutorials.id)),
      db
        .select()
        .from(beautyGallery)
        .where(eq(beautyGallery.isApproved, true))
        .orderBy(desc(beautyGallery.createdAt), asc(beautyGallery.id)),
    ]);

    let userProfile: typeof beautyUsers.$inferSelect | null = null;
    let favorites: Array<typeof beautyFavorites.$inferSelect> = [];
    let orders: Array<typeof beautyOrders.$inferSelect> = [];

    if (req.dbUser) {
      let [existing] = await db
        .select()
        .from(beautyUsers)
        .where(eq(beautyUsers.userId, req.dbUser.id))
        .limit(1);

      if (!existing) {
        const inserted = await db
          .insert(beautyUsers)
          .values({
            userId: req.dbUser.id,
            displayName: req.dbUser.displayName || req.dbUser.email,
            email: req.dbUser.email,
            roleTier: req.dbUser.role || 'member',
          })
          .onConflictDoNothing()
          .returning();
        existing = inserted[0];
        if (!existing) {
          [existing] = await db
            .select()
            .from(beautyUsers)
            .where(eq(beautyUsers.userId, req.dbUser.id))
            .limit(1);
        }
      }

      const [favRows, orderRows] = await Promise.all([
        db
          .select()
          .from(beautyFavorites)
          .where(eq(beautyFavorites.userId, req.dbUser.id))
          .orderBy(desc(beautyFavorites.createdAt)),
        db
          .select()
          .from(beautyOrders)
          .where(eq(beautyOrders.userId, req.dbUser.id))
          .orderBy(desc(beautyOrders.createdAt))
          .limit(30),
      ]);

      userProfile = existing || null;
      favorites = favRows;
      orders = orderRows;
    }

    res.json({
      settings: settingsRows[0] || null,
      categories,
      products,
      equipment,
      services,
      tutorials,
      gallery,
      paymentGateways: getConfiguredPaymentGateways(),
      userState: req.dbUser
        ? {
            profile: userProfile,
            favorites,
            orders,
          }
        : null,
    });
  } catch (err) {
    console.error('Beauty bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat GENVAR BEAUTY STUDIO.' });
  }
});

// ========================
// BEAUTY AI ASSISTANT
// ========================
beautyRouter.post('/ai-consult', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { focus, skinType, hairType, concern, question } = req.body || {};
    const q = String(question || '').trim();
    if (!q || q.length < 3) {
      return res.status(400).json({ error: 'Pertanyaan Beauty AI minimal 3 karakter.' });
    }
    const result = await runBeautyAiConsult({
      focus: String(focus || 'Umum').slice(0, 80),
      skinType: String(skinType || 'Normal').slice(0, 80),
      hairType: String(hairType || 'Normal').slice(0, 80),
      concern: String(concern || '').slice(0, 240),
      question: q.slice(0, 1200),
    });
    res.json(result);
  } catch (err: unknown) {
    const status =
      typeof err === 'object' && err && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode) || 500
        : 500;
    const msg = err instanceof Error ? err.message : 'Beauty AI Assistant gagal merespons.';
    res.status(status).json({ error: msg });
  }
});

// ========================
// FAVORITES & USER PROFILE
// ========================
beautyRouter.post('/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const itemType = String(req.body?.itemType || '');
    const itemId = Number(req.body?.itemId);
    if (!['product', 'equipment', 'service', 'tutorial'].includes(itemType) || !Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Item favorit tidak valid.' });
    }

    const existing = await db
      .select()
      .from(beautyFavorites)
      .where(
        sql`${beautyFavorites.userId} = ${req.dbUser.id} AND ${beautyFavorites.itemType} = ${itemType} AND ${beautyFavorites.itemId} = ${itemId}`
      )
      .limit(1);

    if (existing[0]) {
      await db.delete(beautyFavorites).where(eq(beautyFavorites.id, existing[0].id));
      return res.json({ favorited: false, itemType, itemId });
    }

    await db.insert(beautyFavorites).values({
      userId: req.dbUser.id,
      itemType,
      itemId,
    });
    res.json({ favorited: true, itemType, itemId });
  } catch (err) {
    console.error('Toggle favorite error:', err);
    res.status(500).json({ error: 'Gagal memperbarui favorit.' });
  }
});

beautyRouter.put('/user-profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const skinType = String(req.body?.skinType || 'Normal / Kombinasi').slice(0, 80);
    const hairType = String(req.body?.hairType || 'Normal').slice(0, 80);
    const beautyGoals = String(req.body?.beautyGoals || 'Brightening & Barrier Care').slice(0, 200);

    await db
      .insert(beautyUsers)
      .values({
        userId: req.dbUser.id,
        displayName: req.dbUser.displayName || req.dbUser.email,
        email: req.dbUser.email,
        skinType,
        hairType,
        beautyGoals,
        roleTier: req.dbUser.role || 'member',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: beautyUsers.userId,
        set: {
          skinType,
          hairType,
          beautyGoals,
          updatedAt: new Date(),
        },
      });

    const [updated] = await db
      .select()
      .from(beautyUsers)
      .where(eq(beautyUsers.userId, req.dbUser.id))
      .limit(1);
    res.json({ profile: updated });
  } catch (err) {
    console.error('Update beauty user profile error:', err);
    res.status(500).json({ error: 'Gagal menyimpan profil kecantikan.' });
  }
});

// ========================
// ORDERS & SALON BOOKINGS
// ========================
beautyRouter.get('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(beautyOrders)
      .where(eq(beautyOrders.userId, req.dbUser.id))
      .orderBy(desc(beautyOrders.createdAt))
      .limit(50);
    res.json({ orders: rows });
  } catch (err) {
    console.error('Fetch beauty orders error:', err);
    res.status(500).json({ error: 'Gagal memuat riwayat pesanan.' });
  }
});

beautyRouter.post('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const customerName = String(req.body?.customerName || req.dbUser.displayName || '').trim();
    const customerPhone = String(req.body?.customerPhone || '').trim();
    const shippingAddress = String(req.body?.shippingAddress || '').trim();
    const paymentMethod = String(req.body?.paymentMethod || 'cod').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 500);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || !customerPhone) {
      return res.status(400).json({ error: 'Nama lengkap dan nomor telepon/WhatsApp wajib diisi.' });
    }
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Keranjang atau layanan reservasi masih kosong.' });
    }

    const gateways = getConfiguredPaymentGateways();
    let paymentStatus = 'cod_pending';
    let gatewayProvider = 'manual_cod';
    if (paymentMethod === 'bank_transfer_manual') {
      paymentStatus = 'pending_manual_verification';
      gatewayProvider = 'manual_transfer';
    } else if (paymentMethod === 'qris_va_online') {
      paymentStatus = gateways.onlineGatewayConfigured
        ? 'pending_gateway'
        : 'awaiting_gateway_config';
      gatewayProvider = gateways.configuredProviders[0] || 'unconfigured_gateway';
    }

    const userId = req.dbUser.id;
    const customerEmail = req.dbUser.email || '';

    const createdOrder = await db.transaction(async (tx) => {
      const verifiedLines: BeautyOrderLineItem[] = [];
      let totalAmountIdr = 0;
      let hasShop = false;
      let hasService = false;

      for (const line of rawItems) {
        const itemType = String(line?.itemType || '');
        const itemId = Number(line?.itemId);
        const qty = Math.max(1, Math.min(20, Math.floor(Number(line?.quantity) || 1)));
        if (!Number.isInteger(itemId) || itemId <= 0) {
          throw new Error('ID item pesanan tidak valid.');
        }

        if (itemType === 'product') {
          hasShop = true;
          const [prod] = await tx
            .select()
            .from(beautyProducts)
            .where(eq(beautyProducts.id, itemId))
            .limit(1);
          if (!prod || !prod.isActive) {
            throw new Error(`Produk #${itemId} tidak tersedia.`);
          }
          if (prod.stock < qty) {
            throw new Error(`Stok "${prod.name}" hanya tersisa ${prod.stock}.`);
          }
          await tx
            .update(beautyProducts)
            .set({ stock: prod.stock - qty })
            .where(eq(beautyProducts.id, prod.id));

          verifiedLines.push({
            itemType: 'product',
            itemId: prod.id,
            name: prod.name,
            unitPriceIdr: prod.priceIdr,
            quantity: qty,
          });
          totalAmountIdr += prod.priceIdr * qty;
        } else if (itemType === 'equipment') {
          hasShop = true;
          const [eqRow] = await tx
            .select()
            .from(beautyEquipment)
            .where(eq(beautyEquipment.id, itemId))
            .limit(1);
          if (!eqRow || !eqRow.isActive) {
            throw new Error(`Alat kecantikan #${itemId} tidak tersedia.`);
          }
          if (eqRow.stock < qty) {
            throw new Error(`Stok "${eqRow.name}" hanya tersisa ${eqRow.stock}.`);
          }
          await tx
            .update(beautyEquipment)
            .set({ stock: eqRow.stock - qty })
            .where(eq(beautyEquipment.id, eqRow.id));

          verifiedLines.push({
            itemType: 'equipment',
            itemId: eqRow.id,
            name: eqRow.name,
            unitPriceIdr: eqRow.priceIdr,
            quantity: qty,
          });
          totalAmountIdr += eqRow.priceIdr * qty;
        } else if (itemType === 'service') {
          hasService = true;
          const [srv] = await tx
            .select()
            .from(beautyServices)
            .where(eq(beautyServices.id, itemId))
            .limit(1);
          if (!srv || !srv.isActive) {
            throw new Error(`Layanan salon #${itemId} tidak tersedia.`);
          }
          const bookingDate = String(line?.bookingDate || '').trim();
          const bookingSlot = String(line?.bookingSlot || '').trim();
          if (!bookingDate || !bookingSlot) {
            throw new Error(`Tanggal dan jam reservasi wajib dipilih untuk "${srv.title}".`);
          }
          verifiedLines.push({
            itemType: 'service',
            itemId: srv.id,
            name: `${srv.title} (${srv.specialistName})`,
            unitPriceIdr: srv.priceIdr,
            quantity: qty,
            bookingDate,
            bookingSlot,
          });
          totalAmountIdr += srv.priceIdr * qty;
        } else {
          throw new Error('Jenis item pesanan tidak dikenal.');
        }
      }

      if (hasShop && !shippingAddress) {
        throw new Error('Alamat pengiriman wajib diisi untuk pembelian produk atau alat.');
      }

      const orderType = hasShop && hasService ? 'mixed' : hasService ? 'salon_booking' : 'shop';
      const orderCode = `GBS-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

      const [inserted] = await tx
        .insert(beautyOrders)
        .values({
          orderCode,
          userId,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: shippingAddress || 'Kunjungan Studio Salon PT GENVAR WORLD',
          orderType,
          itemsJson: verifiedLines,
          totalAmountIdr,
          paymentMethod,
          paymentStatus,
          fulfillmentStatus: 'confirmed',
          gatewayProvider,
          notes,
        })
        .returning();

      await tx
        .insert(beautyUsers)
        .values({
          userId,
          displayName: customerName,
          email: customerEmail,
          totalOrders: 1,
        })
        .onConflictDoUpdate({
          target: beautyUsers.userId,
          set: {
            totalOrders: sql`${beautyUsers.totalOrders} + 1`,
            updatedAt: new Date(),
          },
        });

      return inserted;
    });

    await logActivity(
      req.user!.uid,
      customerEmail,
      'BEAUTY_CREATE_ORDER',
      'GENVAR BEAUTY STUDIO',
      `Order ${createdOrder.orderCode} · IDR ${createdOrder.totalAmountIdr} (${createdOrder.paymentStatus})`
    );

    res.status(201).json({ order: createdOrder, paymentGateways: gateways });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal membuat pesanan.';
    const isClientErr =
      msg.includes('Stok') ||
      msg.includes('wajib') ||
      msg.includes('tidak') ||
      msg.includes('kosong');
    res.status(isClientErr ? 400 : 500).json({ error: msg });
  }
});

// ========================
// USER GALLERY UPLOAD & BEAUTY DESIGNER SAVE
// ========================
beautyRouter.post('/gallery', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const title = String(req.body?.title || '').trim();
    const categorySlug = String(req.body?.categorySlug || 'foto-kecantikan').trim();
    const mediaKind = req.body?.mediaKind === 'video' ? 'video' : 'photo';
    const description = String(req.body?.description || '').trim().slice(0, 500);
    const mediaUrl = validateSafeBeautyUrl(String(req.body?.mediaUrl || ''), {
      allowDataMedia: true,
    });

    if (!title || !mediaUrl) {
      return res.status(400).json({ error: 'Judul dan file/URL foto atau video wajib diisi.' });
    }

    const [created] = await db
      .insert(beautyGallery)
      .values({
        slug: makeSlug('gal', title),
        categorySlug,
        mediaKind,
        title,
        description,
        mediaUrl,
        thumbnailUrl: mediaUrl,
        uploadedByUserId: req.dbUser.id,
        uploadedByName: req.dbUser.displayName || req.dbUser.email || 'Member',
        isApproved: true,
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengunggah ke galeri.';
    res.status(400).json({ error: msg });
  }
});

beautyRouter.delete('/gallery/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID galeri tidak valid.' });
    }
    const [item] = await db.select().from(beautyGallery).where(eq(beautyGallery.id, id)).limit(1);
    if (!item) return res.status(404).json({ error: 'Item galeri tidak ditemukan.' });

    const isPrivileged =
      req.dbUser.role === 'owner' ||
      req.dbUser.role === 'super_admin' ||
      req.dbUser.role === 'admin_gjtv';

    if (item.uploadedByUserId !== req.dbUser.id && !isPrivileged) {
      return res.status(403).json({ error: 'Anda hanya dapat menghapus unggahan milik sendiri.' });
    }

    await db.delete(beautyGallery).where(eq(beautyGallery.id, id));
    res.json({ deletedId: id });
  } catch (err) {
    console.error('Delete gallery error:', err);
    res.status(500).json({ error: 'Gagal menghapus item galeri.' });
  }
});

beautyRouter.post('/designs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const raw = req.body?.design as Partial<BeautyDesignItem> | undefined;
    if (!raw || !raw.title || !raw.headline) {
      return res.status(400).json({ error: 'Judul desain dan teks utama wajib diisi.' });
    }

    const design: BeautyDesignItem = {
      id: String(raw.id || `design-${Date.now().toString(36)}`).slice(0, 64),
      title: String(raw.title).trim().slice(0, 100),
      templateType: (['poster', 'catalog', 'banner', 'logo'].includes(String(raw.templateType))
        ? raw.templateType
        : 'poster') as BeautyDesignItem['templateType'],
      headline: String(raw.headline).trim().slice(0, 140),
      subheadline: String(raw.subheadline || '').trim().slice(0, 220),
      primaryColor: String(raw.primaryColor || '#1D4ED8').slice(0, 24),
      accentColor: String(raw.accentColor || '#F472B6').slice(0, 24),
      bgColor: String(raw.bgColor || '#F8FAFC').slice(0, 24),
      photoUrl: validateSafeBeautyUrl(String(raw.photoUrl || ''), { allowDataMedia: true }),
      iconKey: String(raw.iconKey || 'sparkles').slice(0, 40),
      fontStyle: (['serif', 'display', 'sans'].includes(String(raw.fontStyle))
        ? raw.fontStyle
        : 'serif') as BeautyDesignItem['fontStyle'],
      animationStyle: (['editorial', 'aurora', '3d-float', 'minimal'].includes(
        String(raw.animationStyle)
      )
        ? raw.animationStyle
        : 'editorial') as BeautyDesignItem['animationStyle'],
      updatedAt: new Date().toISOString(),
    };

    const [profile] = await db
      .select()
      .from(beautyUsers)
      .where(eq(beautyUsers.userId, req.dbUser.id))
      .limit(1);

    const existingList = profile?.designerProjectsJson || [];
    const nextList = [design, ...existingList.filter((d) => d.id !== design.id)].slice(0, 20);

    await db
      .insert(beautyUsers)
      .values({
        userId: req.dbUser.id,
        displayName: req.dbUser.displayName || req.dbUser.email,
        email: req.dbUser.email,
        designerProjectsJson: nextList,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: beautyUsers.userId,
        set: {
          designerProjectsJson: nextList,
          updatedAt: new Date(),
        },
      });

    // If admin also requested saving to studio global showcase
    const isAdmin =
      req.dbUser.role === 'owner' ||
      req.dbUser.role === 'super_admin' ||
      req.dbUser.role === 'admin_gjtv';

    if (isAdmin && req.body?.publishToStudio) {
      const [settings] = await db.select().from(beautySettings).limit(1);
      if (settings) {
        const nextStudio = [
          design,
          ...(settings.savedDesignsJson || []).filter((d) => d.id !== design.id),
        ].slice(0, 20);
        await db
          .update(beautySettings)
          .set({ savedDesignsJson: nextStudio, updatedAt: new Date() })
          .where(eq(beautySettings.id, settings.id));
      }
    }

    res.status(201).json({ design, savedDesigns: nextList });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menyimpan desain.';
    res.status(400).json({ error: msg });
  }
});

// ========================
// ADMIN CONTROL CENTER (SUPER ADMIN PT GENVAR WORLD)
// ========================
beautyRouter.get(
  '/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const [
        settings,
        categories,
        products,
        equipment,
        services,
        tutorials,
        gallery,
        orders,
        usersList,
      ] = await Promise.all([
        db.select().from(beautySettings).limit(1),
        db.select().from(beautyCategories).orderBy(asc(beautyCategories.sortOrder)),
        db.select().from(beautyProducts).orderBy(asc(beautyProducts.id)),
        db.select().from(beautyEquipment).orderBy(asc(beautyEquipment.id)),
        db.select().from(beautyServices).orderBy(asc(beautyServices.id)),
        db.select().from(beautyTutorials).orderBy(asc(beautyTutorials.id)),
        db.select().from(beautyGallery).orderBy(desc(beautyGallery.createdAt)),
        db.select().from(beautyOrders).orderBy(desc(beautyOrders.createdAt)).limit(100),
        db.select().from(beautyUsers).orderBy(desc(beautyUsers.updatedAt)).limit(100),
      ]);

      res.json({
        settings: settings[0] || null,
        categories,
        products,
        equipment,
        services,
        tutorials,
        gallery,
        orders,
        users: usersList,
        paymentGateways: getConfiguredPaymentGateways(),
      });
    } catch (err) {
      console.error('Beauty admin overview error:', err);
      res.status(500).json({ error: 'Gagal memuat Admin Control Center.' });
    }
  }
);

beautyRouter.get(
  '/admin/backup',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      const [
        settings,
        categories,
        products,
        equipment,
        services,
        tutorials,
        gallery,
        orders,
        usersList,
        favorites,
      ] = await Promise.all([
        db.select().from(beautySettings),
        db.select().from(beautyCategories),
        db.select().from(beautyProducts),
        db.select().from(beautyEquipment),
        db.select().from(beautyServices),
        db.select().from(beautyTutorials),
        db.select().from(beautyGallery),
        db.select().from(beautyOrders),
        db.select().from(beautyUsers),
        db.select().from(beautyFavorites),
      ]);

      res.json({
        exportedAt: new Date().toISOString(),
        moduleKey: 'genvar_beauty',
        company: 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
        data: {
          beauty_settings: settings,
          beauty_categories: categories,
          beauty_products: products,
          beauty_equipment: equipment,
          beauty_services: services,
          beauty_tutorials: tutorials,
          beauty_gallery: gallery,
          beauty_orders: orders,
          beauty_users: usersList,
          beauty_favorites: favorites,
        },
      });
    } catch (err) {
      console.error('Beauty backup error:', err);
      res.status(500).json({ error: 'Gagal mengekspor cadangan database.' });
    }
  }
);

beautyRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const body = req.body || {};
      const [current] = await db.select().from(beautySettings).limit(1);
      if (!current) return res.status(404).json({ error: 'Settings belum diinisialisasi.' });

      const heroImageUrl =
        body.heroImageUrl !== undefined
          ? validateSafeBeautyUrl(String(body.heroImageUrl), { allowDataMedia: true })
          : current.heroImageUrl;
      const secondaryHeroImageUrl =
        body.secondaryHeroImageUrl !== undefined
          ? validateSafeBeautyUrl(String(body.secondaryHeroImageUrl), { allowDataMedia: true })
          : current.secondaryHeroImageUrl;
      const logoUrl =
        body.logoUrl !== undefined
          ? validateSafeBeautyUrl(String(body.logoUrl), { allowDataMedia: true })
          : current.logoUrl;

      const [updated] = await db
        .update(beautySettings)
        .set({
          // Permanent lock protection: moduleKey and isPermanentCore cannot be removed
          moduleKey: 'genvar_beauty',
          isPermanentCore: true,
          brandName: body.brandName ? String(body.brandName).trim() : current.brandName,
          tagline: body.tagline ? String(body.tagline).trim() : current.tagline,
          slogan: body.slogan ? String(body.slogan).trim() : current.slogan,
          royalBlueColor: body.royalBlueColor ? String(body.royalBlueColor) : current.royalBlueColor,
          electricBlueColor: body.electricBlueColor
            ? String(body.electricBlueColor)
            : current.electricBlueColor,
          softPinkColor: body.softPinkColor ? String(body.softPinkColor) : current.softPinkColor,
          elegantPurpleColor: body.elegantPurpleColor
            ? String(body.elegantPurpleColor)
            : current.elegantPurpleColor,
          silverColor: body.silverColor ? String(body.silverColor) : current.silverColor,
          logoUrl,
          mascotName: body.mascotName ? String(body.mascotName).trim() : current.mascotName,
          mascotEnabled:
            body.mascotEnabled !== undefined ? Boolean(body.mascotEnabled) : current.mascotEnabled,
          promoBannerText:
            body.promoBannerText !== undefined
              ? String(body.promoBannerText).trim()
              : current.promoBannerText,
          heroImageUrl,
          secondaryHeroImageUrl,
          motionEnabled:
            body.motionEnabled !== undefined ? Boolean(body.motionEnabled) : current.motionEnabled,
          motionSpeed:
            ['slow', 'normal', 'fast'].includes(String(body.motionSpeed))
              ? String(body.motionSpeed)
              : current.motionSpeed,
          motionPreset:
            ['editorial', 'aurora', '3d-float', 'minimal'].includes(String(body.motionPreset))
              ? String(body.motionPreset)
              : current.motionPreset,
          tilt3dEnabled:
            body.tilt3dEnabled !== undefined ? Boolean(body.tilt3dEnabled) : current.tilt3dEnabled,
          backgroundStyle: body.backgroundStyle ? String(body.backgroundStyle) : current.backgroundStyle,
          customIconsJson:
            body.customIconsJson && typeof body.customIconsJson === 'object'
              ? body.customIconsJson
              : current.customIconsJson,
          updatedByEmail: req.user?.email || '',
          updatedAt: new Date(),
        })
        .where(eq(beautySettings.id, current.id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'BEAUTY_UPDATE_SETTINGS',
        'GENVAR BEAUTY STUDIO',
        `Updated branding, colors & animation config`
      );
      res.json({ settings: updated });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.';
      res.status(400).json({ error: msg });
    }
  }
);

// Admin Categories CRUD
beautyRouter.post('/admin/categories', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const sectionGroup = String(req.body?.sectionGroup || 'skincare').trim();
    const description = String(req.body?.description || '').trim();
    const imageUrl = validateSafeBeautyUrl(String(req.body?.imageUrl || ''), { allowDataMedia: true });
    if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi.' });

    const [created] = await db
      .insert(beautyCategories)
      .values({
        slug: makeSlug('cat', name),
        name,
        sectionGroup,
        description,
        imageUrl,
        iconName: String(req.body?.iconName || 'sparkles'),
        sortOrder: Number(req.body?.sortOrder) || 99,
      })
      .returning();
    res.status(201).json({ category: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah kategori.' });
  }
});

beautyRouter.delete('/admin/categories/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(beautyCategories).where(eq(beautyCategories.id, id));
    res.json({ deletedId: id });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus kategori.' });
  }
});

// Admin Products CRUD
beautyRouter.post('/admin/products', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const brand = String(req.body?.brand || 'GENVAR ATELIER').trim();
    const categorySlug = String(req.body?.categorySlug || 'skincare').trim();
    const sectionGroup = String(req.body?.sectionGroup || 'skincare').trim();
    const priceIdr = Math.max(1000, Math.round(Number(req.body?.priceIdr) || 120000));
    const originalPriceIdr = Math.max(priceIdr, Math.round(Number(req.body?.originalPriceIdr) || priceIdr));
    const stock = Math.max(0, Math.floor(Number(req.body?.stock) || 20));
    const imageUrl = validateSafeBeautyUrl(String(req.body?.imageUrl || ''), { allowDataMedia: true });
    if (!name) return res.status(400).json({ error: 'Nama produk wajib diisi.' });

    const [created] = await db
      .insert(beautyProducts)
      .values({
        slug: makeSlug('prod', name),
        categorySlug,
        sectionGroup,
        name,
        brand,
        description: String(req.body?.description || ''),
        priceIdr,
        originalPriceIdr,
        stock,
        badgeText: String(req.body?.badgeText || 'NEW').slice(0, 24),
        imageUrl,
        usageGuide: String(req.body?.usageGuide || ''),
        keyIngredients: String(req.body?.keyIngredients || ''),
        isFeatured: Boolean(req.body?.isFeatured),
      })
      .returning();

    res.status(201).json({ product: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah produk.' });
  }
});

beautyRouter.patch('/admin/products/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [cur] = await db.select().from(beautyProducts).where(eq(beautyProducts.id, id)).limit(1);
    if (!cur) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    const [updated] = await db
      .update(beautyProducts)
      .set({
        name: req.body?.name !== undefined ? String(req.body.name).trim() : cur.name,
        priceIdr: req.body?.priceIdr !== undefined ? Math.max(1000, Number(req.body.priceIdr)) : cur.priceIdr,
        stock: req.body?.stock !== undefined ? Math.max(0, Math.floor(Number(req.body.stock))) : cur.stock,
        description: req.body?.description !== undefined ? String(req.body.description) : cur.description,
        isFeatured: req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : cur.isFeatured,
        isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : cur.isActive,
      })
      .where(eq(beautyProducts.id, id))
      .returning();
    res.json({ product: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui produk.' });
  }
});

beautyRouter.delete('/admin/products/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(beautyProducts).where(eq(beautyProducts.id, id));
    res.json({ deletedId: id });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus produk.' });
  }
});

// Admin Equipment CRUD
beautyRouter.post('/admin/equipment', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nama alat wajib diisi.' });
    const imageUrl = validateSafeBeautyUrl(String(req.body?.imageUrl || ''), { allowDataMedia: true });
    const [created] = await db
      .insert(beautyEquipment)
      .values({
        slug: makeSlug('eq', name),
        categoryName: String(req.body?.categoryName || 'Facial & Skin Device'),
        name,
        brand: String(req.body?.brand || 'GENVAR PRO TOOLS'),
        description: String(req.body?.description || ''),
        priceIdr: Math.max(1000, Number(req.body?.priceIdr) || 350000),
        stock: Math.max(0, Math.floor(Number(req.body?.stock) || 10)),
        powerSpec: String(req.body?.powerSpec || 'USB-C / 220V Certified'),
        usageGuide: String(req.body?.usageGuide || ''),
        safetyNote: String(req.body?.safetyNote || ''),
        imageUrl,
        isProfessionalGrade: Boolean(req.body?.isProfessionalGrade),
      })
      .returning();
    res.status(201).json({ equipment: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah alat.' });
  }
});

beautyRouter.patch('/admin/equipment/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [cur] = await db.select().from(beautyEquipment).where(eq(beautyEquipment.id, id)).limit(1);
    if (!cur) return res.status(404).json({ error: 'Alat tidak ditemukan.' });
    const [updated] = await db
      .update(beautyEquipment)
      .set({
        name: req.body?.name !== undefined ? String(req.body.name).trim() : cur.name,
        priceIdr: req.body?.priceIdr !== undefined ? Math.max(1000, Number(req.body.priceIdr)) : cur.priceIdr,
        stock: req.body?.stock !== undefined ? Math.max(0, Math.floor(Number(req.body.stock))) : cur.stock,
        isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : cur.isActive,
      })
      .where(eq(beautyEquipment.id, id))
      .returning();
    res.json({ equipment: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal update alat.' });
  }
});

beautyRouter.delete('/admin/equipment/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(beautyEquipment).where(eq(beautyEquipment.id, id));
    res.json({ deletedId: id });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus alat.' });
  }
});

// Admin Salon Services CRUD
beautyRouter.post('/admin/services', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const specialistName = String(req.body?.specialistName || 'Tim Senior GENVAR').trim();
    if (!title) return res.status(400).json({ error: 'Nama layanan salon wajib diisi.' });
    const imageUrl = validateSafeBeautyUrl(String(req.body?.imageUrl || ''), { allowDataMedia: true });
    const [created] = await db
      .insert(beautyServices)
      .values({
        slug: makeSlug('srv', title),
        serviceCategory: String(req.body?.serviceCategory || 'Beauty Treatment'),
        title,
        specialistName,
        specialistRole: String(req.body?.specialistRole || 'Senior Beauty Specialist'),
        durationMinutes: Math.max(15, Number(req.body?.durationMinutes) || 60),
        priceIdr: Math.max(10000, Number(req.body?.priceIdr) || 250000),
        availableSlotsJson: Array.isArray(req.body?.availableSlotsJson)
          ? req.body.availableSlotsJson
          : ['10:00', '13:00', '16:00'],
        description: String(req.body?.description || ''),
        procedureSteps: String(req.body?.procedureSteps || ''),
        imageUrl,
      })
      .returning();
    res.status(201).json({ service: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah layanan salon.' });
  }
});

beautyRouter.delete('/admin/services/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(beautyServices).where(eq(beautyServices.id, id));
    res.json({ deletedId: id });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus layanan.' });
  }
});

// Admin Tutorials CRUD
beautyRouter.post('/admin/tutorials', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul tutorial wajib diisi.' });
    const videoUrl = validateSafeBeautyUrl(String(req.body?.videoUrl || ''), { allowDataMedia: true });
    const thumbnailUrl = validateSafeBeautyUrl(String(req.body?.thumbnailUrl || ''), {
      allowDataMedia: true,
    });
    const stepsRaw = String(req.body?.stepsText || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const [created] = await db
      .insert(beautyTutorials)
      .values({
        slug: makeSlug('tut', title),
        trackSlug: String(req.body?.trackSlug || 'skincare'),
        title,
        level: String(req.body?.level || 'Semua Level'),
        durationLabel: String(req.body?.durationLabel || '10 Menit'),
        instructorName: String(req.body?.instructorName || 'GENVAR Beauty Academy'),
        summary: String(req.body?.summary || ''),
        stepsJson: Array.isArray(req.body?.stepsJson) ? req.body.stepsJson : stepsRaw,
        videoUrl,
        thumbnailUrl,
        articleBody: String(req.body?.articleBody || ''),
      })
      .returning();
    res.status(201).json({ tutorial: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah tutorial.' });
  }
});

beautyRouter.delete('/admin/tutorials/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(beautyTutorials).where(eq(beautyTutorials.id, id));
    res.json({ deletedId: id });
  } catch {
    res.status(500).json({ error: 'Gagal menghapus tutorial.' });
  }
});

// Admin Orders & Users Management
beautyRouter.patch('/admin/orders/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [cur] = await db.select().from(beautyOrders).where(eq(beautyOrders.id, id)).limit(1);
    if (!cur) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    const [updated] = await db
      .update(beautyOrders)
      .set({
        paymentStatus: req.body?.paymentStatus ? String(req.body.paymentStatus) : cur.paymentStatus,
        fulfillmentStatus: req.body?.fulfillmentStatus
          ? String(req.body.fulfillmentStatus)
          : cur.fulfillmentStatus,
        updatedAt: new Date(),
      })
      .where(eq(beautyOrders.id, id))
      .returning();
    res.json({ order: updated });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui status pesanan.' });
  }
});

beautyRouter.patch('/admin/users/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [cur] = await db.select().from(beautyUsers).where(eq(beautyUsers.id, id)).limit(1);
    if (!cur) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    const [updated] = await db
      .update(beautyUsers)
      .set({
        roleTier: req.body?.roleTier ? String(req.body.roleTier) : cur.roleTier,
        isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : cur.isActive,
        updatedAt: new Date(),
      })
      .where(eq(beautyUsers.id, id))
      .returning();
    res.json({ user: updated });
  } catch {
    res.status(500).json({ error: 'Gagal memperbarui akun pengguna.' });
  }
});
