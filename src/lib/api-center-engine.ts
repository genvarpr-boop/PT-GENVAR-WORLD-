import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { eq } from 'drizzle-orm';
import { db, ensureHealthyPool, getDatabaseTargetInfo, resolveDatabaseConnectionString, hasSqlHostConfig } from '../db/index.ts';
import { connectProviders, connectivityProviders, expansionDeveloperAssets } from '../db/schema.ts';
import { hasNomerinApiKey, resolveNomerinApiKey, resolveNomerinBaseUrl } from './nomerin-api.ts';

export type ApiCenterStatus =
  | 'CONNECTED'
  | 'ACTIVE'
  | 'INVALID'
  | 'EXPIRED'
  | 'NOT CONFIGURED'
  | 'CONNECTION ERROR';

export interface ApiProviderStatusRecord {
  key: string;
  name: string;
  category:
    | 'AI & Intelligence'
    | 'Database & Auth'
    | 'Maps & Geospatial'
    | 'Messaging & OTP'
    | 'OAuth & Social'
    | 'Payments & Commerce'
    | 'Infrastructure & Security';
  status: ApiCenterStatus;
  keyPresent: boolean;
  configuredEnvVar: string | null;
  acceptedEnvVars: string[];
  sourceLayer: 'environment_secrets' | 'firebase_config' | 'encrypted_db' | 'none';
  maskedPreview: string;
  usedByModules: string[];
  publicFreeAvailable: boolean;
  freeTierNote: string;
  lastCheckedAt: string;
  lastMessage: string;
  supportsLiveTest: boolean;
}

const PLACEHOLDER_REGEX =
  /^(MY_|YOUR_|CHANGE_ME|PLACEHOLDER|REPLACE_ME|INSERT_|ENTER_|EXAMPLE|TEST_KEY_HERE|xxx)/i;

export function isValidEnvSecretValue(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_REGEX.test(trimmed)) return false;
  return true;
}

export function resolveFirstValidEnv(
  envNames: string[]
): { envName: string; value: string } | null {
  for (const name of envNames) {
    const raw = process.env[name];
    if (isValidEnvSecretValue(raw)) {
      return { envName: name, value: raw!.trim() };
    }
  }
  return null;
}

