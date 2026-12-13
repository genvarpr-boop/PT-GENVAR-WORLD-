import crypto from 'crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import { and, asc, desc, eq, lt } from 'drizzle-orm';
import { db, getDatabaseTargetInfo } from '../db/index.ts';
import {
  activityLogs,
  connectAccounts,
  connectApiLogs,
  connectCountries,
  connectInventory,
  connectNotifications,
  connectOrders,
  connectOtpRecords,
  connectPayments,
  connectProviders,
  connectServices,
  connectSettings,
  nomerinWebhookEvents,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  computeNomerinHmacHex,
  handleNomerinWebhook,
} from './nomerin-webhook.ts';
import {
  cancelNomerinOrder,
  createNomerinOrder,
  getNomerinBalance,
  getNomerinCountries,
  getNomerinOffers,
  getNomerinOrder,
  getNomerinServices,
  hasNomerinApiKey,
  resolveNomerinBaseUrl,
} from '../lib/nomerin-api.ts';
import {
  callAuthorizedProviderApi,
  computeWebhookSignature,
  ensureConnectBootstrap,
  extractOtpFromSmsText,
  getUserOtpWebhookToken,
  hasStrongSessionSecretConfigured,
  hashPassword,
  signConnectSessionToken,
  verifyPassword,
  verifyUserOtpWebhookToken,
  verifyWebhookSignature,
} from '../lib/connect-engine.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';

export const connectRouter = express.Router();

// Simple sliding-window rate limiter per IP + route bucket
const rateBuckets = new Map<string, number[]>();
function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${bucket}:${req.ip || 'local'}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan. Silakan tunggu beberapa saat sebelum mencoba lagi.',
      });
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  };
}

// Release expired 10-minute reservation locks automatically
async function releaseExpiredLocks() {
  const now = new Date();
  await db
    .update(connectInventory)
    .set({
      stockStatus: 'available',
      lockedByUserId: null,
      lockedUntil: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(connectInventory.stockStatus, 'locked'),
        lt(connectInventory.lockedUntil, now)
      )
    );
}

// ==========================================
// 1. PUBLIC MARKETPLACE BOOTSTRAP & CATALOG
// ==========================================
connectRouter.get('/bootstrap', optionalAuth, async (_req: AuthRequest, res) => {
  try {
    await ensureConnectBootstrap();
    await releaseExpiredLocks();

    const [countries, services, providers, inventory, settingsRows] = await Promise.all([
      db.select().from(connectCountries).orderBy(asc(connectCountries.sortOrder)),
      db.select().from(connectServices).orderBy(asc(connectServices.id)),
      db.select().from(connectProviders).orderBy(asc(connectProviders.id)),
      db.select().from(connectInventory).where(eq(connectInventory.stockStatus, 'available')),
      db.select().from(connectSettings).limit(1),
    ]);

    const countriesWithCount = countries.map((c) => ({
      ...c,
      availableCount: inventory.filter((i) => i.countryId === c.id).length,
    }));

    // NEVER expose raw API keys to the browser; only masked boolean + env var name
    const maskedProviders = providers.map((p) => {
      const keyPresent = hasNomerinApiKey(p.apiKeyEnvVar);
      return {
        id: p.id,
        name: p.name,
        code: p.code,
        apiBaseUrl: p.apiBaseUrl || resolveNomerinBaseUrl(p.apiBaseUrl),
        apiKeyEnvVar: p.apiKeyEnvVar,
        hasServerKey: keyPresent,
        connectionStatus: keyPresent ? 'connected' : p.connectionStatus,
        supportsPurchase: p.supportsPurchase,
        supportsRental: p.supportsRental,
        providerBalanceIdr: p.providerBalanceIdr,
        providerCurrency: p.providerCurrency,
        lastSyncAt: p.lastSyncAt,
        lastError: p.lastError,
      };
    });

    res.json({
      countries: countriesWithCount,
      services,
      providers: maskedProviders,
      settings: settingsRows[0] || null,
      totalAvailableStock: inventory.length,
    });
  } catch (error) {
    console.error('Connect bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat katalog GENVAR CONNECT.' });
  }
});

connectRouter.get('/inventory', async (req, res) => {
  try {
    await ensureConnectBootstrap();
    await releaseExpiredLocks();

    const countryId = Number(req.query.countryId || 0);
    const serviceId = Number(req.query.serviceId || 0);

    let rows = await db
      .select()
      .from(connectInventory)
      .where(eq(connectInventory.stockStatus, 'available'))
      .orderBy(desc(connectInventory.createdAt));

    if (countryId > 0) {
      rows = rows.filter((r) => r.countryId === countryId);
    }
    if (serviceId > 0) {
      rows = rows.filter((r) => r.serviceId === serviceId);
    }

    res.json({ items: rows });
  } catch (error) {
    console.error('Connect inventory error:', error);
    res.status(500).json({ error: 'Gagal memeriksa stok nomor virtual.' });
  }
});

// ==========================================
// 2. CUSTOMER REGISTRATION, LOGIN, FORGOT PASSWORD
// ==========================================
connectRouter.post(
  '/auth/register',
  rateLimit('connect_auth', 15, 60_000),
  async (req, res) => {
    try {
      const { email, password, displayName } = req.body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');
      const cleanName = String(displayName || '').trim() || cleanEmail.split('@')[0];

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Alamat email yang valid wajib diisi.' });
      }
      if (rawPassword.length < 8) {
        return res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      }

      const existingAcc = await db
        .select()
        .from(connectAccounts)
        .where(eq(connectAccounts.email, cleanEmail))
        .limit(1);
      if (existingAcc.length > 0) {
        return res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
      }

      const isOwner = OWNER_EMAILS.includes(cleanEmail);
      const uid = `gc_${crypto.randomUUID()}`;
      const insertedUser = await db
        .insert(users)
        .values({
          uid,
          email: cleanEmail,
          displayName: cleanName,
          role: isOwner ? 'super_admin' : 'user',
          creatorTier: isOwner ? 'official_gjtv' : 'none',
        })
        .returning();

      const userRow = insertedUser[0];
      const passwordHash = hashPassword(rawPassword);

      await db.insert(connectAccounts).values({
        userId: userRow.id,
        email: cleanEmail,
        passwordHash,
        lastLoginAt: new Date(),
      });

      await db.insert(connectNotifications).values({
        userId: userRow.id,
        title: 'Selamat Datang di GENVAR CONNECT',
        message: 'Akun pelanggan Anda berhasil dibuat. Pilih negara dan layanan WhatsApp atau WhatsApp Business untuk memulai.',
        type: 'success',
      });

      const token = signConnectSessionToken({
        uid: userRow.uid,
        userId: userRow.id,
        email: userRow.email,
      });

      await logActivity(userRow.uid, userRow.email, 'CONNECT_REGISTER', 'GENVAR CONNECT', 'Customer registered');
      res.status(201).json({
        token,
        user: userRow,
        isOwner,
        isAdmin: isOwner,
      });
    } catch (error) {
      console.error('Connect register error:', error);
      res.status(500).json({ error: 'Registrasi akun gagal diproses.' });
    }
  }
);

connectRouter.post(
  '/auth/login',
  rateLimit('connect_auth', 20, 60_000),
  async (req, res) => {
    try {
      const { email, password } = req.body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');

      const accRows = await db
        .select()
        .from(connectAccounts)
        .where(eq(connectAccounts.email, cleanEmail))
        .limit(1);

      if (!accRows.length || !verifyPassword(rawPassword, accRows[0].passwordHash)) {
        return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      }

      const userRows = await db
        .select()
        .from(users)
        .where(eq(users.id, accRows[0].userId))
        .limit(1);

      if (!userRows.length) {
        return res.status(401).json({ error: 'Profil pengguna tidak ditemukan.' });
      }

      await db
        .update(connectAccounts)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(connectAccounts.id, accRows[0].id));

      const u = userRows[0];
      const isOwner = OWNER_EMAILS.includes(u.email.toLowerCase());
      const isAdmin = isOwner || ['super_admin', 'admin_gjtv'].includes(u.role);
      const token = signConnectSessionToken({ uid: u.uid, userId: u.id, email: u.email });

      res.json({ token, user: u, isOwner, isAdmin });
    } catch (error) {
      console.error('Connect login error:', error);
      res.status(500).json({ error: 'Login gagal diproses.' });
    }
  }
);

connectRouter.post(
  '/auth/forgot-password',
  rateLimit('connect_auth', 8, 60_000),
  async (req, res) => {
    try {
      const cleanEmail = String(req.body.email || '').trim().toLowerCase();
      if (!cleanEmail) {
        return res.status(400).json({ error: 'Email wajib diisi.' });
      }
      const accRows = await db
        .select()
        .from(connectAccounts)
        .where(eq(connectAccounts.email, cleanEmail))
        .limit(1);

      if (!accRows.length) {
        return res.json({
          ok: true,
          message: 'Jika email terdaftar, instruksi reset kata sandi telah disiapkan.',
        });
      }

      const resetToken = crypto.randomBytes(12).toString('hex');
      const expires = new Date(Date.now() + 1000 * 60 * 30);
      await db
        .update(connectAccounts)
        .set({ resetToken, resetExpiresAt: expires, updatedAt: new Date() })
        .where(eq(connectAccounts.id, accRows[0].id));

      res.json({
        ok: true,
        message: 'Token reset kata sandi 30 menit berhasil dibuat. Karena layanan email SMTP eksternal belum dikonfigurasi, gunakan token verifikasi berikut pada formulir Reset Password.',
        devResetToken: resetToken,
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Gagal memproses permintaan reset.' });
    }
  }
);

connectRouter.post('/auth/reset-password', async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    const token = String(req.body.resetToken || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
    }

    const accRows = await db
      .select()
      .from(connectAccounts)
      .where(eq(connectAccounts.email, cleanEmail))
      .limit(1);

    if (
      !accRows.length ||
      !accRows[0].resetToken ||
      accRows[0].resetToken !== token ||
      !accRows[0].resetExpiresAt ||
      new Date() > accRows[0].resetExpiresAt
    ) {
      return res.status(400).json({ error: 'Token reset tidak valid atau telah kedaluwarsa.' });
    }

    await db
      .update(connectAccounts)
      .set({
        passwordHash: hashPassword(newPassword),
        resetToken: '',
        resetExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(connectAccounts.id, accRows[0].id));

    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Gagal memperbarui kata sandi.' });
  }
});

connectRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  const email = (req.user?.email || '').toLowerCase();
  const isOwner = OWNER_EMAILS.includes(email);
  const isAdmin =
    isOwner || ['super_admin', 'admin_gjtv'].includes(req.dbUser?.role || '');
  res.json({ user: req.dbUser, isOwner, isAdmin });
});

