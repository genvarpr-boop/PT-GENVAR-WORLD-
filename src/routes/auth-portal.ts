import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { authLoginLogs, authPortalSettings, authQrSessions, users } from '../db/schema.ts';
import {
  type AuthRequest,
  MEGA_ROLES,
  OWNER_EMAILS,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  createOauthAuthorizeUrl,
  createOtpChallenge,
  createQrLoginSession,
  ensureAuthPortalBootstrap,
  exchangeOauthCallback,
  getAdminAuthOverview,
  getAuthPortalBootstrap,
  getPortalSettingsRow,
  getUserLastLoginSummary,
  recordPortalLoginEvent,
  resolveBaseAppUrl,
  sanitizePortalLogoUrl,
  signPortalSessionToken,
  verifyOtpChallenge,
} from '../lib/auth-portal-engine.ts';
import {
  ensureUserProfileBundle,
  recordTrackedUserSession,
} from '../lib/profile-center-engine.ts';
import type { AuthPortalThemePreset } from '../types/ecosystem.ts';

export const authPortalRouter = Router();
export const oauthCallbackRouter = Router();

function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 100);
  }
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 100);
}

// Public Portal Bootstrap (safe config + provider status booleans only, zero secrets)
authPortalRouter.get('/bootstrap', async (req, res) => {
  try {
    const baseOrigin = resolveBaseAppUrl(
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      req.get('host'),
      req.protocol
    );
    const payload = await getAuthPortalBootstrap(baseOrigin);
    res.json(payload);
  } catch (err) {
    console.error('[AUTH_PORTAL] Bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat konfigurasi portal login.' });
  }
});

