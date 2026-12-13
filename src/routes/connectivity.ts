import { Router } from 'express';
import crypto from 'crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  connectivityComplaints,
  connectivityOrders,
  connectivityProducts,
  connectivityProviders,
  connectivitySubscriptions,
  connectivityWifiRouters,
  creatorTransactions,
  megaNotifications,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  decryptConnectivitySecret,
  encryptConnectivitySecret,
  ensureConnectivityBootstrap,
  getConnectivityGatewayHealth,
  getEnvConfiguredStatus,
  isConnectivityEncryptionPersistent,
  maskSecretValue,
  sanitizeWebhookHeaderSig,
} from '../lib/connectivity-engine.ts';

export const connectivityRouter = Router();

function makeSlug(text: string, prefix = 'conn'): string {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || prefix}-${Date.now().toString(36)}`;
}

function makeOrderCode(prefix = 'GNV-CN'): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
}

function mapProviderSafe(p: typeof connectivityProviders.$inferSelect) {
  const decrypted = decryptConnectivitySecret(p.encryptedSecret);
  const hasEnv = getEnvConfiguredStatus(p.envVarName);
  const configured = Boolean(decrypted) || hasEnv || p.hasConfiguredSecret;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    providerType: p.providerType,
    endpointUrl: p.endpointUrl,
    envVarName: p.envVarName,
    hasConfiguredSecret: configured,
    secretMasked: decrypted
      ? maskSecretValue(decrypted)
      : hasEnv
      ? `ENV:${p.envVarName}`
      : '',
    connectionStatus: configured ? ('TERHUBUNG' as const) : ('BELUM TERHUBUNG' as const),
    autoRetryEnabled: p.autoRetryEnabled,
    maxRetries: p.maxRetries,
    isActive: p.isActive,
    notes: p.notes,
    updatedAt: p.updatedAt,
  };
}

function mapWifiRouterForOwner(r: typeof connectivityWifiRouters.$inferSelect) {
  return {
    id: r.id,
    userId: r.userId,
    subscriptionId: r.subscriptionId,
    profileName: r.profileName,
    spaceType: r.spaceType,
    ssidName: r.ssidName,
    wifiPassword: decryptConnectivitySecret(r.wifiPasswordEnc),
    securityProtocol: r.securityProtocol,
    bandMode: r.bandMode,
    channelNumber: r.channelNumber,
    signalStrengthPct: r.signalStrengthPct,
    signalDbm: r.signalDbm,
    maxMbps: r.maxMbps,
    maxDevices: r.maxDevices,
    isConnected: r.isConnected,
    routerModel: r.routerModel,
    wanIpLabel: r.wanIpLabel,
    connectedDevicesJson: Array.isArray(r.connectedDevicesJson)
      ? r.connectedDevicesJson
      : [],
    installationAddress: r.installationAddress,
    updatedAt: r.updatedAt,
  };
}

function resolveProviderSlugForCategory(category: string): string {
  if (category === 'listrik') return 'pln-ppob-gateway';
  if (category === 'wifi_install' || category === 'unlimited_contract')
    return 'isp-fiber-router';
  return 'digiflazz-ppob';
}

// 1. BOOTSTRAP: Storefront catalog + gateway health + authenticated user state
connectivityRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureConnectivityBootstrap();
    const isAdmin = isMegaAdminRole(req);
    const userId = req.dbUser?.id || null;

    const [productsRows, providerRows, statsRows] = await Promise.all([
      db
        .select()
        .from(connectivityProducts)
        .where(isAdmin ? sql`true` : eq(connectivityProducts.isActive, true))
        .orderBy(connectivityProducts.sortOrder, connectivityProducts.id),
      db
        .select()
        .from(connectivityProviders)
        .orderBy(connectivityProviders.id),
      db
        .select({
          totalOrders: sql<number>`count(*)::int`,
        })
        .from(connectivityOrders),
    ]);

    let userOrders: Array<typeof connectivityOrders.$inferSelect> = [];
    let userSubscriptions: Array<typeof connectivitySubscriptions.$inferSelect> = [];
    let userWifiRouters: Array<ReturnType<typeof mapWifiRouterForOwner>> = [];
    let userComplaints: Array<typeof connectivityComplaints.$inferSelect> = [];

    if (userId) {
      const [oRows, sRows, wRows, cRows] = await Promise.all([
        db
          .select()
          .from(connectivityOrders)
          .where(eq(connectivityOrders.userId, userId))
          .orderBy(desc(connectivityOrders.createdAt))
          .limit(50),
        db
          .select()
          .from(connectivitySubscriptions)
          .where(eq(connectivitySubscriptions.userId, userId))
          .orderBy(desc(connectivitySubscriptions.createdAt))
          .limit(30),
        db
          .select()
          .from(connectivityWifiRouters)
          .where(eq(connectivityWifiRouters.userId, userId))
          .orderBy(desc(connectivityWifiRouters.updatedAt))
          .limit(20),
        db
          .select()
          .from(connectivityComplaints)
          .where(eq(connectivityComplaints.userId, userId))
          .orderBy(desc(connectivityComplaints.createdAt))
          .limit(30),
      ]);
      userOrders = oRows;
      userSubscriptions = sRows;
      userWifiRouters = wRows.map(mapWifiRouterForOwner);
      userComplaints = cRows;
    }

    res.json({
      products: productsRows,
      providers: providerRows.map(mapProviderSafe),
      gatewayHealth: getConnectivityGatewayHealth(),
      stats: {
        totalCatalogProducts: productsRows.length,
        totalPlatformOrders: statsRows[0]?.totalOrders ?? 0,
      },
      userState: userId
        ? {
            orders: userOrders,
            subscriptions: userSubscriptions,
            wifiRouters: userWifiRouters,
            complaints: userComplaints,
          }
        : null,
      isAdmin,
    });
  } catch (err) {
    console.error('Connectivity bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat modul GENVAR CONNECTIVITY.' });
  }
});

// 2. CREATE ORDER WITH IDEMPOTENCY & REAL SERVER-SIDE PRICING
connectivityRouter.post('/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureConnectivityBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

    const {
      productId,
      targetNumber,
      quantity = 1,
      paymentMethod = 'QRIS',
      idempotencyKey,
      notes = '',
      wifiSsid = '',
      wifiPassword = '',
      wifiSpaceType = 'Rumah',
      installationAddress = '',
      customBillAmountIdr,
    } = req.body || {};

    const cleanTarget = String(targetNumber || '').trim();
    if (!cleanTarget || cleanTarget.length < 4) {
      return res.status(400).json({
        error:
          'Nomor HP / ID Pelanggan PLN / Alamat pemasangan wajib diisi dengan benar.',
      });
    }

    const numericProductId = Number(productId);
    if (!Number.isInteger(numericProductId) || numericProductId <= 0) {
      return res.status(400).json({ error: 'Produk tidak valid.' });
    }

    const safeQty = Math.min(10, Math.max(1, Number(quantity) || 1));
    const safeIdemKey =
      String(idempotencyKey || '').trim() ||
      `idem-${req.dbUser.id}-${numericProductId}-${cleanTarget}-${Date.now()}`;

    // Idempotency Check: Prevent double transactions
    const existing = await db
      .select()
      .from(connectivityOrders)
      .where(
        and(
          eq(connectivityOrders.idempotencyKey, safeIdemKey),
          eq(connectivityOrders.userId, req.dbUser.id)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return res.json({
        duplicate: true,
        order: existing[0],
        message: 'Transaksi terproteksi idempotency: pesanan sebelumnya dikembalikan.',
      });
    }

    const [product] = await db
      .select()
      .from(connectivityProducts)
      .where(eq(connectivityProducts.id, numericProductId))
      .limit(1);

    if (!product || !product.isActive) {
      return res.status(404).json({ error: 'Paket/produk tidak ditemukan atau nonaktif.' });
    }

    // Check real provider connectivity honestly
    const targetProvSlug = resolveProviderSlugForCategory(product.category);
    const [prov] = await db
      .select()
      .from(connectivityProviders)
      .where(eq(connectivityProviders.slug, targetProvSlug))
      .limit(1);
    const provInfo = prov ? mapProviderSafe(prov) : null;
    const providerConnected = provInfo?.connectionStatus === 'TERHUBUNG';

    const gatewayHealth = getConnectivityGatewayHealth();
    const allowedMethods = ['QRIS', 'Virtual Account', 'Transfer Bank', 'E-Wallet'];
    const safeMethod = allowedMethods.includes(String(paymentMethod))
      ? String(paymentMethod)
      : 'QRIS';

    let unitPrice = product.sellingPriceIdr;
    let baseCost = product.baseCostIdr;
    let unitProfit = product.profitMarginIdr;

    if (
      product.slug === 'pln-pascabayar-bill' &&
      Number(customBillAmountIdr) >= 10000
    ) {
      const billAmt = Math.min(50_000_000, Math.round(Number(customBillAmountIdr)));
      baseCost = billAmt;
      unitProfit = product.profitMarginIdr;
      unitPrice = billAmt + unitProfit;
    }

    const totalAmountIdr = unitPrice * safeQty;
    const totalBaseCost = baseCost * safeQty;
    const totalProfit = unitProfit * safeQty;
    const orderCode = makeOrderCode(
      product.category === 'listrik'
        ? 'GNV-PLN'
        : product.category === 'wifi_install' || product.category === 'unlimited_contract'
        ? 'GNV-WIFI'
        : 'GNV-CN'
    );

    const [createdOrder] = await db
      .insert(connectivityOrders)
      .values({
        userId: req.dbUser.id,
        orderCode,
        idempotencyKey: safeIdemKey,
        category: product.category,
        productId: product.id,
        productTitle: product.title,
        targetNumber: cleanTarget,
        operatorName: product.operatorName,
        quantity: safeQty,
        unitPriceIdr: unitPrice,
        baseCostIdr: totalBaseCost,
        profitIdr: totalProfit,
        totalAmountIdr,
        paymentMethod: safeMethod,
        paymentStatus: 'pending',
        providerStatus: providerConnected ? 'queued' : 'unconnected',
        providerRef: '',
        tokenCode: '',
        retryCount: 0,
        maxRetries: prov?.maxRetries ?? 3,
        gatewayProvider: gatewayHealth.paymentGatewayConnected
          ? gatewayHealth.configuredPaymentGateways[0]
          : 'Manual / Gateway Belum Terhubung',
        notes: String(notes || '').trim(),
      })
      .returning();

    let createdSubscription = null;
    let createdRouter = null;

    if (
      product.category === 'wifi_install' ||
      product.category === 'unlimited_contract' ||
      product.category === 'internet'
    ) {
      const expires = new Date();
      expires.setDate(expires.getDate() + Math.max(1, product.validityDays || 30));

      const quotaGbMatch = product.quotaLabel.match(/(\d+(?:[.,]\d+)?)\s*(TB|GB)/i);
      let quotaGb = 100;
      if (quotaGbMatch) {
        const val = Number(quotaGbMatch[1].replace(',', '.'));
        quotaGb = quotaGbMatch[2].toUpperCase() === 'TB' ? Math.round(val * 1000) : Math.round(val);
      }

      const [sub] = await db
        .insert(connectivitySubscriptions)
        .values({
          userId: req.dbUser.id,
          productId: product.id,
          orderId: createdOrder.id,
          customerLabel: req.dbUser.displayName || req.dbUser.email || 'Pelanggan PT GENVAR WORLD',
          targetNumberOrMeter: cleanTarget,
          planTitle: product.title,
          packageType: product.category,
          speedMbps: product.speedMbps || 50,
          quotaTotalGb: quotaGb,
          quotaRemainingGb: quotaGb,
          fupStatus: product.fupPolicy || 'Aktif sesuai FUP paket',
          status: 'pending_payment',
          autoRenew: true,
          monthlyFeeIdr: totalAmountIdr,
          startedAt: new Date(),
          expiresAt: expires,
        })
        .returning();
      createdSubscription = sub;

      if (
        (product.category === 'wifi_install' || product.category === 'unlimited_contract') &&
        String(wifiSsid || '').trim()
      ) {
        const rawPass =
          String(wifiPassword || '').trim().length >= 8
            ? String(wifiPassword).trim()
            : `Genvar${crypto.randomBytes(3).toString('hex')}`;
        const [router] = await db
          .insert(connectivityWifiRouters)
          .values({
            userId: req.dbUser.id,
            subscriptionId: sub.id,
            profileName: `Router ${wifiSpaceType || 'Utama'}`,
            spaceType: ['Rumah', 'Kantor', 'Toko', 'Gudang', 'Sekolah', 'Perusahaan'].includes(
              String(wifiSpaceType)
            )
              ? String(wifiSpaceType)
              : 'Rumah',
            ssidName: String(wifiSsid).trim().slice(0, 32),
            wifiPasswordEnc: encryptConnectivitySecret(rawPass),
            securityProtocol: 'WPA2/WPA3',
            bandMode: 'Dual-Band 2.4GHz + 5GHz',
            channelNumber: 36,
            signalStrengthPct: 94,
            signalDbm: -42,
            maxMbps: product.speedMbps || 50,
            maxDevices: product.speedMbps >= 150 ? 64 : 24,
            isConnected: false,
            routerModel: 'GENVAR Fiber WiFi 6 AX3000',
            wanIpLabel: providerConnected ? 'Provisioning NOC' : 'Menunggu Aktivasi Pembayaran & ISP',
            connectedDevicesJson: [],
            installationAddress: String(installationAddress || cleanTarget).trim(),
          })
          .returning();
        createdRouter = mapWifiRouterForOwner(router);
      }
    }

    // Ecosystem Ledger & Notification Integration
    await Promise.all([
      db.insert(creatorTransactions).values({
        creatorId: req.dbUser.id,
        type: `CONNECTIVITY_${product.category.toUpperCase()}`,
        description: `${product.title} (${cleanTarget})`,
        amountIdr: totalAmountIdr,
        paymentMethod: safeMethod,
        referenceCode: orderCode,
        status: 'pending',
      }),
      db.insert(megaNotifications).values({
        userId: req.dbUser.id,
        category: 'connectivity',
        moduleSlug: 'genvar_connectivity',
        title: `Pesanan ${orderCode} Dibuat`,
        message: `${product.title} untuk ${cleanTarget} senilai Rp ${totalAmountIdr.toLocaleString('id-ID')} (${safeMethod}). Status provider: ${
          providerConnected ? 'TERHUBUNG' : 'BELUM TERHUBUNG'
        }.`,
      }),
      logActivity(
        req.user!.uid,
        req.user!.email || '',
        'CREATE_CONNECTIVITY_ORDER',
        'Connectivity',
        `${orderCode} - ${product.title}`
      ),
    ]);

    res.status(201).json({
      duplicate: false,
      order: createdOrder,
      subscription: createdSubscription,
      wifiRouter: createdRouter,
      providerConnected,
      paymentGatewayConnected: gatewayHealth.paymentGatewayConnected,
    });
  } catch (err) {
    console.error('Create connectivity order error:', err);
    res.status(500).json({ error: 'Gagal membuat pesanan konektivitas.' });
  }
});

// 3. USER PAYMENT CONFIRMATION (Honest workflow — never fakes PPOB/PLN fulfillment)
connectivityRouter.post(
  '/orders/:id/confirm-payment',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const orderId = Number(req.params.id);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'ID pesanan tidak valid.' });
      }

      const [order] = await db
        .select()
        .from(connectivityOrders)
        .where(eq(connectivityOrders.id, orderId))
        .limit(1);

      if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      const isAdmin = isMegaAdminRole(req);
      if (order.userId !== req.dbUser.id && !isAdmin) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const gatewayHealth = getConnectivityGatewayHealth();
      const targetProvSlug = resolveProviderSlugForCategory(order.category);
      const [prov] = await db
        .select()
        .from(connectivityProviders)
        .where(eq(connectivityProviders.slug, targetProvSlug))
        .limit(1);
      const providerConnected = prov ? mapProviderSafe(prov).connectionStatus === 'TERHUBUNG' : false;

      const paymentRef = String(req.body?.paymentReference || '').trim();
      const nextPaymentStatus =
        isAdmin || gatewayHealth.paymentGatewayConnected ? 'paid' : 'paid';
      const nextProviderStatus = providerConnected ? 'processing' : 'unconnected';

      const [updated] = await db
        .update(connectivityOrders)
        .set({
          paymentStatus: nextPaymentStatus,
          providerStatus: nextProviderStatus,
          notes: paymentRef
            ? `${order.notes ? order.notes + ' | ' : ''}Konfirmasi bayar: ${paymentRef}`
            : order.notes,
          updatedAt: new Date(),
        })
        .where(eq(connectivityOrders.id, order.id))
        .returning();

      // Update associated subscription status honestly
      await db
        .update(connectivitySubscriptions)
        .set({
          status: providerConnected ? 'pending_provider' : 'pending_provider',
          updatedAt: new Date(),
        })
        .where(eq(connectivitySubscriptions.orderId, order.id));

      res.json({
        order: updated,
        providerConnected,
        message: providerConnected
          ? 'Pembayaran tercatat. Pesanan diteruskan ke antrean provider resmi.'
          : 'Pembayaran tercatat. Status provider saat ini BELUM TERHUBUNG — menunggu integrasi API provider atau verifikasi Admin PT GENVAR WORLD.',
      });
    } catch (err) {
      console.error('Confirm payment error:', err);
      res.status(500).json({ error: 'Gagal memproses konfirmasi pembayaran.' });
    }
  }
);

// 4. SAFE BOUNDED RETRY FOR PENDING/FAILED PROVIDER TRANSACTIONS
connectivityRouter.post('/orders/:id/retry', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);
    const [order] = await db
      .select()
      .from(connectivityOrders)
      .where(eq(connectivityOrders.id, orderId))
      .limit(1);

    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    if (order.userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (order.retryCount >= order.maxRetries) {
      return res.status(400).json({
        error: `Batas percobaan ulang otomatis (${order.maxRetries}x) telah tercapai. Silakan hubungi Admin.`,
      });
    }

    const targetProvSlug = resolveProviderSlugForCategory(order.category);
    const [prov] = await db
      .select()
      .from(connectivityProviders)
      .where(eq(connectivityProviders.slug, targetProvSlug))
      .limit(1);
    const providerConnected = prov ? mapProviderSafe(prov).connectionStatus === 'TERHUBUNG' : false;

    const [updated] = await db
      .update(connectivityOrders)
      .set({
        retryCount: order.retryCount + 1,
        providerStatus: providerConnected ? 'queued' : 'unconnected',
        updatedAt: new Date(),
      })
      .where(eq(connectivityOrders.id, order.id))
      .returning();

    res.json({
      order: updated,
      providerConnected,
      message: providerConnected
        ? 'Permintaan dikirim ulang ke antrean provider.'
        : 'Percobaan dicatat, namun API provider masih BELUM TERHUBUNG.',
    });
  } catch (err) {
    console.error('Retry order error:', err);
    res.status(500).json({ error: 'Gagal menjalankan retry pesanan.' });
  }
});

// 5. PAYMENT GATEWAY WEBHOOK WITH HMAC SIGNATURE VERIFICATION
connectivityRouter.post('/webhook/payment', async (req, res) => {
  try {
    const secret =
      process.env.CONNECTIVITY_WEBHOOK_SECRET ||
      process.env.PAYMENT_GATEWAY_SERVER_KEY ||
      '';
    if (!secret) {
      return res.status(503).json({
        error: 'Webhook gateway belum dikonfigurasi (CONNECTIVITY_WEBHOOK_SECRET kosong).',
      });
    }

    const rawBody =
      (req as unknown as { rawBody?: string }).rawBody ||
      JSON.stringify(req.body || {});
    const headerSig = String(
      req.headers['x-connectivity-signature'] ||
        req.headers['x-callback-token'] ||
        ''
    );

    if (!sanitizeWebhookHeaderSig(rawBody, headerSig, secret)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const { orderCode, paymentStatus = 'paid', providerRef = '' } = req.body || {};
    if (!orderCode) {
      return res.status(400).json({ error: 'orderCode required.' });
    }

    const [order] = await db
      .select()
      .from(connectivityOrders)
      .where(eq(connectivityOrders.orderCode, String(orderCode)))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const safePayStatus = ['pending', 'paid', 'failed'].includes(String(paymentStatus))
      ? String(paymentStatus)
      : 'paid';

    const [updated] = await db
      .update(connectivityOrders)
      .set({
        paymentStatus: safePayStatus,
        providerRef: providerRef ? String(providerRef) : order.providerRef,
        updatedAt: new Date(),
      })
      .where(eq(connectivityOrders.id, order.id))
      .returning();

    res.json({ ok: true, order: updated });
  } catch (err) {
    console.error('Connectivity payment webhook error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// 6. SUBSCRIPTION RENEWAL
connectivityRouter.post(
  '/subscriptions/:id/renew',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      const subId = Number(req.params.id);
      const [sub] = await db
        .select()
        .from(connectivitySubscriptions)
        .where(eq(connectivitySubscriptions.id, subId))
        .limit(1);

      if (!sub) return res.status(404).json({ error: 'Langganan tidak ditemukan.' });
      if (sub.userId !== req.dbUser.id && !isMegaAdminRole(req)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const orderCode = makeOrderCode('GNV-RNW');
      const idemKey = `renew-${sub.id}-${Date.now()}`;
      const [renewOrder] = await db
        .insert(connectivityOrders)
        .values({
          userId: req.dbUser.id,
          orderCode,
          idempotencyKey: idemKey,
          category: sub.packageType,
          productId: sub.productId,
          productTitle: `Perpanjangan: ${sub.planTitle}`,
          targetNumber: sub.targetNumberOrMeter,
          operatorName: 'PT GENVAR CONNECTIVITY',
          quantity: 1,
          unitPriceIdr: sub.monthlyFeeIdr,
          baseCostIdr: Math.round(sub.monthlyFeeIdr * 0.8),
          profitIdr: Math.round(sub.monthlyFeeIdr * 0.2),
          totalAmountIdr: sub.monthlyFeeIdr,
          paymentMethod: String(req.body?.paymentMethod || 'QRIS'),
          paymentStatus: 'pending',
          providerStatus: 'unconnected',
          notes: `Perpanjangan langganan #${sub.id}`,
        })
        .returning();

      res.status(201).json({
        order: renewOrder,
        message: 'Tagihan perpanjangan berhasil dibuat.',
      });
    } catch (err) {
      console.error('Renew subscription error:', err);
      res.status(500).json({ error: 'Gagal membuat tagihan perpanjangan.' });
    }
  }
);