// ==========================================
// 3. CUSTOMER PROTECTED WORKFLOW (ORDERS, PAYMENTS, CODE STATUS, NOTIFICATIONS)
// ==========================================
connectRouter.get('/me/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const uid = req.dbUser.id;

    const [orders, payments, notifications] = await Promise.all([
      db
        .select()
        .from(connectOrders)
        .where(eq(connectOrders.userId, uid))
        .orderBy(desc(connectOrders.createdAt)),
      db
        .select()
        .from(connectPayments)
        .where(eq(connectPayments.userId, uid))
        .orderBy(desc(connectPayments.createdAt)),
      db
        .select()
        .from(connectNotifications)
        .where(eq(connectNotifications.userId, uid))
        .orderBy(desc(connectNotifications.createdAt))
        .limit(25),
    ]);

    const ordersWithPayment = orders.map((o) => ({
      ...o,
      payment: payments.find((p) => p.orderId === o.id) || null,
    }));

    res.json({
      orders: ordersWithPayment,
      payments,
      notifications,
    });
  } catch (error) {
    console.error('Customer dashboard error:', error);
    res.status(500).json({ error: 'Gagal memuat dashboard pelanggan.' });
  }
});

// 100% FREE (Rp 0) Instant Claim / Provisioning with atomic stock lock
connectRouter.post(
  '/orders/checkout',
  requireAuth,
  rateLimit('connect_checkout', 30, 60_000),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      await releaseExpiredLocks();

      const inventoryId = Number(req.body.inventoryId);
      const orderType = req.body.orderType === 'rental' ? 'rental' : 'purchase';
      const durationDays =
        orderType === 'rental'
          ? Math.max(1, Math.min(3650, Number(req.body.durationDays) || 30))
          : 0;

      if (!inventoryId) {
        return res.status(400).json({ error: 'Nomor virtual yang dipilih tidak valid.' });
      }

      const customerId = req.dbUser.id;
      const result = await db.transaction(async (tx) => {
        const assignedRows = await tx
          .update(connectInventory)
          .set({
            stockStatus: 'assigned',
            lockedByUserId: customerId,
            lockedUntil: null,
            priceIdr: 0,
            rentalDailyIdr: 0,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(connectInventory.id, inventoryId),
              eq(connectInventory.stockStatus, 'available')
            )
          )
          .returning();

        if (assignedRows.length === 0) {
          throw new Error('STOCK_UNAVAILABLE');
        }

        const inv = assignedRows[0];
        const [countryRows, serviceRows] = await Promise.all([
          tx.select().from(connectCountries).where(eq(connectCountries.id, inv.countryId)).limit(1),
          tx.select().from(connectServices).where(eq(connectServices.id, inv.serviceId)).limit(1),
        ]);

        if (!countryRows.length || !serviceRows.length || !serviceRows[0].isEnabled) {
          throw new Error('SERVICE_DISABLED');
        }

        const country = countryRows[0];
        const service = serviceRows[0];
        const refCode = `GC-${Date.now().toString(36).toUpperCase()}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`;
        const invoiceNumber = `FREE-${refCode}`;
        const paymentRef = `GRATIS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const expiresAt =
          orderType === 'rental' && durationDays > 0
            ? new Date(Date.now() + durationDays * 86400 * 1000)
            : null;

        const insertedOrder = await tx
          .insert(connectOrders)
          .values({
            referenceCode: refCode,
            userId: customerId,
            inventoryId: inv.id,
            countryName: country.nameId,
            dialCode: country.dialCode,
            fullNumber: inv.fullNumber,
            serviceName: service.name,
            orderType,
            durationDays,
            amountIdr: 0,
            currency: 'IDR',
            orderStatus: 'active',
            activationCodeStatus: 'waiting_otp',
            expiresAt,
          })
          .returning();

        const insertedPayment = await tx
          .insert(connectPayments)
          .values({
            orderId: insertedOrder[0].id,
            userId: customerId,
            invoiceNumber,
            paymentRef,
            gatewayProvider: 'free_genvar_ecosystem',
            paymentMethod: '100% Gratis (Rp 0)',
            amountIdr: 0,
            paymentStatus: 'paid_verified',
            webhookVerified: true,
            paidAt: new Date(),
          })
          .returning();

        await tx.insert(connectNotifications).values({
          userId: customerId,
          title: `Nomor Aktif Gratis · ${refCode}`,
          message: `Nomor ${inv.fullNumber} (${service.name}) aktif permanen GRATIS (Rp 0). Hubungkan SMS Forwarder / API penyedia untuk menerima OTP otomatis.`,
          type: 'success',
        });

        return { order: insertedOrder[0], payment: insertedPayment[0] };
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'CONNECT_FREE_CLAIM',
        'GENVAR CONNECT',
        `Free active ${result.order.referenceCode} (${result.order.fullNumber})`
      );

      res.status(201).json(result);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'STOCK_UNAVAILABLE') {
        return res.status(409).json({
          error: 'Maaf, nomor tersebut baru saja digunakan pelanggan lain. Silakan pilih atau buat nokos baru.',
        });
      }
      if (err instanceof Error && err.message === 'SERVICE_DISABLED') {
        return res.status(400).json({ error: 'Layanan atau negara sedang dinonaktifkan admin.' });
      }
      console.error('Free claim error:', err);
      res.status(500).json({ error: 'Gagal mengaktifkan nomor gratis.' });
    }
  }
);

// + BUAT NOKOS SENDIRI (Custom / BYO Number Studio — 100% Gratis)
connectRouter.post(
  '/nokos/create',
  requireAuth,
  rateLimit('connect_nokos_create', 40, 60_000),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
      await ensureConnectBootstrap();

      const countryId = Number(req.body.countryId);
      const serviceId = Number(req.body.serviceId);
      const rawDigits = String(req.body.nationalNumber || '').replace(/[^0-9]/g, '');
      const customMode = req.body.mode === 'byo_sim_voip' ? 'byo_sim_voip' : 'custom_pattern';

      if (!countryId || !serviceId) {
        return res.status(400).json({ error: 'Negara dan layanan tujuan wajib dipilih.' });
      }
      if (rawDigits.length < 6 || rawDigits.length > 15) {
        return res.status(400).json({ error: 'Digit nomor harus 6 hingga 15 angka.' });
      }

      const [countryRows, serviceRows] = await Promise.all([
        db.select().from(connectCountries).where(eq(connectCountries.id, countryId)).limit(1),
        db.select().from(connectServices).where(eq(connectServices.id, serviceId)).limit(1),
      ]);

      if (!countryRows.length || !serviceRows.length) {
        return res.status(404).json({ error: 'Negara atau layanan tidak ditemukan.' });
      }

      const country = countryRows[0];
      const service = serviceRows[0];
      const fullNumber = `${country.dialCode}${rawDigits}`;

      // Check duplicate active number for same user & service
      const existingOrder = await db
        .select()
        .from(connectOrders)
        .where(
          and(
            eq(connectOrders.userId, req.dbUser.id),
            eq(connectOrders.fullNumber, fullNumber),
            eq(connectOrders.serviceName, service.name)
          )
        )
        .limit(1);

      if (existingOrder.length > 0 && existingOrder[0].orderStatus === 'active') {
        return res.status(409).json({
          error: `Nomor ${fullNumber} untuk ${service.name} sudah aktif di akun Anda.`,
        });
      }

      const refCode = `NOKOS-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;

      const result = await db.transaction(async (tx) => {
        const inv = await tx
          .insert(connectInventory)
          .values({
            countryId: country.id,
            serviceId: service.id,
            fullNumber,
            nationalNumber: rawDigits,
            sourceType: customMode,
            transactionType: 'both',
            priceIdr: 0,
            rentalDailyIdr: 0,
            rentalDurationDays: 0,
            stockStatus: 'assigned',
            lockedByUserId: req.dbUser!.id,
          })
          .returning();

        const order = await tx
          .insert(connectOrders)
          .values({
            referenceCode: refCode,
            userId: req.dbUser!.id,
            inventoryId: inv[0].id,
            countryName: country.nameId,
            dialCode: country.dialCode,
            fullNumber,
            serviceName: service.name,
            orderType: 'purchase',
            durationDays: 0,
            amountIdr: 0,
            currency: 'IDR',
            orderStatus: 'active',
            activationCodeStatus: 'waiting_otp',
            expiresAt: null,
          })
          .returning();

        await tx.insert(connectNotifications).values({
          userId: req.dbUser!.id,
          title: `Nokos Mandiri Dibuat · ${fullNumber}`,
          message: `Nomor ${fullNumber} (${country.nameId} · ${service.name}) berhasil dibuat GRATIS. Sambungkan ke Webhook OTP Otomatis untuk menangkap SMS masuk.`,
          type: 'success',
        });

        return order[0];
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'CREATE_CUSTOM_NOKOS',
        'GENVAR CONNECT',
        `Created ${fullNumber} (${customMode})`
      );

      const baseUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL.replace(/\/+$/, '')
          : `${req.protocol}://${req.get('host')}`;
      const webhookToken = getUserOtpWebhookToken(req.dbUser.id, req.dbUser.uid);

      res.status(201).json({
        order: result,
        webhookInfo: {
          webhookUrl: `${baseUrl}/api/connect/webhook/otp-inbound`,
          webhookToken,
          samplePayload: {
            token: webhookToken,
            phoneNumber: result.fullNumber,
            sender: service.name,
            message: `Kode verifikasi ${service.name} Anda: 482-910`,
          },
        },
      });
    } catch (error) {
      console.error('Create custom nokos error:', error);
      res.status(500).json({ error: 'Gagal membuat nokos mandiri.' });
    }
  }
);

// Per-user real OTP Inbound Webhook instructions & secret
connectRouter.get('/me/otp-webhook-info', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  const baseUrl =
    (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/+$/, '')
      : `${req.protocol}://${req.get('host')}`);
  const webhookToken = getUserOtpWebhookToken(req.dbUser.id, req.dbUser.uid);
  res.json({
    webhookUrl: `${baseUrl}/api/connect/webhook/otp-inbound`,
    webhookToken,
    samplePayload: {
      token: webhookToken,
      phoneNumber: '+6281234567890',
      sender: 'WhatsApp',
      message: 'Your WhatsApp code: 482-910',
    },
  });
});