// Send OTP (WhatsApp Business Cloud API or SMS Twilio)
authPortalRouter.post('/otp/send', async (req, res) => {
  try {
    const method = req.body?.method === 'sms' ? 'sms' : req.body?.method === 'whatsapp' ? 'whatsapp' : null;
    if (!method) {
      return res.status(400).json({ error: 'Metode OTP harus "whatsapp" atau "sms".' });
    }
    const countryCode = String(req.body?.countryCode || '+62');
    const phoneNumber = String(req.body?.phoneNumber || '');
    const result = await createOtpChallenge({
      method,
      countryCode,
      phoneNumber,
      ipAddress: extractClientIp(req),
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({
      challengeUid: result.challengeUid,
      maskedTarget: result.maskedTarget,
      expiresInSec: result.expiresInSec,
    });
  } catch (err) {
    console.error('[AUTH_PORTAL] OTP send error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan saat mengirim OTP.' });
  }
});

// Verify OTP
authPortalRouter.post('/otp/verify', async (req, res) => {
  try {
    const challengeUid = String(req.body?.challengeUid || '').trim();
    const otpCode = String(req.body?.otpCode || '').trim();
    if (!challengeUid || !otpCode) {
      return res.status(400).json({ error: 'ID sesi OTP dan kode OTP wajib diisi.' });
    }
    const result = await verifyOtpChallenge({
      challengeUid,
      otpCode,
      ipAddress: extractClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      rememberSession: req.body?.rememberSession !== false,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({
      sessionToken: result.sessionToken,
      user: result.user,
    });
  } catch (err) {
    console.error('[AUTH_PORTAL] OTP verify error:', err);
    res.status(500).json({ error: 'Verifikasi OTP gagal.' });
  }
});

// QR Code Session Lifecycle
authPortalRouter.post('/qr/create', async (req, res) => {
  try {
    const baseOrigin = resolveBaseAppUrl(
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      req.get('host'),
      req.protocol
    );
    const session = await createQrLoginSession(
      baseOrigin,
      extractClientIp(req),
      String(req.headers['user-agent'] || '')
    );
    res.json(session);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal membuat sesi QR Login.';
    res.status(400).json({ error: msg });
  }
});

authPortalRouter.get('/qr/status/:token', async (req, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const qrToken = String(req.params.token || '').trim();
    if (!qrToken.startsWith('pgwqr_')) {
      return res.status(400).json({ error: 'Token QR tidak valid.' });
    }
    const rows = await db
      .select()
      .from(authQrSessions)
      .where(eq(authQrSessions.qrToken, qrToken))
      .limit(1);
    if (!rows.length) {
      return res.status(404).json({ error: 'Sesi QR tidak ditemukan.' });
    }
    const row = rows[0];
    let status = row.status;
    if ((status === 'waiting' || status === 'scanned') && row.expiresAt.getTime() < Date.now()) {
      status = 'expired';
      await db.update(authQrSessions).set({ status: 'expired' }).where(eq(authQrSessions.id, row.id));
    }
    res.json({
      status,
      expiresAt: row.expiresAt.toISOString(),
      scannedAt: row.scannedAt?.toISOString() || null,
      approvedAt: row.approvedAt?.toISOString() || null,
    });
  } catch (err) {
    console.error('[AUTH_PORTAL] QR status error:', err);
    res.status(500).json({ error: 'Gagal memeriksa status QR.' });
  }
});

authPortalRouter.post('/qr/scan', async (req, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const qrToken = String(req.body?.qrToken || '').trim();
    if (!qrToken.startsWith('pgwqr_')) {
      return res.status(400).json({ error: 'Token QR tidak valid.' });
    }
    const rows = await db
      .select()
      .from(authQrSessions)
      .where(eq(authQrSessions.qrToken, qrToken))
      .limit(1);
    if (!rows.length) {
      return res.status(404).json({ error: 'Kode QR tidak ditemukan.' });
    }
    const row = rows[0];
    if (row.expiresAt.getTime() < Date.now()) {
      await db.update(authQrSessions).set({ status: 'expired' }).where(eq(authQrSessions.id, row.id));
      return res.status(400).json({ error: 'Kode QR sudah kedaluwarsa. Muat ulang kode baru di layar login.' });
    }
    if (row.status === 'waiting') {
      await db
        .update(authQrSessions)
        .set({ status: 'scanned', scannedAt: new Date() })
        .where(eq(authQrSessions.id, row.id));
    }
    res.json({ ok: true, status: row.status === 'waiting' ? 'scanned' : row.status, expiresAt: row.expiresAt.toISOString() });
  } catch (err) {
    console.error('[AUTH_PORTAL] QR scan error:', err);
    res.status(500).json({ error: 'Gagal memindai sesi QR.' });
  }
});

authPortalRouter.post('/qr/authorize', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureAuthPortalBootstrap();
    if (!req.dbUser) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu pada perangkat ini.' });
    const qrToken = String(req.body?.qrToken || '').trim();
    if (!qrToken.startsWith('pgwqr_')) {
      return res.status(400).json({ error: 'Token QR tidak valid.' });
    }
    const rows = await db
      .select()
      .from(authQrSessions)
      .where(eq(authQrSessions.qrToken, qrToken))
      .limit(1);
    if (!rows.length) return res.status(404).json({ error: 'Sesi QR tidak ditemukan.' });
    const row = rows[0];
    if (row.expiresAt.getTime() < Date.now()) {
      await db.update(authQrSessions).set({ status: 'expired' }).where(eq(authQrSessions.id, row.id));
      return res.status(400).json({ error: 'Sesi QR telah kedaluwarsa.' });
    }
    if (row.status === 'claimed') {
      return res.status(400).json({ error: 'Sesi QR ini sudah digunakan.' });
    }
    await db
      .update(authQrSessions)
      .set({
        status: 'verified',
        approvedUserId: req.dbUser.id,
        approvedMethod: 'qr',
        approvedAt: new Date(),
      })
      .where(eq(authQrSessions.id, row.id));
    res.json({ ok: true, status: 'verified' });
  } catch (err) {
    console.error('[AUTH_PORTAL] QR authorize error:', err);
    res.status(500).json({ error: 'Gagal mengotorisasi sesi QR.' });
  }
});

