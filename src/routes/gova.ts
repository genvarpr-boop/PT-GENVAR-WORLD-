import crypto from 'crypto';
import { Router } from 'express';
import { and, desc, eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  govaCatalogItems,
  govaDrivers,
  govaGlobalRegions,
  govaIdentities,
  govaLocationHistory,
  govaNotifications,
  govaOrders,
  govaPartners,
  govaPromos,
  govaSafetyIncidents,
  govaSettings,
  govaUserSettings,
  govaVehicles,
  govaWalletsAndTx,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  computeGovaQuote,
  encryptGovaSecret,
  ensureGovaBootstrap,
  GOVA_RIDE_MODES,
  GOVA_SEND_MODES,
  isValidGovaUrl,
  maskIdNumber,
  slugifyGovaText,
} from '../lib/gova-engine.ts';
import { broadcastGovaEvent } from '../lib/gova-ws.ts';

export const govaRouter = Router();

function sanitizeIdentityForOwner(row: typeof govaIdentities.$inferSelect | undefined) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    govaRole: row.govaRole,
    fullName: row.fullName,
    phone: row.phone,
    phoneVerified: row.phoneVerified,
    email: row.email,
    emailVerified: row.emailVerified,
    avatarUrl: row.avatarUrl,
    idType: row.idType,
    idNumberMasked: row.idNumberMasked,
    hasEncryptedId: Boolean(row.idNumberEncrypted),
    hasHomeAddress: Boolean(row.homeAddressEncrypted),
    hasDocumentRef: Boolean(row.documentRefEncrypted),
    verificationStatus: row.verificationStatus,
    privacyHideContact: row.privacyHideContact,
    emergencyContactName: row.emergencyContactName,
    emergencyContactPhone: row.emergencyContactPhone,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function sanitizeDriver(row: typeof govaDrivers.$inferSelect | undefined) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.userId,
    driverCode: row.driverCode,
    vehicleCategory: row.vehicleCategory,
    vehicleBrand: row.vehicleBrand,
    vehicleModel: row.vehicleModel,
    plateNumber: row.plateNumber,
    hasLicenseSaved: Boolean(row.licenseNumberEncrypted),
    licenseExpiry: row.licenseExpiry,
    vehiclePhotoUrl: row.vehiclePhotoUrl,
    verificationStatus: row.verificationStatus,
    isOnline: row.isOnline,
    currentLat: row.currentLat,
    currentLng: row.currentLng,
    lastLocationAt: row.lastLocationAt,
    ratingAvg: row.ratingAvg,
    totalTrips: row.totalTrips,
    earningsIdr: row.earningsIdr,
    bonusIdr: row.bonusIdr,
    createdAt: row.createdAt,
  };
}

async function computeVerifiedWalletBalance(userId: number): Promise<number> {
  const txs = await db
    .select()
    .from(govaWalletsAndTx)
    .where(eq(govaWalletsAndTx.userId, userId));
  let balance = 0;
  for (const tx of txs) {
    if (tx.status !== 'verified') continue;
    if (tx.txType === 'deposit' || tx.txType === 'refund') {
      balance += tx.amount;
    } else if (
      (tx.txType === 'payment' && tx.method === 'wallet') ||
      tx.txType === 'withdrawal'
    ) {
      balance -= tx.amount;
    }
  }
  return Math.max(0, balance);
}

govaRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGovaBootstrap();
    const [settingsRows, regions, partners, catalogItems, vehicles, promos] =
      await Promise.all([
        db.select().from(govaSettings).where(eq(govaSettings.moduleKey, 'gova')).limit(1),
        db.select().from(govaGlobalRegions).orderBy(govaGlobalRegions.sortOrder),
        db.select().from(govaPartners).orderBy(desc(govaPartners.ratingAvg)),
        db.select().from(govaCatalogItems).orderBy(govaCatalogItems.id),
        db.select().from(govaVehicles).orderBy(govaVehicles.id),
        db.select().from(govaPromos).where(eq(govaPromos.isActive, true)),
      ]);

    const onlineDriversPublic = await db
      .select({
        id: govaDrivers.id,
        driverCode: govaDrivers.driverCode,
        vehicleCategory: govaDrivers.vehicleCategory,
        vehicleModel: govaDrivers.vehicleModel,
        currentLat: govaDrivers.currentLat,
        currentLng: govaDrivers.currentLng,
        ratingAvg: govaDrivers.ratingAvg,
      })
      .from(govaDrivers)
      .where(eq(govaDrivers.isOnline, true))
      .limit(25);

    const gatewayConfigured = Boolean(process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim());
    let userPayload: Record<string, unknown> | null = null;

    if (req.dbUser) {
      const uid = req.dbUser.id;
      const [
        identities,
        drivers,
        orders,
        txs,
        incidents,
        locHistory,
        userCfgRows,
        notifications,
        walletBalanceIdr,
      ] = await Promise.all([
        db.select().from(govaIdentities).where(eq(govaIdentities.userId, uid)).limit(1),
        db.select().from(govaDrivers).where(eq(govaDrivers.userId, uid)).limit(1),
        db
          .select()
          .from(govaOrders)
          .where(eq(govaOrders.customerUserId, uid))
          .orderBy(desc(govaOrders.createdAt))
          .limit(30),
        db
          .select()
          .from(govaWalletsAndTx)
          .where(eq(govaWalletsAndTx.userId, uid))
          .orderBy(desc(govaWalletsAndTx.createdAt))
          .limit(40),
        db
          .select()
          .from(govaSafetyIncidents)
          .where(eq(govaSafetyIncidents.userId, uid))
          .orderBy(desc(govaSafetyIncidents.createdAt))
          .limit(20),
        db
          .select()
          .from(govaLocationHistory)
          .where(eq(govaLocationHistory.userId, uid))
          .orderBy(desc(govaLocationHistory.recordedAt))
          .limit(20),
        db.select().from(govaUserSettings).where(eq(govaUserSettings.userId, uid)).limit(1),
        db
          .select()
          .from(govaNotifications)
          .where(eq(govaNotifications.userId, uid))
          .orderBy(desc(govaNotifications.createdAt))
          .limit(30),
        computeVerifiedWalletBalance(uid),
      ]);

      const driverProfile = drivers[0];
      let driverDispatchQueue: Array<{
        id: number;
        orderCode: string;
        serviceType: string;
        subService: string;
        pickupAddress: string;
        dropoffAddress: string;
        distanceKm: number;
        etaMinutes: number;
        finalFare: number;
        paymentMethod: string;
        orderStatus: string;
        createdAt: Date;
      }> = [];

      if (driverProfile) {
        driverDispatchQueue = await db
          .select({
            id: govaOrders.id,
            orderCode: govaOrders.orderCode,
            serviceType: govaOrders.serviceType,
            subService: govaOrders.subService,
            pickupAddress: govaOrders.pickupAddress,
            dropoffAddress: govaOrders.dropoffAddress,
            distanceKm: govaOrders.distanceKm,
            etaMinutes: govaOrders.etaMinutes,
            finalFare: govaOrders.finalFare,
            paymentMethod: govaOrders.paymentMethod,
            orderStatus: govaOrders.orderStatus,
            createdAt: govaOrders.createdAt,
          })
          .from(govaOrders)
          .where(
            or(
              eq(govaOrders.orderStatus, 'requested'),
              eq(govaOrders.driverId, driverProfile.id)
            )
          )
          .orderBy(desc(govaOrders.createdAt))
          .limit(20);
      }

      userPayload = {
        identity: sanitizeIdentityForOwner(identities[0]),
        driverProfile: sanitizeDriver(driverProfile),
        driverDispatchQueue,
        orders,
        transactions: txs,
        walletBalanceIdr,
        safetyIncidents: incidents,
        locationHistory: locHistory,
        userSettings: userCfgRows[0] || null,
        notifications,
      };
    }

    res.json({
      settings: settingsRows[0] || null,
      regions,
      partners: partners.filter((p) => p.isVerified),
      catalogItems: catalogItems.filter((c) => c.isAvailable),
      vehicles,
      promos,
      rideModes: GOVA_RIDE_MODES,
      sendModes: GOVA_SEND_MODES,
      onlineDriversPublic,
      gatewayConfigured,
      userData: userPayload,
    });
  } catch (error) {
    console.error('GOVA bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat modul GOVA.' });
  }
});

