import crypto from 'crypto';
import { Router, type NextFunction, type Response } from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  recoveryAccounts,
  recoveryArticles,
  recoveryNotifications,
  recoveryPayments,
  recoveryServices,
  recoverySettings,
  recoveryTicketMessages,
  recoveryTickets,
  users,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import { hashPassword, verifyPassword } from '../lib/connect-engine.ts';
import {
  OFFICIAL_RECOVERY_PORTALS,
  RECOVERY_STATUS_LABELS,
  VALID_RECOVERY_CATEGORIES,
  VALID_RECOVERY_STATUSES,
  decryptSensitiveField,
  encryptSensitiveField,
  ensureRecoveryBootstrap,
  inspectForProhibitedCredentials,
  signRecoverySessionToken,
  validateEvidencePayload,
} from '../lib/recovery-engine.ts';
import { type AuthRequest, OWNER_EMAILS, requireAuth } from '../middleware/auth.ts';
import type { RecoveryCategoryId, RecoveryTicketStatus } from '../types/ecosystem.ts';

export const recoveryRouter = Router();

function isRecoveryAdminUser(req: AuthRequest): boolean {
  const email = (req.user?.email || '').toLowerCase();
  return (
    OWNER_EMAILS.includes(email) ||
    req.dbUser?.role === 'super_admin' ||
    req.dbUser?.role === 'admin_gjtv' ||
    req.dbUser?.role === 'recovery_admin'
  );
}

function requireRecoveryAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  if (!req.user || !req.dbUser) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!isRecoveryAdminUser(req)) {
    return res
      .status(403)
      .json({ error: 'Forbidden: Akses khusus administrator GENVAR RECOVERY.' });
  }
  next();
}

const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = authRateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    authRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function sanitizeTicketForResponse(
  row: typeof recoveryTickets.$inferSelect,
  payment?: typeof recoveryPayments.$inferSelect | null
) {
  return {
    id: row.id,
    ticketNumber: row.ticketNumber,
    userId: row.userId,
    serviceId: row.serviceId,
    category: row.category as RecoveryCategoryId,
    subject: row.subject,
    description: decryptSensitiveField(row.descriptionEncrypted),
    deviceOrPlatform: row.deviceOrPlatform,
    contactEmail: row.contactEmail,
    contactPhone: decryptSensitiveField(row.contactPhoneEncrypted),
    consentConfirmed: row.consentConfirmed,
    evidenceMetaJson: row.evidenceMetaJson,
    status: row.status as RecoveryTicketStatus,
    recoveryOutcomeVerified: row.recoveryOutcomeVerified,
    adminNotes: row.adminNotes,
    assignedAdminEmail: row.assignedAdminEmail,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    payment: payment || null,
  };
}

// ============================================================
// PUBLIC BOOTSTRAP (Settings, Enabled Services, Published Guides)
// ============================================================
recoveryRouter.get('/bootstrap', async (_req, res) => {
  try {
    await ensureRecoveryBootstrap();
    const [settingsRows, servicesRows, articlesRows] = await Promise.all([
      db.select().from(recoverySettings).limit(1),
      db
        .select()
        .from(recoveryServices)
        .where(eq(recoveryServices.isEnabled, true))
        .orderBy(asc(recoveryServices.sortOrder)),
      db
        .select()
        .from(recoveryArticles)
        .where(eq(recoveryArticles.isPublished, true))
        .orderBy(asc(recoveryArticles.sortOrder)),
    ]);

    res.json({
      settings: settingsRows[0] || null,
      services: servicesRows,
      articles: articlesRows,
      officialPortals: OFFICIAL_RECOVERY_PORTALS,
      statusLabels: RECOVERY_STATUS_LABELS,
    });
  } catch (error) {
    console.error('Recovery bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat konfigurasi GENVAR RECOVERY.' });
  }
});

// ============================================================
// CUSTOMER AUTHENTICATION (Email/Password + Profile)
// ============================================================
recoveryRouter.post('/auth/register', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`rec_reg:${clientIp}`, 12, 60_000)) {
      return res.status(429).json({ error: 'Terlalu banyak percobaan registrasi. Coba lagi nanti.' });
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Alamat email tidak valid.' });
    }
    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Nama lengkap wajib diisi (minimal 2 karakter).' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Kata sandi akun GENVAR RECOVERY minimal 8 karakter.' });
    }

    const existingAccount = await db
      .select()
      .from(recoveryAccounts)
      .where(eq(recoveryAccounts.email, email))
      .limit(1);
    if (existingAccount.length > 0) {
      return res.status(409).json({ error: 'Email ini sudah terdaftar di GENVAR RECOVERY. Silakan masuk.' });
    }

    const existingUsers = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let dbUser = existingUsers[0];
    if (!dbUser) {
      const uid = `rec_${crypto.randomUUID()}`;
      const isOwner = OWNER_EMAILS.includes(email);
      const insertedUser = await db
        .insert(users)
        .values({
          uid,
          email,
          displayName: fullName,
          role: isOwner ? 'super_admin' : 'user',
          creatorTier: isOwner ? 'verified_gold' : 'none',
          creatorProgram: 'GENVAR RECOVERY Customer',
        })
        .returning();
      dbUser = insertedUser[0];
    }

    const pwHash = hashPassword(password);
    const createdAcc = await db
      .insert(recoveryAccounts)
      .values({
        userId: dbUser.id,
        email,
        passwordHash: pwHash,
        fullName,
        phone,
        lastLoginAt: new Date(),
      })
      .returning();

    const token = signRecoverySessionToken({
      uid: dbUser.uid,
      userId: dbUser.id,
      email: dbUser.email,
    });

    await logActivity(
      dbUser.uid,
      dbUser.email,
      'RECOVERY_REGISTER',
      'GENVAR RECOVERY',
      `Registered customer account ${email}`
    );

    res.status(201).json({
      token,
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: dbUser.role,
        fullName: createdAcc[0].fullName,
        phone: createdAcc[0].phone,
      },
      isAdmin:
        OWNER_EMAILS.includes(email) ||
        ['super_admin', 'admin_gjtv', 'recovery_admin'].includes(dbUser.role),
    });
  } catch (error) {
    console.error('Recovery register error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan akun pelanggan.' });
  }
});