// Real Inbound SMS OTP Webhook (Android SMS Forwarder / Twilio / Vonage / Telnyx / Custom SIM Gateway)
connectRouter.post(
  '/webhook/otp-inbound',
  rateLimit('connect_otp_inbound', 120, 60_000),
  async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const authHeader = String(req.headers.authorization || '').trim();
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const token = String(
        body.token || req.headers['x-genvar-otp-token'] || bearerToken || ''
      ).trim();
      const rawPhone = String(body.phoneNumber || body.to || body.sim || body.receiver || '').trim();
      const smsText = String(
        body.message || body.text || body.body || body.msg || body.content || ''
      ).trim();
      const sender = String(body.sender || body.from || 'SMS Gateway').trim();

      if (!token.startsWith('gc_otp_') || !smsText) {
        return res.status(400).json({ error: 'Token webhook atau isi pesan SMS wajib disertakan.' });
      }

      const parts = token.split('_');
      const userId = Number(parts[2]);
      if (!userId) return res.status(401).json({ error: 'Format token webhook tidak valid.' });

      const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!userRows.length || !verifyUserOtpWebhookToken(token, userId, userRows[0].uid)) {
        return res.status(401).json({ error: 'Token webhook OTP tidak sah.' });
      }

      const extractedCode = extractOtpFromSmsText(smsText);
      if (!extractedCode) {
        return res.status(422).json({
          error: 'Tidak ditemukan kode OTP 4-8 digit pada isi SMS.',
        });
      }

      const cleanTargetDigits = rawPhone.replace(/[^0-9]/g, '');
      const userOrders = await db
        .select()
        .from(connectOrders)
        .where(and(eq(connectOrders.userId, userId), eq(connectOrders.orderStatus, 'active')))
        .orderBy(desc(connectOrders.createdAt));

      const matchedOrder =
        userOrders.find((o) => {
          const orderDigits = o.fullNumber.replace(/[^0-9]/g, '');
          return (
            cleanTargetDigits &&
            (orderDigits === cleanTargetDigits ||
              orderDigits.endsWith(cleanTargetDigits) ||
              cleanTargetDigits.endsWith(orderDigits))
          );
        }) || userOrders[0];

      if (!matchedOrder) {
        return res.status(404).json({ error: 'Tidak ada nomor aktif yang cocok untuk akun ini.' });
      }

      await db
        .update(connectOrders)
        .set({
          lastActivationCode: extractedCode,
          activationCodeStatus: 'otp_received',
          updatedAt: new Date(),
        })
        .where(eq(connectOrders.id, matchedOrder.id));

      await db.insert(connectNotifications).values({
        userId,
        title: `OTP Masuk Otomatis · ${extractedCode}`,
        message: `Dari ${sender} untuk ${matchedOrder.fullNumber}: Kode ${extractedCode} ("${smsText.slice(
          0,
          120
        )}")`,
        type: 'success',
      });

      await db.insert(connectOtpRecords).values({
        orderId: matchedOrder.id,
        userId,
        source: 'sms_forwarder',
        sender,
        phoneNumber: matchedOrder.fullNumber,
        otpCode: extractedCode,
        messageSnippet: smsText.slice(0, 160),
        verified: true,
      });

      res.json({
        ok: true,
        orderId: matchedOrder.id,
        fullNumber: matchedOrder.fullNumber,
        extractedOtp: extractedCode,
      });
    } catch (error) {
      console.error('Inbound OTP webhook error:', error);
      res.status(500).json({ error: 'Gagal memproses webhook OTP masuk.' });
    }
  }
);

connectRouter.post('/orders/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);
    const existing = await db
      .select()
      .from(connectOrders)
      .where(
        and(eq(connectOrders.id, orderId), eq(connectOrders.userId, req.dbUser.id))
      )
      .limit(1);

    if (!existing.length) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    const order = existing[0];

    // Official Nomerin Reseller Order Cancellation (POST /v1/orders/{order_id}/cancel)
    if (order.providerCode === 'nomerin' && order.providerOrderId) {
      if (['refunded', 'cancelled', 'failed', 'success'].includes(order.orderStatus)) {
        return res.status(400).json({
          error: `Pesanan berstatus "${order.orderStatus}" tidak dapat dibatalkan.`,
        });
      }

      const cancelRes = await cancelNomerinOrder(order.providerOrderId);
      if (!cancelRes.ok) {
        return res.status(cancelRes.httpStatus >= 400 ? cancelRes.httpStatus : 400).json({
          error: cancelRes.errorMessage || 'Pembatalan pesanan ditolak oleh Nomerin.',
          errorCode: cancelRes.errorCode,
          cancelAvailableAt: order.cancelAvailableAt,
        });
      }

      const nm = cancelRes.data;
      const updated = await db
        .update(connectOrders)
        .set({
          orderStatus: nm?.status || 'refunded',
          activationCodeStatus: 'refunded',
          providerRawJson: (nm as unknown as Record<string, unknown>) || order.providerRawJson,
          updatedAt: new Date(),
        })
        .where(eq(connectOrders.id, orderId))
        .returning();

      await db
        .update(connectPayments)
        .set({ paymentStatus: 'refunded' })
        .where(eq(connectPayments.orderId, orderId));

      const refreshedBal = await getNomerinBalance().catch(() => null);
      if (refreshedBal?.ok && typeof refreshedBal.data?.balance === 'number') {
        await db
          .update(connectProviders)
          .set({
            providerBalanceIdr: Math.round(refreshedBal.data.balance),
            providerCurrency: refreshedBal.data.currency || 'IDR',
            lastSyncAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(connectProviders.code, 'primary_telecom_api'));
      }

      await db.insert(connectNotifications).values({
        userId: req.dbUser.id,
        title: `Order Nomerin Dibatalkan & Refund · ${order.referenceCode}`,
        message: `Pesanan Nomerin #${order.providerOrderId} (${order.fullNumber}) berhasil dibatalkan dan saldo dikembalikan.`,
        type: 'warning',
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'NOMERIN_ORDER_CANCEL',
        'GENVAR CONNECT',
        `Cancelled Nomerin order #${order.providerOrderId}`
      );

      return res.json({ ok: true, order: updated[0], nomerinOrder: nm });
    }

    if (!['awaiting_payment', 'active'].includes(order.orderStatus)) {
      return res.status(400).json({ error: 'Nomor ini sudah dibatalkan atau diselesaikan sebelumnya.' });
    }

    await db
      .update(connectOrders)
      .set({ orderStatus: 'cancelled', updatedAt: new Date() })
      .where(eq(connectOrders.id, orderId));

    if (order.inventoryId) {
      await db
        .update(connectInventory)
        .set({
          stockStatus: 'available',
          lockedByUserId: null,
          lockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(connectInventory.id, order.inventoryId));
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Gagal membatalkan pesanan.' });
  }
});

// Activation code & order status check STRICTLY for the authenticated owner
connectRouter.post('/orders/:id/check-code', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const orderId = Number(req.params.id);

    const existing = await db
      .select()
      .from(connectOrders)
      .where(
        and(eq(connectOrders.id, orderId), eq(connectOrders.userId, req.dbUser.id))
      )
      .limit(1);

    if (!existing.length) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan atau bukan milik akun Anda.' });
    }
    const order = existing[0];

    // Official Nomerin Order Polling (GET /v1/orders/{order_id})
    if (order.providerCode === 'nomerin' && order.providerOrderId) {
      const apiRes = await getNomerinOrder(order.providerOrderId);
      if (!apiRes.ok || !apiRes.data) {
        return res.status(apiRes.httpStatus >= 400 ? apiRes.httpStatus : 502).json({
          status: 'error',
          activationCode: order.lastActivationCode || '',
          message: apiRes.errorMessage || 'Gagal memeriksa status pesanan ke API Nomerin.',
        });
      }

      const nm = apiRes.data;
      const otpCodes = Array.isArray(nm.otp_codes) ? nm.otp_codes.map(String) : [];
      const primaryOtp = String(
        nm.otp_code || (otpCodes.length > 0 ? otpCodes[otpCodes.length - 1] : '') || order.lastActivationCode || ''
      ).trim();
      const nextNumber = nm.number ? String(nm.number).trim() : order.fullNumber;
      const nextActivationStatus = primaryOtp
        ? 'otp_received'
        : nm.status === 'refunded'
        ? 'refunded'
        : nm.status === 'failed'
        ? 'failed'
        : nm.number
        ? 'waiting_otp'
        : 'processing';

      const updated = await db
        .update(connectOrders)
        .set({
          fullNumber: nextNumber,
          orderStatus: nm.status || order.orderStatus,
          lastActivationCode: primaryOtp,
          otpCodesJson: otpCodes.length > 0 ? otpCodes : order.otpCodesJson,
          activationCodeStatus: nextActivationStatus,
          cancelAvailableAt: nm.cancel_available_at
            ? new Date(nm.cancel_available_at)
            : order.cancelAvailableAt,
          expiresAt: nm.expires_at ? new Date(nm.expires_at) : order.expiresAt,
          failureReason: nm.failure_reason ? String(nm.failure_reason) : order.failureReason,
          providerRawJson: (nm as unknown as Record<string, unknown>) || order.providerRawJson,
          updatedAt: new Date(),
        })
        .where(eq(connectOrders.id, order.id))
        .returning();

      if (nm.status === 'success' || primaryOtp) {
        await db
          .update(connectPayments)
          .set({ paymentStatus: 'paid_verified', paidAt: new Date() })
          .where(eq(connectPayments.orderId, order.id));
      } else if (nm.status === 'refunded' || nm.status === 'failed' || nm.status === 'expired') {
        await db
          .update(connectPayments)
          .set({
            paymentStatus:
              nm.status === 'refunded'
                ? 'refunded'
                : nm.status === 'expired'
                ? 'expired'
                : 'failed',
          })
          .where(eq(connectPayments.orderId, order.id));
        const refreshedBal = await getNomerinBalance().catch(() => null);
        if (refreshedBal?.ok && typeof refreshedBal.data?.balance === 'number') {
          await db
            .update(connectProviders)
            .set({
              providerBalanceIdr: Math.round(refreshedBal.data.balance),
              lastSyncAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(connectProviders.code, 'primary_telecom_api'));
        }
      }

      if (primaryOtp && primaryOtp !== order.lastActivationCode) {
        await db.insert(connectNotifications).values({
          userId: req.dbUser.id,
          title: `SMS OTP Nomerin Masuk · ${primaryOtp}`,
          message: `Kode OTP ${primaryOtp} diterima untuk ${nextNumber} (${order.serviceName}).`,
          type: 'success',
        });

        await db.insert(connectOtpRecords).values({
          orderId: order.id,
          userId: req.dbUser.id,
          source: 'nomerin_poll',
          sender: order.serviceName,
          phoneNumber: nextNumber,
          otpCode: primaryOtp,
          messageSnippet: `Nomerin GET /v1/orders/${order.providerOrderId}`,
          verified: true,
        });
      }

      return res.json({
        status: nextActivationStatus,
        orderStatus: nm.status,
        fullNumber: nextNumber,
        activationCode: primaryOtp,
        otpCodes,
        order: updated[0],
        message: primaryOtp
          ? `Kode OTP diterima dari Nomerin: ${primaryOtp}`
          : nm.status === 'refunded'
          ? 'Pesanan dibatalkan / saldo dikembalikan oleh Nomerin.'
          : nm.status === 'failed'
          ? `Pesanan gagal: ${nm.failure_reason || 'Gagal oleh provider.'}`
          : nm.number
          ? `Nomor ${nextNumber} siap — menunggu SMS OTP masuk dari Nomerin.`
          : 'Pesanan sedang diproses oleh Nomerin untuk menerbitkan nomor.',
      });
    }

    if (order.orderStatus !== 'active' && order.orderStatus !== 'payment_confirmed') {
      return res.status(400).json({
        error: 'Status kode aktivasi hanya dapat diperiksa setelah pembayaran terverifikasi dan pesanan aktif.',
      });
    }

    if (order.lastActivationCode && order.activationCodeStatus === 'otp_received') {
      return res.json({
        status: 'otp_received',
        activationCode: order.lastActivationCode,
        message: 'Kode OTP diterima otomatis melalui SMS Webhook.',
      });
    }

    const providers = await db.select().from(connectProviders).limit(1);
    const provider = providers[0];
    if (!provider || !hasNomerinApiKey(provider.apiKeyEnvVar)) {
      return res.json({
        status: 'waiting_otp',
        activationCode: order.lastActivationCode || '',
        message: order.lastActivationCode
          ? `Kode OTP tersimpan: ${order.lastActivationCode}`
          : 'Menunggu SMS OTP otomatis masuk melalui Webhook pribadi Anda atau API penyedia resmi.',
      });
    }

    const apiRes = await callAuthorizedProviderApi(
      provider.apiBaseUrl,
      provider.apiKeyEnvVar,
      `/orders/${encodeURIComponent(order.providerOrderId || order.referenceCode)}/activation-status`,
      'GET'
    );

    if (!apiRes.ok) {
      return res.json({
        status: apiRes.status,
        message:
          apiRes.error ||
          'Penyedia nomor eksternal belum terhubung di backend. Hubungkan API Key penyedia resmi untuk sinkronisasi kode aktivasi nyata.',
        activationCode: order.lastActivationCode || '',
      });
    }

    const payload = apiRes.data as { code?: string; status?: string };
    const code = payload?.code ? String(payload.code) : order.lastActivationCode;
    await db
      .update(connectOrders)
      .set({
        activationCodeStatus: payload?.status || 'synced',
        lastActivationCode: code || '',
        updatedAt: new Date(),
      })
      .where(eq(connectOrders.id, order.id));

    res.json({
      status: 'connected',
      activationCode: code,
      message: code ? 'Kode aktivasi disinkronkan dari penyedia resmi.' : 'Menunggu pesan aktivasi dari penyedia.',
    });
  } catch (error) {
    console.error('Check activation code error:', error);
    res.status(500).json({ error: 'Gagal memeriksa status kode aktivasi.' });
  }
});

connectRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .update(connectNotifications)
      .set({ isRead: true })
      .where(
        and(eq(connectNotifications.id, id), eq(connectNotifications.userId, req.dbUser.id))
      );
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification read error:', error);
    res.status(500).json({ error: 'Gagal menandai notifikasi.' });
  }
});

// ==========================================
// 4. PAYMENT WEBHOOK ENDPOINT (HMAC-SHA256 VERIFIED)
// ==========================================
async function applyVerifiedPaymentWebhook(
  invoiceNumber: string,
  eventStatus: 'paid' | 'failed' | 'refunded',
  payload: Record<string, unknown>
) {
  const paymentRows = await db
    .select()
    .from(connectPayments)
    .where(eq(connectPayments.invoiceNumber, invoiceNumber))
    .limit(1);

  if (!paymentRows.length) return { found: false as const };
  const payment = paymentRows[0];

  const orderRows = await db
    .select()
    .from(connectOrders)
    .where(eq(connectOrders.id, payment.orderId))
    .limit(1);
  if (!orderRows.length) return { found: false as const };
  const order = orderRows[0];

  if (eventStatus === 'paid') {
    const expiresAt =
      order.orderType === 'rental' && order.durationDays > 0
        ? new Date(Date.now() + order.durationDays * 86400 * 1000)
        : null;

    await db
      .update(connectPayments)
      .set({
        paymentStatus: 'paid_verified',
        webhookVerified: true,
        webhookPayload: payload,
        paidAt: new Date(),
      })
      .where(eq(connectPayments.id, payment.id));

    await db
      .update(connectOrders)
      .set({
        orderStatus: 'active',
        activationCodeStatus: 'ready_for_activation',
        expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(connectOrders.id, order.id));

    if (order.inventoryId) {
      await db
        .update(connectInventory)
        .set({ stockStatus: 'assigned', lockedUntil: null, updatedAt: new Date() })
        .where(eq(connectInventory.id, order.inventoryId));
    }

    await db.insert(connectNotifications).values({
      userId: order.userId,
      title: `Pembayaran Terverifikasi · ${order.referenceCode}`,
      message: `Invoice ${invoiceNumber} telah diverifikasi webhook. Nomor ${order.fullNumber} kini berstatus AKTIF.`,
      type: 'success',
    });
  } else if (eventStatus === 'refunded') {
    await db
      .update(connectPayments)
      .set({ paymentStatus: 'refunded', webhookVerified: true, webhookPayload: payload })
      .where(eq(connectPayments.id, payment.id));

    await db
      .update(connectOrders)
      .set({ orderStatus: 'refunded', updatedAt: new Date() })
      .where(eq(connectOrders.id, order.id));

    if (order.inventoryId) {
      await db
        .update(connectInventory)
        .set({ stockStatus: 'available', lockedByUserId: null, lockedUntil: null })
        .where(eq(connectInventory.id, order.inventoryId));
    }
  } else {
    await db
      .update(connectPayments)
      .set({ paymentStatus: 'failed', webhookVerified: true, webhookPayload: payload })
      .where(eq(connectPayments.id, payment.id));
    await db
      .update(connectOrders)
      .set({ orderStatus: 'cancelled', updatedAt: new Date() })
      .where(eq(connectOrders.id, order.id));
    if (order.inventoryId) {
      await db
        .update(connectInventory)
        .set({ stockStatus: 'available', lockedByUserId: null, lockedUntil: null })
        .where(eq(connectInventory.id, order.inventoryId));
    }
  }

  return { found: true as const, orderId: order.id };
}

connectRouter.post(
  '/payments/webhook',
  rateLimit('connect_webhook', 60, 60_000),
  async (req, res) => {
    try {
      const signature = String(req.headers['x-genvar-signature'] || '');
      const rawBody = JSON.stringify(req.body || {});
      if (!verifyWebhookSignature(rawBody, signature)) {
        return res.status(401).json({
          error: 'Invalid or missing webhook signature (x-genvar-signature). Payment NOT confirmed.',
        });
      }

      const invoiceNumber = String(req.body.invoiceNumber || '');
      const status =
        req.body.status === 'refunded'
          ? 'refunded'
          : req.body.status === 'failed'
          ? 'failed'
          : 'paid';

      const applied = await applyVerifiedPaymentWebhook(invoiceNumber, status, req.body);
      if (!applied.found) {
        return res.status(404).json({ error: 'Invoice not found' });
      }
      res.json({ ok: true, verified: true, orderId: applied.orderId });
    } catch (error) {
      console.error('Webhook processing error:', error);
      res.status(500).json({ error: 'Webhook processing failed' });
    }
  }
);

// ==========================================
// 5. ADMIN & RBAC PROTECTED MANAGEMENT
// ==========================================
connectRouter.get(
  '/admin/overview',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureConnectBootstrap();
      await releaseExpiredLocks();

      const [
        allUsers,
        countries,
        services,
        providers,
        inventory,
        orders,
        payments,
        settingsRows,
        logs,
        apiLogs,
        otpRecords,
      ] = await Promise.all([
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(connectCountries).orderBy(asc(connectCountries.sortOrder)),
        db.select().from(connectServices).orderBy(asc(connectServices.id)),
        db.select().from(connectProviders).orderBy(asc(connectProviders.id)),
        db.select().from(connectInventory).orderBy(desc(connectInventory.createdAt)),
        db.select().from(connectOrders).orderBy(desc(connectOrders.createdAt)),
        db.select().from(connectPayments).orderBy(desc(connectPayments.createdAt)),
        db.select().from(connectSettings).limit(1),
        db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(40),
        db.select().from(connectApiLogs).orderBy(desc(connectApiLogs.createdAt)).limit(50),
        db.select().from(connectOtpRecords).orderBy(desc(connectOtpRecords.receivedAt)).limit(50),
      ]);

      const verifiedRevenueIdr = payments
        .filter((p) => p.paymentStatus === 'paid_verified' && p.amountIdr > 0)
        .reduce((sum, p) => sum + p.amountIdr, 0);
      const pendingConfirmationIdr = payments
        .filter((p) => p.paymentStatus === 'awaiting_confirmation' && p.amountIdr > 0)
        .reduce((sum, p) => sum + p.amountIdr, 0);
      const refundedTotalIdr = payments
        .filter((p) => p.paymentStatus === 'refunded' && p.amountIdr > 0)
        .reduce((sum, p) => sum + p.amountIdr, 0);
      const freeOrdersCount = orders.filter((o) => o.amountIdr === 0).length;
      const paidOrdersCount = orders.filter((o) => o.amountIdr > 0).length;

      const maskedProviders = providers.map((p) => {
        const keyPresent = hasNomerinApiKey(p.apiKeyEnvVar);
        return {
          ...p,
          apiBaseUrl: p.apiBaseUrl || resolveNomerinBaseUrl(p.apiBaseUrl),
          hasServerKey: keyPresent,
        };
      });

      const safeUsers = allUsers.map((u) => ({
        id: u.id,
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        role: u.role,
        creatorTier: u.creatorTier,
        createdAt: u.createdAt,
      }));

      res.json({
        stats: {
          customers: allUsers.length,
          countries: countries.length,
          servicesEnabled: services.filter((s) => s.isEnabled).length,
          availableInventory: inventory.filter((i) => i.stockStatus === 'available').length,
          totalOrders: orders.length,
          freeOrdersCount,
          paidOrdersCount,
          verifiedRevenueIdr,
          pendingConfirmationIdr,
          refundedTotalIdr,
        },
        users: safeUsers,
        countries,
        services,
        providers: maskedProviders,
        inventory,
        orders,
        payments,
        settings: settingsRows[0] || null,
        logs,
        apiLogs,
        otpRecords,
        databaseInfo: getDatabaseTargetInfo(),
      });
    } catch (error) {
      console.error('Connect admin overview error:', error);
      res.status(500).json({ error: 'Gagal memuat Admin GENVAR CONNECT.' });
    }
  }
);

