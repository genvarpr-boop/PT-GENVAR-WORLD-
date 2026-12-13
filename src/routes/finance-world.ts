import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLogs,
  gfwAccountsAndLedger,
  gfwBanksAndPartners,
  gfwBusinessRecords,
  gfwCertificates,
  gfwCountries,
  gfwEducationModules,
  gfwInvestments,
  gfwNews,
  gfwSecurityEvents,
  gfwSettings,
  gfwSupportAndCreator,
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
  computeUserLedgerSummary,
  containsSensitiveCredentialPatterns,
  ensureFinanceWorldBootstrap,
  fetchLiveFxRates,
  generateGfwCode,
  isValidGfwUrl,
} from '../lib/finance-world-engine.ts';

export const financeWorldRouter = Router();

const gfwRateBuckets = new Map<string, number[]>();
function createLimiter(maxReq: number, windowMs: number) {
  return (
    req: AuthRequest,
    res: import('express').Response,
    next: import('express').NextFunction
  ) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (gfwRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan ke GENVAR FINANCE WORLD. Mohon tunggu sebentar.',
      });
    }
    hits.push(now);
    gfwRateBuckets.set(key, hits);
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

function hasPaymentGatewayConfigured(): boolean {
  return Boolean(
    process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim() ||
      process.env.MIDTRANS_SERVER_KEY?.trim() ||
      process.env.STRIPE_SECRET_KEY?.trim()
  );
}

// 1. BOOTSTRAP
financeWorldRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureFinanceWorldBootstrap();
    const pair = typeof req.query.pair === 'string' ? req.query.pair : 'USD_IDR';
    const [settingsRows, countriesRows, partnersRows, investmentsRows, newsRows, eduRows, fx] =
      await Promise.all([
        db
          .select()
          .from(gfwSettings)
          .where(eq(gfwSettings.moduleKey, 'genvar_finance_world'))
          .limit(1),
        db
          .select()
          .from(gfwCountries)
          .where(eq(gfwCountries.isActive, true))
          .orderBy(asc(gfwCountries.sortOrder)),
        db.select().from(gfwBanksAndPartners).orderBy(asc(gfwBanksAndPartners.id)),
        db
          .select()
          .from(gfwInvestments)
          .where(eq(gfwInvestments.isActive, true))
          .orderBy(asc(gfwInvestments.id)),
        db.select().from(gfwNews).orderBy(desc(gfwNews.publishedAt), desc(gfwNews.id)),
        db
          .select()
          .from(gfwEducationModules)
          .where(eq(gfwEducationModules.isPublished, true))
          .orderBy(asc(gfwEducationModules.sortOrder)),
        fetchLiveFxRates(pair),
      ]);

    let userData = null;
    if (req.dbUser) {
      const uid = req.dbUser.id;
      const [ledgerEntries, ledgerSummary, businessRecords, certificates, securityEvents, supportRows] =
        await Promise.all([
          db
            .select()
            .from(gfwAccountsAndLedger)
            .where(eq(gfwAccountsAndLedger.userId, uid))
            .orderBy(desc(gfwAccountsAndLedger.createdAt))
            .limit(150),
          computeUserLedgerSummary(uid),
          db
            .select()
            .from(gfwBusinessRecords)
            .where(eq(gfwBusinessRecords.userId, uid))
            .orderBy(desc(gfwBusinessRecords.createdAt))
            .limit(150),
          db
            .select()
            .from(gfwCertificates)
            .where(eq(gfwCertificates.userId, uid))
            .orderBy(desc(gfwCertificates.issuedAt)),
          db
            .select()
            .from(gfwSecurityEvents)
            .where(eq(gfwSecurityEvents.userId, uid))
            .orderBy(desc(gfwSecurityEvents.createdAt))
            .limit(60),
          db
            .select()
            .from(gfwSupportAndCreator)
            .where(eq(gfwSupportAndCreator.userId, uid))
            .orderBy(desc(gfwSupportAndCreator.createdAt))
            .limit(100),
        ]);

      userData = {
        ledgerEntries,
        ledgerSummary,
        businessRecords,
        certificates,
        securityEvents,
        supportAndCreator: supportRows,
      };
    }

    res.json({
      settings: settingsRows[0] || null,
      countries: countriesRows,
      banksAndPartners: partnersRows,
      investments: investmentsRows,
      news: newsRows,
      educationModules: eduRows,
      fx,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      gatewayConfigured: hasPaymentGatewayConfigured(),
      userData,
    });
  } catch (err) {
    console.error('[GFW] bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat ekosistem GENVAR FINANCE WORLD.' });
  }
});

