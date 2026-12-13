import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { Pool } from 'pg';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  authLoginLogs,
  authOauthStates,
  authOtpChallenges,
  authPortalSettings,
  authQrSessions,
  users,
} from '../db/schema.ts';
import { OWNER_EMAILS } from '../middleware/auth.ts';
import {
  createUserNotificationSafe,
  ensureUserProfileBundle,
  recordTrackedUserSession,
} from './profile-center-engine.ts';
import type {
  AuthAdminOverviewPayload,
  AuthPortalBootstrapPayload,
  AuthPortalSettingsItem,
  AuthPortalThemePreset,
  AuthProviderAvailability,
} from '../types/ecosystem.ts';

let authPortalBootstrapPromise: Promise<void> | null = null;
const EPHEMERAL_RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');

export interface PortalSessionPayload {
  uid: string;
  userId: number;
  email: string;
  method: string;
  sid?: string;
  iat: number;
  exp: number;
}

function getPortalSessionSecret(): string {
  const configured = (
    process.env.AUTH_SESSION_SECRET ||
    process.env.CONNECT_SESSION_SECRET ||
    ''
  ).trim();
  if (configured.length >= 32) return configured;
  if (process.env.NODE_ENV === 'production') {
    console.warn('[AUTH_PORTAL] AUTH_SESSION_SECRET belum >= 32 karakter; menggunakan kunci sesi runtime.');
  }
  return configured || EPHEMERAL_RUNTIME_SECRET;
}

export function signPortalSessionToken(
  payload: Omit<PortalSessionPayload, 'iat' | 'exp'>,
  ttlMinutes = 60 * 24 * 7
): string {
  const now = Date.now();
  const full: PortalSessionPayload = {
    ...payload,
    iat: now,
    exp: now + Math.max(5, ttlMinutes) * 60 * 1000,
  };
  const dataB64 = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getPortalSessionSecret())
    .update(dataB64)
    .digest('base64url');
  return `pgw_sess_${dataB64}.${sig}`;
}

export function verifyPortalSessionToken(token: string): PortalSessionPayload | null {
  if (!token || !token.startsWith('pgw_sess_')) return null;
  const raw = token.slice('pgw_sess_'.length);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getPortalSessionSecret())
    .update(dataB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(dataB64, 'base64url').toString('utf8')) as PortalSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now() || !parsed.userId || !parsed.uid) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hashIdentifier(raw: string): string {
  return crypto
    .createHmac('sha256', getPortalSessionSecret())
    .update(String(raw || '').trim())
    .digest('hex');
}

export function hashOtpWithSalt(otp: string, salt: string): string {
  return crypto
    .createHmac('sha256', `${getPortalSessionSecret()}:${salt}`)
    .update(String(otp || '').trim())
    .digest('hex');
}

export function verifyOtpWithSalt(otp: string, salt: string, storedHash: string): boolean {
  const candidate = hashOtpWithSalt(otp, salt);
  const a = Buffer.from(candidate);
  const b = Buffer.from(storedHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function normalizePhoneE164(countryCode: string, phone: string): string | null {
  const ccDigits = String(countryCode || '').replace(/\D/g, '');
  let localDigits = String(phone || '').replace(/\D/g, '');
  if (!ccDigits || ccDigits.length > 4 || !localDigits) return null;
  if (localDigits.startsWith('0')) {
    localDigits = localDigits.slice(1);
  }
  if (localDigits.startsWith(ccDigits) && localDigits.length >= 10) {
    const full = `+${localDigits}`;
    return /^\+[1-9]\d{7,14}$/.test(full) ? full : null;
  }
  const full = `+${ccDigits}${localDigits}`;
  return /^\+[1-9]\d{7,14}$/.test(full) ? full : null;
}

export function maskPhoneDisplay(e164: string): string {
  const s = String(e164 || '');
  if (s.length <= 6) return s;
  return `${s.slice(0, 5)}••••${s.slice(-3)}`;
}

export function sanitizePortalLogoUrl(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'Format logo harus berupa string URL atau data image.' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 2_800_000) {
    return { ok: false, error: 'Ukuran logo maksimal 2 MB.' };
  }
  if (/^(javascript|vbscript|file|data:text\/html):/i.test(trimmed)) {
    return { ok: false, error: 'Skema URL logo tidak diizinkan.' };
  }
  if (trimmed.startsWith('data:image/')) {
    const match = trimmed.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return { ok: false, error: 'Hanya format PNG, JPG, WEBP, atau SVG yang didukung.' };
    }
    const subtype = match[1].toLowerCase();
    if (subtype === 'svg+xml') {
      try {
        const decodedSvg = Buffer.from(match[2], 'base64').toString('utf8');
        if (
          /<script\b/i.test(decodedSvg) ||
          /<foreignObject\b/i.test(decodedSvg) ||
          /\bon[a-z]+\s*=/i.test(decodedSvg) ||
          /javascript:/i.test(decodedSvg)
        ) {
          return { ok: false, error: 'File SVG mengandung konten aktif yang tidak aman.' };
        }
      } catch {
        return { ok: false, error: 'File SVG tidak valid.' };
      }
    }
    return { ok: true, value: trimmed };
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { ok: true, value: trimmed };
    }
  } catch {
    // invalid
  }
  return { ok: false, error: 'URL logo tidak valid.' };
}