export function maskSecretForOwner(secret: string): string {
  const s = String(secret || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••••${s.slice(-4)}`;
}

export function resolveGeminiApiKey(): string {
  const found = resolveFirstValidEnv([
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GEMINI_API_KEY',
  ]);
  return found ? found.value : '';
}

export function hasGeminiConfigured(): boolean {
  return Boolean(resolveGeminiApiKey());
}

export function resolveGoogleMapsKey(): string {
  const found = resolveFirstValidEnv(['VITE_GOOGLE_MAPS_API_KEY', 'GOOGLE_MAPS_API_KEY']);
  return found ? found.value : '';
}

export function resolveWhatsAppToken(): { envName: string; value: string } | null {
  return resolveFirstValidEnv(['WHATSAPP_CLOUD_ACCESS_TOKEN', 'WHATSAPP_CLOUD_API_TOKEN']);
}

export function createSharedGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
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

// In-memory verification cache (never stores raw secret values)
const liveCheckCache = new Map<
  string,
  {
    status: ApiCenterStatus;
    checkedAt: string;
    message: string;
  }
>();

function sanitizeErrorMessage(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : String(raw || 'Unknown error');
  // Redact any potential token/key-like substrings before storing/returning
  return text
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 260);
}

function classifyHttpOrProviderError(err: unknown): {
  status: ApiCenterStatus;
  message: string;
} {
  const clean = sanitizeErrorMessage(err);
  const lower = clean.toLowerCase();
  if (
    lower.includes('expired') ||
    lower.includes('token has expired') ||
    lower.includes('revoked')
  ) {
    return { status: 'EXPIRED', message: clean };
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key') ||
    lower.includes('incorrect api key') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized') ||
    lower.includes('http 401') ||
    lower.includes('http 403')
  ) {
    return { status: 'INVALID', message: clean };
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota')
  ) {
    return {
      status: 'ACTIVE',
      message:
        'API key terverifikasi sah, namun kuota sementara / rate limit tier gratis sedang padat (HTTP 429).',
    };
  }
  return { status: 'CONNECTION ERROR', message: clean };
}

export async function runLiveProviderTest(
  providerKey: string
): Promise<{ status: ApiCenterStatus; message: string; checkedAt: string }> {
  const checkedAt = new Date().toISOString();

  if (providerKey === 'gemini_ai') {
    const ai = createSharedGeminiClient();
    if (!ai) {
      const result = {
        status: 'NOT CONFIGURED' as ApiCenterStatus,
        message: 'GEMINI_API_KEY belum tersedia pada Secrets server.',
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: 'Balas dengan satu kata: OK',
      });
      const text = (response.text || '').trim();
      const result = {
        status: 'CONNECTED' as ApiCenterStatus,
        message: text
          ? `Verifikasi langsung Gemini API berhasil (${response.modelVersion || 'gemini-4-hydrogen'}).`
          : 'Koneksi ke Google Gemini API merespons HTTP 200.',
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    } catch (err) {
      const classified = classifyHttpOrProviderError(err);
      const result = { ...classified, checkedAt };
      liveCheckCache.set(providerKey, result);
      return result;
    }
  }

  if (providerKey === 'openai_ai') {
    const found = resolveFirstValidEnv(['OPENAI_API_KEY']);
    if (!found) {
      const result = {
        status: 'NOT CONFIGURED' as ApiCenterStatus,
        message: 'OPENAI_API_KEY opsional belum disetel; seluruh layanan AI tetap berjalan melalui Google Gemini API.',
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${found.value}` },
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const result = {
          status: 'CONNECTED' as ApiCenterStatus,
          message: 'OpenAI API key valid dan terhubung.',
          checkedAt,
        };
        liveCheckCache.set(providerKey, result);
        return result;
      }
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      const classified = classifyHttpOrProviderError(`HTTP ${res.status}: ${errText}`);
      const result = { ...classified, checkedAt };
      liveCheckCache.set(providerKey, result);
      return result;
    } catch (err) {
      const result = {
        status: 'CONNECTION ERROR' as ApiCenterStatus,
        message: sanitizeErrorMessage(err),
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
  }

  if (providerKey === 'postgresql_db') {
    const health = await ensureHealthyPool();
    const info = getDatabaseTargetInfo();
    const result = health.ok
      ? {
          status: 'CONNECTED' as ApiCenterStatus,
          message: `Database PostgreSQL aktif (${info.driver}, SSL: ${info.sslEnabled ? 'ON' : 'OFF'}).`,
          checkedAt,
        }
      : {
          status: 'CONNECTION ERROR' as ApiCenterStatus,
          message: `Gagal terhubung ke PostgreSQL (${health.code || 'UNKNOWN'}).`,
          checkedAt,
        };
    liveCheckCache.set(providerKey, result);
    return result;
  }

  if (providerKey === 'nomerin_connect') {
    const apiKey = resolveNomerinApiKey();
    if (!apiKey) {
      const result = {
        status: 'NOT CONFIGURED' as ApiCenterStatus,
        message: 'NOMERIN_API_KEY / CONNECT_PROVIDER_API_KEY belum disetel pada Secrets server.',
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
    try {
      const baseUrl = resolveNomerinBaseUrl();
      const res = await fetch(`${baseUrl}/v1/balance`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const result = {
          status: 'CONNECTED' as ApiCenterStatus,
          message: 'Nomerin Reseller API terhubung dan merespons HTTP 200.',
          checkedAt,
        };
        liveCheckCache.set(providerKey, result);
        return result;
      }
      const classified = classifyHttpOrProviderError(`HTTP ${res.status}`);
      const result = { ...classified, checkedAt };
      liveCheckCache.set(providerKey, result);
      return result;
    } catch (err) {
      const result = {
        status: 'CONNECTION ERROR' as ApiCenterStatus,
        message: sanitizeErrorMessage(err),
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
  }

  if (providerKey === 'nasa_open_api') {
    const found = resolveFirstValidEnv(['NASA_API_KEY']);
    const apiKey = found?.value || 'DEMO_KEY';
    try {
      const res = await fetch(
        `https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (res.ok) {
        const result = {
          status: (found ? 'CONNECTED' : 'ACTIVE') as ApiCenterStatus,
          message: found
            ? 'NASA Open API terhubung dengan NASA_API_KEY pribadi.'
            : 'NASA Open API aktif dalam kuota gratis publik (DEMO_KEY).',
          checkedAt,
        };
        liveCheckCache.set(providerKey, result);
        return result;
      }
      const classified = classifyHttpOrProviderError(`HTTP ${res.status}`);
      const result = { ...classified, checkedAt };
      liveCheckCache.set(providerKey, result);
      return result;
    } catch (err) {
      const result = {
        status: 'CONNECTION ERROR' as ApiCenterStatus,
        message: sanitizeErrorMessage(err),
        checkedAt,
      };
      liveCheckCache.set(providerKey, result);
      return result;
    }
  }

  // Fallback status check for non-pingable providers
  const overview = await getAllApiProviderStatuses();
  const item = overview.providers.find((p) => p.key === providerKey);
  return {
    status: item?.status || 'NOT CONFIGURED',
    message: item?.lastMessage || 'Pemeriksaan konfigurasi selesai.',
    checkedAt,
  };
}

export async function syncApiCenterToDatabase(): Promise<{
  syncedAt: string;
  updatedDeveloperAssets: number;
  updatedConnectProviders: number;
}> {
  const now = new Date();
  let updatedDeveloperAssets = 0;
  let updatedConnectProviders = 0;

  try {
    const devRows = await db.select().from(expansionDeveloperAssets);
    for (const row of devRows) {
      if (!row.envVarName) continue;
      let present = false;
      if (row.envVarName === 'GEMINI_API_KEY') present = hasGeminiConfigured();
      else if (row.envVarName === 'VITE_GOOGLE_MAPS_API_KEY')
        present = Boolean(resolveGoogleMapsKey());
      else if (row.envVarName === 'WHATSAPP_CLOUD_API_TOKEN')
        present = Boolean(resolveWhatsAppToken());
      else if (row.envVarName === 'PAYMENT_GATEWAY_SERVER_KEY')
        present = Boolean(
          resolveFirstValidEnv([
            'PAYMENT_GATEWAY_SERVER_KEY',
            'MIDTRANS_SERVER_KEY',
            'XENDIT_SECRET_KEY',
            'STRIPE_SECRET_KEY',
          ])
        );
      else present = isValidEnvSecretValue(process.env[row.envVarName]);

      const nextStatus = present ? 'TERHUBUNG' : 'BELUM TERHUBUNG';
      if (row.connectionStatus !== nextStatus) {
        await db
          .update(expansionDeveloperAssets)
          .set({ connectionStatus: nextStatus, updatedAt: now })
          .where(eq(expansionDeveloperAssets.id, row.id));
        updatedDeveloperAssets += 1;
      }
    }
  } catch {
    // Non-fatal if table not yet bootstrapped
  }

  try {
    const connectRows = await db.select().from(connectProviders);
    for (const p of connectRows) {
      const keyPresent = hasNomerinApiKey(p.apiKeyEnvVar);
      const nextStatus = keyPresent ? 'connected' : 'unconnected';
      if (p.connectionStatus !== nextStatus) {
        await db
          .update(connectProviders)
          .set({
            connectionStatus: nextStatus,
            lastError: keyPresent ? '' : p.lastError,
            updatedAt: now,
          })
          .where(eq(connectProviders.id, p.id));
        updatedConnectProviders += 1;
      }
    }
  } catch {
    // Non-fatal
  }

  return {
    syncedAt: now.toISOString(),
    updatedDeveloperAssets,
    updatedConnectProviders,
  };
}

export async function getAllApiProviderStatuses(): Promise<{
  generatedAt: string;
  providers: ApiProviderStatusRecord[];
  summary: {
    total: number;
    connectedOrActive: number;
    notConfigured: number;
    issues: number;
    geminiActive: boolean;
    databaseActive: boolean;
    firebaseActive: boolean;
    appUrlConfigured: boolean;
    encryptionPinned: boolean;
  };
  freeTierAdvisory: string[];
}> {
  const generatedAt = new Date().toISOString();

  // Check Firebase config
  let firebaseConfigured = false;
  let firebaseProjectId = '';
  try {
    const cfgUrl = new URL('../../firebase-applet-config.json', import.meta.url);
    if (fs.existsSync(cfgUrl)) {
      const cfg = JSON.parse(fs.readFileSync(cfgUrl, 'utf8')) as {
        projectId?: string;
        apiKey?: string;
      };
      firebaseConfigured = Boolean(cfg.projectId && cfg.apiKey);
      firebaseProjectId = cfg.projectId || '';
    }
  } catch {
    firebaseConfigured = false;
  }

  // Check DB Connectivity encrypted providers count
  let dbConnectivitySecretCount = 0;
  try {
    const connRows = await db.select().from(connectivityProviders);
    dbConnectivitySecretCount = connRows.filter((r) => r.hasConfiguredSecret).length;
  } catch {
    dbConnectivitySecretCount = 0;
  }

  const geminiFound = resolveFirstValidEnv([
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GEMINI_API_KEY',
  ]);
  const openaiFound = resolveFirstValidEnv(['OPENAI_API_KEY']);
  const mapsFound = resolveFirstValidEnv(['VITE_GOOGLE_MAPS_API_KEY', 'GOOGLE_MAPS_API_KEY']);
  const nomerinFound = resolveFirstValidEnv(['NOMERIN_API_KEY', 'CONNECT_PROVIDER_API_KEY']);
  const nomerinWebhookFound = resolveFirstValidEnv([
    'NOMERIN_WEBHOOK_SECRET',
    'CONNECT_WEBHOOK_SECRET',
  ]);
  const waTokenFound = resolveWhatsAppToken();
  const waPhoneFound = resolveFirstValidEnv(['WHATSAPP_PHONE_NUMBER_ID']);
  const twilioFound =
    isValidEnvSecretValue(process.env.TWILIO_ACCOUNT_SID) &&
    isValidEnvSecretValue(process.env.TWILIO_AUTH_TOKEN) &&
    isValidEnvSecretValue(process.env.TWILIO_FROM_NUMBER);
  const ytFound =
    isValidEnvSecretValue(process.env.YOUTUBE_CLIENT_ID) &&
    isValidEnvSecretValue(process.env.YOUTUBE_CLIENT_SECRET);
  const tiktokFound =
    isValidEnvSecretValue(process.env.TIKTOK_CLIENT_KEY) &&
    isValidEnvSecretValue(process.env.TIKTOK_CLIENT_SECRET);
  const fbFound =
    isValidEnvSecretValue(process.env.FACEBOOK_APP_ID) &&
    isValidEnvSecretValue(process.env.FACEBOOK_APP_SECRET);
  const igFound =
    isValidEnvSecretValue(process.env.INSTAGRAM_CLIENT_ID) &&
    isValidEnvSecretValue(process.env.INSTAGRAM_CLIENT_SECRET);
  const payFound = resolveFirstValidEnv([
    'MIDTRANS_SERVER_KEY',
    'XENDIT_SECRET_KEY',
    'PAYMENT_GATEWAY_SERVER_KEY',
    'STRIPE_SECRET_KEY',
  ]);
  const ppobFound = resolveFirstValidEnv([
    'DIGIFLAZZ_API_KEY',
    'PLN_PPOB_API_KEY',
    'ISP_ROUTER_API_KEY',
  ]);
  const smtpFound = resolveFirstValidEnv(['SMTP_HOST', 'RESEND_API_KEY', 'SENDGRID_API_KEY']);
  const nasaFound = resolveFirstValidEnv(['NASA_API_KEY']);
  const genmartFound = resolveFirstValidEnv([
    'GENMART_COURIER_API_KEY',
    'GENMART_LIVE_RTMP_INGEST_KEY',
    'GENMART_PAYMENT_WEBHOOK_SECRET',
  ]);
  const encSecretFound = resolveFirstValidEnv([
    'AUTH_SESSION_SECRET',
    'CONNECT_SESSION_SECRET',
    'TOKEN_ENCRYPTION_KEY',
    'CONNECTIVITY_ENCRYPTION_KEY',
    'RECOVERY_ENCRYPTION_KEY',
    'GOVA_ENCRYPTION_KEY',
    'HEALTH_RECORD_ENCRYPTION_KEY',
  ]);
  const dbHasConfig = Boolean(resolveDatabaseConnectionString()) || hasSqlHostConfig();
  const appUrlFound = resolveFirstValidEnv(['APP_URL']);

  const buildItem = (
    base: Omit<ApiProviderStatusRecord, 'lastCheckedAt' | 'status' | 'lastMessage'> & {
      defaultStatus: ApiCenterStatus;
      defaultMessage: string;
    }
  ): ApiProviderStatusRecord => {
    const cached = liveCheckCache.get(base.key);
    return {
      key: base.key,
      name: base.name,
      category: base.category,
      keyPresent: base.keyPresent,
      configuredEnvVar: base.configuredEnvVar,
      acceptedEnvVars: base.acceptedEnvVars,
      sourceLayer: base.sourceLayer,
      maskedPreview: base.maskedPreview,
      usedByModules: base.usedByModules,
      publicFreeAvailable: base.publicFreeAvailable,
      freeTierNote: base.freeTierNote,
      supportsLiveTest: base.supportsLiveTest,
      status: cached?.status || base.defaultStatus,
      lastCheckedAt: cached?.checkedAt || generatedAt,
      lastMessage: cached?.message || base.defaultMessage,
    };
  };

  const providers: ApiProviderStatusRecord[] = [
    buildItem({
      key: 'gemini_ai',
      name: 'Google Gemini Official API (@google/genai)',
      category: 'AI & Intelligence',
      keyPresent: Boolean(geminiFound),
      configuredEnvVar: geminiFound?.envName || null,
      acceptedEnvVars: ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GEMINI_API_KEY'],
      sourceLayer: geminiFound ? 'environment_secrets' : 'none',
      maskedPreview: geminiFound ? maskSecretForOwner(geminiFound.value) : '',
      usedByModules: [
        'GENVAR AI Global',
        'GENVAR AI World & 3D',
        'GJ STUDIO',
        'Modul 51–70',
        'GENLOKER AI',
        'GENMART AI',
        'GENVAR Health World AI',
        'GWN Wildlife AI',
      ],
      publicFreeAvailable: true,
      freeTierNote:
        'Dijalankan eksklusif di server; pengguna umum tidak perlu memasukkan API key pribadi. Kuota RPM/TPM mengikuti paket Gemini API Owner.',
      supportsLiveTest: true,
      defaultStatus: geminiFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: geminiFound
        ? `Kunci aktif terdeteksi via ${geminiFound.envName}. Klik Uji Koneksi untuk verifikasi HTTP langsung.`
        : 'Setel GEMINI_API_KEY di panel Settings > Secrets platform.',
    }),
    buildItem({
      key: 'postgresql_db',
      name: 'PostgreSQL / Cloud SQL Database Engine',
      category: 'Database & Auth',
      keyPresent: dbHasConfig,
      configuredEnvVar: resolveDatabaseConnectionString() ? 'DATABASE_URL' : hasSqlHostConfig() ? 'SQL_HOST' : null,
      acceptedEnvVars: ['DATABASE_URL', 'SUPABASE_DB_URL', 'SQL_HOST', 'SQL_USER', 'SQL_DB_NAME'],
      sourceLayer: dbHasConfig ? 'environment_secrets' : 'none',
      maskedPreview: dbHasConfig ? `${getDatabaseTargetInfo().driver} (TLS:${getDatabaseTargetInfo().sslEnabled ? 'ON' : 'OFF'})` : '',
      usedByModules: ['Seluruh 95+ Modul Website & Aplikasi PWA'],
      publicFreeAvailable: true,
      freeTierNote: 'Penyimpanan bersama permanen Website + Aplikasi.',
      supportsLiveTest: true,
      defaultStatus: dbHasConfig ? 'CONNECTED' : 'NOT CONFIGURED',
      defaultMessage: dbHasConfig
        ? `Koneksi pool aktif via ${getDatabaseTargetInfo().driver}.`
        : 'Kredensial PostgreSQL belum disetel.',
    }),
    buildItem({
      key: 'firebase_auth',
      name: 'Firebase Authentication (Google / Email / Password)',
      category: 'Database & Auth',
      keyPresent: firebaseConfigured,
      configuredEnvVar: firebaseConfigured ? 'firebase-applet-config.json' : null,
      acceptedEnvVars: ['firebase-applet-config.json'],
      sourceLayer: firebaseConfigured ? 'firebase_config' : 'none',
      maskedPreview: firebaseProjectId ? `Project: ${firebaseProjectId}` : '',
      usedByModules: ['Portal Login 3D', 'Google Sign-In', 'RBAC Owner/Admin', 'Profile Center'],
      publicFreeAvailable: true,
      freeTierNote: 'Login Google, Email, & QR Login aktif 100% gratis untuk publik.',
      supportsLiveTest: false,
      defaultStatus: firebaseConfigured ? 'CONNECTED' : 'NOT CONFIGURED',
      defaultMessage: firebaseConfigured
        ? `Terhubung ke Firebase Project (${firebaseProjectId}).`
        : 'Konfigurasi firebase-applet-config.json tidak ditemukan.',
    }),
    buildItem({
      key: 'openai_ai',
      name: 'OpenAI API (Opsional Sekunder)',
      category: 'AI & Intelligence',
      keyPresent: Boolean(openaiFound),
      configuredEnvVar: openaiFound?.envName || null,
      acceptedEnvVars: ['OPENAI_API_KEY'],
      sourceLayer: openaiFound ? 'environment_secrets' : 'none',
      maskedPreview: openaiFound ? maskSecretForOwner(openaiFound.value) : '',
      usedByModules: ['Modul 51–70 Opsional', 'Master AI Fallback'],
      publicFreeAvailable: true,
      freeTierNote: 'Opsional. Seluruh fitur AI ekosistem sudah aktif melalui Google Gemini API.',
      supportsLiveTest: true,
      defaultStatus: openaiFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: openaiFound
        ? 'OPENAI_API_KEY aktif.'
        : 'Opsional belum disetel; Gemini API melayani seluruh permintaan AI.',
    }),
    buildItem({
      key: 'google_maps',
      name: 'Google Maps Platform (Maps, Places, Routes)',
      category: 'Maps & Geospatial',
      keyPresent: Boolean(mapsFound),
      configuredEnvVar: mapsFound?.envName || null,
      acceptedEnvVars: ['VITE_GOOGLE_MAPS_API_KEY', 'GOOGLE_MAPS_API_KEY'],
      sourceLayer: mapsFound ? 'environment_secrets' : 'none',
      maskedPreview: mapsFound ? maskSecretForOwner(mapsFound.value) : '',
      usedByModules: ['GJTV 3D Map', 'GOVA SuperApp', 'GENVAR Wedding', 'GWN Wildlife', 'Health World'],
      publicFreeAvailable: true,
      freeTierNote: 'Jika belum disetel, mode 3D Globe (Three.js) & Open-Meteo tetap berjalan gratis tanpa error.',
      supportsLiveTest: false,
      defaultStatus: mapsFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: mapsFound
        ? `Kunci peta aktif melalui ${mapsFound.envName}.`
        : 'Google Maps key belum disetel; fallback Three.js 3D Globe & lokasi koordinat tetap aktif.',
    }),
    buildItem({
      key: 'nomerin_connect',
      name: 'Nomerin Reseller Virtual Number API',
      category: 'Messaging & OTP',
      keyPresent: Boolean(nomerinFound),
      configuredEnvVar: nomerinFound?.envName || null,
      acceptedEnvVars: ['NOMERIN_API_KEY', 'CONNECT_PROVIDER_API_KEY', 'NOMERIN_API_BASE_URL'],
      sourceLayer: nomerinFound ? 'environment_secrets' : 'none',
      maskedPreview: nomerinFound ? maskSecretForOwner(nomerinFound.value) : '',
      usedByModules: ['GENVAR CONNECT'],
      publicFreeAvailable: true,
      freeTierNote: 'Tanpa kunci reseller, pengguna tetap bisa memakai Direktori 195 Negara & SMS Forwarder pribadi gratis.',
      supportsLiveTest: true,
      defaultStatus: nomerinFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: nomerinFound
        ? `Kunci Nomerin terdeteksi (${nomerinFound.envName}).`
        : 'NOMERIN_API_KEY belum disetel di Secrets server.',
    }),
    buildItem({
      key: 'nomerin_webhook',
      name: 'Nomerin & Payment Webhook HMAC Secrets',
      category: 'Messaging & OTP',
      keyPresent: Boolean(nomerinWebhookFound),
      configuredEnvVar: nomerinWebhookFound?.envName || null,
      acceptedEnvVars: ['NOMERIN_WEBHOOK_SECRET', 'CONNECT_WEBHOOK_SECRET'],
      sourceLayer: nomerinWebhookFound ? 'environment_secrets' : 'none',
      maskedPreview: nomerinWebhookFound ? maskSecretForOwner(nomerinWebhookFound.value) : '',
      usedByModules: ['GENVAR CONNECT Webhook (/webhook/nomerin)'],
      publicFreeAvailable: false,
      freeTierNote: 'Menjaga verifikasi tanda tangan HMAC-SHA256 webhook masuk.',
      supportsLiveTest: false,
      defaultStatus: nomerinWebhookFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: nomerinWebhookFound
        ? `Webhook HMAC secret aktif (${nomerinWebhookFound.envName}).`
        : 'NOMERIN_WEBHOOK_SECRET belum dikonfigurasi.',
    }),
    buildItem({
      key: 'whatsapp_cloud',
      name: 'WhatsApp Business Cloud API (Meta)',
      category: 'Messaging & OTP',
      keyPresent: Boolean(waTokenFound && waPhoneFound),
      configuredEnvVar: waTokenFound?.envName || null,
      acceptedEnvVars: ['WHATSAPP_CLOUD_ACCESS_TOKEN', 'WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
      sourceLayer: waTokenFound ? 'environment_secrets' : 'none',
      maskedPreview: waTokenFound ? maskSecretForOwner(waTokenFound.value) : '',
      usedByModules: ['Portal Login WhatsApp OTP', 'WhatsApp & Business Center'],
      publicFreeAvailable: true,
      freeTierNote: 'Tautan wa.me resmi selalu aktif gratis; pengiriman OTP otomatis membutuhkan kredensial Meta Cloud API.',
      supportsLiveTest: false,
      defaultStatus: waTokenFound && waPhoneFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: waTokenFound && waPhoneFound
        ? 'WhatsApp Cloud API siap mengirim OTP & pesan template.'
        : 'Setel WHATSAPP_CLOUD_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID pada Secrets server.',
    }),
    buildItem({
      key: 'twilio_sms',
      name: 'Twilio SMS OTP Gateway',
      category: 'Messaging & OTP',
      keyPresent: twilioFound,
      configuredEnvVar: twilioFound ? 'TWILIO_ACCOUNT_SID' : null,
      acceptedEnvVars: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER'],
      sourceLayer: twilioFound ? 'environment_secrets' : 'none',
      maskedPreview: twilioFound ? maskSecretForOwner(process.env.TWILIO_ACCOUNT_SID || '') : '',
      usedByModules: ['Portal Login Phone SMS OTP'],
      publicFreeAvailable: false,
      freeTierNote: 'Diperlukan hanya jika ingin mengaktifkan SMS OTP berbayar Twilio.',
      supportsLiveTest: false,
      defaultStatus: twilioFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: twilioFound ? 'Twilio SMS OTP aktif.' : 'Kredensial Twilio belum disetel.',
    }),
    buildItem({
      key: 'social_oauth_suite',
      name: 'Social Media & OAuth Suite (YouTube, TikTok, Facebook, Instagram)',
      category: 'OAuth & Social',
      keyPresent: ytFound || tiktokFound || fbFound || igFound,
      configuredEnvVar: ytFound ? 'YOUTUBE_CLIENT_ID' : tiktokFound ? 'TIKTOK_CLIENT_KEY' : fbFound ? 'FACEBOOK_APP_ID' : igFound ? 'INSTAGRAM_CLIENT_ID' : null,
      acceptedEnvVars: ['YOUTUBE_CLIENT_ID', 'TIKTOK_CLIENT_KEY', 'FACEBOOK_APP_ID', 'INSTAGRAM_CLIENT_ID'],
      sourceLayer: ytFound || tiktokFound || fbFound || igFound ? 'environment_secrets' : 'none',
      maskedPreview: [ytFound && 'YouTube', tiktokFound && 'TikTok', fbFound && 'Facebook', igFound && 'Instagram'].filter(Boolean).join(', '),
      usedByModules: ['Portal Login Sosial', 'Creator Platform Hub', 'Social Media Center'],
      publicFreeAvailable: true,
      freeTierNote: 'Google Login & Email/QR Login sudah aktif penuh tanpa bergantung OAuth pihak ketiga tambahan.',
      supportsLiveTest: false,
      defaultStatus: ytFound || tiktokFound || fbFound || igFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage:
        ytFound || tiktokFound || fbFound || igFound
          ? 'Sebagian/seluruh kredensial OAuth sosial telah aktif.'
          : 'OAuth sosial tambahan belum disetel; login Google, Email, & QR aktif.',
    }),
    buildItem({
      key: 'payment_gateway',
      name: 'Payment Gateway (Midtrans / Xendit / Stripe)',
      category: 'Payments & Commerce',
      keyPresent: Boolean(payFound),
      configuredEnvVar: payFound?.envName || null,
      acceptedEnvVars: ['MIDTRANS_SERVER_KEY', 'XENDIT_SECRET_KEY', 'PAYMENT_GATEWAY_SERVER_KEY', 'STRIPE_SECRET_KEY'],
      sourceLayer: payFound ? 'environment_secrets' : 'none',
      maskedPreview: payFound ? maskSecretForOwner(payFound.value) : '',
      usedByModules: ['GENMART M83', 'GOVA Pay', 'Creator Monetization', 'Connectivity PPOB'],
      publicFreeAvailable: true,
      freeTierNote: 'Akses ekosistem publik 100% gratis tanpa paywall atau transaksi palsu.',
      supportsLiveTest: false,
      defaultStatus: payFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: payFound
        ? `Gateway pembayaran aktif (${payFound.envName}).`
        : 'Gateway pembayaran otomatis belum disetel; tidak ada pembayaran palsu yang disimulasikan.',
    }),
    buildItem({
      key: 'ppob_connectivity',
      name: 'PPOB / PLN / ISP Router APIs',
      category: 'Payments & Commerce',
      keyPresent: Boolean(ppobFound) || dbConnectivitySecretCount > 0,
      configuredEnvVar: ppobFound?.envName || (dbConnectivitySecretCount > 0 ? 'connectivity_providers(DB)' : null),
      acceptedEnvVars: ['DIGIFLAZZ_USERNAME', 'DIGIFLAZZ_API_KEY', 'PLN_PPOB_API_KEY', 'ISP_ROUTER_API_KEY'],
      sourceLayer: ppobFound ? 'environment_secrets' : dbConnectivitySecretCount > 0 ? 'encrypted_db' : 'none',
      maskedPreview: ppobFound ? maskSecretForOwner(ppobFound.value) : dbConnectivitySecretCount > 0 ? `${dbConnectivitySecretCount} DB secret` : '',
      usedByModules: ['GENVAR Internet, WiFi & Listrik'],
      publicFreeAvailable: true,
      freeTierNote: 'Katalog, WiFi router profile, dan kalkulasi lokal gratis tetap berfungsi.',
      supportsLiveTest: false,
      defaultStatus: ppobFound || dbConnectivitySecretCount > 0 ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage:
        ppobFound || dbConnectivitySecretCount > 0
          ? 'Integrasi PPOB/ISP aktif.'
          : 'Kredensial Digiflazz/PLN/ISP belum dikonfigurasi.',
    }),
    buildItem({
      key: 'smtp_email',
      name: 'Email & SMTP Delivery (SMTP / Resend)',
      category: 'Messaging & OTP',
      keyPresent: Boolean(smtpFound),
      configuredEnvVar: smtpFound?.envName || null,
      acceptedEnvVars: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'RESEND_API_KEY'],
      sourceLayer: smtpFound ? 'environment_secrets' : 'none',
      maskedPreview: smtpFound ? maskSecretForOwner(smtpFound.value) : '',
      usedByModules: ['VAR ALAM NUSANTARA Recovery', 'Notifikasi Email'],
      publicFreeAvailable: true,
      freeTierNote: 'Reset sandi via Firebase Auth tetap aktif.',
      supportsLiveTest: false,
      defaultStatus: smtpFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: smtpFound ? `Relay email aktif (${smtpFound.envName}).` : 'SMTP/Resend belum dikonfigurasi.',
    }),
    buildItem({
      key: 'nasa_open_api',
      name: 'NASA Open APIs (GENBUMI Space Telemetry)',
      category: 'Maps & Geospatial',
      keyPresent: true,
      configuredEnvVar: nasaFound?.envName || 'DEMO_KEY',
      acceptedEnvVars: ['NASA_API_KEY'],
      sourceLayer: nasaFound ? 'environment_secrets' : 'none',
      maskedPreview: nasaFound ? maskSecretForOwner(nasaFound.value) : 'Public DEMO_KEY',
      usedByModules: ['GENBUMI 3D', 'GENVAR Spacecraft'],
      publicFreeAvailable: true,
      freeTierNote: 'BMKG TEWS, Open-Meteo, ISS Telemetry, & NASA DEMO_KEY aktif gratis; setel NASA_API_KEY untuk kuota lebih tinggi.',
      supportsLiveTest: true,
      defaultStatus: 'ACTIVE',
      defaultMessage: nasaFound
        ? 'NASA_API_KEY aktif.'
        : 'Berjalan aktif menggunakan NASA DEMO_KEY + BMKG & Open-Meteo gratis.',
    }),
    buildItem({
      key: 'genmart_logistics',
      name: 'GENMART Courier & Live RTMP Ingest',
      category: 'Payments & Commerce',
      keyPresent: Boolean(genmartFound),
      configuredEnvVar: genmartFound?.envName || null,
      acceptedEnvVars: ['GENMART_COURIER_API_KEY', 'GENMART_LIVE_RTMP_INGEST_KEY', 'GENMART_PAYMENT_WEBHOOK_SECRET'],
      sourceLayer: genmartFound ? 'environment_secrets' : 'none',
      maskedPreview: genmartFound ? maskSecretForOwner(genmartFound.value) : '',
      usedByModules: ['GENMART M83 Marketplace', 'GENVAR Logistics'],
      publicFreeAvailable: true,
      freeTierNote: 'Katalog marketplace, keranjang, & stream HLS publik tetap berfungsi.',
      supportsLiveTest: false,
      defaultStatus: genmartFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: genmartFound ? `Aktif (${genmartFound.envName}).` : 'Kunci kurir & RTMP belum dikonfigurasi.',
    }),
    buildItem({
      key: 'security_secrets',
      name: 'Session Signing & Server Encryption Keys',
      category: 'Infrastructure & Security',
      keyPresent: Boolean(encSecretFound),
      configuredEnvVar: encSecretFound?.envName || null,
      acceptedEnvVars: [
        'AUTH_SESSION_SECRET',
        'CONNECT_SESSION_SECRET',
        'TOKEN_ENCRYPTION_KEY',
        'CONNECTIVITY_ENCRYPTION_KEY',
        'RECOVERY_ENCRYPTION_KEY',
      ],
      sourceLayer: encSecretFound ? 'environment_secrets' : 'none',
      maskedPreview: encSecretFound ? `${encSecretFound.envName} (${encSecretFound.value.length} chars)` : 'Runtime Ephemeral',
      usedByModules: ['Portal Session HMAC', 'AES-256-GCM Secret Vaults', 'OAuth State Signing'],
      publicFreeAvailable: true,
      freeTierNote:
        'Disarankan menyetel AUTH_SESSION_SECRET & CONNECT_SESSION_SECRET (>= 32 karakter acak) di Secrets sebelum deployment produksi agar sesi & token terenkripsi bertahan lintas restart.',
      supportsLiveTest: false,
      defaultStatus: encSecretFound ? 'ACTIVE' : 'NOT CONFIGURED',
      defaultMessage: encSecretFound
        ? `Kunci enkripsi/sesi server aktif (${encSecretFound.envName}).`
        : 'Menggunakan kunci runtime sementara (disarankan setel AUTH_SESSION_SECRET >= 32 char sebelum Publish produksi).',
    }),
  ];

  const connectedOrActive = providers.filter(
    (p) => p.status === 'CONNECTED' || p.status === 'ACTIVE'
  ).length;
  const notConfigured = providers.filter((p) => p.status === 'NOT CONFIGURED').length;
  const issues = providers.filter(
    (p) => p.status === 'INVALID' || p.status === 'EXPIRED' || p.status === 'CONNECTION ERROR'
  ).length;

  const freeTierAdvisory = [
    'Public Access: 100% gratis untuk masyarakat tanpa prompt API key pribadi dan tanpa paywall palsu.',
    'Google Gemini AI: Menggunakan GEMINI_API_KEY terpusat di server; kuota RPM/TPM & batas harian mengikuti kuota Google AI Studio Owner.',
    'Cloud SQL / PostgreSQL & Hosting: Kapasitas koneksi pool & bandwidth mengikuti alokasi proyek cloud Owner.',
    'Live Geospatial & Feeds (BMKG, Open-Meteo, ISS, AlAdhan): Gratis tanpa API key tambahan dengan cache wajar.',
  ];

  return {
    generatedAt,
    providers,
    summary: {
      total: providers.length,
      connectedOrActive,
      notConfigured,
      issues,
      geminiActive: Boolean(geminiFound),
      databaseActive: dbHasConfig,
      firebaseActive: firebaseConfigured,
      appUrlConfigured: Boolean(appUrlFound),
      encryptionPinned: Boolean(encSecretFound),
    },
    freeTierAdvisory,
  };
}