recoveryRouter.post('/auth/login', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`rec_login:${clientIp}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Tunggu 1 menit.' });
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }

    const foundAcc = await db
      .select()
      .from(recoveryAccounts)
      .where(eq(recoveryAccounts.email, email))
      .limit(1);
    if (!foundAcc.length || !verifyPassword(password, foundAcc[0].passwordHash)) {
      return res.status(401).json({ error: 'Email atau kata sandi salah.' });
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, foundAcc[0].userId))
      .limit(1);
    if (!userRows.length) {
      return res.status(401).json({ error: 'Profil pengguna tidak ditemukan.' });
    }
    const dbUser = userRows[0];

    await db
      .update(recoveryAccounts)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(recoveryAccounts.id, foundAcc[0].id));

    const token = signRecoverySessionToken({
      uid: dbUser.uid,
      userId: dbUser.id,
      email: dbUser.email,
    });

    res.json({
      token,
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        role: dbUser.role,
        fullName: foundAcc[0].fullName || dbUser.displayName,
        phone: foundAcc[0].phone,
      },
      isAdmin:
        OWNER_EMAILS.includes(email) ||
        ['super_admin', 'admin_gjtv', 'recovery_admin'].includes(dbUser.role),
    });
  } catch (error) {
    console.error('Recovery login error:', error);
    res.status(500).json({ error: 'Gagal memproses login.' });
  }
});

recoveryRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const accRows = await db
      .select({
        fullName: recoveryAccounts.fullName,
        phone: recoveryAccounts.phone,
        preferredLanguage: recoveryAccounts.preferredLanguage,
      })
      .from(recoveryAccounts)
      .where(eq(recoveryAccounts.userId, req.dbUser.id))
      .limit(1);

    res.json({
      user: {
        id: req.dbUser.id,
        uid: req.dbUser.uid,
        email: req.dbUser.email,
        displayName: req.dbUser.displayName,
        role: req.dbUser.role,
        fullName: accRows[0]?.fullName || req.dbUser.displayName,
        phone: accRows[0]?.phone || '',
        preferredLanguage: accRows[0]?.preferredLanguage || 'id',
      },
      isAdmin: isRecoveryAdminUser(req),
    });
  } catch (error) {
    console.error('Recovery me error:', error);
    res.status(500).json({ error: 'Gagal memuat profil.' });
  }
});

recoveryRouter.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const preferredLanguage = String(req.body?.preferredLanguage || 'id').trim();

    if (fullName) {
      await db
        .update(users)
        .set({ displayName: fullName, updatedAt: new Date() })
        .where(eq(users.id, req.dbUser.id));
    }

    const existingAcc = await db
      .select()
      .from(recoveryAccounts)
      .where(eq(recoveryAccounts.userId, req.dbUser.id))
      .limit(1);

    if (existingAcc.length > 0) {
      await db
        .update(recoveryAccounts)
        .set({
          fullName: fullName || existingAcc[0].fullName,
          phone: typeof req.body?.phone === 'string' ? phone : existingAcc[0].phone,
          preferredLanguage,
          updatedAt: new Date(),
        })
        .where(eq(recoveryAccounts.id, existingAcc[0].id));
    }

    res.json({ ok: true, fullName: fullName || req.dbUser.displayName, phone, preferredLanguage });
  } catch (error) {
    console.error('Recovery profile patch error:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil pelanggan.' });
  }
});

// ============================================================
// CUSTOMER TICKETS, EVIDENCE, MESSAGES & NOTIFICATIONS
// ============================================================
recoveryRouter.get('/tickets', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const [ticketsRows, paymentsRows] = await Promise.all([
      db
        .select()
        .from(recoveryTickets)
        .where(eq(recoveryTickets.userId, req.dbUser.id))
        .orderBy(desc(recoveryTickets.createdAt)),
      db
        .select()
        .from(recoveryPayments)
        .where(eq(recoveryPayments.userId, req.dbUser.id)),
    ]);

    const payByTicket = new Map<number, typeof recoveryPayments.$inferSelect>();
    for (const p of paymentsRows) {
      payByTicket.set(p.ticketId, p);
    }

    res.json({
      tickets: ticketsRows.map((t) => sanitizeTicketForResponse(t, payByTicket.get(t.id))),
    });
  } catch (error) {
    console.error('Fetch recovery tickets error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat tiket pemulihan.' });
  }
});

recoveryRouter.get('/tickets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tiket tidak valid.' });

    const ticketRows = await db
      .select()
      .from(recoveryTickets)
      .where(eq(recoveryTickets.id, id))
      .limit(1);

    if (!ticketRows.length) {
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    }
    const ticket = ticketRows[0];
    if (ticket.userId !== req.dbUser.id && !isRecoveryAdminUser(req)) {
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    }

    const [messages, paymentRows] = await Promise.all([
      db
        .select()
        .from(recoveryTicketMessages)
        .where(eq(recoveryTicketMessages.ticketId, id))
        .orderBy(asc(recoveryTicketMessages.createdAt)),
      db
        .select()
        .from(recoveryPayments)
        .where(eq(recoveryPayments.ticketId, id))
        .limit(1),
    ]);

    res.json({
      ticket: sanitizeTicketForResponse(ticket, paymentRows[0] || null),
      messages,
    });
  } catch (error) {
    console.error('Get recovery ticket detail error:', error);
    res.status(500).json({ error: 'Gagal memuat detail tiket.' });
  }
});

recoveryRouter.post('/tickets', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await ensureRecoveryBootstrap();

    const body = (req.body || {}) as Record<string, unknown>;
    const category = String(body.category || '').trim() as RecoveryCategoryId;
    const serviceId = body.serviceId ? Number(body.serviceId) : null;
    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    const deviceOrPlatform = String(body.deviceOrPlatform || '').trim();
    const contactEmail = String(body.contactEmail || req.dbUser.email).trim();
    const contactPhone = String(body.contactPhone || '').trim();
    const consentConfirmed = Boolean(body.consentConfirmed);

    if (!VALID_RECOVERY_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Kategori pemulihan tidak valid.' });
    }
    if (!subject || subject.length < 4) {
      return res.status(400).json({ error: 'Judul keluhan/permintaan minimal 4 karakter.' });
    }
    if (!description || description.length < 15) {
      return res.status(400).json({
        error: 'Jelaskan kronologi kejadian minimal 15 karakter agar tim dapat memeriksa dengan akurat.',
      });
    }
    if (!consentConfirmed) {
      return res.status(400).json({
        error:
          'Anda wajib menyetujui pernyataan kepemilikan sah akun/perangkat dan prosedur resmi penyedia.',
      });
    }

    // Critical security guardrail: reject passwords, OTPs, PINs, secret answers, or recovery codes
    const credCheck = inspectForProhibitedCredentials(body, [
      subject,
      description,
      deviceOrPlatform,
      contactEmail,
    ]);
    if (!credCheck.ok) {
      return res.status(400).json({ error: credCheck.reason });
    }

    const rawEvidenceList = Array.isArray(body.evidences) ? body.evidences.slice(0, 3) : [];
    const validatedEvidences: Array<{
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      uploadedAt: string;
      dataUrl: string;
    }> = [];

    for (const item of rawEvidenceList) {
      const checked = validateEvidencePayload(item || {});
      if (!checked.ok) {
        return res.status(400).json({ error: checked.error });
      }
      validatedEvidences.push({
        fileName: checked.fileName,
        mimeType: checked.mimeType,
        sizeBytes: checked.sizeBytes,
        uploadedAt: new Date().toISOString(),
        dataUrl: checked.dataUrl,
      });
    }

    const datePart = new Date().toISOString().slice(0, 7).replace('-', '');
    const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    const ticketNumber = `GRV-${datePart}-${randPart}`;

    const [inserted] = await db
      .insert(recoveryTickets)
      .values({
        ticketNumber,
        userId: req.dbUser.id,
        serviceId: serviceId && Number.isFinite(serviceId) ? serviceId : null,
        category,
        subject,
        descriptionEncrypted: encryptSensitiveField(description),
        deviceOrPlatform,
        contactEmail,
        contactPhoneEncrypted: encryptSensitiveField(contactPhone),
        consentConfirmed: true,
        evidenceMetaJson: validatedEvidences,
        status: 'received',
      })
      .returning();

    await db.insert(recoveryTicketMessages).values({
      ticketId: inserted.id,
      senderUserId: req.dbUser.id,
      senderRole: 'customer',
      senderName: req.dbUser.displayName || req.dbUser.email,
      message: description,
    });

    await db.insert(recoveryNotifications).values({
      userId: req.dbUser.id,
      ticketId: inserted.id,
      title: `Tiket ${ticketNumber} Dibuat`,
      message: `Permintaan pemulihan (${subject}) berstatus: ${RECOVERY_STATUS_LABELS.received}. Tim GENVAR RECOVERY akan memeriksa permintaan Anda sesuai antrean resmi.`,
      type: 'info',
    });

    // Check if paid service is enabled & service is paid
    let createdPayment: typeof recoveryPayments.$inferSelect | null = null;
    if (serviceId) {
      const [settings] = await db.select().from(recoverySettings).limit(1);
      const [svc] = await db
        .select()
        .from(recoveryServices)
        .where(eq(recoveryServices.id, serviceId))
        .limit(1);
      if (settings?.paidServicesEnabled && svc?.isPaid && svc.priceIdr > 0) {
        const inv = `INV-GRV-${Date.now().toString(36).toUpperCase()}-${randPart}`;
        const payRef = `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const [payRow] = await db
          .insert(recoveryPayments)
          .values({
            ticketId: inserted.id,
            userId: req.dbUser.id,
            invoiceNumber: inv,
            paymentRef: payRef,
            gatewayProvider: 'genvar_qris_gateway',
            paymentMethod: String(body.paymentMethod || 'QRIS / Virtual Account'),
            amountIdr: svc.priceIdr,
            paymentStatus: 'pending',
            webhookVerified: false,
          })
          .returning();
        createdPayment = payRow;
      }
    }

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'CREATE_RECOVERY_TICKET',
      'GENVAR RECOVERY',
      `Created ticket ${ticketNumber} (${category})`
    );

    res.status(201).json({
      ticket: sanitizeTicketForResponse(inserted, createdPayment),
    });
  } catch (error) {
    console.error('Create recovery ticket error:', error);
    res.status(500).json({ error: 'Gagal membuat tiket pemulihan.' });
  }
});