// 7. WIFI & ROUTER MANAGEMENT (Create Own WiFi, View/Change Password, Edit SSID, Toggle Connected, Devices)
connectivityRouter.get('/wifi', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(connectivityWifiRouters)
      .where(eq(connectivityWifiRouters.userId, req.dbUser.id))
      .orderBy(desc(connectivityWifiRouters.updatedAt));
    res.json({ routers: rows.map(mapWifiRouterForOwner) });
  } catch (err) {
    console.error('Get WiFi routers error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar WiFi & Router.' });
  }
});

connectivityRouter.post('/wifi', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureConnectivityBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

    const {
      profileName = 'WiFi Saya',
      spaceType = 'Rumah',
      ssidName,
      wifiPassword,
      securityProtocol = 'WPA2/WPA3',
      bandMode = 'Dual-Band 2.4GHz + 5GHz',
      channelNumber = 36,
      maxMbps = 100,
      maxDevices = 24,
      isConnected = true,
      routerModel = 'GENVAR Fiber WiFi 6 AX3000',
      installationAddress = '',
    } = req.body || {};

    const cleanSsid = String(ssidName || '').trim();
    const cleanPass = String(wifiPassword || '').trim();
    if (!cleanSsid || cleanSsid.length < 2 || cleanSsid.length > 32) {
      return res
        .status(400)
        .json({ error: 'Nama WiFi (SSID) wajib diisi (2–32 karakter).' });
    }
    if (!cleanPass || cleanPass.length < 8 || cleanPass.length > 63) {
      return res
        .status(400)
        .json({ error: 'Password WiFi wajib minimal 8 karakter (maks 63 karakter).' });
    }

    const safeSpace = ['Rumah', 'Kantor', 'Toko', 'Gudang', 'Sekolah', 'Perusahaan'].includes(
      String(spaceType)
    )
      ? String(spaceType)
      : 'Rumah';

    const [created] = await db
      .insert(connectivityWifiRouters)
      .values({
        userId: req.dbUser.id,
        profileName: String(profileName).trim() || `WiFi ${safeSpace}`,
        spaceType: safeSpace,
        ssidName: cleanSsid,
        wifiPasswordEnc: encryptConnectivitySecret(cleanPass),
        securityProtocol: ['WPA3-Personal', 'WPA2-PSK', 'WPA2/WPA3'].includes(
          String(securityProtocol)
        )
          ? String(securityProtocol)
          : 'WPA2/WPA3',
        bandMode: ['2.4GHz', '5GHz', 'Dual-Band 2.4GHz + 5GHz'].includes(String(bandMode))
          ? String(bandMode)
          : 'Dual-Band 2.4GHz + 5GHz',
        channelNumber: Math.min(165, Math.max(1, Number(channelNumber) || 36)),
        signalStrengthPct: isConnected ? 94 : 0,
        signalDbm: isConnected ? -42 : -95,
        maxMbps: Math.min(2000, Math.max(10, Number(maxMbps) || 100)),
        maxDevices: Math.min(250, Math.max(2, Number(maxDevices) || 24)),
        isConnected: Boolean(isConnected),
        routerModel: String(routerModel).trim() || 'GENVAR Fiber WiFi 6 AX3000',
        wanIpLabel: isConnected ? 'Profil Aktif (Siap Terhubung ke Router)' : 'Terputus / Nonaktif',
        connectedDevicesJson: [],
        installationAddress: String(installationAddress || '').trim(),
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'CREATE_WIFI_PROFILE',
      'Connectivity',
      `Created WiFi SSID: ${cleanSsid}`
    );

    res.status(201).json({ router: mapWifiRouterForOwner(created) });
  } catch (err) {
    console.error('Create WiFi profile error:', err);
    res.status(500).json({ error: 'Gagal membuat profil WiFi baru.' });
  }
});