// Admin RBAC: Manage Customer & Admin Roles
connectRouter.put(
  '/admin/users/:id/role',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const targetId = Number(req.params.id);
      const nextRole = String(req.body.role || '').trim();
      if (!['user', 'admin_gjtv', 'super_admin'].includes(nextRole)) {
        return res.status(400).json({ error: 'Role tidak valid.' });
      }
      const existing = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      }
      if (OWNER_EMAILS.includes(existing[0].email.toLowerCase()) && nextRole !== 'super_admin') {
        return res.status(403).json({ error: 'Peran pemilik utama tidak dapat diturunkan.' });
      }
      const updated = await db
        .update(users)
        .set({ role: nextRole, updatedAt: new Date() })
        .where(eq(users.id, targetId))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'UPDATE_USER_ROLE',
        'GENVAR CONNECT',
        `User #${targetId} (${existing[0].email}) -> ${nextRole}`
      );
      res.json({ user: updated[0] });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({ error: 'Gagal memperbarui peran pengguna.' });
    }
  }
);

// Countries CRUD
connectRouter.post(
  '/admin/countries',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { isoCode, nameId, nameEn, flagEmoji, dialCode, currency, basePriceIdr, rentalPricePerDayIdr } =
        req.body;
      if (!isoCode || !nameId || !dialCode) {
        return res.status(400).json({ error: 'Kode ISO, nama negara, dan kode telepon wajib diisi.' });
      }
      const inserted = await db
        .insert(connectCountries)
        .values({
          isoCode: String(isoCode).toUpperCase().slice(0, 4),
          nameId: String(nameId).trim(),
          nameEn: String(nameEn || nameId).trim(),
          flagEmoji: String(flagEmoji || '🌐').trim(),
          dialCode: String(dialCode).trim().startsWith('+')
            ? String(dialCode).trim()
            : `+${String(dialCode).trim()}`,
          currency: String(currency || 'IDR').trim(),
          basePriceIdr: 0,
          rentalPricePerDayIdr: 0,
          isAvailable: true,
        })
        .returning();
      res.status(201).json({ country: inserted[0] });
    } catch (error) {
      console.error('Add country error:', error);
      res.status(500).json({ error: 'Gagal menambahkan negara.' });
    }
  }
);

connectRouter.put(
  '/admin/countries/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { isAvailable, basePriceIdr, rentalPricePerDayIdr, dialCode, nameId, nameEn } = req.body;
      const updated = await db
        .update(connectCountries)
        .set({
          isAvailable: typeof isAvailable === 'boolean' ? isAvailable : undefined,
          basePriceIdr: typeof basePriceIdr === 'number' ? basePriceIdr : undefined,
          rentalPricePerDayIdr:
            typeof rentalPricePerDayIdr === 'number' ? rentalPricePerDayIdr : undefined,
          dialCode: dialCode ? String(dialCode) : undefined,
          nameId: nameId ? String(nameId) : undefined,
          nameEn: nameEn ? String(nameEn) : undefined,
          updatedAt: new Date(),
        })
        .where(eq(connectCountries.id, id))
        .returning();
      res.json({ country: updated[0] });
    } catch (error) {
      console.error('Update country error:', error);
      res.status(500).json({ error: 'Gagal memperbarui negara.' });
    }
  }
);

// Services toggle / edit
connectRouter.put(
  '/admin/services/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { isEnabled, supportedDurationsDays, defaultPriceMultiplier, compatibilityNotice } =
        req.body;
      const updated = await db
        .update(connectServices)
        .set({
          isEnabled: typeof isEnabled === 'boolean' ? isEnabled : undefined,
          supportedDurationsDays: supportedDurationsDays
            ? String(supportedDurationsDays)
            : undefined,
          defaultPriceMultiplier:
            typeof defaultPriceMultiplier === 'number' ? defaultPriceMultiplier : undefined,
          compatibilityNotice: compatibilityNotice
            ? String(compatibilityNotice)
            : undefined,
          updatedAt: new Date(),
        })
        .where(eq(connectServices.id, id))
        .returning();
      res.json({ service: updated[0] });
    } catch (error) {
      console.error('Update service error:', error);
      res.status(500).json({ error: 'Gagal memperbarui layanan.' });
    }
  }
);

// Providers API Config & Live Sync Check
connectRouter.put(
  '/admin/providers/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { name, apiBaseUrl, apiKeyEnvVar, supportsPurchase, supportsRental } = req.body;
      const updated = await db
        .update(connectProviders)
        .set({
          name: name ? String(name).trim() : undefined,
          apiBaseUrl: typeof apiBaseUrl === 'string' ? apiBaseUrl.trim() : undefined,
          apiKeyEnvVar: apiKeyEnvVar ? String(apiKeyEnvVar).trim() : undefined,
          supportsPurchase:
            typeof supportsPurchase === 'boolean' ? supportsPurchase : undefined,
          supportsRental: typeof supportsRental === 'boolean' ? supportsRental : undefined,
          updatedAt: new Date(),
        })
        .where(eq(connectProviders.id, id))
        .returning();
      res.json({ provider: updated[0] });
    } catch (error) {
      console.error('Update provider error:', error);
      res.status(500).json({ error: 'Gagal memperbarui konfigurasi penyedia.' });
    }
  }
);

connectRouter.post(
  '/admin/providers/:id/sync',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const rows = await db
        .select()
        .from(connectProviders)
        .where(eq(connectProviders.id, id))
        .limit(1);
      if (!rows.length) {
        return res.status(404).json({ error: 'Penyedia tidak ditemukan.' });
      }
      const p = rows[0];
      const balCheck = await getNomerinBalance({
        providerBaseUrl: p.apiBaseUrl,
        apiKeyEnvVar: p.apiKeyEnvVar,
      });

      const resolvedUrl = resolveNomerinBaseUrl(p.apiBaseUrl);
      await db
        .update(connectProviders)
        .set({
          apiBaseUrl: p.apiBaseUrl || resolvedUrl,
          connectionStatus: balCheck.ok
            ? 'connected'
            : !balCheck.configured
            ? 'unconnected'
            : 'demo',
          providerBalanceIdr:
            balCheck.ok && typeof balCheck.data?.balance === 'number'
              ? Math.round(balCheck.data.balance)
              : p.providerBalanceIdr,
          providerCurrency: balCheck.data?.currency || p.providerCurrency || 'IDR',
          lastSyncAt: new Date(),
          lastError: balCheck.ok ? '' : balCheck.errorMessage || '',
          updatedAt: new Date(),
        })
        .where(eq(connectProviders.id, id));

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'PROVIDER_SYNC_CHECK',
        'GENVAR CONNECT',
        balCheck.ok
          ? `Connected to Nomerin (${balCheck.data?.currency || 'IDR'} ${balCheck.data?.balance ?? 0})`
          : balCheck.errorMessage || 'Unconnected'
      );

      res.json({
        ok: balCheck.ok,
        status: balCheck.ok ? 'connected' : balCheck.configured ? 'error' : 'unconnected',
        balance: balCheck.data || null,
        message: balCheck.ok
          ? `Terhubung ke Nomerin Reseller API! Saldo aktif: ${balCheck.data?.currency || 'IDR'} ${(
              balCheck.data?.balance ?? 0
            ).toLocaleString('id-ID')}.`
          : balCheck.errorMessage || 'Gagal terhubung ke API Nomerin.',
      });
    } catch (error) {
      console.error('Provider sync error:', error);
      res.status(500).json({ error: 'Gagal melakukan sinkronisasi penyedia.' });
    }
  }
);