recoveryRouter.post('/tickets/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tiket tidak valid.' });

    const ticketRows = await db
      .select()
      .from(recoveryTickets)
      .where(eq(recoveryTickets.id, id))
      .limit(1);
    if (!ticketRows.length) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

    const ticket = ticketRows[0];
    const isAdmin = isRecoveryAdminUser(req);
    if (ticket.userId !== req.dbUser.id && !isAdmin) {
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    }

    const messageText = String(req.body?.message || '').trim();
    if (!messageText) {
      return res.status(400).json({ error: 'Isi pesan komunikasi wajib diisi.' });
    }

    const credCheck = inspectForProhibitedCredentials(
      (req.body || {}) as Record<string, unknown>,
      [messageText]
    );
    if (!credCheck.ok) {
      return res.status(400).json({ error: credCheck.reason });
    }

    let attachmentName = '';
    let attachmentMime = '';
    let attachmentDataUrl = '';
    if (req.body?.attachment?.dataUrl) {
      const checked = validateEvidencePayload(req.body.attachment);
      if (!checked.ok) return res.status(400).json({ error: checked.error });
      attachmentName = checked.fileName;
      attachmentMime = checked.mimeType;
      attachmentDataUrl = checked.dataUrl;
    }

    const [created] = await db
      .insert(recoveryTicketMessages)
      .values({
        ticketId: id,
        senderUserId: req.dbUser.id,
        senderRole: isAdmin ? 'admin' : 'customer',
        senderName:
          req.dbUser.displayName ||
          (isAdmin ? 'Administrator GENVAR RECOVERY' : req.dbUser.email),
        message: messageText,
        attachmentName,
        attachmentMime,
        attachmentDataUrl,
      })
      .returning();

    await db
      .update(recoveryTickets)
      .set({ updatedAt: new Date() })
      .where(eq(recoveryTickets.id, id));

    if (isAdmin && ticket.userId !== req.dbUser.id) {
      await db.insert(recoveryNotifications).values({
        userId: ticket.userId,
        ticketId: ticket.id,
        title: `Balasan Admin untuk Tiket ${ticket.ticketNumber}`,
        message: messageText.slice(0, 140),
        type: 'message',
      });
    }

    res.status(201).json({ message: created });
  } catch (error) {
    console.error('Post recovery message error:', error);
    res.status(500).json({ error: 'Gagal mengirim pesan komunikasi.' });
  }
});