govaRouter.post('/quote', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureGovaBootstrap();
    const {
      serviceType,
      subService,
      distanceKm,
      pickupLat,
      pickupLng,
      dropoffLat,
      dropoffLng,
      itemsSubtotalIdr,
      promoCode,
    } = req.body;

    if (!['ride', 'food', 'send', 'mart'].includes(String(serviceType))) {
      return res.status(400).json({ error: 'Jenis layanan GOVA tidak valid.' });
    }

    const quote = await computeGovaQuote({
      serviceType,
      subService: String(subService || 'ojek_motor'),
      distanceKm: distanceKm !== undefined ? Number(distanceKm) : undefined,
      pickupLat: pickupLat !== undefined ? Number(pickupLat) : null,
      pickupLng: pickupLng !== undefined ? Number(pickupLng) : null,
      dropoffLat: dropoffLat !== undefined ? Number(dropoffLat) : null,
      dropoffLng: dropoffLng !== undefined ? Number(dropoffLng) : null,
      itemsSubtotalIdr: Number(itemsSubtotalIdr) || 0,
      promoCode: String(promoCode || ''),
    });

    res.json({ quote });
  } catch (error) {
    console.error('GOVA quote error:', error);
    res.status(500).json({ error: 'Gagal menghitung estimasi tarif GOVA.' });
  }
});