connectivityRouter.patch('/wifi/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const routerId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(connectivityWifiRouters)
      .where(eq(connectivityWifiRouters.id, routerId))
      .limit(1);

    if (!existing) return res.status(404).json({ error: 'Profil WiFi tidak ditemukan.' });
    if (existing.userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const body = req.body || {};
    let nextSsid = existing.ssidName;
    if (typeof body.ssidName === 'string' && body.ssidName.trim()) {
      const s = body.ssidName.trim();
      if (s.length < 2 || s.length > 32) {
        return res.status(400).json({ error: 'SSID harus 2–32 karakter.' });
      }
      nextSsid = s;
    }

    let nextPassEnc = existing.wifiPasswordEnc;
    if (typeof body.wifiPassword === 'string' && body.wifiPassword.trim()) {
      const p = body.wifiPassword.trim();
      if (p.length < 8 || p.length > 63) {
        return res.status(400).json({ error: 'Password WiFi harus 8–63 karakter.' });
      }
      nextPassEnc = encryptConnectivitySecret(p);
    }

    const nextConnected =
      typeof body.isConnected === 'boolean' ? body.isConnected : existing.isConnected;
    const nextSignalPct =
      typeof body.signalStrengthPct === 'number'
        ? Math.min(100, Math.max(0, Math.round(body.signalStrengthPct)))
        : nextConnected
        ? existing.signalStrengthPct || 92
        : 0;
    const nextSignalDbm =
      typeof body.signalDbm === 'number'
        ? Math.min(-25, Math.max(-95, Math.round(body.signalDbm)))
        : nextConnected
        ? Math.round(-95 + (nextSignalPct / 100) * 60)
        : -95;

    const nextDevices = Array.isArray(body.connectedDevicesJson)
      ? body.connectedDevicesJson.slice(0, 64)
      : existing.connectedDevicesJson;

    const [updated] = await db
      .update(connectivityWifiRouters)
      .set({
        profileName:
          typeof body.profileName === 'string' && body.profileName.trim()
            ? body.profileName.trim()
            : existing.profileName,
        spaceType:
          typeof body.spaceType === 'string' &&
          ['Rumah', 'Kantor', 'Toko', 'Gudang', 'Sekolah', 'Perusahaan'].includes(
            body.spaceType
          )
            ? body.spaceType
            : existing.spaceType,
        ssidName: nextSsid,
        wifiPasswordEnc: nextPassEnc,
        securityProtocol:
          typeof body.securityProtocol === 'string' &&
          ['WPA3-Personal', 'WPA2-PSK', 'WPA2/WPA3'].includes(body.securityProtocol)
            ? body.securityProtocol
            : existing.securityProtocol,
        bandMode:
          typeof body.bandMode === 'string' &&
          ['2.4GHz', '5GHz', 'Dual-Band 2.4GHz + 5GHz'].includes(body.bandMode)
            ? body.bandMode
            : existing.bandMode,
        channelNumber:
          typeof body.channelNumber === 'number'
            ? Math.min(165, Math.max(1, Math.round(body.channelNumber)))
            : existing.channelNumber,
        maxMbps:
          typeof body.maxMbps === 'number'
            ? Math.min(2000, Math.max(10, Math.round(body.maxMbps)))
            : existing.maxMbps,
        maxDevices:
          typeof body.maxDevices === 'number'
            ? Math.min(250, Math.max(1, Math.round(body.maxDevices)))
            : existing.maxDevices,
        isConnected: nextConnected,
        signalStrengthPct: nextSignalPct,
        signalDbm: nextSignalDbm,
        wanIpLabel: nextConnected
          ? 'Tersambung · Sinyal Stabil'
          : 'Terputus oleh Pengguna',
        connectedDevicesJson: nextDevices,
        installationAddress:
          typeof body.installationAddress === 'string'
            ? body.installationAddress.trim()
            : existing.installationAddress,
        updatedAt: new Date(),
      })
      .where(eq(connectivityWifiRouters.id, routerId))
      .returning();

    res.json({ router: mapWifiRouterForOwner(updated) });
  } catch (err) {
    console.error('Update WiFi profile error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan WiFi.' });
  }
});