// Inventory Management (Verified Admin Pool / Provider Numbers — NEVER auto-fabricated)
connectRouter.post(
  '/admin/inventory',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const {
        countryId,
        serviceId,
        nationalNumber,
        sourceType,
        transactionType,
        priceIdr,
        rentalDailyIdr,
        rentalDurationDays,
      } = req.body;

      const cRows = await db
        .select()
        .from(connectCountries)
        .where(eq(connectCountries.id, Number(countryId)))
        .limit(1);
      if (!cRows.length) {
        return res.status(400).json({ error: 'Negara tidak ditemukan.' });
      }
      const cleanDigits = String(nationalNumber || '').replace(/[^0-9]/g, '');
      if (cleanDigits.length < 6) {
        return res.status(400).json({ error: 'Nomor nasional minimal 6 digit angka.' });
      }
      const fullNumber = `${cRows[0].dialCode}${cleanDigits}`;

      const inserted = await db
        .insert(connectInventory)
        .values({
          countryId: Number(countryId),
          serviceId: Number(serviceId),
          fullNumber,
          nationalNumber: cleanDigits,
          sourceType: sourceType === 'sandbox_test' ? 'sandbox_test' : 'admin_verified',
          transactionType: ['purchase', 'rental', 'both'].includes(transactionType)
            ? transactionType
            : 'both',
          priceIdr: 0,
          rentalDailyIdr: 0,
          rentalDurationDays: Math.max(1, Number(rentalDurationDays) || 30),
          stockStatus: 'available',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADD_CONNECT_INVENTORY',
        'GENVAR CONNECT',
        `Added ${fullNumber} (${sourceType || 'admin_verified'})`
      );
      res.status(201).json({ item: inserted[0] });
    } catch (error) {
      console.error('Add inventory error:', error);
      res.status(500).json({ error: 'Gagal menambahkan nomor ke stok.' });
    }
  }
);

connectRouter.delete(
  '/admin/inventory/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await db.delete(connectInventory).where(eq(connectInventory.id, Number(req.params.id)));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete inventory error:', error);
      res.status(500).json({ error: 'Gagal menghapus stok.' });
    }
  }
);

// Admin Payment Verification / Refund / Order Status Update
connectRouter.post(
  '/admin/payments/:id/verify',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const paymentId = Number(req.params.id);
      const action = req.body.action === 'refunded' ? 'refunded' : 'paid';
      const rows = await db
        .select()
        .from(connectPayments)
        .where(eq(connectPayments.id, paymentId))
        .limit(1);
      if (!rows.length) return res.status(404).json({ error: 'Pembayaran tidak ditemukan.' });

      const payload = {
        invoiceNumber: rows[0].invoiceNumber,
        status: action,
        verifiedByAdmin: req.user!.email,
        verifiedAt: new Date().toISOString(),
      };
      const webhookSecret = (
        process.env.NOMERIN_WEBHOOK_SECRET ||
        process.env.CONNECT_WEBHOOK_SECRET ||
        ''
      ).trim();
      const sig = webhookSecret
        ? computeWebhookSignature(JSON.stringify(payload), webhookSecret)
        : crypto.randomBytes(6).toString('hex');

      await applyVerifiedPaymentWebhook(rows[0].invoiceNumber, action, {
        ...payload,
        hmacPreview: sig.slice(0, 12),
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_VERIFY_PAYMENT',
        'GENVAR CONNECT',
        `Invoice ${rows[0].invoiceNumber} -> ${action}`
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Verify payment error:', error);
      res.status(500).json({ error: 'Gagal memverifikasi pembayaran.' });
    }
  }
);

connectRouter.patch(
  '/admin/orders/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { orderStatus, lastActivationCode, activationCodeStatus } = req.body;
      const updated = await db
        .update(connectOrders)
        .set({
          orderStatus: orderStatus ? String(orderStatus) : undefined,
          lastActivationCode:
            typeof lastActivationCode === 'string' ? lastActivationCode : undefined,
          activationCodeStatus: activationCodeStatus
            ? String(activationCodeStatus)
            : undefined,
          updatedAt: new Date(),
        })
        .where(eq(connectOrders.id, id))
        .returning();
      res.json({ order: updated[0] });
    } catch (error) {
      console.error('Update order error:', error);
      res.status(500).json({ error: 'Gagal memperbarui status pesanan.' });
    }
  }
);

// Settings & Custom Logo Upload
connectRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureConnectBootstrap();
      const rows = await db.select().from(connectSettings).limit(1);
      if (!rows.length) return res.status(404).json({ error: 'Settings not found' });

      const {
        siteName,
        tagline,
        logoDataUrl,
        supportEmail,
        whatsappDisclaimer,
        sandboxModeEnabled,
      } = req.body;

      const updated = await db
        .update(connectSettings)
        .set({
          siteName: siteName ? String(siteName).trim() : rows[0].siteName,
          tagline: tagline ? String(tagline).trim() : rows[0].tagline,
          logoDataUrl:
            typeof logoDataUrl === 'string' ? logoDataUrl : rows[0].logoDataUrl,
          supportEmail: supportEmail
            ? String(supportEmail).trim()
            : rows[0].supportEmail,
          whatsappDisclaimer: whatsappDisclaimer
            ? String(whatsappDisclaimer).trim()
            : rows[0].whatsappDisclaimer,
          sandboxModeEnabled:
            typeof sandboxModeEnabled === 'boolean'
              ? sandboxModeEnabled
              : rows[0].sandboxModeEnabled,
          updatedAt: new Date(),
        })
        .where(eq(connectSettings.id, rows[0].id))
        .returning();

      res.json({ settings: updated[0] });
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({ error: 'Gagal memperbarui pengaturan GENVAR CONNECT.' });
    }
  }
);

// ==========================================
// 6. NOMERIN OFFICIAL WEBHOOK LOGS & CONNECTION TEST (ADMIN)
// ==========================================
connectRouter.post('/webhook/nomerin', handleNomerinWebhook);

connectRouter.get(
  '/admin/nomerin/logs',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const events = await db
        .select()
        .from(nomerinWebhookEvents)
        .orderBy(desc(nomerinWebhookEvents.receivedAt))
        .limit(100);

      const baseUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL.replace(/\/+$/, '')
          : `${req.protocol}://${req.get('host')}`;
      const isDevOrPreviewHost = /(localhost|127\.0\.0\.1|ais-dev-|ais-pre-)/i.test(baseUrl);
      const isHttps = baseUrl.toLowerCase().startsWith('https://');
      const isProductionDomain = isHttps && !isDevOrPreviewHost;

      const stats = {
        total: events.length,
        processed: events.filter((e) => e.processingStatus === 'processed').length,
        rejectedSignature: events.filter((e) => e.processingStatus === 'rejected_signature').length,
        orderNumber: events.filter((e) => e.eventType === 'order.number').length,
        orderOtp: events.filter((e) => e.eventType === 'order.otp').length,
        orderRefunded: events.filter((e) => e.eventType === 'order.refunded').length,
        orderFailed: events.filter((e) => e.eventType === 'order.failed').length,
        webhookTest: events.filter((e) => e.eventType === 'webhook.test').length,
      };

      res.json({
        webhookUrl: `${baseUrl}/webhook/nomerin`,
        webhookAliasUrl: `${baseUrl}/api/connect/webhook/nomerin`,
        isProductionDomain,
        hasWebhookSecret: Boolean(process.env.NOMERIN_WEBHOOK_SECRET),
        events,
        stats,
      });
    } catch (error) {
      console.error('Fetch Nomerin webhook logs error:', error);
      res.status(500).json({ error: 'Gagal memuat log Webhook Nomerin.' });
    }
  }
);