recoveryRouter.post('/tickets/:id/checkout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const ticketRows = await db
      .select()
      .from(recoveryTickets)
      .where(eq(recoveryTickets.id, id))
      .limit(1);
    if (!ticketRows.length) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

    const ticket = ticketRows[0];
    if (ticket.userId !== req.dbUser.id && !isRecoveryAdminUser(req)) {
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    }

    const existingPay = await db
      .select()
      .from(recoveryPayments)
      .where(eq(recoveryPayments.ticketId, id))
      .limit(1);

    if (existingPay.length > 0) {
      if (existingPay[0].paymentStatus === 'pending' && req.body?.confirmSubmitted) {
        const [updated] = await db
          .update(recoveryPayments)
          .set({
            paymentMethod: String(req.body?.paymentMethod || existingPay[0].paymentMethod),
            paymentStatus: 'awaiting_confirmation',
          })
          .where(eq(recoveryPayments.id, existingPay[0].id))
          .returning();
        return res.json({ payment: updated });
      }
      return res.json({ payment: existingPay[0] });
    }

    const [settings] = await db.select().from(recoverySettings).limit(1);
    if (!settings?.paidServicesEnabled) {
      return res.status(400).json({
        error: 'Layanan berbayar saat ini tidak diaktifkan. Seluruh panduan & konsultasi dasar gratis.',
      });
    }

    if (!ticket.serviceId) {
      return res.status(400).json({ error: 'Tiket ini tidak memiliki layanan berbayar terkait.' });
    }
    const [svc] = await db
      .select()
      .from(recoveryServices)
      .where(eq(recoveryServices.id, ticket.serviceId))
      .limit(1);
    if (!svc || !svc.isPaid || svc.priceIdr <= 0) {
      return res.status(400).json({ error: 'Layanan pada tiket ini bersifat gratis.' });
    }

    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    const [created] = await db
      .insert(recoveryPayments)
      .values({
        ticketId: id,
        userId: ticket.userId,
        invoiceNumber: `INV-GRV-${Date.now().toString(36).toUpperCase()}-${rand}`,
        paymentRef: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        gatewayProvider: 'genvar_qris_gateway',
        paymentMethod: String(req.body?.paymentMethod || 'QRIS / Virtual Account'),
        amountIdr: svc.priceIdr,
        paymentStatus: req.body?.confirmSubmitted ? 'awaiting_confirmation' : 'pending',
        webhookVerified: false,
      })
      .returning();

    res.status(201).json({ payment: created });
  } catch (error) {
    console.error('Recovery checkout error:', error);
    res.status(500).json({ error: 'Gagal memproses invoice pembayaran.' });
  }
});