govaRouter.post('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureGovaBootstrap();

    const {
      serviceType,
      subService,
      partnerId,
      pickupAddress,
      pickupLat,
      pickupLng,
      dropoffAddress,
      dropoffLat,
      dropoffLng,
      distanceKm,
      promoCode,
      paymentMethod,
      items,
      packageMeta,
    } = req.body;

    if (!['ride', 'food', 'send', 'mart'].includes(String(serviceType))) {
      return res.status(400).json({ error: 'Jenis layanan pesanan tidak valid.' });
    }
    const cleanPickup = String(pickupAddress || '').trim();
    const cleanDropoff = String(dropoffAddress || '').trim();
    if (!cleanPickup || !cleanDropoff) {
      return res.status(400).json({ error: 'Alamat jemput dan tujuan wajib diisi.' });
    }

    const validPaymentMethods = ['cash', 'wallet', 'bank_transfer', 'qris'];
    const method = validPaymentMethods.includes(String(paymentMethod))
      ? String(paymentMethod)
      : 'cash';

    const orderItems: Array<{ itemId?: number; name: string; qty: number; priceIdr: number }> = [];
    let itemsSubtotalIdr = 0;

    if (Array.isArray(items) && items.length > 0) {
      for (const rawItem of items.slice(0, 30)) {
        const qty = Math.max(1, Math.min(99, Math.round(Number(rawItem.qty) || 1)));
        const itemId = Number(rawItem.itemId);
        if (Number.isFinite(itemId) && itemId > 0) {
          const found = await db
            .select()
            .from(govaCatalogItems)
            .where(eq(govaCatalogItems.id, itemId))
            .limit(1);
          if (found[0]) {
            orderItems.push({
              itemId: found[0].id,
              name: found[0].name,
              qty,
              priceIdr: found[0].priceIdr,
            });
            itemsSubtotalIdr += found[0].priceIdr * qty;
            continue;
          }
        }
        const safeName = String(rawItem.name || 'Item GOVA').trim().slice(0, 120);
        const safePrice = Math.max(1000, Math.round(Number(rawItem.priceIdr) || 10000));
        orderItems.push({ name: safeName, qty, priceIdr: safePrice });
        itemsSubtotalIdr += safePrice * qty;
      }
    }

    const quote = await computeGovaQuote({
      serviceType,
      subService: String(subService || 'ojek_motor'),
      distanceKm: distanceKm !== undefined ? Number(distanceKm) : undefined,
      pickupLat: typeof pickupLat === 'number' ? pickupLat : null,
      pickupLng: typeof pickupLng === 'number' ? pickupLng : null,
      dropoffLat: typeof dropoffLat === 'number' ? dropoffLat : null,
      dropoffLng: typeof dropoffLng === 'number' ? dropoffLng : null,
      itemsSubtotalIdr,
      promoCode: String(promoCode || ''),
    });

    if (method === 'wallet') {
      const balance = await computeVerifiedWalletBalance(req.dbUser.id);
      if (balance < quote.finalFare) {
        return res.status(400).json({
          error: `Saldo terverifikasi GOVA Wallet tidak mencukupi (Rp ${balance.toLocaleString('id-ID')}). Gunakan Tunai atau lakukan Top Up resmi terlebih dahulu.`,
        });
      }
    }

    const orderCode = `GVA-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const shareToken = crypto.randomBytes(12).toString('hex');

    const [created] = await db
      .insert(govaOrders)
      .values({
        orderCode,
        customerUserId: req.dbUser.id,
        partnerId: partnerId ? Number(partnerId) : null,
        serviceType,
        subService: String(subService || 'ojek_motor').slice(0, 80),
        pickupAddress: cleanPickup.slice(0, 300),
        pickupLat: typeof pickupLat === 'number' ? pickupLat : null,
        pickupLng: typeof pickupLng === 'number' ? pickupLng : null,
        dropoffAddress: cleanDropoff.slice(0, 300),
        dropoffLat: typeof dropoffLat === 'number' ? dropoffLat : null,
        dropoffLng: typeof dropoffLng === 'number' ? dropoffLng : null,
        distanceKm: quote.distanceKm,
        etaMinutes: quote.etaMinutes,
        currency: 'IDR',
        estimatedFare: quote.estimatedFare,
        discountAmount: quote.discountAmount,
        finalFare: quote.finalFare,
        promoCode: quote.appliedPromoCode,
        paymentMethod: method,
        paymentStatus: method === 'wallet' ? 'paid_wallet' : method === 'cash' ? 'pay_on_delivery' : 'pending_gateway',
        orderStatus: 'requested',
        itemsJson: orderItems,
        packageMetaJson:
          packageMeta && typeof packageMeta === 'object' ? (packageMeta as Record<string, unknown>) : {},
        shareToken,
      })
      .returning();

    if (method === 'wallet') {
      await db.insert(govaWalletsAndTx).values({
        userId: req.dbUser.id,
        orderId: created.id,
        txCode: `GTX-${Date.now().toString(36).toUpperCase()}`,
        txType: 'payment',
        method: 'wallet',
        amount: quote.finalFare,
        currency: 'IDR',
        status: 'verified',
        gatewayProvider: 'gova_internal_ledger',
        description: `Pembayaran Pesanan ${orderCode}`,
      });
    }

    await db.insert(govaNotifications).values({
      userId: req.dbUser.id,
      orderId: created.id,
      title: `Pesanan ${orderCode} Dibuat`,
      message: `Layanan ${serviceType.toUpperCase()} (${created.subService}) · Estimasi Rp ${quote.finalFare.toLocaleString('id-ID')}.`,
      category: 'order',
    });

    broadcastGovaEvent('gova:global', {
      type: 'gova:order:created',
      orderId: created.id,
      orderCode: created.orderCode,
      serviceType: created.serviceType,
      subService: created.subService,
      orderStatus: created.orderStatus,
    });

    await logActivity(
      req.user?.uid || '',
      req.user?.email || '',
      'CREATE_GOVA_ORDER',
      'GOVA',
      `Created order ${orderCode} (${serviceType}/${created.subService})`
    );

    res.status(201).json({ order: created });
  } catch (error) {
    console.error('GOVA create order error:', error);
    res.status(500).json({ error: 'Gagal membuat pesanan GOVA.' });
  }
});

govaRouter.put('/orders/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);
    if (!Number.isFinite(orderId)) return res.status(400).json({ error: 'ID pesanan tidak valid.' });

    const existingRows = await db
      .select()
      .from(govaOrders)
      .where(eq(govaOrders.id, orderId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

    const driverRows = await db
      .select()
      .from(govaDrivers)
      .where(eq(govaDrivers.userId, req.dbUser.id))
      .limit(1);
    const myDriver = driverRows[0];
    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    const isCustomer = existing.customerUserId === req.dbUser.id;
    const isAssignedDriver = Boolean(myDriver && existing.driverId === myDriver.id);

    const { action, ratingScore, ratingNote } = req.body;
    const act = String(action || '');

    let nextStatus = existing.orderStatus;
    let nextPaymentStatus = existing.paymentStatus;
    let nextDriverId = existing.driverId;

    if (act === 'cancel') {
      if (!isCustomer && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
      if (['completed', 'cancelled'].includes(existing.orderStatus)) {
        return res.status(400).json({ error: 'Pesanan sudah selesai atau dibatalkan.' });
      }
      nextStatus = 'cancelled';
    } else if (act === 'rate') {
      if (!isCustomer) return res.status(403).json({ error: 'Hanya pemesan yang dapat memberi rating.' });
      const score = Math.min(5, Math.max(1, Math.round(Number(ratingScore) || 5)));
      const [rated] = await db
        .update(govaOrders)
        .set({
          ratingScore: score,
          ratingNote: String(ratingNote || '').trim().slice(0, 300),
          updatedAt: new Date(),
        })
        .where(eq(govaOrders.id, orderId))
        .returning();
      return res.json({ order: rated });
    } else if (['accept', 'arriving', 'in_progress', 'complete', 'reject'].includes(act)) {
      if (!myDriver && !isAdmin) {
        return res.status(403).json({ error: 'Anda belum terdaftar sebagai mitra driver GOVA.' });
      }
      if (act === 'accept') {
        if (existing.orderStatus !== 'requested') {
          return res.status(400).json({ error: 'Pesanan sudah diambil driver lain.' });
        }
        nextStatus = 'accepted';
        nextDriverId = myDriver ? myDriver.id : existing.driverId;
      } else if (act === 'reject') {
        if (!isAssignedDriver && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
        nextStatus = 'requested';
        nextDriverId = null;
      } else if (act === 'arriving') {
        if (!isAssignedDriver && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
        nextStatus = 'arriving';
      } else if (act === 'in_progress') {
        if (!isAssignedDriver && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
        nextStatus = 'in_progress';
      } else if (act === 'complete') {
        if (!isAssignedDriver && !isAdmin) return res.status(403).json({ error: 'Forbidden' });
        nextStatus = 'completed';
        if (existing.paymentMethod === 'cash') {
          nextPaymentStatus = 'paid_cash';
        }
        if (myDriver) {
          const netDriverShare = Math.round(existing.finalFare * 0.85);
          await db
            .update(govaDrivers)
            .set({
              totalTrips: myDriver.totalTrips + 1,
              earningsIdr: myDriver.earningsIdr + netDriverShare,
              updatedAt: new Date(),
            })
            .where(eq(govaDrivers.id, myDriver.id));
        }
      }
    } else {
      return res.status(400).json({ error: 'Aksi status pesanan tidak valid.' });
    }

    const [updated] = await db
      .update(govaOrders)
      .set({
        orderStatus: nextStatus,
        paymentStatus: nextPaymentStatus,
        driverId: nextDriverId,
        updatedAt: new Date(),
      })
      .where(eq(govaOrders.id, orderId))
      .returning();

    await db.insert(govaNotifications).values({
      userId: existing.customerUserId,
      orderId: existing.id,
      title: `Update Pesanan ${existing.orderCode}`,
      message: `Status perjalanan berubah menjadi ${nextStatus.toUpperCase()}.`,
      category: 'order',
    });

    broadcastGovaEvent('gova:global', {
      type: 'gova:order:updated',
      orderId: updated.id,
      orderCode: updated.orderCode,
      orderStatus: updated.orderStatus,
    });

    res.json({ order: updated });
  } catch (error) {
    console.error('GOVA update order error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status pesanan GOVA.' });
  }
});

govaRouter.post('/location', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Koordinat GPS tidak valid.' });
    }

    const orderId = req.body.orderId ? Number(req.body.orderId) : null;
    const role = ['customer', 'driver'].includes(String(req.body.role))
      ? String(req.body.role)
      : 'customer';

    const [saved] = await db
      .insert(govaLocationHistory)
      .values({
        orderId: orderId && Number.isFinite(orderId) ? orderId : null,
        userId: req.dbUser.id,
        role,
        lat,
        lng,
        heading: req.body.heading !== undefined ? Number(req.body.heading) : null,
        speedKmh: req.body.speedKmh !== undefined ? Number(req.body.speedKmh) : null,
        sourceType: 'browser_gps',
      })
      .returning();

    if (role === 'driver') {
      const driverRows = await db
        .select()
        .from(govaDrivers)
        .where(eq(govaDrivers.userId, req.dbUser.id))
        .limit(1);
      if (driverRows[0]) {
        await db
          .update(govaDrivers)
          .set({
            currentLat: lat,
            currentLng: lng,
            lastLocationAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(govaDrivers.id, driverRows[0].id));

        broadcastGovaEvent('gova:global', {
          type: 'gova:location:updated',
          driverId: driverRows[0].id,
          driverCode: driverRows[0].driverCode,
          lat,
          lng,
        });
      }
    }

    res.status(201).json({ location: saved });
  } catch (error) {
    console.error('GOVA location save error:', error);
    res.status(500).json({ error: 'Gagal menyimpan lokasi perangkat.' });
  }
});

govaRouter.post('/identity', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      fullName,
      phone,
      idType,
      idNumber,
      homeAddress,
      documentRef,
      avatarUrl,
      privacyHideContact,
      emergencyContactName,
      emergencyContactPhone,
    } = req.body;

    if (!String(fullName || '').trim()) {
      return res.status(400).json({ error: 'Nama lengkap identitas GOVA wajib diisi.' });
    }
    if (!isValidGovaUrl(avatarUrl || '')) {
      return res.status(400).json({ error: 'URL foto profil tidak valid.' });
    }

    const cleanId = String(idNumber || '').trim();
    const cleanHome = String(homeAddress || '').trim();
    const cleanDoc = String(documentRef || '').trim();

    const existing = await db
      .select()
      .from(govaIdentities)
      .where(eq(govaIdentities.userId, req.dbUser.id))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(govaIdentities)
        .set({
          fullName: String(fullName).trim().slice(0, 120),
          phone: String(phone || existing[0].phone).trim().slice(0, 32),
          avatarUrl: avatarUrl ? String(avatarUrl).trim() : existing[0].avatarUrl,
          idType: ['KTP', 'SIM', 'PASPOR'].includes(String(idType))
            ? String(idType)
            : existing[0].idType,
          idNumberEncrypted: cleanId
            ? encryptGovaSecret(cleanId)
            : existing[0].idNumberEncrypted,
          idNumberMasked: cleanId ? maskIdNumber(cleanId) : existing[0].idNumberMasked,
          homeAddressEncrypted: cleanHome
            ? encryptGovaSecret(cleanHome)
            : existing[0].homeAddressEncrypted,
          documentRefEncrypted: cleanDoc
            ? encryptGovaSecret(cleanDoc)
            : existing[0].documentRefEncrypted,
          verificationStatus: cleanId ? 'pending_review' : existing[0].verificationStatus,
          privacyHideContact:
            typeof privacyHideContact === 'boolean'
              ? privacyHideContact
              : existing[0].privacyHideContact,
          emergencyContactName: String(
            emergencyContactName ?? existing[0].emergencyContactName
          )
            .trim()
            .slice(0, 100),
          emergencyContactPhone: String(
            emergencyContactPhone ?? existing[0].emergencyContactPhone
          )
            .trim()
            .slice(0, 32),
          updatedAt: new Date(),
        })
        .where(eq(govaIdentities.id, existing[0].id))
        .returning();

      return res.json({ identity: sanitizeIdentityForOwner(updated) });
    }

    const [created] = await db
      .insert(govaIdentities)
      .values({
        userId: req.dbUser.id,
        govaRole: 'customer',
        fullName: String(fullName).trim().slice(0, 120),
        phone: String(phone || '').trim().slice(0, 32),
        phoneVerified: false,
        email: req.dbUser.email,
        emailVerified: true,
        avatarUrl: String(avatarUrl || req.dbUser.photoUrl || ''),
        idType: ['KTP', 'SIM', 'PASPOR'].includes(String(idType)) ? String(idType) : 'KTP',
        idNumberEncrypted: cleanId ? encryptGovaSecret(cleanId) : '',
        idNumberMasked: cleanId ? maskIdNumber(cleanId) : '',
        homeAddressEncrypted: cleanHome ? encryptGovaSecret(cleanHome) : '',
        documentRefEncrypted: cleanDoc ? encryptGovaSecret(cleanDoc) : '',
        verificationStatus: cleanId ? 'pending_review' : 'unverified',
        privacyHideContact: privacyHideContact !== false,
        emergencyContactName: String(emergencyContactName || '').trim().slice(0, 100),
        emergencyContactPhone: String(emergencyContactPhone || '').trim().slice(0, 32),
      })
      .returning();

    res.status(201).json({ identity: sanitizeIdentityForOwner(created) });
  } catch (error) {
    console.error('GOVA identity error:', error);
    res.status(500).json({ error: 'Gagal menyimpan identitas terenkripsi GOVA.' });
  }
});

govaRouter.post('/driver/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      vehicleCategory,
      vehicleBrand,
      vehicleModel,
      plateNumber,
      licenseNumber,
      licenseExpiry,
      vehiclePhotoUrl,
    } = req.body;

    if (!vehicleBrand || !vehicleModel || !plateNumber || !licenseNumber) {
      return res.status(400).json({
        error: 'Merek, model, pelat nomor, dan nomor SIM wajib diisi untuk pendaftaran driver.',
      });
    }
    if (vehiclePhotoUrl && !isValidGovaUrl(vehiclePhotoUrl)) {
      return res.status(400).json({ error: 'URL foto kendaraan tidak valid.' });
    }

    const existing = await db
      .select()
      .from(govaDrivers)
      .where(eq(govaDrivers.userId, req.dbUser.id))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(govaDrivers)
        .set({
          vehicleCategory: String(vehicleCategory || existing[0].vehicleCategory),
          vehicleBrand: String(vehicleBrand).trim().slice(0, 60),
          vehicleModel: String(vehicleModel).trim().slice(0, 80),
          plateNumber: String(plateNumber).trim().toUpperCase().slice(0, 24),
          licenseNumberEncrypted: encryptGovaSecret(String(licenseNumber)),
          licenseExpiry: String(licenseExpiry || '').trim().slice(0, 30),
          vehiclePhotoUrl: vehiclePhotoUrl
            ? String(vehiclePhotoUrl).trim()
            : existing[0].vehiclePhotoUrl,
          verificationStatus: 'pending',
          updatedAt: new Date(),
        })
        .where(eq(govaDrivers.id, existing[0].id))
        .returning();
      return res.json({ driverProfile: sanitizeDriver(updated) });
    }

    const driverCode = `DRV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [created] = await db
      .insert(govaDrivers)
      .values({
        userId: req.dbUser.id,
        driverCode,
        vehicleCategory: String(vehicleCategory || 'ojek_motor'),
        vehicleBrand: String(vehicleBrand).trim().slice(0, 60),
        vehicleModel: String(vehicleModel).trim().slice(0, 80),
        plateNumber: String(plateNumber).trim().toUpperCase().slice(0, 24),
        licenseNumberEncrypted: encryptGovaSecret(String(licenseNumber)),
        licenseExpiry: String(licenseExpiry || '').trim().slice(0, 30),
        vehiclePhotoUrl:
          vehiclePhotoUrl || '/src/assets/images/gova_driver_fleet_1795781668990.jpg',
        verificationStatus: 'pending',
        isOnline: false,
      })
      .returning();

    res.status(201).json({ driverProfile: sanitizeDriver(created) });
  } catch (error) {
    console.error('GOVA driver register error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan mitra driver GOVA.' });
  }
});