export function getConfiguredAuthProviders(): AuthProviderAvailability {
  const waToken = (process.env.WHATSAPP_CLOUD_ACCESS_TOKEN || process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim();
  const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const fbId = (process.env.FACEBOOK_APP_ID || '').trim();
  const fbSecret = (process.env.FACEBOOK_APP_SECRET || '').trim();
  const igId = (process.env.INSTAGRAM_CLIENT_ID || '').trim();
  const igSecret = (process.env.INSTAGRAM_CLIENT_SECRET || '').trim();
  const ttKey = (process.env.TIKTOK_CLIENT_KEY || '').trim();
  const ttSecret = (process.env.TIKTOK_CLIENT_SECRET || '').trim();

  return {
    whatsapp: Boolean(waToken && waPhoneId),
    sms: Boolean(twilioSid && twilioToken && twilioFrom),
    google: true,
    facebook: Boolean(fbId && fbSecret),
    instagram: Boolean(igId && igSecret),
    tiktok: Boolean(ttKey && ttSecret),
    qr: true,
  };
}

async function runAuthPortalMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.auth_portal_settings') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // proceed to migration
  }

  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261128_028_auth_portal_3d.sql');
  if (!fs.existsSync(sqlPath)) return;
  const ddl = fs.readFileSync(sqlPath, 'utf8');

  const adminUser = process.env.SQL_ADMIN_USER;
  const adminPassword = process.env.SQL_ADMIN_PASSWORD;
  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;
  const runtimeUser = process.env.SQL_USER;

  if (adminUser && adminPassword && sqlHost && sqlDbName) {
    const isUnixSocket = sqlHost.trim().startsWith('/');
    const sslEnabled = !isUnixSocket && String(process.env.SQL_SSL || 'true').toLowerCase() !== 'false';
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
      if (runtimeUser && /^[a-zA-Z0-9_-]+$/.test(runtimeUser)) {
        await adminPool.query(`
          GRANT SELECT, INSERT, UPDATE, DELETE ON auth_portal_settings, auth_otp_challenges, auth_oauth_states, auth_qr_sessions, auth_login_logs TO "${runtimeUser}";
          GRANT USAGE, SELECT ON SEQUENCE auth_portal_settings_id_seq, auth_otp_challenges_id_seq, auth_oauth_states_id_seq, auth_qr_sessions_id_seq, auth_login_logs_id_seq TO "${runtimeUser}";
        `);
      }
      return;
    } finally {
      await adminPool.end();
    }
  } else {
    await pool.query(ddl);
  }
}

export async function ensureAuthPortalBootstrap(): Promise<void> {
  if (authPortalBootstrapPromise) return authPortalBootstrapPromise;
  authPortalBootstrapPromise = (async () => {
    await runAuthPortalMigrationIfNeeded();
    const existing = await db.select().from(authPortalSettings).limit(1);
    if (!existing.length) {
      await db.insert(authPortalSettings).values({
        customLogoUrl: '',
        visualPreset: 'cyber_neon',
        particleDensity: 'high',
        glowIntensityPct: 85,
        soundDefaultEnabled: true,
        enableWhatsapp: true,
        enablePhoneSms: true,
        enableGoogle: true,
        enableFacebook: true,
        enableInstagram: true,
        enableTiktok: true,
        enableQrLogin: true,
        idleTimeoutMinutes: 120,
        otpMaxAttempts: 5,
        otpLockoutMinutes: 15,
        updatedByEmail: 'system',
      });
    }
  })().catch((err) => {
    authPortalBootstrapPromise = null;
    throw err;
  });
  return authPortalBootstrapPromise;
}