// 2. LIVE & HISTORICAL FX RATES
financeWorldRouter.get('/fx', async (req, res) => {
  try {
    const pair = typeof req.query.pair === 'string' ? req.query.pair : 'USD_IDR';
    const fx = await fetchLiveFxRates(pair);
    res.json(fx);
  } catch (err) {
    console.error('[GFW] fx error:', err);
    res.status(500).json({ error: 'Gagal memuat kurs mata uang.' });
  }
});

// 3. EXPORT USER FINANCIAL REPORTS (JSON / CSV)
financeWorldRouter.get('/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Harap login terlebih dahulu.' });
    const format = String(req.query.format || 'json').toLowerCase();
    const [ledger, business] = await Promise.all([
      db
        .select()
        .from(gfwAccountsAndLedger)
        .where(eq(gfwAccountsAndLedger.userId, req.dbUser.id))
        .orderBy(desc(gfwAccountsAndLedger.createdAt)),
      db
        .select()
        .from(gfwBusinessRecords)
        .where(eq(gfwBusinessRecords.userId, req.dbUser.id))
        .orderBy(desc(gfwBusinessRecords.createdAt)),
    ]);

    if (format === 'csv') {
      const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const lines = [
        ['RecordSource', 'Code', 'Kind', 'Category', 'Title', 'Currency', 'Amount', 'Status', 'Date'].join(','),
        ...ledger.map((l) =>
          [
            escapeCsv('Ledger/Payment'),
            escapeCsv(l.txCode),
            escapeCsv(l.entryKind),
            escapeCsv(l.serviceCategory),
            escapeCsv(l.title),
            escapeCsv(l.currency),
            l.amount,
            escapeCsv(l.status),
            escapeCsv(l.createdAt),
          ].join(',')
        ),
        ...business.map((b) =>
          [
            escapeCsv('BusinessFinance'),
            escapeCsv(b.referenceCode || `BIZ-${b.id}`),
            escapeCsv(b.recordKind),
            escapeCsv(b.category),
            escapeCsv(b.title),
            escapeCsv(b.currency),
            b.amountIdr,
            escapeCsv(b.status),
            escapeCsv(b.createdAt),
          ].join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="gfw-financial-report.csv"');
      return res.send(lines.join('\n'));
    }

    res.json({
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Laporan dihasilkan dari catatan pembukuan pengguna & intent pembayaran di GENVAR FINANCE WORLD (PT GENVAR WORLD).',
      ledger,
      business,
    });
  } catch (err) {
    console.error('[GFW] export error:', err);
    res.status(500).json({ error: 'Gagal mengekspor laporan keuangan.' });
  }
});