govaRouter.put('/driver/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(govaDrivers)
      .where(eq(govaDrivers.userId, req.dbUser.id))
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Profil driver tidak ditemukan.' });

    const isOnline = Boolean(req.body.isOnline);
    const lat = req.body.lat !== undefined ? Number(req.body.lat) : rows[0].currentLat;
    const lng = req.body.lng !== undefined ? Number(req.body.lng) : rows[0].currentLng;

    const [updated] = await db
      .update(govaDrivers)
      .set({
        isOnline,
        currentLat: Number.isFinite(lat as number) ? lat : rows[0].currentLat,
        currentLng: Number.isFinite(lng as number) ? lng : rows[0].currentLng,
        lastLocationAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(govaDrivers.id, rows[0].id))
      .returning();

    broadcastGovaEvent('gova:global', {
      type: 'gova:driver:status',
      driverId: updated.id,
      driverCode: updated.driverCode,
      isOnline: updated.isOnline,
    });

    res.json({ driverProfile: sanitizeDriver(updated) });
  } catch (error) {
    console.error('GOVA driver status error:', error);
    res.status(500).json({ error: 'Gagal mengubah status online driver.' });
  }
});

govaRouter.post('/partner/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      businessName,
      partnerType,
      serviceVertical,
      city,
      address,
      licenseNumber,
      employeesCount,
      vehiclesCount,
    } = req.body;

    if (!String(businessName || '').trim() || !String(partnerType || '').trim()) {
      return res.status(400).json({ error: 'Nama usaha dan kategori mitra wajib diisi.' });
    }

    const slug = `${slugifyGovaText(String(businessName))}-${Date.now().toString(36)}`;
    const [created] = await db
      .insert(govaPartners)
      .values({
        ownerUserId: req.dbUser.id,
        slug,
        businessName: String(businessName).trim().slice(0, 120),
        partnerType: String(partnerType).trim().slice(0, 80),
        serviceVertical: ['ride', 'food', 'send', 'mart'].includes(String(serviceVertical))
          ? String(serviceVertical)
          : 'food',
        city: String(city || 'Jakarta').trim().slice(0, 60),
        address: String(address || '').trim().slice(0, 200),
        licenseNumber: String(licenseNumber || '').trim().slice(0, 80),
        isVerified: true,
        isOpen: true,
        employeesCount: Math.max(1, Math.round(Number(employeesCount) || 1)),
        vehiclesCount: Math.max(0, Math.round(Number(vehiclesCount) || 0)),
      })
      .returning();

    res.status(201).json({ partner: created });
  } catch (error) {
    console.error('GOVA partner register error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan mitra bisnis GOVA.' });
  }
});