authPortalRouter.post('/qr/claim/:token', async (req, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const settings = await getPortalSettingsRow();
    const qrToken = String(req.params.token || '').trim();
    if (!qrToken.startsWith('pgwqr_')) {
      return res.status(400).json({ error: 'Token QR tidak valid.' });
    }
    // Atomic single-use claim transition
    const claimed = await db
      .update(authQrSessions)
      .set({ status: 'claimed', claimedAt: new Date() })
      .where(and(eq(authQrSessions.qrToken, qrToken), eq(authQrSessions.status, 'verified')))
      .returning();

    if (!claimed.length) {
      return res.status(409).json({ error: 'Sesi QR belum diotorisasi atau sudah diklaim.' });
    }
    const row = claimed[0];
    if (row.expiresAt.getTime() < Date.now() || !row.approvedUserId) {
      return res.status(400).json({ error: 'Sesi QR kedaluwarsa atau belum memiliki akun terotorisasi.' });
    }

    const userRows = await db.select().from(users).where(eq(users.id, row.approvedUserId)).limit(1);
    if (!userRows.length) {
      return res.status(404).json({ error: 'Akun pengotorisasi tidak ditemukan.' });
    }
    const dbUser = userRows[0];
    await ensureUserProfileBundle(dbUser.id).catch(() => {});
    const sid = `sid_${crypto.randomBytes(16).toString('hex')}`;
    const remember = req.body?.rememberSession !== false;
    const ttlMinutes = remember ? Math.max(settings.idleTimeoutMinutes, 60 * 24 * 14) : settings.idleTimeoutMinutes;

    await recordTrackedUserSession({
      sessionTokenId: sid,
      userId: dbUser.id,
      method: 'qr',
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: extractClientIp(req),
      rememberSession: remember,
      ttlMinutes,
    }).catch(() => {});

    await recordPortalLoginEvent({
      userId: dbUser.id,
      email: dbUser.email,
      identifierMasked: dbUser.displayName,
      method: 'qr',
      status: 'success',
      ipAddress: extractClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
    });

    const sessionToken = signPortalSessionToken(
      { uid: dbUser.uid, userId: dbUser.id, email: dbUser.email, method: 'qr', sid },
      ttlMinutes
    );

    res.json({
      sessionToken,
      user: {
        ...dbUser,
        lastLoginAt: new Date().toISOString(),
        lastLoginMethod: 'qr',
      },
    });
  } catch (err) {
    console.error('[AUTH_PORTAL] QR claim error:', err);
    res.status(500).json({ error: 'Gagal menyelesaikan login QR.' });
  }
});

// OAuth URL generator for Facebook, Instagram, TikTok
authPortalRouter.get('/oauth/:provider/url', async (req, res) => {
  try {
    const provider = String(req.params.provider || '').toLowerCase();
    if (provider !== 'facebook' && provider !== 'instagram' && provider !== 'tiktok') {
      return res.status(400).json({ error: 'Provider OAuth tidak valid.' });
    }
    const baseOrigin = resolveBaseAppUrl(
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      req.get('host'),
      req.protocol
    );
    const result = await createOauthAuthorizeUrl(provider, baseOrigin);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ authUrl: result.authUrl });
  } catch (err) {
    console.error('[AUTH_PORTAL] OAuth URL error:', err);
    res.status(500).json({ error: 'Gagal menyiapkan URL otorisasi OAuth.' });
  }
});

// Record login event for Firebase Google / Email login
authPortalRouter.post('/record-login', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const method = ['google', 'email'].includes(String(req.body?.method || ''))
      ? String(req.body.method)
      : 'google';
    await ensureUserProfileBundle(req.dbUser.id).catch(() => {});
    await recordTrackedUserSession({
      sessionTokenId: `fb_${crypto.randomBytes(12).toString('hex')}`,
      userId: req.dbUser.id,
      method,
      userAgent: String(req.headers['user-agent'] || ''),
      ipAddress: extractClientIp(req),
      rememberSession: req.body?.rememberSession !== false,
      ttlMinutes: 60 * 24 * 14,
    }).catch(() => {});
    await recordPortalLoginEvent({
      userId: req.dbUser.id,
      email: req.dbUser.email,
      identifierMasked: req.dbUser.email,
      method,
      status: 'success',
      ipAddress: extractClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
    });
    const lastSummary = await getUserLastLoginSummary(req.dbUser.id);
    res.json({ ok: true, ...lastSummary });
  } catch (err) {
    console.error('[AUTH_PORTAL] Record login error:', err);
    res.status(500).json({ error: 'Gagal mencatat login.' });
  }
});

// Admin Overview & Controls (strictly requireAuth + requireOwnerOrAdmin)
authPortalRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    const payload = await getAdminAuthOverview();
    res.json(payload);
  } catch (err) {
    console.error('[AUTH_PORTAL] Admin overview error:', err);
    res.status(500).json({ error: 'Gagal memuat dashboard admin login.' });
  }
});