// 4. CREATE LEDGER ENTRY OR PAYMENT/TRANSFER INTENT
financeWorldRouter.post('/ledger', requireAuth, createLimiter(60, 60_000), async (req: AuthRequest, res) => {
  try {
    await ensureFinanceWorldBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Harap login terlebih dahulu.' });
    const body = req.body || {};
    const entryKind = String(body.entryKind || 'income').trim();
    const title = String(body.title || '').trim();
    const counterpartyName = String(body.counterpartyName || '').trim();
    const counterpartyBank = String(body.counterpartyBank || '').trim();
    const notes = String(body.notes || '').trim();

    if (!title || title.length > 200) {
      return res.status(400).json({ error: 'Judul/keterangan wajib diisi (maks 200 karakter).' });
    }
    if (
      containsSensitiveCredentialPatterns(`${title} ${counterpartyName} ${counterpartyBank} ${notes}`)
    ) {
      return res.status(400).json({
        error:
          'KEAMANAN: Dilarang keras memasukkan nomor kartu utuh, PIN, kata sandi, CVV, atau OTP pada catatan keuangan.',
      });
    }

    const amount = Math.max(0, Number(body.amount) || 0);
    const currency = /^[A-Z]{3}$/.test(String(body.currency || 'IDR').toUpperCase())
      ? String(body.currency || 'IDR').toUpperCase()
      : 'IDR';
    const fx = await fetchLiveFxRates('USD_IDR');
    const idrPerUsd = fx.rates.IDR || 15850;
    const curPerUsd = fx.rates[currency] || 1;
    const amountIdrEquiv =
      currency === 'IDR' ? amount : Number(((amount / curPerUsd) * idrPerUsd).toFixed(2));

    const isPaymentOrTransferIntent = [
      'transfer_intent',
      'international_transfer_intent',
      'payment_intent',
      'invoice_payment',
      'subscription',
      'utility',
      'marketplace',
      'merchant',
      'qr_payment',
    ].includes(entryKind);

    const simulateMode = Boolean(body.simulateMode);
    let status = 'recorded';
    let executionMode = 'ledger_record';
    let gatewayProvider = 'none';

    if (isPaymentOrTransferIntent) {
      if (simulateMode) {
        status = 'simulation';
        executionMode = 'simulator';
      } else {
        // Real gateway transfers MUST remain pending_gateway unless verified by an active webhook
        status = 'pending_gateway';
        executionMode = 'gateway_intent';
        gatewayProvider = hasPaymentGatewayConfigured()
          ? 'Configured Licensed Gateway'
          : 'Membutuhkan Kredensial Partner/Bank Berizin';
      }
    }

    const txCode = generateGfwCode('GFW');
    const [created] = await db
      .insert(gfwAccountsAndLedger)
      .values({
        userId: req.dbUser.id,
        txCode,
        entryKind,
        serviceCategory: String(body.serviceCategory || 'general').slice(0, 64),
        subChannel: String(body.subChannel || 'ledger').slice(0, 64),
        title,
        counterpartyName: counterpartyName.slice(0, 140),
        counterpartyBank: counterpartyBank.slice(0, 100),
        countryCode: String(body.countryCode || 'ID').slice(0, 10).toUpperCase(),
        currency,
        amount,
        amountIdrEquiv,
        feeAmount: Math.max(0, Number(body.feeAmount) || 0),
        status,
        executionMode,
        gatewayProvider,
        invoiceNumber: String(body.invoiceNumber || '').slice(0, 64),
        dueDate: String(body.dueDate || '').slice(0, 32),
        notes: notes.slice(0, 500),
        metaJson:
          body.metaJson && typeof body.metaJson === 'object' ? body.metaJson : {},
      })
      .returning();

    await logActivity(
      req.user?.uid || '',
      req.user?.email || '',
      'GFW_LEDGER_CREATE',
      'GENVAR FINANCE WORLD',
      `${entryKind}: ${title} (${currency} ${amount}) -> ${status}`
    );

    const ledgerSummary = await computeUserLedgerSummary(req.dbUser.id);
    res.status(201).json({ entry: created, ledgerSummary });
  } catch (err) {
    console.error('[GFW] create ledger error:', err);
    res.status(500).json({ error: 'Gagal menyimpan catatan keuangan.' });
  }
});

// 5. CANCEL LEDGER OR PAYMENT INTENT
financeWorldRouter.patch('/ledger/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(gfwAccountsAndLedger)
      .where(and(eq(gfwAccountsAndLedger.id, id), eq(gfwAccountsAndLedger.userId, req.dbUser.id)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });

    const [updated] = await db
      .update(gfwAccountsAndLedger)
      .set({ status: 'cancelled' })
      .where(eq(gfwAccountsAndLedger.id, id))
      .returning();
    const ledgerSummary = await computeUserLedgerSummary(req.dbUser.id);
    res.json({ entry: updated, ledgerSummary });
  } catch (err) {
    console.error('[GFW] cancel ledger error:', err);
    res.status(500).json({ error: 'Gagal membatalkan entri.' });
  }
});