govaRouter.post('/partner/catalog', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { partnerId, serviceVertical, category, name, description, priceIdr, requiresLicenseNote } =
      req.body;
    const pid = Number(partnerId);
    const partnerRows = await db
      .select()
      .from(govaPartners)
      .where(eq(govaPartners.id, pid))
      .limit(1);
    const partner = partnerRows[0];
    if (!partner) return res.status(404).json({ error: 'Mitra tidak ditemukan.' });
    const isAdmin = ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (partner.ownerUserId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Hanya pemilik mitra atau admin yang dapat menambah item.' });
    }
    const price = Math.max(1000, Math.round(Number(priceIdr) || 0));
    const [created] = await db
      .insert(govaCatalogItems)
      .values({
        partnerId: pid,
        serviceVertical: ['food', 'mart'].includes(String(serviceVertical))
          ? String(serviceVertical)
          : 'food',
        category: String(category || partner.partnerType).slice(0, 60),
        name: String(name || 'Produk GOVA').trim().slice(0, 120),
        description: String(description || '').trim().slice(0, 300),
        priceIdr: price,
        requiresLicenseNote: String(requiresLicenseNote || '').trim().slice(0, 200),
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (error) {
    console.error('GOVA partner catalog error:', error);
    res.status(500).json({ error: 'Gagal menambah katalog mitra.' });
  }
});

govaRouter.post('/payments/intent', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { txType, method, amount, description, orderId } = req.body;

    const cleanAmount = Math.round(Number(amount) || 0);
    if (cleanAmount < 1000 || cleanAmount > 50000000) {
      return res.status(400).json({ error: 'Nominal transaksi harus antara Rp 1.000 dan Rp 50.000.000.' });
    }

    const safeTxType = ['deposit', 'payment', 'bill', 'withdrawal'].includes(String(txType))
      ? String(txType)
      : 'deposit';
    const safeMethod = ['cash', 'wallet', 'bank_transfer', 'qris', 'gateway'].includes(
      String(method)
    )
      ? String(method)
      : 'qris';

    if (safeMethod === 'wallet' && (safeTxType === 'payment' || safeTxType === 'bill' || safeTxType === 'withdrawal')) {
      const balance = await computeVerifiedWalletBalance(req.dbUser.id);
      if (balance < cleanAmount) {
        return res.status(400).json({
          error: `Saldo terverifikasi GOVA Wallet tidak mencukupi (Rp ${balance.toLocaleString('id-ID')}).`,
        });
      }
    }

    const gatewayConfigured = Boolean(process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim());
    const txCode = `GTX-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const isInstantWallet = safeMethod === 'wallet' && safeTxType !== 'deposit';
    const status = isInstantWallet ? 'verified' : 'pending_gateway';

    const [created] = await db
      .insert(govaWalletsAndTx)
      .values({
        userId: req.dbUser.id,
        orderId: orderId ? Number(orderId) : null,
        txCode,
        txType: safeTxType,
        method: safeMethod,
        amount: cleanAmount,
        currency: 'IDR',
        status,
        gatewayProvider: isInstantWallet
          ? 'gova_internal_ledger'
          : gatewayConfigured
          ? 'server_gateway_configured'
          : 'gateway_not_configured',
        gatewayRef: gatewayConfigured ? `GW-${txCode}` : '',
        description: String(description || `${safeTxType.toUpperCase()} via ${safeMethod}`).slice(0, 240),
      })
      .returning();

    res.status(201).json({
      transaction: created,
      gatewayConfigured,
      notice: isInstantWallet
        ? 'Transaksi tercatat terverifikasi pada ledger GOVA Wallet.'
        : gatewayConfigured
        ? 'Intent pembayaran dibuat dan menunggu verifikasi webhook gateway resmi.'
        : 'Intent tercatat sebagai Menunggu Gateway (PAYMENT_GATEWAY_SERVER_KEY belum dikonfigurasi di server, sehingga saldo tidak ditambahkan secara palsu).',
    });
  } catch (error) {
    console.error('GOVA payment intent error:', error);
    res.status(500).json({ error: 'Gagal memproses intent pembayaran.' });
  }
});

govaRouter.post('/payments/webhook', async (req, res) => {
  try {
    const secret =
      process.env.GOVA_PAYMENT_WEBHOOK_SECRET?.trim() ||
      process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim() ||
      '';
    if (!secret) {
      return res.status(503).json({
        error: 'Gateway webhook secret belum dikonfigurasi pada environment server.',
      });
    }

    const signature = String(req.headers['x-gova-signature'] || '');
    const rawBody = (req as unknown as { rawBody?: string }).rawBody || JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    if (
      !signature ||
      signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ) {
      return res.status(401).json({ error: 'Tanda tangan webhook pembayaran tidak valid.' });
    }

    const { txCode, gatewayRef, status } = req.body;
    const targetStatus = status === 'verified' ? 'verified' : 'failed';
    const [updated] = await db
      .update(govaWalletsAndTx)
      .set({
        status: targetStatus,
        gatewayRef: String(gatewayRef || ''),
      })
      .where(eq(govaWalletsAndTx.txCode, String(txCode || '')))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    if (updated.orderId && targetStatus === 'verified') {
      await db
        .update(govaOrders)
        .set({ paymentStatus: 'paid_gateway', updatedAt: new Date() })
        .where(eq(govaOrders.id, updated.orderId));
    }

    res.json({ ok: true, transaction: updated });
  } catch (error) {
    console.error('GOVA webhook error:', error);
    res.status(500).json({ error: 'Webhook processing error' });
  }
});

govaRouter.post('/safety/sos', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { incidentType, severity, lat, lng, description, orderId } = req.body;
    const cleanDesc = String(description || '').trim();
    if (!cleanDesc) {
      return res.status(400).json({ error: 'Deskripsi laporan keselamatan wajib diisi.' });
    }

    const [created] = await db
      .insert(govaSafetyIncidents)
      .values({
        userId: req.dbUser.id,
        orderId: orderId ? Number(orderId) : null,
        incidentType: String(incidentType || 'sos_emergency').slice(0, 60),
        severity: ['low', 'medium', 'high', 'critical'].includes(String(severity))
          ? String(severity)
          : 'high',
        lat: typeof lat === 'number' ? lat : null,
        lng: typeof lng === 'number' ? lng : null,
        description: cleanDesc.slice(0, 600),
        status: 'open',
      })
      .returning();

    await db.insert(govaNotifications).values({
      userId: req.dbUser.id,
      orderId: created.orderId,
      title: 'Laporan Keselamatan / SOS Diterima',
      message: `Tiket #${created.id} (${created.incidentType}) telah tercatat untuk penanganan tim keamanan GOVA.`,
      category: 'safety',
    });

    broadcastGovaEvent('gova:global', {
      type: 'gova:safety:alert',
      incidentId: created.id,
      incidentType: created.incidentType,
      severity: created.severity,
    });

    await logActivity(
      req.user?.uid || '',
      req.user?.email || '',
      'GOVA_SAFETY_REPORT',
      'GOVA Safety',
      `Incident #${created.id} (${created.incidentType})`
    );

    res.status(201).json({ incident: created });
  } catch (error) {
    console.error('GOVA safety SOS error:', error);
    res.status(500).json({ error: 'Gagal mengirim laporan keselamatan GOVA.' });
  }
});