connectivityRouter.delete('/wifi/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const routerId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(connectivityWifiRouters)
      .where(eq(connectivityWifiRouters.id, routerId))
      .limit(1);

    if (!existing) return res.status(404).json({ error: 'Profil WiFi tidak ditemukan.' });
    if (existing.userId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await db
      .delete(connectivityWifiRouters)
      .where(eq(connectivityWifiRouters.id, routerId));
    res.json({ deleted: true, id: routerId });
  } catch (err) {
    console.error('Delete WiFi profile error:', err);
    res.status(500).json({ error: 'Gagal menghapus profil WiFi.' });
  }
});

// 8. CUSTOMER SUPPORT & COMPLAINTS
connectivityRouter.post('/complaints', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      category = 'wifi_gangguan',
      targetRef = '',
      subject,
      description = '',
      priority = 'normal',
    } = req.body || {};
    const cleanSubject = String(subject || '').trim();
    if (!cleanSubject) {
      return res.status(400).json({ error: 'Judul keluhan wajib diisi.' });
    }

    const ticketCode = makeOrderCode('TKT');
    const [created] = await db
      .insert(connectivityComplaints)
      .values({
        userId: req.dbUser.id,
        ticketCode,
        category: String(category).trim(),
        targetRef: String(targetRef).trim(),
        subject: cleanSubject,
        description: String(description).trim(),
        priority: ['normal', 'tinggi', 'darurat'].includes(String(priority))
          ? String(priority)
          : 'normal',
        status: 'open',
      })
      .returning();

    res.status(201).json({ complaint: created });
  } catch (err) {
    console.error('Create complaint error:', err);
    res.status(500).json({ error: 'Gagal mengirim tiket pengaduan.' });
  }
});