// 6. OFFICIAL PAYMENT GATEWAY WEBHOOK RECEIVER (HMAC VERIFIED)
financeWorldRouter.post('/webhook/payment', async (req, res) => {
  try {
    const serverKey =
      process.env.PAYMENT_GATEWAY_SERVER_KEY?.trim() ||
      process.env.MIDTRANS_SERVER_KEY?.trim() ||
      '';
    if (!serverKey) {
      return res.status(503).json({
        error: 'Payment gateway webhook belum dikonfigurasi pada environment server.',
      });
    }
    const sigHeader = String(
      req.headers['x-callback-token'] || req.headers['x-gfw-signature'] || ''
    ).trim();
    const rawBody = (req as { rawBody?: string }).rawBody || JSON.stringify(req.body || {});
    const expectedHmac = crypto
      .createHmac('sha256', serverKey)
      .update(rawBody)
      .digest('hex');

    if (
      !sigHeader ||
      (sigHeader !== expectedHmac && sigHeader !== serverKey)
    ) {
      return res.status(401).json({ error: 'Signature webhook tidak valid.' });
    }

    const txCode = String(req.body?.txCode || req.body?.order_id || '').trim();
    const gatewayStatus = String(req.body?.status || '').toLowerCase();
    if (!txCode) return res.status(400).json({ error: 'txCode wajib ada.' });

    const finalStatus =
      gatewayStatus === 'settlement' || gatewayStatus === 'paid' || gatewayStatus === 'succeeded'
        ? 'verified_settled'
        : 'cancelled';

    await db
      .update(gfwAccountsAndLedger)
      .set({
        status: finalStatus,
        executionMode: 'gateway_verified',
        gatewayRef: String(req.body?.gatewayRef || txCode),
      })
      .where(eq(gfwAccountsAndLedger.txCode, txCode));

    res.json({ ok: true, txCode, status: finalStatus });
  } catch (err) {
    console.error('[GFW] webhook error:', err);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

// 7. BANK / PAYMENT PARTNER APPLICATION
financeWorldRouter.post('/partners/apply', requireAuth, createLimiter(20, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (name.length < 3) {
      return res.status(400).json({ error: 'Nama institusi / mitra wajib diisi.' });
    }
    if (!isValidGfwUrl(body.officialUrl || '')) {
      return res.status(400).json({ error: 'Format URL resmi tidak valid (gunakan https://).' });
    }
    const slug = `partner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const [created] = await db
      .insert(gfwBanksAndPartners)
      .values({
        slug,
        name: name.slice(0, 140),
        partnerType: String(body.partnerType || 'b2b_partner').slice(0, 40),
        countryCode: String(body.countryCode || 'ID').slice(0, 10).toUpperCase(),
        regulatorName: String(body.regulatorName || 'Belum Diverifikasi').slice(0, 120),
        licenseStatus: String(body.licenseStatus || 'Pengajuan Verifikasi Mitra').slice(0, 120),
        officialUrl: String(body.officialUrl || '').trim(),
        servicesJson: Array.isArray(body.services) ? body.services.slice(0, 8) : ['Partnership Review'],
        savingsRateInfo: String(body.notes || '').slice(0, 260),
        feeSummary: 'Menunggu review kepatuhan PT GENVAR WORLD',
        isOfficial: false,
        submittedByUserId: req.dbUser.id,
        verificationStatus: 'pending_review',
      })
      .returning();

    res.status(201).json({ partner: created });
  } catch (err) {
    console.error('[GFW] partner apply error:', err);
    res.status(500).json({ error: 'Gagal mengirim pengajuan kemitraan bank/payment.' });
  }
});

// 8. BUSINESS FINANCE RECORDS (14 TOOLS)
financeWorldRouter.post('/business', requireAuth, createLimiter(60, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul catatan bisnis wajib diisi.' });
    if (containsSensitiveCredentialPatterns(`${title} ${body.counterparty || ''} ${body.companyName || ''}`)) {
      return res.status(400).json({ error: 'Dilarang menyertakan PIN, OTP, CVV, atau nomor kartu utuh.' });
    }
    const [created] = await db
      .insert(gfwBusinessRecords)
      .values({
        userId: req.dbUser.id,
        recordKind: String(body.recordKind || 'journal').slice(0, 50),
        companyName: String(body.companyName || 'Perusahaan Pengguna').slice(0, 120),
        referenceCode: String(body.referenceCode || generateGfwCode('BIZ')).slice(0, 64),
        category: String(body.category || 'Operasional').slice(0, 64),
        title: title.slice(0, 200),
        counterparty: String(body.counterparty || '').slice(0, 120),
        amountIdr: Number(body.amountIdr) || 0,
        currency: String(body.currency || 'IDR').slice(0, 8).toUpperCase(),
        periodLabel: String(body.periodLabel || new Date().toISOString().slice(0, 7)).slice(0, 32),
        status: String(body.status || 'recorded').slice(0, 32),
        metaJson: body.metaJson && typeof body.metaJson === 'object' ? body.metaJson : {},
      })
      .returning();

    res.status(201).json({ record: created });
  } catch (err) {
    console.error('[GFW] business record error:', err);
    res.status(500).json({ error: 'Gagal menyimpan catatan keuangan bisnis.' });
  }
});

financeWorldRouter.delete('/business/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(gfwBusinessRecords)
      .where(and(eq(gfwBusinessRecords.id, id), eq(gfwBusinessRecords.userId, req.dbUser.id)));
    res.json({ deleted: true });
  } catch (err) {
    console.error('[GFW] delete business record error:', err);
    res.status(500).json({ error: 'Gagal menghapus catatan bisnis.' });
  }
});

// 9. FINANCIAL EDUCATION QUIZ SUBMISSION & CERTIFICATE ISSUANCE
financeWorldRouter.post('/education/:slug/quiz', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const slug = String(req.params.slug || '');
    const [mod] = await db
      .select()
      .from(gfwEducationModules)
      .where(eq(gfwEducationModules.slug, slug))
      .limit(1);
    if (!mod) return res.status(404).json({ error: 'Modul edukasi tidak ditemukan.' });

    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const quiz = mod.quizJson || [];
    if (quiz.length === 0) return res.status(400).json({ error: 'Kuis belum tersedia.' });

    let correct = 0;
    quiz.forEach((q, idx) => {
      if (Number(answers[idx]) === q.answerIndex) correct += 1;
    });
    const scorePct = Math.round((correct / quiz.length) * 100);
    const passed = scorePct >= 67;

    let certificate = null;
    if (passed) {
      const certCode = generateGfwCode('GFWCERT');
      const recipientName =
        String(req.body?.recipientName || '').trim() || req.dbUser.displayName || req.dbUser.email;
      const [inserted] = await db
        .insert(gfwCertificates)
        .values({
          userId: req.dbUser.id,
          moduleSlug: slug,
          certificateCode: certCode,
          recipientName: recipientName.slice(0, 120),
          scorePct,
          passed: true,
        })
        .returning();
      certificate = inserted;
    }

    res.json({ correct, total: quiz.length, scorePct, passed, certificate });
  } catch (err) {
    console.error('[GFW] quiz error:', err);
    res.status(500).json({ error: 'Gagal menilai kuis edukasi.' });
  }
});

// 10. SECURITY CENTER EVENTS (DEVICE CHECK, CONSENT UPDATE, FRAUD REPORT — NO CREDENTIALS)
financeWorldRouter.post('/security/event', requireAuth, createLimiter(40, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const details = String(body.details || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul laporan/aktivitas keamanan wajib diisi.' });
    if (containsSensitiveCredentialPatterns(`${title} ${details}`)) {
      return res.status(400).json({
        error: 'KEAMANAN: Jangan pernah menyertakan PIN, kata sandi, OTP, atau nomor kartu pada laporan.',
      });
    }

    const userAgent = String(req.headers['user-agent'] || 'Web Browser').slice(0, 120);
    const ipHint = String(req.ip || '').replace(/:\d+$/, '').slice(0, 40);

    const [created] = await db
      .insert(gfwSecurityEvents)
      .values({
        userId: req.dbUser.id,
        eventKind: String(body.eventKind || 'verification_check').slice(0, 48),
        severity: String(body.severity || 'info').slice(0, 24),
        title: title.slice(0, 180),
        details: details.slice(0, 1000),
        deviceLabel: userAgent,
        ipHint,
        status: body.eventKind === 'fraud_report' ? 'under_review' : 'logged',
        metaJson: body.metaJson && typeof body.metaJson === 'object' ? body.metaJson : {},
      })
      .returning();

    res.status(201).json({ event: created });
  } catch (err) {
    console.error('[GFW] security event error:', err);
    res.status(500).json({ error: 'Gagal mencatat kejadian keamanan.' });
  }
});

// 11. SUPPORT TICKETS, LIVE CHAT, CALENDAR EVENTS, & CREATOR WORKS
financeWorldRouter.post('/support-creator', requireAuth, createLimiter(50, 60_000), async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const content = String(body.body || '').trim();
    if (!title) return res.status(400).json({ error: 'Judul item wajib diisi.' });
    if (containsSensitiveCredentialPatterns(`${title} ${content}`)) {
      return res.status(400).json({
        error: 'KEAMANAN: Dilarang menuliskan kata sandi, PIN, OTP, atau nomor kartu di sini.',
      });
    }

    const [created] = await db
      .insert(gfwSupportAndCreator)
      .values({
        userId: req.dbUser.id,
        itemKind: String(body.itemKind || 'support_ticket').slice(0, 48),
        category: String(body.category || 'general').slice(0, 64),
        title: title.slice(0, 200),
        body: content.slice(0, 8000),
        priority: String(body.priority || 'normal').slice(0, 24),
        status: body.itemKind === 'creator_work' ? 'published_private' : 'open',
        scheduledDate: String(body.scheduledDate || '').slice(0, 32),
        metaJson: body.metaJson && typeof body.metaJson === 'object' ? body.metaJson : {},
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('[GFW] support-creator create error:', err);
    res.status(500).json({ error: 'Gagal menyimpan data.' });
  }
});

financeWorldRouter.delete('/support-creator/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    await db
      .delete(gfwSupportAndCreator)
      .where(and(eq(gfwSupportAndCreator.id, id), eq(gfwSupportAndCreator.userId, req.dbUser.id)));
    res.json({ deleted: true });
  } catch (err) {
    console.error('[GFW] support-creator delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus item.' });
  }
});

// 12. AI FINANCIAL ASSISTANT & FINANCIAL MEDIA STUDIO PROMPT ENGINE (SERVER-SIDE)
financeWorldRouter.post('/ai/assist', requireAuth, createLimiter(25, 60_000), async (req: AuthRequest, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan AI Asisten Keuangan belum aktif karena GEMINI_API_KEY belum dikonfigurasi di server.',
      });
    }
    const prompt = String(req.body?.prompt || '').trim();
    const mode = String(req.body?.mode || 'financial_assistant').trim();
    const lang = req.body?.lang === 'en' ? 'English' : 'Bahasa Indonesia';
    if (!prompt || prompt.length > 2500) {
      return res.status(400).json({ error: 'Pertanyaan/instruksi wajib diisi (maks 2500 karakter).' });
    }
    if (containsSensitiveCredentialPatterns(prompt)) {
      return res.status(400).json({
        error: 'KEAMANAN: Jangan pernah mengirimkan PIN, password, OTP, atau nomor kartu ke asisten AI.',
      });
    }

    const systemInstruction =
      mode === 'media_studio'
        ? `Anda adalah Direktur Kreatif Studio Media Keuangan GENVAR FINANCE WORLD (PT GENVAR WORLD). Buat naskah video edukasi keuangan, outline presentasi investasi yang taat regulasi, atau konsep infografis/poster bisnis dalam ${lang}. Jangan menjanjikan profit pasti.`
        : `Anda adalah GFW AI Financial Educator untuk ekosistem GENVAR FINANCE WORLD (PT GENVAR WORLD). Jawab dalam ${lang} secara terstruktur, profesional, dan akurat. Wajib sertakan catatan transparansi bahwa penjelasan bersifat edukasi keuangan dan bukan nasihat investasi berizin ataupun jaminan imbal hasil.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { systemInstruction },
    });

    res.json({ text: response.text || '', model: 'gemini-4-hydrogen' });
  } catch (err) {
    console.error('[GFW] AI assist error:', err);
    res.status(500).json({ error: 'Gagal memproses permintaan AI Keuangan.' });
  }
});