export async function getPortalSettingsRow(): Promise<AuthPortalSettingsItem> {
  await ensureAuthPortalBootstrap();
  const rows = await db.select().from(authPortalSettings).orderBy(authPortalSettings.id).limit(1);
  const row = rows[0];
  return {
    id: row.id,
    customLogoUrl: row.customLogoUrl || '',
    visualPreset: (row.visualPreset as AuthPortalThemePreset) || 'cyber_neon',
    particleDensity: (row.particleDensity as 'low' | 'medium' | 'high') || 'high',
    glowIntensityPct: row.glowIntensityPct ?? 85,
    soundDefaultEnabled: Boolean(row.soundDefaultEnabled),
    enableWhatsapp: Boolean(row.enableWhatsapp),
    enablePhoneSms: Boolean(row.enablePhoneSms),
    enableGoogle: Boolean(row.enableGoogle),
    enableFacebook: Boolean(row.enableFacebook),
    enableInstagram: Boolean(row.enableInstagram),
    enableTiktok: Boolean(row.enableTiktok),
    enableQrLogin: Boolean(row.enableQrLogin),
    idleTimeoutMinutes: row.idleTimeoutMinutes ?? 120,
    otpMaxAttempts: row.otpMaxAttempts ?? 5,
    otpLockoutMinutes: row.otpLockoutMinutes ?? 15,
    updatedByEmail: row.updatedByEmail || '',
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function resolveBaseAppUrl(reqOriginHeader?: string, reqHost?: string, reqProto?: string): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
  if (reqOriginHeader && /^https?:\/\//i.test(reqOriginHeader)) {
    return reqOriginHeader.replace(/\/+$/, '');
  }
  if (reqHost) {
    const proto = reqProto || (reqHost.includes('localhost') ? 'http' : 'https');
    return `${proto}://${reqHost}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export async function getAuthPortalBootstrap(baseOrigin: string): Promise<AuthPortalBootstrapPayload> {
  const settings = await getPortalSettingsRow();
  const configuredProviders = getConfiguredAuthProviders();
  return {
    settings,
    configuredProviders,
    callbackUrls: {
      facebook: `${baseOrigin}/api/auth/oauth/facebook/callback`,
      instagram: `${baseOrigin}/api/auth/oauth/instagram/callback`,
      tiktok: `${baseOrigin}/api/auth/oauth/tiktok/callback`,
    },
  };
}

export async function recordPortalLoginEvent(params: {
  userId?: number | null;
  email?: string;
  identifierMasked?: string;
  method: string;
  status: 'success' | 'failed' | 'locked';
  failureReason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  try {
    await ensureAuthPortalBootstrap();
    await db.insert(authLoginLogs).values({
      userId: params.userId ?? null,
      email: String(params.email || '').slice(0, 200),
      identifierMasked: String(params.identifierMasked || '').slice(0, 120),
      method: String(params.method || 'unknown').slice(0, 40),
      status: params.status,
      failureReason: String(params.failureReason || '').slice(0, 240),
      ipAddress: String(params.ipAddress || '').slice(0, 100),
      userAgent: String(params.userAgent || '').slice(0, 240),
    });
  } catch (err) {
    console.warn('[AUTH_PORTAL] Failed to write auth login log:', err);
  }
}

export async function getUserLastLoginSummary(userId: number) {
  try {
    await ensureAuthPortalBootstrap();
    const rows = await db
      .select({
        method: authLoginLogs.method,
        createdAt: authLoginLogs.createdAt,
      })
      .from(authLoginLogs)
      .where(and(eq(authLoginLogs.userId, userId), eq(authLoginLogs.status, 'success')))
      .orderBy(desc(authLoginLogs.createdAt))
      .limit(1);
    if (!rows.length) return { lastLoginAt: null, lastLoginMethod: null };
    return {
      lastLoginAt: rows[0].createdAt.toISOString(),
      lastLoginMethod: rows[0].method,
    };
  } catch {
    return { lastLoginAt: null, lastLoginMethod: null };
  }
}

export async function upsertIdentityUser(params: {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}) {
  const emailLower = params.email.trim().toLowerCase();
  const isOwner = Boolean(emailLower && OWNER_EMAILS.includes(emailLower));
  const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
  if (existing.length > 0) {
    const [updated] = await db
      .update(users)
      .set({
        email: params.email || existing[0].email,
        displayName: params.displayName || existing[0].displayName,
        photoUrl: params.photoUrl || existing[0].photoUrl,
        role: isOwner ? 'super_admin' : existing[0].role,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();
    return updated;
  }
  const [inserted] = await db
    .insert(users)
    .values({
      uid: params.uid,
      email: params.email,
      displayName: params.displayName || 'PT GENVAR Member',
      photoUrl: params.photoUrl || '',
      role: isOwner ? 'super_admin' : 'user',
      creatorTier: isOwner ? 'official_gjtv' : 'none',
    })
    .returning();
  return inserted;
}

export async function dispatchWhatsappCloudOtp(e164Phone: string, otpCode: string): Promise<{ ok: boolean; error?: string }> {
  const token = (process.env.WHATSAPP_CLOUD_ACCESS_TOKEN || process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim();
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !phoneId) {
    return {
      ok: false,
      error: 'BELUM DIKONFIGURASI: Setel WHATSAPP_CLOUD_ACCESS_TOKEN dan WHATSAPP_PHONE_NUMBER_ID pada Secrets server.',
    };
  }
  try {
    const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: e164Phone.replace(/^\+/, ''),
        type: 'text',
        text: {
          preview_url: false,
          body: `PT GENVAR WORLD — Kode verifikasi login Anda adalah: ${otpCode}. Berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`,
        },
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      return { ok: false, error: `WhatsApp API error (${resp.status}): ${txt.slice(0, 180)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghubungi WhatsApp Cloud API.' };
  }
}

export async function dispatchTwilioSmsOtp(e164Phone: string, otpCode: string): Promise<{ ok: boolean; error?: string }> {
  const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const from = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (!sid || !authToken || !from) {
    return {
      ok: false,
      error: 'BELUM DIKONFIGURASI: Setel TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, dan TWILIO_FROM_NUMBER pada Secrets server.',
    };
  }
  try {
    const form = new URLSearchParams({
      To: e164Phone,
      From: from,
      Body: `PT GENVAR WORLD: Kode OTP login Anda ${otpCode} (berlaku 5 menit). Rahasia.`,
    });
    const creds = Buffer.from(`${sid}:${authToken}`).toString('base64');
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${creds}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      return { ok: false, error: `SMS Provider error (${resp.status}): ${txt.slice(0, 180)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal menghubungi penyedia SMS resmi.' };
  }
}

export async function createOtpChallenge(params: {
  method: 'whatsapp' | 'sms';
  countryCode: string;
  phoneNumber: string;
  ipAddress: string;
}): Promise<{ ok: true; challengeUid: string; maskedTarget: string; expiresInSec: number } | { ok: false; status: number; error: string }> {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  if (params.method === 'whatsapp' && !settings.enableWhatsapp) {
    return { ok: false, status: 403, error: 'Metode login WhatsApp sedang dinonaktifkan oleh Admin.' };
  }
  if (params.method === 'sms' && !settings.enablePhoneSms) {
    return { ok: false, status: 403, error: 'Metode login Nomor Telepon SMS sedang dinonaktifkan oleh Admin.' };
  }

  const normalized = normalizePhoneE164(params.countryCode, params.phoneNumber);
  if (!normalized) {
    return { ok: false, status: 400, error: 'Format nomor telepon / kode negara tidak valid.' };
  }

  const targetHash = hashIdentifier(normalized);
  const targetMasked = maskPhoneDisplay(normalized);
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);

  // Check active brute-force lock or spam cooldown
  const recentForTarget = await db
    .select()
    .from(authOtpChallenges)
    .where(and(eq(authOtpChallenges.targetHash, targetHash), gte(authOtpChallenges.createdAt, tenMinAgo)))
    .orderBy(desc(authOtpChallenges.createdAt))
    .limit(5);

  if (recentForTarget.some((r) => r.lockedUntil && r.lockedUntil.getTime() > Date.now())) {
    return { ok: false, status: 429, error: `Nomor ini terkunci sementara akibat terlalu banyak percobaan. Coba lagi nanti.` };
  }
  if (recentForTarget.length >= 3) {
    return { ok: false, status: 429, error: 'Batas pengiriman OTP tercapai (maks. 3 kode per 10 menit).' };
  }
  if (recentForTarget[0] && Date.now() - recentForTarget[0].createdAt.getTime() < 45_000) {
    return { ok: false, status: 429, error: 'Tunggu 45 detik sebelum meminta kode OTP baru.' };
  }

  // Verify real provider configured before storing/sending
  const avail = getConfiguredAuthProviders();
  if (params.method === 'whatsapp' && !avail.whatsapp) {
    return {
      ok: false,
      status: 503,
      error: 'BELUM DIKONFIGURASI: WhatsApp Business Cloud API belum terhubung pada server.',
    };
  }
  if (params.method === 'sms' && !avail.sms) {
    return {
      ok: false,
      status: 503,
      error: 'BELUM DIKONFIGURASI: Penyedia SMS OTP resmi (Twilio) belum terhubung pada server.',
    };
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpSalt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashOtpWithSalt(otpCode, otpSalt);
  const challengeUid = `otp_${crypto.randomBytes(12).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  const sendResult =
    params.method === 'whatsapp'
      ? await dispatchWhatsappCloudOtp(normalized, otpCode)
      : await dispatchTwilioSmsOtp(normalized, otpCode);

  if (!sendResult.ok) {
    return { ok: false, status: 502, error: sendResult.error || 'Gagal mengirim OTP.' };
  }

  await db.insert(authOtpChallenges).values({
    challengeUid,
    method: params.method,
    targetMasked,
    targetHash,
    otpHash,
    otpSalt,
    attemptsCount: 0,
    expiresAt,
    requestIp: params.ipAddress,
  });

  return {
    ok: true,
    challengeUid,
    maskedTarget: targetMasked,
    expiresInSec: 300,
  };
}

export async function verifyOtpChallenge(params: {
  challengeUid: string;
  otpCode: string;
  ipAddress: string;
  userAgent: string;
  rememberSession?: boolean;
}) {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  const cleanCode = String(params.otpCode || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false as const, status: 400, error: 'Kode OTP harus terdiri dari 6 digit angka.' };
  }

  const found = await db
    .select()
    .from(authOtpChallenges)
    .where(eq(authOtpChallenges.challengeUid, params.challengeUid))
    .limit(1);

  if (!found.length) {
    return { ok: false as const, status: 404, error: 'Sesi OTP tidak ditemukan atau sudah kedaluwarsa.' };
  }

  const ch = found[0];
  if (ch.verifiedAt) {
    return { ok: false as const, status: 400, error: 'Kode OTP ini sudah pernah digunakan.' };
  }
  if (ch.lockedUntil && ch.lockedUntil.getTime() > Date.now()) {
    return { ok: false as const, status: 429, error: 'Verifikasi terkunci sementara karena batas percobaan gagal terlampaui.' };
  }
  if (ch.expiresAt.getTime() < Date.now()) {
    return { ok: false as const, status: 400, error: 'Kode OTP telah kedaluwarsa (melebihi 5 menit). Minta kode baru.' };
  }

  const valid = verifyOtpWithSalt(cleanCode, ch.otpSalt, ch.otpHash);
  if (!valid) {
    const nextAttempts = ch.attemptsCount + 1;
    const shouldLock = nextAttempts >= settings.otpMaxAttempts;
    const lockedUntil = shouldLock ? new Date(Date.now() + settings.otpLockoutMinutes * 60 * 1000) : null;
    await db
      .update(authOtpChallenges)
      .set({ attemptsCount: nextAttempts, lockedUntil })
      .where(eq(authOtpChallenges.id, ch.id));

    await recordPortalLoginEvent({
      identifierMasked: ch.targetMasked,
      method: ch.method,
      status: shouldLock ? 'locked' : 'failed',
      failureReason: shouldLock ? 'Brute force OTP lockout' : 'Kode OTP tidak cocok',
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      ok: false as const,
      status: shouldLock ? 429 : 401,
      error: shouldLock
        ? `Terlalu banyak percobaan gagal. Terkunci selama ${settings.otpLockoutMinutes} menit.`
        : `Kode OTP salah. Sisa percobaan: ${Math.max(0, settings.otpMaxAttempts - nextAttempts)}.`,
    };
  }

  await db
    .update(authOtpChallenges)
    .set({ verifiedAt: new Date() })
    .where(eq(authOtpChallenges.id, ch.id));

  const identityUid = `${ch.method}:${ch.targetHash.slice(0, 24)}`;
  const pseudoEmail = `${ch.method}_${ch.targetHash.slice(0, 10)}@phone.ptgenvarworld.internal`;
  const user = await upsertIdentityUser({
    uid: identityUid,
    email: pseudoEmail,
    displayName: `${ch.method === 'whatsapp' ? 'WhatsApp' : 'Member'} ${ch.targetMasked}`,
    photoUrl: '',
  });

  await ensureUserProfileBundle(user.id).catch(() => {});
  const remember = params.rememberSession !== false;
  const ttlMinutes = remember ? Math.max(settings.idleTimeoutMinutes, 60 * 24 * 14) : settings.idleTimeoutMinutes;
  const sid = `sid_${crypto.randomBytes(16).toString('hex')}`;

  await recordTrackedUserSession({
    sessionTokenId: sid,
    userId: user.id,
    method: ch.method,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    rememberSession: remember,
    ttlMinutes,
  }).catch(() => {});

  await recordPortalLoginEvent({
    userId: user.id,
    email: user.email,
    identifierMasked: ch.targetMasked,
    method: ch.method,
    status: 'success',
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  await createUserNotificationSafe({
    userId: user.id,
    category: 'security',
    title: `Login Berhasil via ${ch.method.toUpperCase()}`,
    message: `Sesi baru terverifikasi pada ${new Date().toLocaleString('id-ID')} (${params.ipAddress || 'Web'}).`,
    actionModule: 'security_center',
  }).catch(() => {});

  const sessionToken = signPortalSessionToken(
    { uid: user.uid, userId: user.id, email: user.email, method: ch.method, sid },
    ttlMinutes
  );

  return {
    ok: true as const,
    sessionToken,
    user: {
      ...user,
      lastLoginAt: new Date().toISOString(),
      lastLoginMethod: ch.method,
    },
  };
}

export async function createQrLoginSession(baseOrigin: string, ipAddress: string, userAgent: string) {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  if (!settings.enableQrLogin) {
    throw new Error('QR Code Login sedang dinonaktifkan oleh Admin.');
  }
  const qrToken = `pgwqr_${crypto.randomBytes(20).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 120 * 1000);
  await db.insert(authQrSessions).values({
    qrToken,
    status: 'waiting',
    requestIp: ipAddress.slice(0, 100),
    userAgentHint: userAgent.slice(0, 180),
    expiresAt,
  });
  const qrPayloadUrl = `${baseOrigin}/qr-authorize?code=${encodeURIComponent(qrToken)}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayloadUrl, {
    width: 280,
    margin: 2,
    color: {
      dark: '#06B6D4',
      light: '#040712',
    },
  });
  return {
    qrToken,
    qrPayloadUrl,
    qrDataUrl,
    status: 'waiting' as const,
    expiresAt: expiresAt.toISOString(),
    ttlSeconds: 120,
  };
}

export async function createOauthAuthorizeUrl(
  provider: 'facebook' | 'instagram' | 'tiktok',
  baseOrigin: string
): Promise<{ ok: true; authUrl: string } | { ok: false; status: number; error: string }> {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  const avail = getConfiguredAuthProviders();

  if (provider === 'facebook') {
    if (!settings.enableFacebook) return { ok: false, status: 403, error: 'Login Facebook dinonaktifkan Admin.' };
    if (!avail.facebook) return { ok: false, status: 503, error: 'BELUM DIKONFIGURASI: FACEBOOK_APP_ID & FACEBOOK_APP_SECRET belum disetel.' };
  }
  if (provider === 'instagram') {
    if (!settings.enableInstagram) return { ok: false, status: 403, error: 'Login Instagram dinonaktifkan Admin.' };
    if (!avail.instagram) return { ok: false, status: 503, error: 'BELUM DIKONFIGURASI: INSTAGRAM_CLIENT_ID & INSTAGRAM_CLIENT_SECRET belum disetel.' };
  }
  if (provider === 'tiktok') {
    if (!settings.enableTiktok) return { ok: false, status: 403, error: 'Login TikTok dinonaktifkan Admin.' };
    if (!avail.tiktok) return { ok: false, status: 503, error: 'BELUM DIKONFIGURASI: TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET belum disetel.' };
  }

  const stateToken = crypto.randomBytes(24).toString('hex');
  const codeVerifier = provider === 'tiktok' ? crypto.randomBytes(32).toString('base64url') : '';
  const redirectUri = `${baseOrigin}/api/auth/oauth/${provider}/callback`;

  await db.insert(authOauthStates).values({
    stateToken,
    provider,
    codeVerifier,
    originUrl: baseOrigin,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  if (provider === 'facebook') {
    const params = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID!.trim(),
      redirect_uri: redirectUri,
      state: stateToken,
      scope: 'email,public_profile',
      response_type: 'code',
    });
    return { ok: true, authUrl: `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}` };
  }

  if (provider === 'instagram') {
    const params = new URLSearchParams({
      client_id: process.env.INSTAGRAM_CLIENT_ID!.trim(),
      redirect_uri: redirectUri,
      state: stateToken,
      scope: 'instagram_business_basic',
      response_type: 'code',
    });
    return { ok: true, authUrl: `https://www.instagram.com/oauth/authorize?${params.toString()}` };
  }

  // TikTok OAuth v2 with PKCE
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const params = new URLSearchParams({
    client_key: process.env.TIKTOK_CLIENT_KEY!.trim(),
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'user.info.basic',
    state: stateToken,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return { ok: true, authUrl: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` };
}

export async function exchangeOauthCallback(params: {
  provider: 'facebook' | 'instagram' | 'tiktok';
  code: string;
  state: string;
  ipAddress: string;
  userAgent: string;
}) {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  const stateRows = await db
    .select()
    .from(authOauthStates)
    .where(and(eq(authOauthStates.stateToken, params.state), eq(authOauthStates.provider, params.provider)))
    .limit(1);

  if (!stateRows.length) {
    throw new Error('OAuth state tidak valid atau tidak ditemukan.');
  }
  const st = stateRows[0];
  if (st.consumedAt) {
    throw new Error('OAuth state sudah pernah digunakan.');
  }
  if (st.expiresAt.getTime() < Date.now()) {
    throw new Error('OAuth state sudah kedaluwarsa. Silakan ulangi login.');
  }
  await db.update(authOauthStates).set({ consumedAt: new Date() }).where(eq(authOauthStates.id, st.id));

  const redirectUri = `${st.originUrl}/api/auth/oauth/${params.provider}/callback`;
  let providerId = '';
  let displayName = '';
  let email = '';
  let photoUrl = '';

  if (params.provider === 'facebook') {
    const tokenParams = new URLSearchParams({
      client_id: (process.env.FACEBOOK_APP_ID || '').trim(),
      client_secret: (process.env.FACEBOOK_APP_SECRET || '').trim(),
      redirect_uri: redirectUri,
      code: params.code,
    });
    const tokRes = await fetch(`https://graph.facebook.com/v20.0/oauth/access_token?${tokenParams.toString()}`);
    const tokJson = (await tokRes.json()) as { access_token?: string; error?: { message?: string } };
    if (!tokRes.ok || !tokJson.access_token) {
      throw new Error(tokJson.error?.message || 'Gagal menukar token Facebook OAuth.');
    }
    const meRes = await fetch(
      `https://graph.facebook.com/v20.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(tokJson.access_token)}`
    );
    const meJson = (await meRes.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };
    if (!meJson.id) throw new Error('Profil Facebook tidak tersedia.');
    providerId = meJson.id;
    displayName = meJson.name || 'Facebook Member';
    email = meJson.email || `fb_${meJson.id}@oauth.ptgenvarworld.internal`;
    photoUrl = meJson.picture?.data?.url || '';
  } else if (params.provider === 'instagram') {
    const form = new URLSearchParams({
      client_id: (process.env.INSTAGRAM_CLIENT_ID || '').trim(),
      client_secret: (process.env.INSTAGRAM_CLIENT_SECRET || '').trim(),
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code: params.code,
    });
    const tokRes = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const tokJson = (await tokRes.json()) as { access_token?: string; user_id?: string | number; error_message?: string };
    if (!tokRes.ok || !tokJson.access_token) {
      throw new Error(tokJson.error_message || 'Gagal menukar token Instagram OAuth.');
    }
    const meRes = await fetch(
      `https://graph.instagram.com/me?fields=id,username,name,profile_picture_url&access_token=${encodeURIComponent(tokJson.access_token)}`
    );
    const meJson = (await meRes.json()) as { id?: string; username?: string; name?: string; profile_picture_url?: string };
    providerId = String(meJson.id || tokJson.user_id || '');
    if (!providerId) throw new Error('Profil Instagram tidak ditemukan.');
    displayName = meJson.name || (meJson.username ? `@${meJson.username}` : 'Instagram Member');
    email = `ig_${providerId}@oauth.ptgenvarworld.internal`;
    photoUrl = meJson.profile_picture_url || '';
  } else {
    const body = new URLSearchParams({
      client_key: (process.env.TIKTOK_CLIENT_KEY || '').trim(),
      client_secret: (process.env.TIKTOK_CLIENT_SECRET || '').trim(),
      code: params.code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: st.codeVerifier,
    });
    const tokRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const tokJson = (await tokRes.json()) as { access_token?: string; open_id?: string; error_description?: string };
    if (!tokRes.ok || !tokJson.access_token) {
      throw new Error(tokJson.error_description || 'Gagal menukar token TikTok OAuth v2.');
    }
    const meRes = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url', {
      headers: { Authorization: `Bearer ${tokJson.access_token}` },
    });
    const meJson = (await meRes.json()) as {
      data?: { user?: { open_id?: string; display_name?: string; avatar_url?: string } };
    };
    const u = meJson.data?.user;
    providerId = u?.open_id || tokJson.open_id || '';
    if (!providerId) throw new Error('Profil TikTok tidak tersedia.');
    displayName = u?.display_name || 'TikTok Member';
    email = `tt_${providerId}@oauth.ptgenvarworld.internal`;
    photoUrl = u?.avatar_url || '';
  }

  const uid = `${params.provider}:${providerId}`;
  const dbUser = await upsertIdentityUser({ uid, email, displayName, photoUrl });
  await ensureUserProfileBundle(dbUser.id).catch(() => {});

  const sid = `sid_${crypto.randomBytes(16).toString('hex')}`;
  const ttlMinutes = Math.max(settings.idleTimeoutMinutes, 60 * 24 * 14);
  await recordTrackedUserSession({
    sessionTokenId: sid,
    userId: dbUser.id,
    method: params.provider,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    rememberSession: true,
    ttlMinutes,
  }).catch(() => {});

  await recordPortalLoginEvent({
    userId: dbUser.id,
    email: dbUser.email,
    identifierMasked: displayName,
    method: params.provider,
    status: 'success',
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const sessionToken = signPortalSessionToken(
    { uid: dbUser.uid, userId: dbUser.id, email: dbUser.email, method: params.provider, sid },
    ttlMinutes
  );

  return {
    originUrl: st.originUrl,
    sessionToken,
    user: {
      ...dbUser,
      lastLoginAt: new Date().toISOString(),
      lastLoginMethod: params.provider,
    },
  };
}

export async function getAdminAuthOverview(): Promise<AuthAdminOverviewPayload> {
  await ensureAuthPortalBootstrap();
  const settings = await getPortalSettingsRow();
  const configuredProviders = getConfiguredAuthProviders();

  const allUsers = await db.select().from(users).orderBy(desc(users.createdAt)).limit(250);
  const recentLogsRows = await db.select().from(authLoginLogs).orderBy(desc(authLoginLogs.createdAt)).limit(120);

  const methodCountRows = await db
    .select({
      method: authLoginLogs.method,
      status: authLoginLogs.status,
      total: sql<number>`count(*)::int`,
    })
    .from(authLoginLogs)
    .groupBy(authLoginLogs.method, authLoginLogs.status);

  const activeQrRows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(authQrSessions)
    .where(and(eq(authQrSessions.status, 'waiting'), gte(authQrSessions.expiresAt, new Date())));

  const lastLoginPerUserRows = await db.execute(sql`
    SELECT DISTINCT ON (user_id) user_id, method, created_at
    FROM auth_login_logs
    WHERE status = 'success' AND user_id IS NOT NULL
    ORDER BY user_id, created_at DESC
  `);
  const lastLoginMap = new Map<number, { method: string; createdAt: string }>();
  for (const r of lastLoginPerUserRows.rows as Array<{ user_id: number; method: string; created_at: Date | string }>) {
    lastLoginMap.set(Number(r.user_id), {
      method: r.method,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    });
  }

  let totalSuccessLogins = 0;
  let totalFailedLogins = 0;
  const methodCounts: Record<string, number> = {
    google: 0,
    whatsapp: 0,
    sms: 0,
    facebook: 0,
    instagram: 0,
    tiktok: 0,
    qr: 0,
    email: 0,
  };
  for (const row of methodCountRows) {
    if (row.status === 'success') {
      totalSuccessLogins += row.total;
      methodCounts[row.method] = (methodCounts[row.method] || 0) + row.total;
    } else {
      totalFailedLogins += row.total;
    }
  }

  return {
    settings,
    configuredProviders,
    stats: {
      totalUsers: allUsers.length,
      totalSuccessLogins,
      totalFailedLogins,
      activeQrSessions: activeQrRows[0]?.total ?? 0,
      methodCounts,
    },
    users: allUsers.map((u) => {
      const last = lastLoginMap.get(u.id);
      return {
        id: u.id,
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        photoUrl: u.photoUrl,
        role: u.role,
        createdAt: u.createdAt.toISOString(),
        lastLoginAt: last?.createdAt || null,
        lastLoginMethod: last?.method || null,
      };
    }),
    recentLogs: recentLogsRows.map((l) => ({
      id: l.id,
      userId: l.userId,
      email: l.email,
      identifierMasked: l.identifierMasked,
      method: l.method,
      status: (l.status as 'success' | 'failed' | 'locked') || 'success',
      failureReason: l.failureReason,
      ipAddress: l.ipAddress,
      userAgent: l.userAgent,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