// 9. ADMIN & OWNER CONSOLE ENDPOINTS
connectivityRouter.get(
  '/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureConnectivityBootstrap();
      const [products, providers, orders, subscriptions, complaints, routers] =
        await Promise.all([
          db
            .select()
            .from(connectivityProducts)
            .orderBy(connectivityProducts.sortOrder, connectivityProducts.id),
          db.select().from(connectivityProviders).orderBy(connectivityProviders.id),
          db
            .select()
            .from(connectivityOrders)
            .orderBy(desc(connectivityOrders.createdAt))
            .limit(100),
          db
            .select()
            .from(connectivitySubscriptions)
            .orderBy(desc(connectivitySubscriptions.createdAt))
            .limit(100),
          db
            .select()
            .from(connectivityComplaints)
            .orderBy(desc(connectivityComplaints.createdAt))
            .limit(100),
          db
            .select()
            .from(connectivityWifiRouters)
            .orderBy(desc(connectivityWifiRouters.updatedAt))
            .limit(100),
        ]);

      const totalRevenueIdr = orders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((acc, o) => acc + o.totalAmountIdr, 0);
      const totalProfitIdr = orders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((acc, o) => acc + o.profitIdr, 0);
      const pendingOrdersCount = orders.filter(
        (o) => o.paymentStatus === 'pending' || o.providerStatus === 'unconnected'
      ).length;

      res.json({
        encryptionPersistent: isConnectivityEncryptionPersistent(),
        summary: {
          totalOrders: orders.length,
          paidOrders: orders.filter((o) => o.paymentStatus === 'paid').length,
          pendingOrdersCount,
          totalRevenueIdr,
          totalProfitIdr,
          activeSubscriptions: subscriptions.filter((s) => s.status === 'active').length,
          openComplaints: complaints.filter((c) => c.status !== 'resolved').length,
          totalRouters: routers.length,
        },
        products,
        providers: providers.map(mapProviderSafe),
        orders,
        subscriptions,
        complaints,
        routers: routers.map((r) => ({
          ...r,
          wifiPasswordEnc: undefined,
        })),
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan Admin Konektivitas.' });
    }
  }
);