// Secure backend payment webhook (HMAC-SHA256)
recoveryRouter.post('/payments/webhook', async (req, res) => {
  try {
    const secret =
      process.env.RECOVERY_PAYMENT_WEBHOOK_SECRET || process.env.CONNECT_WEBHOOK_SECRET || '';
    const sig = String(req.headers['x-genvar-signature'] || '');
    const rawBody = (req as { rawBody?: string }).rawBody || JSON.stringify(req.body || {});
    if (!secret) {
      return res.status(503).json({
        error: 'Webhook payment gateway belum dikonfigurasi pada Secrets server.',
      });
    }
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (!sig || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ error: 'Tanda tangan webhook pembayaran tidak valid.' });
    }

    const invoiceNumber = String(req.body?.invoiceNumber || '').trim();
    const status = String(req.body?.status || '').trim();
    if (!invoiceNumber || !['paid_verified', 'failed', 'refunded'].includes(status)) {
      return res.status(400).json({ error: 'Payload webhook pembayaran tidak lengkap.' });
    }

    const [updated] = await db
      .update(recoveryPayments)
      .set({
        paymentStatus: status,
        webhookVerified: status === 'paid_verified',
        paidAt: status === 'paid_verified' ? new Date() : null,
        refundReason: status === 'refunded' ? String(req.body?.refundReason || 'Refund gateway terverifikasi') : '',
      })
      .where(eq(recoveryPayments.invoiceNumber, invoiceNumber))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
    res.json({ ok: true, payment: updated });
  } catch (error) {
    console.error('Recovery payment webhook error:', error);
    res.status(500).json({ error: 'Gagal memproses webhook pembayaran.' });
  }
});

recoveryRouter.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(recoveryNotifications)
      .where(eq(recoveryNotifications.userId, req.dbUser.id))
      .orderBy(desc(recoveryNotifications.createdAt))
      .limit(40);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Fetch recovery notifications error:', error);
    res.status(500).json({ error: 'Gagal memuat notifikasi.' });
  }
});

recoveryRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const updated = await db
      .update(recoveryNotifications)
      .set({ isRead: true })
      .where(
        and(
          eq(recoveryNotifications.id, id),
          eq(recoveryNotifications.userId, req.dbUser.id)
        )
      )
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
    res.json({ notification: updated[0] });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Gagal memperbarui notifikasi.' });
  }
});

