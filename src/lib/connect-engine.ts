import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  connectCountries,
  connectInventory,
  connectProviders,
  connectServices,
  connectSettings,
} from '../db/schema.ts';
import { WORLD_COUNTRIES_195 } from './world-countries.ts';
import {
  hasNomerinApiKey,
  resolveNomerinApiKey,
  resolveNomerinBaseUrl,
} from './nomerin-api.ts';

const DEV_SESSION_SECRET_FALLBACK = 'genvar-connect-dev-hmac-secret-2026';

export function hasStrongSessionSecretConfigured(): boolean {
  const s = (process.env.CONNECT_SESSION_SECRET || process.env.AUTH_SESSION_SECRET || '').trim();
  return s.length >= 32 && s !== DEV_SESSION_SECRET_FALLBACK;
}

function getSessionSecret(): string {
  const configured = (
    process.env.CONNECT_SESSION_SECRET ||
    process.env.AUTH_SESSION_SECRET ||
    ''
  ).trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured.length < 32 || configured === DEV_SESSION_SECRET_FALLBACK) {
      throw new Error(
        'PRODUCTION_CONFIG_ERROR: CONNECT_SESSION_SECRET / AUTH_SESSION_SECRET wajib disetel menggunakan secret acak minimal 32 karakter di environment produksi.'
      );
    }
    return configured;
  }
  return configured || process.env.GEMINI_API_KEY || DEV_SESSION_SECRET_FALLBACK;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export interface ConnectTokenPayload {
  uid: string;
  userId: number;
  email: string;
  exp: number;
}

export function signConnectSessionToken(payload: Omit<ConnectTokenPayload, 'exp'>): string {
  const full: ConnectTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const dataB64 = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(dataB64)
    .digest('base64url');
  return `gc_sess_${dataB64}.${sig}`;
}