govaRouter.get('/orders/share/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Token berbagi perjalanan tidak valid.' });
    const rows = await db
      .select({
        orderCode: govaOrders.orderCode,
        serviceType: govaOrders.serviceType,
        subService: govaOrders.subService,
        orderStatus: govaOrders.orderStatus,
        distanceKm: govaOrders.distanceKm,
        etaMinutes: govaOrders.etaMinutes,
        pickupArea: govaOrders.pickupAddress,
        dropoffArea: govaOrders.dropoffAddress,
        updatedAt: govaOrders.updatedAt,
      })
      .from(govaOrders)
      .where(eq(govaOrders.shareToken, token))
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Perjalanan yang dibagikan tidak ditemukan.' });
    res.json({ sharedTrip: rows[0] });
  } catch (error) {
    console.error('GOVA share trip error:', error);
    res.status(500).json({ error: 'Gagal memuat status perjalanan bersama.' });
  }
});

govaRouter.put('/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      languageCode,
      countryCode,
      currencyCode,
      timezone,
      themeMode,
      notificationsEnabled,
      locationConsent,
      privacyHideActivity,
      accessibilityLargeText,
      markNotificationsRead,
    } = req.body;

    if (markNotificationsRead) {
      await db
        .update(govaNotifications)
        .set({ isRead: true })
        .where(eq(govaNotifications.userId, req.dbUser.id));
    }

    const existing = await db
      .select()
      .from(govaUserSettings)
      .where(eq(govaUserSettings.userId, req.dbUser.id))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(govaUserSettings)
        .set({
          languageCode: languageCode ? String(languageCode).slice(0, 10) : existing[0].languageCode,
          countryCode: countryCode ? String(countryCode).slice(0, 10) : existing[0].countryCode,
          currencyCode: currencyCode ? String(currencyCode).slice(0, 10) : existing[0].currencyCode,
          timezone: timezone ? String(timezone).slice(0, 60) : existing[0].timezone,
          themeMode: ['dark', 'light'].includes(String(themeMode))
            ? String(themeMode)
            : existing[0].themeMode,
          notificationsEnabled:
            typeof notificationsEnabled === 'boolean'
              ? notificationsEnabled
              : existing[0].notificationsEnabled,
          locationConsent:
            typeof locationConsent === 'boolean' ? locationConsent : existing[0].locationConsent,
          privacyHideActivity:
            typeof privacyHideActivity === 'boolean'
              ? privacyHideActivity
              : existing[0].privacyHideActivity,
          accessibilityLargeText:
            typeof accessibilityLargeText === 'boolean'
              ? accessibilityLargeText
              : existing[0].accessibilityLargeText,
          updatedAt: new Date(),
        })
        .where(eq(govaUserSettings.id, existing[0].id))
        .returning();
      return res.json({ userSettings: updated });
    }

    const [created] = await db
      .insert(govaUserSettings)
      .values({
        userId: req.dbUser.id,
        languageCode: String(languageCode || 'id').slice(0, 10),
        countryCode: String(countryCode || 'ID').slice(0, 10),
        currencyCode: String(currencyCode || 'IDR').slice(0, 10),
        timezone: String(timezone || 'Asia/Jakarta').slice(0, 60),
        themeMode: ['dark', 'light'].includes(String(themeMode)) ? String(themeMode) : 'dark',
        notificationsEnabled: notificationsEnabled !== false,
        locationConsent: Boolean(locationConsent),
        privacyHideActivity: Boolean(privacyHideActivity),
        accessibilityLargeText: Boolean(accessibilityLargeText),
      })
      .returning();
    res.status(201).json({ userSettings: created });
  } catch (error) {
    console.error('GOVA user settings error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan GOVA.' });
  }
});