// ============================================================
// ADMINISTRATOR DASHBOARD ROUTES (Strict Admin RBAC)
// ============================================================
recoveryRouter.get(
  '/admin/overview',
  requireAuth,
  requireRecoveryAdmin,
  async (_req: AuthRequest, res) => {
    try {
      await ensureRecoveryBootstrap();
      const [
        allUsers,
        ticketsRows,
        servicesRows,
        articlesRows,
        settingsRows,
        paymentsRows,
        logsRows,
      ] = await Promise.all([
        db
          .select({
            id: users.id,
            uid: users.uid,
            email: users.email,
            displayName: users.displayName,
            role: users.role,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db.select().from(recoveryTickets).orderBy(desc(recoveryTickets.createdAt)),
        db.select().from(recoveryServices).orderBy(asc(recoveryServices.sortOrder)),
        db.select().from(recoveryArticles).orderBy(asc(recoveryArticles.sortOrder)),
        db.select().from(recoverySettings).limit(1),
        db.select().from(recoveryPayments).orderBy(desc(recoveryPayments.createdAt)),
        db
          .select()
          .from(activityLogs)
          .where(eq(activityLogs.targetModule, 'GENVAR RECOVERY'))
          .orderBy(desc(activityLogs.createdAt))
          .limit(60),
      ]);

      const payByTicket = new Map<number, typeof recoveryPayments.$inferSelect>();
      for (const p of paymentsRows) {
        payByTicket.set(p.ticketId, p);
      }

      const tickets = ticketsRows.map((t) =>
        sanitizeTicketForResponse(t, payByTicket.get(t.id) || null)
      );

      const stats = {
        totalCustomers: allUsers.length,
        totalTickets: tickets.length,
        newTickets: tickets.filter(
          (t) => t.status === 'received' || t.status === 'pending_review'
        ).length,
        inProgressTickets: tickets.filter(
          (t) => t.status === 'in_progress' || t.status === 'needs_info'
        ).length,
        completedTickets: tickets.filter((t) => t.status === 'completed').length,
        unrecoverableTickets: tickets.filter((t) => t.status === 'unrecoverable').length,
      };

      res.json({
        stats,
        customers: allUsers,
        tickets,
        services: servicesRows,
        articles: articlesRows,
        settings: settingsRows[0] || null,
        payments: paymentsRows,
        activityLogs: logsRows,
      });
    } catch (error) {
      console.error('Recovery admin overview error:', error);
      res.status(500).json({ error: 'Gagal memuat konsol admin GENVAR RECOVERY.' });
    }
  }
);

recoveryRouter.patch(
  '/admin/tickets/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = req.body?.status as RecoveryTicketStatus | undefined;
      const adminNotes =
        typeof req.body?.adminNotes === 'string' ? req.body.adminNotes.trim() : undefined;
      const recoveryOutcomeVerified =
        typeof req.body?.recoveryOutcomeVerified === 'boolean'
          ? req.body.recoveryOutcomeVerified
          : undefined;

      if (status && !VALID_RECOVERY_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Status tiket tidak valid.' });
      }

      const existing = await db
        .select()
        .from(recoveryTickets)
        .where(eq(recoveryTickets.id, id))
        .limit(1);
      if (!existing.length) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });

      const prev = existing[0];
      const nextStatus = status || (prev.status as RecoveryTicketStatus);

      const [updated] = await db
        .update(recoveryTickets)
        .set({
          status: nextStatus,
          adminNotes: adminNotes !== undefined ? adminNotes : prev.adminNotes,
          recoveryOutcomeVerified:
            recoveryOutcomeVerified !== undefined
              ? recoveryOutcomeVerified
              : nextStatus === 'completed'
              ? prev.recoveryOutcomeVerified
              : false,
          assignedAdminEmail: req.user!.email || prev.assignedAdminEmail,
          updatedAt: new Date(),
        })
        .where(eq(recoveryTickets.id, id))
        .returning();

      const statusLabel = RECOVERY_STATUS_LABELS[nextStatus] || nextStatus;
      await db.insert(recoveryNotifications).values({
        userId: prev.userId,
        ticketId: prev.id,
        title: `Status Tiket ${prev.ticketNumber}: ${statusLabel}`,
        message: adminNotes
          ? `Status diperbarui menjadi "${statusLabel}". Catatan tim: ${adminNotes}`
          : `Status permintaan pemulihan Anda diperbarui menjadi "${statusLabel}".`,
        type: nextStatus === 'completed' ? 'success' : nextStatus === 'unrecoverable' ? 'warning' : 'info',
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_TICKET',
        'GENVAR RECOVERY',
        `Ticket ${prev.ticketNumber} -> ${nextStatus}`
      );

      res.json({ ticket: sanitizeTicketForResponse(updated) });
    } catch (error) {
      console.error('Admin update recovery ticket error:', error);
      res.status(500).json({ error: 'Gagal memperbarui status tiket.' });
    }
  }
);

recoveryRouter.put(
  '/admin/settings',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      await ensureRecoveryBootstrap();
      const [current] = await db.select().from(recoverySettings).limit(1);
      const b = req.body || {};

      const [updated] = await db
        .update(recoverySettings)
        .set({
          brandName: typeof b.brandName === 'string' && b.brandName.trim() ? b.brandName.trim() : current.brandName,
          heroHeadline:
            typeof b.heroHeadline === 'string' && b.heroHeadline.trim()
              ? b.heroHeadline.trim()
              : current.heroHeadline,
          heroSubtitle:
            typeof b.heroSubtitle === 'string' && b.heroSubtitle.trim()
              ? b.heroSubtitle.trim()
              : current.heroSubtitle,
          heroBannerUrl:
            typeof b.heroBannerUrl === 'string' ? b.heroBannerUrl.trim() : current.heroBannerUrl,
          serviceTemplateImageUrl:
            typeof b.serviceTemplateImageUrl === 'string'
              ? b.serviceTemplateImageUrl.trim()
              : current.serviceTemplateImageUrl,
          customLogoUrl:
            typeof b.customLogoUrl === 'string' ? b.customLogoUrl.trim() : current.customLogoUrl,
          paidServicesEnabled:
            typeof b.paidServicesEnabled === 'boolean'
              ? b.paidServicesEnabled
              : current.paidServicesEnabled,
          supportEmail:
            typeof b.supportEmail === 'string' && b.supportEmail.trim()
              ? b.supportEmail.trim()
              : current.supportEmail,
          refundPolicy:
            typeof b.refundPolicy === 'string' && b.refundPolicy.trim()
              ? b.refundPolicy.trim()
              : current.refundPolicy,
          securityNotice:
            typeof b.securityNotice === 'string' && b.securityNotice.trim()
              ? b.securityNotice.trim()
              : current.securityNotice,
          updatedByEmail: req.user!.email || '',
          updatedAt: new Date(),
        })
        .where(eq(recoverySettings.id, current.id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_SETTINGS',
        'GENVAR RECOVERY',
        `Updated banner/pricing settings (paid=${updated.paidServicesEnabled})`
      );

      res.json({ settings: updated });
    } catch (error) {
      console.error('Update recovery settings error:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan halaman GENVAR RECOVERY.' });
    }
  }
);