// ========================
// ADMINISTRATOR CENTER (OWNER & SUPER ADMIN ONLY)
// ========================
financeWorldRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const [
      userCountRows,
      partnerApps,
      tickets,
      fraudReports,
      recentLedger,
      recentAudit,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select().from(gfwBanksAndPartners).orderBy(desc(gfwBanksAndPartners.createdAt)),
      db.select().from(gfwSupportAndCreator).orderBy(desc(gfwSupportAndCreator.createdAt)).limit(60),
      db
        .select()
        .from(gfwSecurityEvents)
        .where(eq(gfwSecurityEvents.eventKind, 'fraud_report'))
        .orderBy(desc(gfwSecurityEvents.createdAt))
        .limit(40),
      db.select().from(gfwAccountsAndLedger).orderBy(desc(gfwAccountsAndLedger.createdAt)).limit(40),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(30),
    ]);

    res.json({
      totalRegisteredUsers: userCountRows[0]?.count || 0,
      partnerApps,
      tickets,
      fraudReports,
      recentLedger,
      recentAudit,
      gatewayConfigured: hasPaymentGatewayConfigured(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (err) {
    console.error('[GFW] admin overview error:', err);
    res.status(500).json({ error: 'Gagal memuat panel administrator GFW.' });
  }
});

financeWorldRouter.patch('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body || {};
    const [updated] = await db
      .update(gfwSettings)
      .set({
        defaultCurrency: body.defaultCurrency ? String(body.defaultCurrency).slice(0, 8) : undefined,
        defaultLanguage: body.defaultLanguage ? String(body.defaultLanguage).slice(0, 8) : undefined,
        gatewayProviderLabel: body.gatewayProviderLabel
          ? String(body.gatewayProviderLabel).slice(0, 140)
          : undefined,
        complianceNotice: body.complianceNotice
          ? String(body.complianceNotice).slice(0, 1200)
          : undefined,
        apiConfigJson:
          body.apiConfigJson && typeof body.apiConfigJson === 'object' ? body.apiConfigJson : undefined,
        securityPoliciesJson:
          body.securityPoliciesJson && typeof body.securityPoliciesJson === 'object'
            ? body.securityPoliciesJson
            : undefined,
        updatedByEmail: req.user?.email || '',
        updatedAt: new Date(),
      })
      .where(eq(gfwSettings.moduleKey, 'genvar_finance_world'))
      .returning();

    await logActivity(
      req.user?.uid || '',
      req.user?.email || '',
      'GFW_ADMIN_UPDATE_SETTINGS',
      'GENVAR FINANCE WORLD',
      'Updated global GFW settings & policies'
    );
    res.json({ settings: updated });
  } catch (err) {
    console.error('[GFW] admin update settings error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan GFW.' });
  }
});