authPortalRouter.put('/admin/settings', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const current = await getPortalSettingsRow();
    const body = req.body || {};
    const validPresets: AuthPortalThemePreset[] = ['cyber_neon', 'hologram_blue', 'obsidian_purple'];
    const visualPreset = validPresets.includes(body.visualPreset) ? body.visualPreset : current.visualPreset;
    const particleDensity = ['low', 'medium', 'high'].includes(body.particleDensity)
      ? body.particleDensity
      : current.particleDensity;
    const glowIntensityPct =
      typeof body.glowIntensityPct === 'number'
        ? Math.min(100, Math.max(20, Math.round(body.glowIntensityPct)))
        : current.glowIntensityPct;
    const idleTimeoutMinutes =
      typeof body.idleTimeoutMinutes === 'number'
        ? Math.min(10080, Math.max(5, Math.round(body.idleTimeoutMinutes)))
        : current.idleTimeoutMinutes;
    const otpMaxAttempts =
      typeof body.otpMaxAttempts === 'number'
        ? Math.min(10, Math.max(3, Math.round(body.otpMaxAttempts)))
        : current.otpMaxAttempts;
    const otpLockoutMinutes =
      typeof body.otpLockoutMinutes === 'number'
        ? Math.min(120, Math.max(1, Math.round(body.otpLockoutMinutes)))
        : current.otpLockoutMinutes;

    const [updated] = await db
      .update(authPortalSettings)
      .set({
        visualPreset,
        particleDensity,
        glowIntensityPct,
        soundDefaultEnabled:
          typeof body.soundDefaultEnabled === 'boolean' ? body.soundDefaultEnabled : current.soundDefaultEnabled,
        enableWhatsapp:
          typeof body.enableWhatsapp === 'boolean' ? body.enableWhatsapp : current.enableWhatsapp,
        enablePhoneSms:
          typeof body.enablePhoneSms === 'boolean' ? body.enablePhoneSms : current.enablePhoneSms,
        enableGoogle:
          typeof body.enableGoogle === 'boolean' ? body.enableGoogle : current.enableGoogle,
        enableFacebook:
          typeof body.enableFacebook === 'boolean' ? body.enableFacebook : current.enableFacebook,
        enableInstagram:
          typeof body.enableInstagram === 'boolean' ? body.enableInstagram : current.enableInstagram,
        enableTiktok:
          typeof body.enableTiktok === 'boolean' ? body.enableTiktok : current.enableTiktok,
        enableQrLogin:
          typeof body.enableQrLogin === 'boolean' ? body.enableQrLogin : current.enableQrLogin,
        idleTimeoutMinutes,
        otpMaxAttempts,
        otpLockoutMinutes,
        updatedByEmail: req.dbUser?.email || 'admin',
        updatedAt: new Date(),
      })
      .where(eq(authPortalSettings.id, current.id))
      .returning();

    res.json({ settings: updated });
  } catch (err) {
    console.error('[AUTH_PORTAL] Admin settings error:', err);
    res.status(500).json({ error: 'Gagal memperbarui pengaturan login portal.' });
  }
});

authPortalRouter.put('/admin/logo', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const current = await getPortalSettingsRow();
    const check = sanitizePortalLogoUrl(req.body?.customLogoUrl ?? '');
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }
    const [updated] = await db
      .update(authPortalSettings)
      .set({
        customLogoUrl: check.value,
        updatedByEmail: req.dbUser?.email || 'admin',
        updatedAt: new Date(),
      })
      .where(eq(authPortalSettings.id, current.id))
      .returning();

    res.json({ settings: updated });
  } catch (err) {
    console.error('[AUTH_PORTAL] Admin logo upload error:', err);
    res.status(500).json({ error: 'Gagal menyimpan logo portal.' });
  }
});

authPortalRouter.delete('/admin/logo', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const current = await getPortalSettingsRow();
    const [updated] = await db
      .update(authPortalSettings)
      .set({
        customLogoUrl: '',
        updatedByEmail: req.dbUser?.email || 'admin',
        updatedAt: new Date(),
      })
      .where(eq(authPortalSettings.id, current.id))
      .returning();

    res.json({ settings: updated });
  } catch (err) {
    console.error('[AUTH_PORTAL] Admin logo delete error:', err);
    res.status(500).json({ error: 'Gagal mereset logo portal ke default.' });
  }
});