recoveryRouter.post(
  '/admin/services',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const b = req.body || {};
      const category = String(b.category || '') as RecoveryCategoryId;
      const title = String(b.title || '').trim();
      if (!VALID_RECOVERY_CATEGORIES.includes(category) || !title) {
        return res.status(400).json({ error: 'Kategori dan nama layanan wajib diisi.' });
      }
      const slug = `${category}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36)}-${Date.now().toString(36)}`;
      const [created] = await db
        .insert(recoveryServices)
        .values({
          slug,
          category,
          title,
          description: String(b.description || ''),
          officialProcedureNotes: String(b.officialProcedureNotes || ''),
          templateImageUrl: String(b.templateImageUrl || ''),
          isPaid: Boolean(b.isPaid),
          priceIdr: Math.max(0, Math.round(Number(b.priceIdr) || 0)),
          estimatedSla: String(b.estimatedSla || '1–3 Hari Kerja'),
          isEnabled: b.isEnabled !== false,
          sortOrder: Number(b.sortOrder) || 100,
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_CREATE_RECOVERY_SERVICE',
        'GENVAR RECOVERY',
        `Created service: ${title}`
      );
      res.status(201).json({ service: created });
    } catch (error) {
      console.error('Create recovery service error:', error);
      res.status(500).json({ error: 'Gagal menambahkan kategori layanan.' });
    }
  }
);

recoveryRouter.put(
  '/admin/services/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body || {};
      const existing = await db
        .select()
        .from(recoveryServices)
        .where(eq(recoveryServices.id, id))
        .limit(1);
      if (!existing.length) return res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      const prev = existing[0];

      const [updated] = await db
        .update(recoveryServices)
        .set({
          title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : prev.title,
          description: typeof b.description === 'string' ? b.description : prev.description,
          officialProcedureNotes:
            typeof b.officialProcedureNotes === 'string'
              ? b.officialProcedureNotes
              : prev.officialProcedureNotes,
          templateImageUrl:
            typeof b.templateImageUrl === 'string' ? b.templateImageUrl : prev.templateImageUrl,
          isPaid: typeof b.isPaid === 'boolean' ? b.isPaid : prev.isPaid,
          priceIdr:
            b.priceIdr !== undefined ? Math.max(0, Math.round(Number(b.priceIdr) || 0)) : prev.priceIdr,
          estimatedSla:
            typeof b.estimatedSla === 'string' ? b.estimatedSla : prev.estimatedSla,
          isEnabled: typeof b.isEnabled === 'boolean' ? b.isEnabled : prev.isEnabled,
          updatedAt: new Date(),
        })
        .where(eq(recoveryServices.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_SERVICE',
        'GENVAR RECOVERY',
        `Updated service #${id} (${updated.title}, price=${updated.priceIdr})`
      );
      res.json({ service: updated });
    } catch (error) {
      console.error('Update recovery service error:', error);
      res.status(500).json({ error: 'Gagal memperbarui layanan.' });
    }
  }
);

recoveryRouter.delete(
  '/admin/services/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(recoveryServices).where(eq(recoveryServices.id, id));
      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_DELETE_RECOVERY_SERVICE',
        'GENVAR RECOVERY',
        `Deleted service #${id}`
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete recovery service error:', error);
      res.status(500).json({ error: 'Gagal menghapus layanan.' });
    }
  }
);

recoveryRouter.post(
  '/admin/articles',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const b = req.body || {};
      const category = String(b.category || '') as RecoveryCategoryId;
      const title = String(b.title || '').trim();
      const summary = String(b.summary || '').trim();
      if (!VALID_RECOVERY_CATEGORIES.includes(category) || !title) {
        return res.status(400).json({ error: 'Kategori dan judul panduan wajib diisi.' });
      }
      const stepsJson = Array.isArray(b.stepsJson)
        ? b.stepsJson.map((s: unknown) => String(s).trim()).filter(Boolean)
        : String(b.stepsText || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

      const slug = `${category}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${Date.now().toString(36)}`;
      const [created] = await db
        .insert(recoveryArticles)
        .values({
          slug,
          category,
          title,
          summary,
          stepsJson,
          officialLinksJson: Array.isArray(b.officialLinksJson) ? b.officialLinksJson : [],
          disclaimer: String(b.disclaimer || ''),
          isPublished: b.isPublished !== false,
          sortOrder: Number(b.sortOrder) || 100,
          updatedByEmail: req.user!.email || '',
        })
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_CREATE_RECOVERY_ARTICLE',
        'GENVAR RECOVERY',
        `Created guide: ${title}`
      );
      res.status(201).json({ article: created });
    } catch (error) {
      console.error('Create recovery article error:', error);
      res.status(500).json({ error: 'Gagal menyimpan artikel panduan.' });
    }
  }
);