export function verifyConnectSessionToken(token: string): ConnectTokenPayload | null {
  if (!token.startsWith('gc_sess_')) return null;
  const raw = token.slice('gc_sess_'.length);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(dataB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(dataB64, 'base64url').toString('utf8')
    ) as ConnectTokenPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function computeWebhookSignature(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(
  rawBody: string,
  providedSignature: string
): boolean {
  const secret = process.env.CONNECT_WEBHOOK_SECRET;
  if (!secret || !providedSignature) return false;
  const expected = computeWebhookSignature(rawBody, secret);
  const a = Buffer.from(providedSignature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Per-user HMAC webhook secret for real Android SMS Forwarder / VoIP carrier SMS webhook integration
export function getUserOtpWebhookToken(userId: number, uid: string): string {
  const hmac = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otp_webhook:${userId}:${uid}`)
    .digest('hex')
    .slice(0, 32);
  return `gc_otp_${userId}_${hmac}`;
}

export function verifyUserOtpWebhookToken(
  token: string,
  userId: number,
  uid: string
): boolean {
  if (!token) return false;
  const expected = getUserOtpWebhookToken(userId, uid);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function extractOtpFromSmsText(smsText: string): string {
  const normalized = String(smsText || '').trim();
  if (!normalized) return '';
  // Match common WhatsApp/Telegram OTP patterns: 123-456, 123456, 12345, 1234
  const hyphenMatch = normalized.match(/\b(\d{3}-\d{3})\b/);
  if (hyphenMatch) return hyphenMatch[1];
  const sixToEight = normalized.match(/\b(\d{4,8})\b/);
  if (sixToEight) return sixToEight[1];
  return '';
}

let seededConnectOnce = false;

export async function ensureConnectBootstrap(forceCountrySync = false) {
  if (seededConnectOnce && !forceCountrySync) return;

  // 1. Ensure all 195 countries exist & are 100% FREE (Rp 0)
  const existingCountries = await db.select().from(connectCountries);
  const existingIsoSet = new Set(existingCountries.map((c) => c.isoCode));

  const missingCountries = WORLD_COUNTRIES_195.filter(
    (c) => !existingIsoSet.has(c.isoCode)
  ).map((c) => ({
    ...c,
    currency: 'IDR',
    basePriceIdr: 0,
    rentalPricePerDayIdr: 0,
    isAvailable: true,
  }));

  if (missingCountries.length > 0) {
    // Batch insert missing countries
    const chunkSize = 50;
    for (let i = 0; i < missingCountries.length; i += chunkSize) {
      await db
        .insert(connectCountries)
        .values(missingCountries.slice(i, i + chunkSize))
        .onConflictDoNothing();
    }
  }

  // Zero out all legacy pricing so GENVAR CONNECT is 100% FREE (Rp 0)
  await db
    .update(connectCountries)
    .set({ basePriceIdr: 0, rentalPricePerDayIdr: 0, updatedAt: new Date() });

  await db
    .update(connectInventory)
    .set({ priceIdr: 0, rentalDailyIdr: 0, updatedAt: new Date() });

  // 2. Ensure core international services exist
  const existingServices = await db.select().from(connectServices).limit(1);
  if (existingServices.length === 0) {
    const initialServices = [
      {
        slug: 'whatsapp',
        name: 'WhatsApp',
        category: 'Primary Messaging',
        description:
          'Nomor virtual gratis untuk komunikasi pribadi & verifikasi resmi WhatsApp sesuai ketentuan operator/VoIP.',
        compatibilityNotice:
          'Kompatibilitas & OTP bergantung pada penyedia nomor SIM/VoIP resmi serta kebijakan Meta/WhatsApp.',
        isPrimary: true,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '7,14,30,90,365',
      },
      {
        slug: 'whatsapp_business',
        name: 'WhatsApp Business',
        category: 'Primary Business',
        description:
          'Nomor virtual gratis untuk operasional bisnis, katalog toko, dan layanan pelanggan WhatsApp Business.',
        compatibilityNotice:
          'Kompatibilitas & OTP bergantung pada penyedia nomor SIM/VoIP resmi serta kebijakan Meta/WhatsApp Business.',
        isPrimary: true,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '14,30,90,180,365',
      },
      {
        slug: 'telegram',
        name: 'Telegram',
        category: 'International Messaging',
        description: 'Dukungan nomor virtual gratis untuk kanal komunitas & akun Telegram.',
        compatibilityNotice: 'Tergantung kebijakan Telegram dan ketersediaan operator resmi.',
        isPrimary: false,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '7,30,90,365',
      },
      {
        slug: 'line',
        name: 'LINE',
        category: 'Asia-Pacific Messaging',
        description: 'Nomor virtual gratis untuk registrasi akun LINE & komunikasi Asia.',
        compatibilityNotice: 'Tergantung kebijakan LINE Corporation & rute operator.',
        isPrimary: false,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '7,30,90',
      },
      {
        slug: 'viber',
        name: 'Viber',
        category: 'Global VoIP',
        description: 'Nomor virtual gratis untuk komunikasi Viber bisnis & global.',
        compatibilityNotice: 'Tergantung kebijakan Rakuten Viber.',
        isPrimary: false,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '7,30,90',
      },
      {
        slug: 'signal',
        name: 'Signal',
        category: 'Encrypted Messaging',
        description: 'Nomor virtual gratis untuk komunikasi terenkripsi Signal.',
        compatibilityNotice: 'Tergantung kebijakan Signal Foundation.',
        isPrimary: false,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '30,90,365',
      },
      {
        slug: 'virtual_voice',
        name: 'Virtual Voice & Cloud Number',
        category: 'Enterprise Cloud Telephony',
        description:
          'Nomor telepon virtual gratis untuk penerusan panggilan, SMS Gateway & identitas global.',
        compatibilityNotice: 'Memerlukan konfigurasi trunk SIP / API / SMS Forwarder Anda.',
        isPrimary: false,
        isEnabled: true,
        defaultPriceMultiplier: 0,
        supportedDurationsDays: '30,90,365',
      },
    ];
    for (const s of initialServices) {
      await db.insert(connectServices).values(s).onConflictDoNothing();
    }
  }

  const existingProviders = await db.select().from(connectProviders).limit(1);
  if (existingProviders.length === 0) {
    await db
      .insert(connectProviders)
      .values({
        name: 'Authorized Virtual Telecom API Adapter',
        code: 'primary_telecom_api',
        apiBaseUrl: resolveNomerinBaseUrl(),
        apiKeyEnvVar: 'CONNECT_PROVIDER_API_KEY',
        connectionStatus: hasNomerinApiKey('CONNECT_PROVIDER_API_KEY')
          ? 'connected'
          : 'unconnected',
        supportsPurchase: true,
        supportsRental: true,
        lastError: '',
      })
      .onConflictDoNothing();
  }

  const existingSettings = await db.select().from(connectSettings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(connectSettings).values({
      siteName: 'GENVAR CONNECT',
      tagline: 'Connect the World, Beyond Boundaries — 100% Gratis.',
      logoDataUrl: '',
      supportEmail: 'connect@genvarworld.com',
      sandboxModeEnabled: false,
    });
  } else {
    const hasKey = hasNomerinApiKey('CONNECT_PROVIDER_API_KEY');
    await db
      .update(connectProviders)
      .set({
        connectionStatus: hasKey ? 'connected' : 'unconnected',
        updatedAt: new Date(),
      })
      .where(eq(connectProviders.code, 'primary_telecom_api'));
  }

  seededConnectOnce = true;
}

export async function callAuthorizedProviderApi(
  baseUrl: string,
  apiKeyEnvVar: string,
  endpointPath: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown
): Promise<{
  ok: boolean;
  status: 'connected' | 'unconnected' | 'error';
  data?: unknown;
  error?: string;
}> {
  const apiKey = resolveNomerinApiKey(apiKeyEnvVar);
  const resolvedBase = resolveNomerinBaseUrl(baseUrl);
  if (!apiKey || !resolvedBase) {
    return {
      ok: false,
      status: 'unconnected',
      error: `Kredensial penyedia belum dikonfigurasi di server (${apiKeyEnvVar} / NOMERIN_API_KEY). Status: BELUM TERHUBUNG.`,
    };
  }

  try {
    const url = `${resolvedBase.replace(/\/$/, '')}${endpointPath}`;
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // plain text fallback
    }
    if (!res.ok) {
      return {
        ok: false,
        status: 'error',
        error: `Provider HTTP ${res.status}: ${
          typeof parsed === 'string' ? parsed : JSON.stringify(parsed)
        }`,
      };
    }
    return { ok: true, status: 'connected', data: parsed };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 'error',
      error: err instanceof Error ? err.message : 'Koneksi ke penyedia nomor gagal.',
    };
  }
}