authPortalRouter.put('/admin/users/:id/role', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = Number(req.params.id);
    const nextRole = String(req.body?.role || '').trim();
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'ID pengguna tidak valid.' });
    }
    if (!MEGA_ROLES.includes(nextRole as (typeof MEGA_ROLES)[number])) {
      return res.status(400).json({ error: 'Role tidak dikenal.' });
    }
    const found = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!found.length) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    if (OWNER_EMAILS.includes(found[0].email.toLowerCase()) && nextRole !== 'super_admin') {
      return res.status(403).json({ error: 'Peran Owner Utama tidak dapat diturunkan.' });
    }
    const [updated] = await db
      .update(users)
      .set({ role: nextRole, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    res.json({ user: updated });
  } catch (err) {
    console.error('[AUTH_PORTAL] Role update error:', err);
    res.status(500).json({ error: 'Gagal mengubah role pengguna.' });
  }
});

authPortalRouter.get('/admin/logs', requireAuth, requireOwnerOrAdmin, async (_req, res) => {
  try {
    await ensureAuthPortalBootstrap();
    const logs = await db.select().from(authLoginLogs).orderBy(desc(authLoginLogs.createdAt)).limit(200);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat riwayat login.' });
  }
});

// Real OAuth Popup Callbacks (/api/auth/oauth/:provider/callback and /callback/)
async function handleOauthCallback(req: Request, res: Response) {
  const provider = String(req.params.provider || '').toLowerCase();
  if (provider !== 'facebook' && provider !== 'instagram' && provider !== 'tiktok') {
    return res.status(400).send('Provider OAuth tidak valid.');
  }
  const errorDesc = String(req.query.error_description || req.query.error || '').trim();
  const code = String(req.query.code || '').trim();
  const state = String(req.query.state || '').trim();

  if (errorDesc || !code || !state) {
    const safeMsg = JSON.stringify(errorDesc || 'Otorisasi dibatalkan atau parameter tidak lengkap.');
    return res.status(400).send(`<!DOCTYPE html><html><body style="background:#040712;color:#f87171;font-family:sans-serif;padding:24px;">
      <p>OAuth Gagal: ${safeMsg}</p>
      <script>
        try {
          if (window.opener) {
            window.opener.postMessage({ type: 'PGW_OAUTH_ERROR', provider: ${JSON.stringify(provider)}, error: ${safeMsg} }, '*');
          }
        } catch(e){}
        setTimeout(() => window.close(), 1200);
      </script>
    </body></html>`);
  }

  try {
    const result = await exchangeOauthCallback({
      provider,
      code,
      state,
      ipAddress: extractClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
    });
    const targetOrigin = JSON.stringify(result.originUrl || '*');
    const payload = JSON.stringify({
      type: 'PGW_OAUTH_SUCCESS',
      provider,
      sessionToken: result.sessionToken,
      user: result.user,
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html><html><body style="background:#040712;color:#34d399;font-family:sans-serif;padding:24px;text-align:center;">
      <h3>Autentikasi ${provider.toUpperCase()} Berhasil</h3>
      <p>Menghubungkan ke PT GENVAR WORLD...</p>
      <script>
        (function(){
          var data = ${payload};
          var origin = ${targetOrigin};
          try {
            if (window.opener) {
              window.opener.postMessage(data, origin);
            }
          } catch (e) {
            if (window.opener) {
              window.opener.postMessage(data, '*');
            }
          }
          window.close();
        })();
      </script>
    </body></html>`);
  } catch (err) {
    const errMsg = JSON.stringify(err instanceof Error ? err.message : 'OAuth exchange failed');
    res.status(400).send(`<!DOCTYPE html><html><body style="background:#040712;color:#f87171;font-family:sans-serif;padding:24px;">
      <p>Autentikasi Gagal</p>
      <script>
        try {
          if (window.opener) {
            window.opener.postMessage({ type: 'PGW_OAUTH_ERROR', provider: ${JSON.stringify(provider)}, error: ${errMsg} }, '*');
          }
        } catch(e){}
        setTimeout(() => window.close(), 1500);
      </script>
    </body></html>`);
  }
}

oauthCallbackRouter.get('/:provider/callback', handleOauthCallback);
oauthCallbackRouter.get('/:provider/callback/', handleOauthCallback);