connectRouter.post(
  '/admin/nomerin/test-connection',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const port = Number(process.env.PORT) || 3000;
      const localTarget = `http://127.0.0.1:${port}/webhook/nomerin`;
      const secret = process.env.NOMERIN_WEBHOOK_SECRET || '';
      const ts = String(Math.floor(Date.now() / 1000));
      const deliveryId = `test-conn-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const payloadObj = {
        event: 'webhook.test',
        created_at: new Date().toISOString(),
        order: null,
      };
      const rawBody = JSON.stringify(payloadObj);

      if (!secret) {
        // Probe endpoint without secret to prove endpoint is mounted and enforcing HMAC (HTTP 401)
        const probeRes = await fetch(localTarget, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Nomerin-Event': 'webhook.test',
            'X-Nomerin-Delivery': deliveryId,
            'X-Nomerin-Timestamp': ts,
          },
          body: rawBody,
        });
        return res.json({
          ok: false,
          secretConfigured: false,
          endpointActive: probeRes.status === 401,
          httpStatus: probeRes.status,
          message:
            'Endpoint POST /webhook/nomerin aktif dan menolak payload tanpa signature (HTTP 401), namun NOMERIN_WEBHOOK_SECRET belum dikonfigurasi di Secrets server.',
        });
      }

      const sigHex = computeNomerinHmacHex(ts, rawBody, secret);
      const headers = {
        'Content-Type': 'application/json',
        'X-Nomerin-Event': 'webhook.test',
        'X-Nomerin-Delivery': deliveryId,
        'X-Nomerin-Timestamp': ts,
        'X-Nomerin-Signature': `t=${ts},v1=${sigHex}`,
      };

      const firstRes = await fetch(localTarget, {
        method: 'POST',
        headers,
        body: rawBody,
      });
      const firstBody = await firstRes.json().catch(() => ({}));

      // Second identical delivery to verify idempotency/deduplication prevents duplicate processing
      const dupRes = await fetch(localTarget, {
        method: 'POST',
        headers,
        body: rawBody,
      });
      const dupBody = await dupRes.json().catch(() => ({}));

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'TEST_NOMERIN_WEBHOOK',
        'GENVAR CONNECT',
        `status=${firstRes.status} dup=${Boolean(dupBody?.duplicate)}`
      );

      return res.json({
        ok: firstRes.ok && Boolean(firstBody?.ok),
        secretConfigured: true,
        endpointActive: true,
        httpStatus: firstRes.status,
        duplicateCheckPassed: dupRes.ok && Boolean(dupBody?.duplicate),
        eventId: firstBody?.eventId || null,
        message: firstRes.ok
          ? 'Koneksi Webhook Nomerin berhasil! Verifikasi HMAC-SHA256, penyimpanan DB, HTTP 200, dan pencegahan duplikat lulus.'
          : firstBody?.error || 'Tes webhook gagal.',
      });
    } catch (error) {
      console.error('Test Nomerin connection error:', error);
      res.status(500).json({ error: 'Gagal menjalankan pengujian koneksi Nomerin.' });
    }
  }
);

// ==========================================
// 7. OFFICIAL NOMERIN RESELLER REST API v1 INTEGRATION
// ==========================================
async function syncNomerinServicesToDb(
  nomerinServices: Array<{ id: number; code: string; name: string }>
) {
  if (!nomerinServices.length) return 0;
  const localServices = await db.select().from(connectServices);
  let synced = 0;

  for (const ns of nomerinServices) {
    const codeNorm = String(ns.code || '').toLowerCase().trim();
    const nameNorm = String(ns.name || '').toLowerCase().trim();
    const matched = localServices.find(
      (ls) =>
        ls.nomerinServiceId === ns.id ||
        ls.slug.toLowerCase() === codeNorm ||
        ls.name.toLowerCase() === nameNorm ||
        (codeNorm === 'wa' && ls.slug === 'whatsapp') ||
        (codeNorm === 'whatsapp_business' && ls.slug === 'whatsapp_business')
    );

    if (matched) {
      if (matched.nomerinServiceId !== ns.id) {
        await db
          .update(connectServices)
          .set({ nomerinServiceId: ns.id, updatedAt: new Date() })
          .where(eq(connectServices.id, matched.id));
        synced++;
      }
    } else if (codeNorm && ns.name) {
      await db
        .insert(connectServices)
        .values({
          slug: codeNorm,
          name: ns.name,
          category: 'Nomerin Live Service',
          description: `Layanan virtual number ${ns.name} tersinkron dari Nomerin Reseller API.`,
          compatibilityNotice:
            'Harga dan ketersediaan mengikuti penawaran live Nomerin (/v1/offers).',
          isPrimary: false,
          isEnabled: true,
          defaultPriceMultiplier: 100,
          supportedDurationsDays: '1',
          nomerinServiceId: ns.id,
        })
        .onConflictDoNothing();
      synced++;
    }
  }
  return synced;
}

async function syncNomerinCountriesToDb(
  nomerinCountries: Array<{ id: number; code: string; name: string }>
) {
  if (!nomerinCountries.length) return [];
  const localCountries = await db.select().from(connectCountries);
  const enriched = [];

  for (const nc of nomerinCountries) {
    const codeNorm = String(nc.code || '').replace(/^\+/, '').toLowerCase().trim();
    const nameNorm = String(nc.name || '').toLowerCase().trim();
    const matched = localCountries.find(
      (lc) =>
        lc.nomerinCountryId === nc.id ||
        lc.isoCode.toLowerCase() === codeNorm ||
        lc.dialCode.replace(/^\+/, '') === codeNorm ||
        lc.nameEn.toLowerCase() === nameNorm ||
        lc.nameId.toLowerCase() === nameNorm
    );

    if (matched && matched.nomerinCountryId !== nc.id) {
      await db
        .update(connectCountries)
        .set({ nomerinCountryId: nc.id, updatedAt: new Date() })
        .where(eq(connectCountries.id, matched.id));
    }

    enriched.push({
      ...nc,
      flagEmoji: matched?.flagEmoji || '🌐',
      dialCode: matched?.dialCode || '',
    });
  }
  return enriched;
}

// Live Nomerin Services (GET /v1/services)
connectRouter.get('/nomerin/services', async (_req, res) => {
  try {
    await ensureConnectBootstrap();
    const svcRes = await getNomerinServices();
    if (!svcRes.ok) {
      return res.status(svcRes.configured ? 502 : 503).json({
        configured: svcRes.configured,
        error: svcRes.errorMessage || 'Gagal memuat layanan dari API Nomerin.',
        errorCode: svcRes.errorCode,
        services: [],
      });
    }

    const list = Array.isArray(svcRes.data) ? svcRes.data : [];
    const syncedCount = await syncNomerinServicesToDb(list);
    res.json({ configured: true, services: list, syncedCount });
  } catch (error) {
    console.error('Nomerin services error:', error);
    res.status(500).json({ error: 'Gagal memuat layanan Nomerin.' });
  }
});

// Live Nomerin Countries for a Service (GET /v1/countries?service_id=...)
connectRouter.get('/nomerin/countries', async (req, res) => {
  try {
    await ensureConnectBootstrap();
    const serviceId = Number(req.query.serviceId || req.query.service_id || 0);
    if (!serviceId) {
      return res.status(400).json({ error: 'Parameter serviceId wajib diisi.' });
    }

    const countryRes = await getNomerinCountries(serviceId);
    if (!countryRes.ok) {
      return res.status(countryRes.configured ? 502 : 503).json({
        configured: countryRes.configured,
        error: countryRes.errorMessage || 'Gagal memuat negara dari API Nomerin.',
        errorCode: countryRes.errorCode,
        countries: [],
      });
    }

    const rawList = Array.isArray(countryRes.data) ? countryRes.data : [];
    const countries = await syncNomerinCountriesToDb(rawList);
    res.json({ configured: true, serviceId, countries });
  } catch (error) {
    console.error('Nomerin countries error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar negara Nomerin.' });
  }
});

// Live Nomerin Offers for Service + Country (GET /v1/offers?service_id=...&country_id=...)
connectRouter.get('/nomerin/offers', async (req, res) => {
  try {
    const serviceId = Number(req.query.serviceId || req.query.service_id || 0);
    const countryId = Number(req.query.countryId || req.query.country_id || 0);
    if (!serviceId || !countryId) {
      return res.status(400).json({ error: 'Parameter serviceId dan countryId wajib diisi.' });
    }

    const offersRes = await getNomerinOffers(serviceId, countryId);
    if (!offersRes.ok || !offersRes.data) {
      return res.status(offersRes.configured ? 502 : 503).json({
        configured: offersRes.configured,
        error: offersRes.errorMessage || 'Gagal memuat penawaran harga Nomerin.',
        errorCode: offersRes.errorCode,
      });
    }

    res.json({
      configured: true,
      service: offersRes.data.service,
      country: offersRes.data.country,
      offers: Array.isArray(offersRes.data.offers) ? offersRes.data.offers : [],
    });
  } catch (error) {
    console.error('Nomerin offers error:', error);
    res.status(500).json({ error: 'Gagal memuat penawaran Nomerin.' });
  }
});

// Customer Checkout & Real Order Creation via Official Nomerin POST /v1/orders
connectRouter.post(
  '/nomerin/orders',
  requireAuth,
  rateLimit('nomerin_order', 15, 60_000),
  async (req: AuthRequest, res) => {
    try {
      if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const serviceId = Number(req.body.serviceId || req.body.service_id || 0);
      const countryId = Number(req.body.countryId || req.body.country_id || 0);
      const requestedPrice = Number(req.body.price || 0);
      const offerLabel = String(req.body.offerLabel || '').trim();
      const confirmRealPurchase = req.body.confirmRealPurchase === true;
      const clientIdempotencyKey = String(req.body.idempotencyKey || '').trim();

      if (!serviceId || !countryId || requestedPrice <= 0) {
        return res.status(400).json({
          error: 'serviceId, countryId, dan price penawaran yang valid wajib diisi.',
        });
      }
      if (!confirmRealPurchase) {
        return res.status(400).json({
          error: 'Konfirmasi eksplisit (confirmRealPurchase: true) diperlukan sebelum membuat pesanan Nomerin.',
        });
      }
      if (!hasNomerinApiKey()) {
        return res.status(503).json({
          error: 'API Key Nomerin belum dikonfigurasi di Secrets server.',
        });
      }

      // Prevent duplicate orders if client retries with same idempotencyKey
      const externalId = (
        clientIdempotencyKey ||
        `GC-NMR-${req.dbUser.id}-${Date.now().toString(36).toUpperCase()}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`
      ).slice(0, 64);

      const existingOrder = await db
        .select()
        .from(connectOrders)
        .where(
          and(
            eq(connectOrders.userId, req.dbUser.id),
            eq(connectOrders.referenceCode, externalId)
          )
        )
        .limit(1);

      if (existingOrder.length > 0) {
        return res.status(200).json({
          duplicate: true,
          order: existingOrder[0],
        });
      }

      // Server-side validation: verify live offer price & reseller balance before placing order
      const offersRes = await getNomerinOffers(serviceId, countryId);
      if (!offersRes.ok || !offersRes.data) {
        return res.status(502).json({
          error: offersRes.errorMessage || 'Gagal memverifikasi penawaran aktif di Nomerin.',
        });
      }

      const liveOffers = Array.isArray(offersRes.data.offers) ? offersRes.data.offers : [];
      const matchedOffer = liveOffers.find(
        (o) => Number(o.price) === requestedPrice && (!offerLabel || o.label === offerLabel)
      ) || liveOffers.find((o) => Number(o.price) === requestedPrice);

      if (!matchedOffer) {
        return res.status(409).json({
          error: 'Harga penawaran sudah berubah atau stok habis di Nomerin. Silakan muat ulang penawaran.',
        });
      }

      const balRes = await getNomerinBalance();
      if (!balRes.ok || !balRes.data) {
        return res.status(502).json({
          error: balRes.errorMessage || 'Gagal memeriksa saldo akun Nomerin.',
        });
      }
      if (Number(balRes.data.balance) < Number(matchedOffer.price)) {
        return res.status(402).json({
          error: `Saldo Nomerin tidak mencukupi (tersedia ${balRes.data.currency} ${Number(
            balRes.data.balance
          ).toLocaleString('id-ID')}, dibutuhkan ${Number(matchedOffer.price).toLocaleString(
            'id-ID'
          )}).`,
        });
      }

      // Place real order with Nomerin POST /v1/orders
      const createRes = await createNomerinOrder({
        serviceId,
        countryId,
        price: matchedOffer.price,
        externalId,
        idempotencyKey: externalId,
      });

      if (!createRes.ok || !createRes.data) {
        return res.status(createRes.httpStatus >= 400 ? createRes.httpStatus : 502).json({
          error: createRes.errorMessage || 'Gagal membuat pesanan pada API Nomerin.',
          errorCode: createRes.errorCode,
        });
      }

      const nm = createRes.data;
      const serviceName = nm.service?.name || offersRes.data.service?.name || 'Virtual Number';
      const countryName = nm.country?.name || offersRes.data.country?.name || 'International';
      const dialCode = nm.country?.code ? String(nm.country.code) : '';
      const issuedNumber = nm.number ? String(nm.number).trim() : 'Menunggu nomor dari Nomerin...';
      const primaryOtp = String(nm.otp_code || '').trim();
      const otpCodes = Array.isArray(nm.otp_codes) ? nm.otp_codes.map(String) : [];

      const dbOutcome = await db.transaction(async (tx) => {
        const insertedOrder = await tx
          .insert(connectOrders)
          .values({
            referenceCode: nm.external_id || externalId,
            userId: req.dbUser!.id,
            inventoryId: null,
            countryName,
            dialCode,
            fullNumber: issuedNumber,
            serviceName,
            orderType: 'purchase',
            durationDays: 1,
            amountIdr: Math.round(Number(nm.price || matchedOffer.price)),
            currency: 'IDR',
            orderStatus: nm.status || 'processing',
            providerCode: 'nomerin',
            providerOrderId: String(nm.id),
            nomerinServiceId: serviceId,
            nomerinCountryId: countryId,
            offerLabel: matchedOffer.label || offerLabel,
            activationCodeStatus: primaryOtp
              ? 'otp_received'
              : nm.number
              ? 'waiting_otp'
              : 'processing',
            lastActivationCode: primaryOtp,
            otpCodesJson: otpCodes,
            cancelAvailableAt: nm.cancel_available_at ? new Date(nm.cancel_available_at) : null,
            failureReason: nm.failure_reason ? String(nm.failure_reason) : '',
            providerRawJson: (nm as unknown as Record<string, unknown>) || {},
            expiresAt: nm.expires_at ? new Date(nm.expires_at) : null,
          })
          .returning();

        const initialPaymentStatus =
          nm.status === 'success'
            ? 'paid_verified'
            : nm.status === 'refunded'
            ? 'refunded'
            : nm.status === 'failed'
            ? 'failed'
            : 'awaiting_confirmation';

        const insertedPayment = await tx
          .insert(connectPayments)
          .values({
            orderId: insertedOrder[0].id,
            userId: req.dbUser!.id,
            invoiceNumber: `INV-${nm.external_id || externalId}`,
            paymentRef: `NMR-${nm.id}`,
            gatewayProvider: 'nomerin_reseller_api',
            paymentMethod: `Nomerin (${matchedOffer.label || 'Offer'})`,
            amountIdr: Math.round(Number(nm.price || matchedOffer.price)),
            paymentStatus: initialPaymentStatus,
            webhookVerified: false,
            paidAt: nm.status === 'success' ? new Date() : null,
          })
          .returning();

        await tx.insert(connectNotifications).values({
          userId: req.dbUser!.id,
          title: `Pesanan Nomerin #${nm.id} Dibuat`,
          message: nm.number
            ? `Nomor ${nm.number} (${serviceName} - ${countryName}) diterbitkan Nomerin. Menunggu SMS OTP.`
            : `Order #${nm.id} (${serviceName} - ${countryName}) sedang diproses Nomerin untuk penerbitan nomor.`,
          type: 'success',
        });

        const freshBal = await getNomerinBalance().catch(() => null);
        const syncedBalance =
          freshBal?.ok && typeof freshBal.data?.balance === 'number'
            ? Math.round(freshBal.data.balance)
            : Math.max(0, Math.round(Number(balRes.data!.balance) - Number(matchedOffer.price)));

        await tx
          .update(connectProviders)
          .set({
            connectionStatus: 'connected',
            providerBalanceIdr: syncedBalance,
            lastSyncAt: new Date(),
            lastError: '',
            updatedAt: new Date(),
          })
          .where(eq(connectProviders.code, 'primary_telecom_api'));

        return { order: insertedOrder[0], payment: insertedPayment[0] };
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'NOMERIN_ORDER_CREATED',
        'GENVAR CONNECT',
        `Nomerin #${nm.id} (${serviceName} / ${countryName} / Rp ${matchedOffer.price})`
      );

      res.status(201).json({
        order: dbOutcome.order,
        payment: dbOutcome.payment,
        nomerinOrder: nm,
      });
    } catch (error) {
      console.error('Create Nomerin order error:', error);
      res.status(500).json({ error: 'Gagal membuat pesanan Nomerin.' });
    }
  }
);