// ========================
// GOVA ADMIN CONTROL CENTER (Owner & Admin Only)
// ========================
govaRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [
      allIdentities,
      allDrivers,
      allPartners,
      allVehicles,
      allOrders,
      allTxs,
      allIncidents,
      allPromos,
      allUsers,
    ] = await Promise.all([
      db.select().from(govaIdentities).orderBy(desc(govaIdentities.updatedAt)),
      db.select().from(govaDrivers).orderBy(desc(govaDrivers.updatedAt)),
      db.select().from(govaPartners).orderBy(desc(govaPartners.createdAt)),
      db.select().from(govaVehicles).orderBy(govaVehicles.id),
      db.select().from(govaOrders).orderBy(desc(govaOrders.createdAt)).limit(60),
      db.select().from(govaWalletsAndTx).orderBy(desc(govaWalletsAndTx.createdAt)).limit(60),
      db.select().from(govaSafetyIncidents).orderBy(desc(govaSafetyIncidents.createdAt)).limit(40),
      db.select().from(govaPromos).orderBy(desc(govaPromos.createdAt)),
      db.select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role }).from(users),
    ]);

    res.json({
      identities: allIdentities.map((i) => sanitizeIdentityForOwner(i)),
      drivers: allDrivers.map((d) => sanitizeDriver(d)),
      partners: allPartners,
      vehicles: allVehicles,
      orders: allOrders,
      transactions: allTxs,
      incidents: allIncidents,
      promos: allPromos,
      usersCount: allUsers.length,
    });
  } catch (error) {
    console.error('GOVA admin overview error:', error);
    res.status(500).json({ error: 'Gagal memuat konsol admin GOVA.' });
  }
});