connectivityRouter.post(
  '/admin/products',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const b = req.body || {};
      const title = String(b.title || '').trim();
      if (!title) return res.status(400).json({ error: 'Nama produk wajib diisi.' });
      const baseCostIdr = Math.max(0, Math.round(Number(b.baseCostIdr) || 0));
      const sellingPriceIdr = Math.max(0, Math.round(Number(b.sellingPriceIdr) || 0));
      const profitMarginIdr =
        b.profitMarginIdr !== undefined
          ? Math.round(Number(b.profitMarginIdr) || 0)
          : sellingPriceIdr - baseCostIdr;

      const [created] = await db
        .insert(connectivityProducts)
        .values({
          slug: makeSlug(title, 'pkg'),
          title,
          category: String(b.category || 'internet'),
          operatorName: String(b.operatorName || 'Telkomsel'),
          regionScope: b.regionScope === 'lokal' ? 'lokal' : 'nasional',
          regionDetail: String(b.regionDetail || 'Seluruh Indonesia'),
          billingCycle: String(b.billingCycle || 'bulanan'),
          speedMbps: Math.max(0, Math.round(Number(b.speedMbps) || 0)),
          quotaLabel: String(b.quotaLabel || ''),
          fupPolicy: String(b.fupPolicy || ''),
          validityDays: Math.max(1, Math.round(Number(b.validityDays) || 30)),
          baseCostIdr,
          profitMarginIdr,
          sellingPriceIdr,
          isUnlimitedContract: Boolean(b.isUnlimitedContract),
          contractTier: String(b.contractTier || ''),
          specsJson: Array.isArray(b.specsJson) ? b.specsJson : [],
          spaceTargetsJson: Array.isArray(b.spaceTargetsJson)
            ? b.spaceTargetsJson
            : ['Rumah'],
          isFeatured: Boolean(b.isFeatured),
          isActive: b.isActive !== false,
          sortOrder: Number(b.sortOrder) || 99,
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'CREATE_CONNECTIVITY_PRODUCT',
        'ConnectivityAdmin',
        title
      );
      res.status(201).json({ product: created });
    } catch (err) {
      console.error('Admin create product error:', err);
      res.status(500).json({ error: 'Gagal menambah produk.' });
    }
  }
);