// Admin Nomerin API Status & Live Balance (GET /v1/balance + GET /v1/services)
connectRouter.get(
  '/admin/nomerin/status',
  requireAuth,
  requireOwnerOrAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureConnectBootstrap();
      const [balRes, svcRes, providers] = await Promise.all([
        getNomerinBalance(),
        getNomerinServices(),
        db.select().from(connectProviders).limit(1),
      ]);

      if (svcRes.ok && Array.isArray(svcRes.data)) {
        await syncNomerinServicesToDb(svcRes.data);
      }

      const provider = providers[0];
      if (provider) {
        await db
          .update(connectProviders)
          .set({
            apiBaseUrl: provider.apiBaseUrl || resolveNomerinBaseUrl(provider.apiBaseUrl),
            connectionStatus: balRes.ok
              ? 'connected'
              : !balRes.configured
              ? 'unconnected'
              : 'demo',
            providerBalanceIdr:
              balRes.ok && typeof balRes.data?.balance === 'number'
                ? Math.round(balRes.data.balance)
                : provider.providerBalanceIdr,
            providerCurrency: balRes.data?.currency || provider.providerCurrency || 'IDR',
            lastSyncAt: new Date(),
            lastError: balRes.ok ? '' : balRes.errorMessage || '',
            updatedAt: new Date(),
          })
          .where(eq(connectProviders.id, provider.id));
      }

      res.json({
        configured: hasNomerinApiKey(),
        hasApiKey: hasNomerinApiKey(),
        hasWebhookSecret: Boolean(process.env.NOMERIN_WEBHOOK_SECRET),
        hasStrongSessionSecret: hasStrongSessionSecretConfigured(),
        baseUrl: resolveNomerinBaseUrl(provider?.apiBaseUrl),
        balance: balRes.ok ? balRes.data : null,
        balanceError: balRes.ok ? null : balRes.errorMessage || 'Tidak dapat membaca saldo.',
        servicesCount: svcRes.ok && Array.isArray(svcRes.data) ? svcRes.data.length : 0,
        services: svcRes.ok && Array.isArray(svcRes.data) ? svcRes.data : [],
      });
    } catch (error) {
      console.error('Admin Nomerin status error:', error);
      res.status(500).json({ error: 'Gagal memeriksa status API Nomerin.' });
    }
  }
);

// Admin Nomerin Full Catalog Sync to DB
connectRouter.post(
  '/admin/nomerin/sync-catalog',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureConnectBootstrap();
      const [balRes, svcRes] = await Promise.all([
        getNomerinBalance(),
        getNomerinServices(),
      ]);

      if (!svcRes.ok || !Array.isArray(svcRes.data)) {
        return res.status(502).json({
          ok: false,
          error: svcRes.errorMessage || 'Gagal menyinkronkan katalog layanan Nomerin.',
        });
      }

      const syncedServices = await syncNomerinServicesToDb(svcRes.data);
      let syncedCountriesCount = 0;
      const waService =
        svcRes.data.find((s) => String(s.code).toLowerCase() === 'whatsapp') || svcRes.data[0];

      if (waService) {
        const cRes = await getNomerinCountries(waService.id);
        if (cRes.ok && Array.isArray(cRes.data)) {
          const enriched = await syncNomerinCountriesToDb(cRes.data);
          syncedCountriesCount = enriched.length;
        }
      }

      await db
        .update(connectProviders)
        .set({
          apiBaseUrl: resolveNomerinBaseUrl(),
          connectionStatus: balRes.ok ? 'connected' : 'demo',
          providerBalanceIdr:
            balRes.ok && typeof balRes.data?.balance === 'number'
              ? Math.round(balRes.data.balance)
              : 0,
          providerCurrency: balRes.data?.currency || 'IDR',
          lastSyncAt: new Date(),
          lastError: balRes.ok ? '' : balRes.errorMessage || '',
          updatedAt: new Date(),
        })
        .where(eq(connectProviders.code, 'primary_telecom_api'));

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'NOMERIN_CATALOG_SYNC',
        'GENVAR CONNECT',
        `Synced ${svcRes.data.length} services, ${syncedCountriesCount} countries`
      );

      res.json({
        ok: true,
        balance: balRes.ok ? balRes.data : null,
        totalServices: svcRes.data.length,
        syncedServices,
        syncedCountriesCount,
      });
    } catch (error) {
      console.error('Sync Nomerin catalog error:', error);
      res.status(500).json({ error: 'Gagal melakukan sinkronisasi katalog Nomerin.' });
    }
  }
);