recoveryRouter.put(
  '/admin/articles/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const b = req.body || {};
      const existing = await db
        .select()
        .from(recoveryArticles)
        .where(eq(recoveryArticles.id, id))
        .limit(1);
      if (!existing.length) return res.status(404).json({ error: 'Artikel tidak ditemukan.' });
      const prev = existing[0];

      const stepsJson = Array.isArray(b.stepsJson)
        ? b.stepsJson.map((s: unknown) => String(s).trim()).filter(Boolean)
        : prev.stepsJson;

      const [updated] = await db
        .update(recoveryArticles)
        .set({
          title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : prev.title,
          summary: typeof b.summary === 'string' ? b.summary : prev.summary,
          stepsJson,
          disclaimer: typeof b.disclaimer === 'string' ? b.disclaimer : prev.disclaimer,
          isPublished: typeof b.isPublished === 'boolean' ? b.isPublished : prev.isPublished,
          updatedByEmail: req.user!.email || '',
          updatedAt: new Date(),
        })
        .where(eq(recoveryArticles.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_ARTICLE',
        'GENVAR RECOVERY',
        `Updated guide #${id}`
      );
      res.json({ article: updated });
    } catch (error) {
      console.error('Update recovery article error:', error);
      res.status(500).json({ error: 'Gagal memperbarui artikel panduan.' });
    }
  }
);

recoveryRouter.delete(
  '/admin/articles/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(recoveryArticles).where(eq(recoveryArticles.id, id));
      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_DELETE_RECOVERY_ARTICLE',
        'GENVAR RECOVERY',
        `Deleted guide #${id}`
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete recovery article error:', error);
      res.status(500).json({ error: 'Gagal menghapus artikel panduan.' });
    }
  }
);

recoveryRouter.patch(
  '/admin/payments/:id',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const status = String(req.body?.paymentStatus || '').trim();
      if (!['paid_verified', 'refunded', 'failed', 'pending'].includes(status)) {
        return res.status(400).json({ error: 'Status pembayaran tidak valid.' });
      }
      const [updated] = await db
        .update(recoveryPayments)
        .set({
          paymentStatus: status,
          webhookVerified: status === 'paid_verified',
          paidAt: status === 'paid_verified' ? new Date() : null,
          refundReason:
            status === 'refunded'
              ? String(req.body?.refundReason || 'Disetujui administrator')
              : '',
        })
        .where(eq(recoveryPayments.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Pembayaran tidak ditemukan.' });

      await db.insert(recoveryNotifications).values({
        userId: updated.userId,
        ticketId: updated.ticketId,
        title: `Pembayaran ${updated.invoiceNumber}: ${status}`,
        message:
          status === 'paid_verified'
            ? 'Pembayaran Anda telah terverifikasi secara resmi.'
            : status === 'refunded'
            ? `Refund diproses: ${updated.refundReason}`
            : `Status pembayaran diperbarui menjadi ${status}.`,
        type: status === 'paid_verified' ? 'success' : 'info',
      });

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_PAYMENT',
        'GENVAR RECOVERY',
        `Invoice ${updated.invoiceNumber} -> ${status}`
      );
      res.json({ payment: updated });
    } catch (error) {
      console.error('Admin update recovery payment error:', error);
      res.status(500).json({ error: 'Gagal memperbarui status pembayaran.' });
    }
  }
);

recoveryRouter.post(
  '/admin/notifications',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const message = String(req.body?.message || '').trim();
      const targetUserId = req.body?.userId ? Number(req.body.userId) : null;
      if (!title || !message) {
        return res.status(400).json({ error: 'Judul dan isi notifikasi wajib diisi.' });
      }

      if (targetUserId) {
        await db.insert(recoveryNotifications).values({
          userId: targetUserId,
          title,
          message,
          type: 'admin_broadcast',
        });
      } else {
        const allUsers = await db.select({ id: users.id }).from(users);
        for (const u of allUsers) {
          await db.insert(recoveryNotifications).values({
            userId: u.id,
            title,
            message,
            type: 'admin_broadcast',
          });
        }
      }

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_SEND_RECOVERY_NOTIFICATION',
        'GENVAR RECOVERY',
        `Sent notification (${targetUserId ? `user #${targetUserId}` : 'broadcast'}): ${title}`
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('Admin send recovery notification error:', error);
      res.status(500).json({ error: 'Gagal mengirim notifikasi.' });
    }
  }
);

recoveryRouter.put(
  '/admin/users/:id/role',
  requireAuth,
  requireRecoveryAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const role = String(req.body?.role || '').trim();
      if (!['user', 'recovery_admin', 'admin_gjtv'].includes(role)) {
        return res.status(400).json({ error: 'Role tidak valid.' });
      }
      const target = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (!target.length) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      if (OWNER_EMAILS.includes(target[0].email.toLowerCase())) {
        return res.status(403).json({ error: 'Hak akses Owner Utama PT GENVAR WORLD tidak dapat diubah.' });
      }

      const [updated] = await db
        .update(users)
        .set({ role, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning();

      await logActivity(
        req.user!.uid,
        req.user!.email || '',
        'ADMIN_UPDATE_RECOVERY_ROLE',
        'GENVAR RECOVERY',
        `User ${updated.email} role -> ${role}`
      );

      res.json({ user: updated });
    } catch (error) {
      console.error('Admin recovery role error:', error);
      res.status(500).json({ error: 'Gagal memperbarui hak akses.' });
    }
  }
);