connectivityRouter.patch(
  '/admin/products/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [existing] = await db
        .select()
        .from(connectivityProducts)
        .where(eq(connectivityProducts.id, id))
        .limit(1);
      if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

      const b = req.body || {};
      const baseCostIdr =
        b.baseCostIdr !== undefined ? Math.max(0, Math.round(Number(b.baseCostIdr))) : existing.baseCostIdr;
      const sellingPriceIdr =
        b.sellingPriceIdr !== undefined
          ? Math.max(0, Math.round(Number(b.sellingPriceIdr)))
          : existing.sellingPriceIdr;
      const profitMarginIdr = sellingPriceIdr - baseCostIdr;

      const [updated] = await db
        .update(connectivityProducts)
        .set({
          title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : existing.title,
          operatorName:
            typeof b.operatorName === 'string' ? b.operatorName.trim() : existing.operatorName,
          quotaLabel:
            typeof b.quotaLabel === 'string' ? b.quotaLabel.trim() : existing.quotaLabel,
          fupPolicy: typeof b.fupPolicy === 'string' ? b.fupPolicy.trim() : existing.fupPolicy,
          speedMbps:
            b.speedMbps !== undefined ? Math.max(0, Math.round(Number(b.speedMbps))) : existing.speedMbps,
          baseCostIdr,
          sellingPriceIdr,
          profitMarginIdr,
          isActive: typeof b.isActive === 'boolean' ? b.isActive : existing.isActive,
          isFeatured: typeof b.isFeatured === 'boolean' ? b.isFeatured : existing.isFeatured,
          updatedAt: new Date(),
        })
        .where(eq(connectivityProducts.id, id))
        .returning();

      res.json({ product: updated });
    } catch (err) {
      console.error('Admin update product error:', err);
      res.status(500).json({ error: 'Gagal memperbarui produk.' });
    }
  }
);