financeWorldRouter.post('/admin/news', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const summary = String(body.summary || '').trim();
    const content = String(body.body || summary).trim();
    if (!title || !summary) return res.status(400).json({ error: 'Judul & ringkasan berita wajib diisi.' });
    if (!isValidGfwUrl(body.sourceUrl || '')) {
      return res.status(400).json({ error: 'URL sumber berita tidak valid.' });
    }
    const slug = `news-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const [created] = await db
      .insert(gfwNews)
      .values({
        slug,
        title: title.slice(0, 220),
        category: String(body.category || 'world_economy').slice(0, 48),
        countryCode: String(body.countryCode || 'GLOBAL').slice(0, 10).toUpperCase(),
        summary: summary.slice(0, 500),
        body: content.slice(0, 6000),
        sourceName: String(body.sourceName || 'Redaksi Ekonomi GFW').slice(0, 120),
        sourceUrl: String(body.sourceUrl || '').trim(),
        publishedAt: String(body.publishedAt || new Date().toISOString().slice(0, 10)),
        isFeatured: Boolean(body.isFeatured),
      })
      .returning();
    res.status(201).json({ article: created });
  } catch (err) {
    console.error('[GFW] admin news create error:', err);
    res.status(500).json({ error: 'Gagal mempublikasikan berita keuangan.' });
  }
});

financeWorldRouter.delete('/admin/news/:id', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    await db.delete(gfwNews).where(eq(gfwNews.id, Number(req.params.id)));
    res.json({ deleted: true });
  } catch (err) {
    console.error('[GFW] admin news delete error:', err);
    res.status(500).json({ error: 'Gagal menghapus berita.' });
  }
});

financeWorldRouter.patch('/admin/partners/:id/verify', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const status = String(req.body?.verificationStatus || 'verified_partner');
    const [updated] = await db
      .update(gfwBanksAndPartners)
      .set({
        verificationStatus: status,
        isOfficial: status === 'verified_partner' || status === 'verified_directory',
      })
      .where(eq(gfwBanksAndPartners.id, Number(req.params.id)))
      .returning();
    res.json({ partner: updated });
  } catch (err) {
    console.error('[GFW] admin partner verify error:', err);
    res.status(500).json({ error: 'Gagal memperbarui status mitra.' });
  }
});

financeWorldRouter.patch('/admin/tickets/:id/reply', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const [updated] = await db
      .update(gfwSupportAndCreator)
      .set({
        adminReply: String(req.body?.adminReply || '').slice(0, 2000),
        status: String(req.body?.status || 'resolved').slice(0, 32),
        updatedAt: new Date(),
      })
      .where(eq(gfwSupportAndCreator.id, Number(req.params.id)))
      .returning();
    res.json({ ticket: updated });
  } catch (err) {
    console.error('[GFW] admin ticket reply error:', err);
    res.status(500).json({ error: 'Gagal membalas tiket pengguna.' });
  }
});

financeWorldRouter.post('/admin/countries', requireAuth, requireOwnerOrAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const countryCode = String(b.countryCode || '').trim().toUpperCase().slice(0, 4);
    const countryName = String(b.countryName || '').trim();
    if (!countryCode || !countryName) {
      return res.status(400).json({ error: 'Kode negara dan nama negara wajib diisi.' });
    }
    const [created] = await db
      .insert(gfwCountries)
      .values({
        countryCode,
        countryName,
        flagEmoji: String(b.flagEmoji || '🌐').slice(0, 8),
        regionGroup: String(b.regionGroup || 'Global').slice(0, 48),
        currencyCode: String(b.currencyCode || 'USD').toUpperCase().slice(0, 6),
        currencyName: String(b.currencyName || 'Currency').slice(0, 64),
        currencySymbol: String(b.currencySymbol || '$').slice(0, 8),
        centralBankName: String(b.centralBankName || 'Central Bank').slice(0, 140),
        centralBankUrl: isValidGfwUrl(b.centralBankUrl || '') ? String(b.centralBankUrl || '') : '',
        bankingSystem: String(b.bankingSystem || 'National Banking System'),
        paymentSystemsJson: Array.isArray(b.paymentSystems) ? b.paymentSystems : ['SWIFT'],
        stockExchange: String(b.stockExchange || 'National Exchange'),
        marketIndex: String(b.marketIndex || 'Benchmark Index'),
        regulationsSummary: String(b.regulationsSummary || 'Regulated Financial Jurisdiction'),
        taxSummary: String(b.taxSummary || 'Subject to National Tax Authority'),
        economicOverview: String(b.economicOverview || 'National Financial & Trade Overview'),
        tradeHubSummary: String(b.tradeHubSummary || 'International Financial Corridor'),
        lat: Number(b.lat) || 0,
        lng: Number(b.lng) || 0,
        sortOrder: 50,
      })
      .onConflictDoUpdate({
        target: gfwCountries.countryCode,
        set: {
          countryName,
          centralBankName: String(b.centralBankName || 'Central Bank').slice(0, 140),
          currencyCode: String(b.currencyCode || 'USD').toUpperCase().slice(0, 6),
          updatedAt: new Date(),
        },
      })
      .returning();

    res.status(201).json({ country: created });
  } catch (err) {
    console.error('[GFW] admin country save error:', err);
    res.status(500).json({ error: 'Gagal menyimpan data negara.' });
  }
});