govaRouter.put('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      baseFareRideIdr,
      perKmRideIdr,
      baseFareSendIdr,
      perKmSendIdr,
      operationalRegionsJson,
      tagline,
    } = req.body;

    const [updated] = await db
      .update(govaSettings)
      .set({
        baseFareRideIdr: baseFareRideIdr ? Math.max(2000, Math.round(Number(baseFareRideIdr))) : undefined,
        perKmRideIdr: perKmRideIdr ? Math.max(500, Math.round(Number(perKmRideIdr))) : undefined,
        baseFareSendIdr: baseFareSendIdr ? Math.max(2000, Math.round(Number(baseFareSendIdr))) : undefined,
        perKmSendIdr: perKmSendIdr ? Math.max(500, Math.round(Number(perKmSendIdr))) : undefined,
        operationalRegionsJson: Array.isArray(operationalRegionsJson)
          ? operationalRegionsJson.map((r) => String(r).trim()).filter(Boolean)
          : undefined,
        tagline: tagline ? String(tagline).trim().slice(0, 120) : undefined,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(govaSettings.moduleKey, 'gova'))
      .returning();

    res.json({ settings: updated });
  } catch (error) {
    console.error('GOVA admin settings error:', error);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan tarif & wilayah GOVA.' });
  }
});

govaRouter.put('/admin/drivers/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const verificationStatus = ['pending', 'verified', 'suspended'].includes(
      String(req.body.verificationStatus)
    )
      ? String(req.body.verificationStatus)
      : 'verified';
    const [updated] = await db
      .update(govaDrivers)
      .set({ verificationStatus, updatedAt: new Date() })
      .where(eq(govaDrivers.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Driver tidak ditemukan.' });
    res.json({ driverProfile: sanitizeDriver(updated) });
  } catch (error) {
    console.error('GOVA admin driver error:', error);
    res.status(500).json({ error: 'Gagal memverifikasi driver.' });
  }
});

govaRouter.put('/admin/identities/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const verificationStatus = ['unverified', 'pending_review', 'verified', 'rejected'].includes(
      String(req.body.verificationStatus)
    )
      ? String(req.body.verificationStatus)
      : 'verified';
    const [updated] = await db
      .update(govaIdentities)
      .set({ verificationStatus, updatedAt: new Date() })
      .where(eq(govaIdentities.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Identitas tidak ditemukan.' });
    res.json({ identity: sanitizeIdentityForOwner(updated) });
  } catch (error) {
    console.error('GOVA admin identity error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status verifikasi identitas.' });
  }
});

govaRouter.put('/admin/incidents/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = ['open', 'investigating', 'resolved'].includes(String(req.body.status))
      ? String(req.body.status)
      : 'investigating';
    const [updated] = await db
      .update(govaSafetyIncidents)
      .set({
        status,
        adminNotes: String(req.body.adminNotes || '').trim().slice(0, 500),
      })
      .where(eq(govaSafetyIncidents.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Laporan insiden tidak ditemukan.' });
    res.json({ incident: updated });
  } catch (error) {
    console.error('GOVA admin incident error:', error);
    res.status(500).json({ error: 'Gagal memperbarui insiden keselamatan.' });
  }
});

govaRouter.post('/admin/promos', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const { code, title, serviceType, discountPercent, maxDiscountIdr, validUntil } = req.body;
    const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || !title) {
      return res.status(400).json({ error: 'Kode dan judul promo wajib diisi.' });
    }
    const [created] = await db
      .insert(govaPromos)
      .values({
        code: cleanCode,
        title: String(title).trim().slice(0, 140),
        serviceType: ['all', 'ride', 'food', 'send', 'mart'].includes(String(serviceType))
          ? String(serviceType)
          : 'all',
        discountPercent: Math.min(80, Math.max(1, Math.round(Number(discountPercent) || 10))),
        maxDiscountIdr: Math.max(1000, Math.round(Number(maxDiscountIdr) || 20000)),
        isActive: true,
        validUntil: String(validUntil || '2027-12-31').slice(0, 30),
      })
      .returning();
    res.status(201).json({ promo: created });
  } catch (error) {
    console.error('GOVA promo error:', error);
    res.status(500).json({ error: 'Gagal membuat kode promo GOVA.' });
  }
});

govaRouter.post('/admin/refunds', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const { userId, orderId, amount, reason } = req.body;
    const uid = Number(userId);
    const amt = Math.round(Number(amount) || 0);
    if (!Number.isFinite(uid) || amt < 1000) {
      return res.status(400).json({ error: 'User ID dan nominal refund valid wajib diisi.' });
    }
    const [created] = await db
      .insert(govaWalletsAndTx)
      .values({
        userId: uid,
        orderId: orderId ? Number(orderId) : null,
        txCode: `GRFD-${Date.now().toString(36).toUpperCase()}`,
        txType: 'refund',
        method: 'wallet',
        amount: amt,
        currency: 'IDR',
        status: 'verified',
        gatewayProvider: 'gova_admin_refund',
        description: String(reason || 'Pengembalian Dana Resmi GOVA').slice(0, 240),
      })
      .returning();

    if (orderId) {
      await db
        .update(govaOrders)
        .set({ paymentStatus: 'refunded', updatedAt: new Date() })
        .where(and(eq(govaOrders.id, Number(orderId)), eq(govaOrders.customerUserId, uid)));
    }
    res.status(201).json({ refundTransaction: created });
  } catch (error) {
    console.error('GOVA refund error:', error);
    res.status(500).json({ error: 'Gagal memproses refund GOVA.' });
  }
});

govaRouter.get('/admin/backup', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [settings, regions, partners, catalog, vehicles, orders, txs, promos, incidents] =
      await Promise.all([
        db.select().from(govaSettings),
        db.select().from(govaGlobalRegions),
        db.select().from(govaPartners),
        db.select().from(govaCatalogItems),
        db.select().from(govaVehicles),
        db.select().from(govaOrders),
        db.select().from(govaWalletsAndTx),
        db.select().from(govaPromos),
        db.select().from(govaSafetyIncidents),
      ]);
    res.json({
      exportedAt: new Date().toISOString(),
      brand: 'GOVA — POWERED BY PT GENVAR WORLD',
      snapshot: { settings, regions, partners, catalog, vehicles, orders, txs, promos, incidents },
    });
  } catch (error) {
    console.error('GOVA backup error:', error);
    res.status(500).json({ error: 'Gagal mengekspor backup data GOVA.' });
  }
});