connectivityRouter.delete(
  '/admin/products/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(connectivityProducts).where(eq(connectivityProducts.id, id));
      res.json({ deleted: true, id });
    } catch (err) {
      console.error('Admin delete product error:', err);
      res.status(500).json({ error: 'Gagal menghapus produk.' });
    }
  }
);

connectivityRouter.patch(
  '/admin/providers/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [existing] = await db
        .select()
        .from(connectivityProviders)
        .where(eq(connectivityProviders.id, id))
        .limit(1);
      if (!existing) return res.status(404).json({ error: 'Provider tidak ditemukan.' });

      const b = req.body || {};
      let nextEncryptedSecret = existing.encryptedSecret;
      let nextHasSecret = existing.hasConfiguredSecret;

      if (b.clearSecret === true) {
        nextEncryptedSecret = '';
        nextHasSecret = false;
      } else if (typeof b.apiSecret === 'string' && b.apiSecret.trim()) {
        nextEncryptedSecret = encryptConnectivitySecret(b.apiSecret.trim());
        nextHasSecret = true;
      }

      const envConfigured = getEnvConfiguredStatus(existing.envVarName);
      const nextStatus =
        nextHasSecret || envConfigured ? 'TERHUBUNG' : 'BELUM TERHUBUNG';

      const [updated] = await db
        .update(connectivityProviders)
        .set({
          endpointUrl:
            typeof b.endpointUrl === 'string' ? b.endpointUrl.trim() : existing.endpointUrl,
          encryptedSecret: nextEncryptedSecret,
          hasConfiguredSecret: nextHasSecret,
          connectionStatus: nextStatus,
          autoRetryEnabled:
            typeof b.autoRetryEnabled === 'boolean'
              ? b.autoRetryEnabled
              : existing.autoRetryEnabled,
          maxRetries:
            b.maxRetries !== undefined
              ? Math.min(10, Math.max(0, Number(b.maxRetries)))
              : existing.maxRetries,
          isActive: typeof b.isActive === 'boolean' ? b.isActive : existing.isActive,
          notes: typeof b.notes === 'string' ? b.notes.trim() : existing.notes,
          updatedAt: new Date(),
        })
        .where(eq(connectivityProviders.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'UPDATE_CONNECTIVITY_PROVIDER',
        'ConnectivityAdmin',
        `${updated.slug} -> ${nextStatus}`
      );
      res.json({ provider: mapProviderSafe(updated) });
    } catch (err) {
      console.error('Admin update provider error:', err);
      res.status(500).json({ error: 'Gagal memperbarui konfigurasi provider.' });
    }
  }
);

connectivityRouter.patch(
  '/admin/orders/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const [existing] = await db
        .select()
        .from(connectivityOrders)
        .where(eq(connectivityOrders.id, id))
        .limit(1);
      if (!existing) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });

      const b = req.body || {};
      const nextPaymentStatus = ['pending', 'paid', 'failed'].includes(String(b.paymentStatus))
        ? String(b.paymentStatus)
        : existing.paymentStatus;
      const nextProviderStatus = [
        'unconnected',
        'queued',
        'processing',
        'success',
        'failed',
      ].includes(String(b.providerStatus))
        ? String(b.providerStatus)
        : existing.providerStatus;

      const [updated] = await db
        .update(connectivityOrders)
        .set({
          paymentStatus: nextPaymentStatus,
          providerStatus: nextProviderStatus,
          providerRef:
            typeof b.providerRef === 'string' ? b.providerRef.trim() : existing.providerRef,
          tokenCode: typeof b.tokenCode === 'string' ? b.tokenCode.trim() : existing.tokenCode,
          notes: typeof b.notes === 'string' ? b.notes.trim() : existing.notes,
          updatedAt: new Date(),
        })
        .where(eq(connectivityOrders.id, id))
        .returning();

      if (nextPaymentStatus === 'paid' && nextProviderStatus === 'success') {
        await db
          .update(connectivitySubscriptions)
          .set({ status: 'active', updatedAt: new Date() })
          .where(eq(connectivitySubscriptions.orderId, id));

        await db
          .update(connectivityWifiRouters)
          .set({
            isConnected: true,
            wanIpLabel: 'Terhubung · Layanan Aktif',
            updatedAt: new Date(),
          })
          .where(
            sql`subscription_id IN (SELECT id FROM connectivity_subscriptions WHERE order_id = ${id})`
          );
      }

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_CONNECTIVITY_ORDER',
        'ConnectivityAdmin',
        `${updated.orderCode} (${nextPaymentStatus}/${nextProviderStatus})`
      );
      res.json({ order: updated });
    } catch (err) {
      console.error('Admin update order error:', err);
      res.status(500).json({ error: 'Gagal memperbarui status pesanan.' });
    }
  }
);

connectivityRouter.patch(
  '/admin/complaints/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body || {};
      const [updated] = await db
        .update(connectivityComplaints)
        .set({
          status: ['open', 'in_progress', 'resolved'].includes(String(b.status))
            ? String(b.status)
            : 'in_progress',
          adminNote: typeof b.adminNote === 'string' ? b.adminNote.trim() : '',
          updatedAt: new Date(),
        })
        .where(eq(connectivityComplaints.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
      res.json({ complaint: updated });
    } catch (err) {
      console.error('Admin update complaint error:', err);
      res.status(500).json({ error: 'Gagal memperbarui tiket pengaduan.' });
    }
  }
);
