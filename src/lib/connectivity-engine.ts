import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { count, eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  connectivityProducts,
  connectivityProviders,
  megaModuleConfigs,
} from '../db/schema.ts';
import {
  CONNECTIVITY_SEED_PRODUCTS,
  CONNECTIVITY_SEED_PROVIDERS,
} from './connectivity-seed-data.ts';
import { isValidEnvSecretValue, resolveFirstValidEnv } from './api-center-engine.ts';

let connectivityBootstrapPromise: Promise<void> | null = null;
const EPHEMERAL_CONN_KEY = crypto.randomBytes(32);

function getConfiguredEncryptionSecretRaw(): string {
  const found = resolveFirstValidEnv([
    'CONNECTIVITY_ENCRYPTION_KEY',
    'TOKEN_ENCRYPTION_KEY',
    'CONNECT_SESSION_SECRET',
    'AUTH_SESSION_SECRET',
    'RECOVERY_ENCRYPTION_KEY',
    'GOVA_ENCRYPTION_KEY',
  ]);
  return found && found.value.length >= 16 ? found.value : '';
}

export function isConnectivityEncryptionPersistent(): boolean {
  return Boolean(getConfiguredEncryptionSecretRaw());
}

function resolveEncryptionKey(): Buffer {
  const raw = getConfiguredEncryptionSecretRaw();
  if (raw) {
    return crypto.createHash('sha256').update(raw).digest();
  }
  return EPHEMERAL_CONN_KEY;
}

export function encryptConnectivitySecret(plainText: string): string {
  const trimmed = String(plainText || '').trim();
  if (!trimmed) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', resolveEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `gcm:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptConnectivitySecret(cipherText: string): string {
  const raw = String(cipherText || '').trim();
  if (!raw) return '';
  if (!raw.startsWith('gcm:')) return raw;
  const parts = raw.split(':');
  if (parts.length !== 4) return '';
  try {
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const data = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', resolveEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecretValue(secret: string): string {
  const s = String(secret || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `${s.slice(0, 3)}••••••••${s.slice(-3)}`;
}

export function getEnvConfiguredStatus(envVarName: string): boolean {
  if (!envVarName) return false;
  return isValidEnvSecretValue(process.env[envVarName]);
}

export function getConnectivityGatewayHealth() {
  const paymentKeys = [
    isValidEnvSecretValue(process.env.MIDTRANS_SERVER_KEY) ? 'Midtrans' : '',
    isValidEnvSecretValue(process.env.XENDIT_SECRET_KEY) ? 'Xendit' : '',
    isValidEnvSecretValue(process.env.PAYMENT_GATEWAY_SERVER_KEY) ? 'PT GENVAR Gateway' : '',
    isValidEnvSecretValue(process.env.STRIPE_SECRET_KEY) ? 'Stripe' : '',
  ].filter(Boolean);

  const ppobConnected = Boolean(
    (isValidEnvSecretValue(process.env.DIGIFLAZZ_USERNAME) &&
      isValidEnvSecretValue(process.env.DIGIFLAZZ_API_KEY)) ||
      isValidEnvSecretValue(process.env.PLN_PPOB_API_KEY)
  );
  const plnConnected = Boolean(
    isValidEnvSecretValue(process.env.PLN_PPOB_API_KEY) ||
      isValidEnvSecretValue(process.env.DIGIFLAZZ_API_KEY)
  );
  const ispConnected = isValidEnvSecretValue(process.env.ISP_ROUTER_API_KEY);

  return {
    paymentGatewayConnected: paymentKeys.length > 0,
    configuredPaymentGateways: paymentKeys,
    paymentStatusLabel: paymentKeys.length > 0 ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
    ppobStatusLabel: ppobConnected ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
    plnStatusLabel: plnConnected ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
    ispStatusLabel: ispConnected ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
  };
}

export function sanitizeWebhookHeaderSig(
  rawBody: string,
  headerSig: string,
  secret: string
): boolean {
  if (!secret || !headerSig) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  const providedBuf = Buffer.from(headerSig.trim().replace(/^sha256=/i, ''), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function ensureConnectivityBootstrap(): Promise<void> {
  if (connectivityBootstrapPromise) return connectivityBootstrapPromise;
  connectivityBootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.connectivity_products')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261125_014_genvar_connectivity.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, 'utf8');
          const adminUser = process.env.SQL_ADMIN_USER;
          const adminPassword = process.env.SQL_ADMIN_PASSWORD;
          const sqlHost = process.env.SQL_HOST;
          const sqlDbName = process.env.SQL_DB_NAME;
          if (adminUser && adminPassword && sqlHost && sqlDbName) {
            const isUnixSocket = sqlHost.trim().startsWith('/');
            const sslEnabled =
              !isUnixSocket &&
              (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
            const adminPool = new Pool({
              host: sqlHost,
              port: Number(process.env.SQL_PORT) || 5432,
              user: adminUser,
              password: adminPassword,
              database: sqlDbName,
              ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
              max: 2,
              connectionTimeoutMillis: 15000,
            });
            try {
              await adminPool.query(ddl);
            } finally {
              await adminPool.end().catch(() => {});
            }
          } else {
            await pool.query(ddl);
          }
        }
      }

      // Register module in mega_module_configs for Search Center & Master Control
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: 'genvar_connectivity',
          name: 'GENVAR TEHNOLOGI — INTERNET, PULSA, DATA, WIFI & LISTRIK',
          tagline:
            'Konektivitas Fiber WiFi, Paket Internet FUP Transparan, Pulsa, Kuota & PLN Listrik dalam Satu Ekosistem',
          description:
            'Layanan resmi PT GENVAR WORLD: Paket Internet Harian–Tahunan, Pulsa Multi-Operator, Data Kuota Nasional & Lokal, Pemasangan & Kontrol Router WiFi (SSID/Password/Sinyal/Band), Paket Unlimited 5 Tier SLA, serta Token & Tagihan Listrik PLN.',
          categoryGroup: 'Teknologi & Utilitas',
          iconKey: 'wifi',
          bannerUrl: '/src/assets/images/expansion_control_center_1795590396906.jpg',
          primaryColor: '#EA580C',
          accentColor: '#2563EB',
          sortOrder: 6,
          isEnabled: true,
          isCorePermanent: true,
          subcategoriesJson: [
            'Internet & FUP',
            'Pulsa Multi-Operator',
            'Data Kuota',
            'WiFi & Router Saya',
            'Unlimited SLA',
            'Listrik PLN',
          ],
        })
        .onConflictDoNothing();

      // Seed Providers (preserving admin-saved secrets if already seeded)
      const [provCount] = await db.select({ value: count() }).from(connectivityProviders);
      if ((provCount?.value ?? 0) === 0) {
        for (const p of CONNECTIVITY_SEED_PROVIDERS) {
          const envConnected = getEnvConfiguredStatus(p.envVarName);
          await db
            .insert(connectivityProviders)
            .values({
              slug: p.slug,
              name: p.name,
              providerType: p.providerType,
              endpointUrl: p.endpointUrl,
              envVarName: p.envVarName,
              encryptedSecret: '',
              hasConfiguredSecret: envConnected,
              connectionStatus: envConnected ? 'TERHUBUNG' : 'BELUM TERHUBUNG',
              autoRetryEnabled: p.autoRetryEnabled,
              maxRetries: p.maxRetries,
              isActive: true,
              notes: p.notes,
            })
            .onConflictDoNothing();
        }
      }

      // Sync env-based status cleanly without overwriting admin-saved secrets
      const existingProvs = await db.select().from(connectivityProviders);
      for (const ep of existingProvs) {
        const hasEnv = getEnvConfiguredStatus(ep.envVarName);
        const isConnectedNow = ep.hasConfiguredSecret || hasEnv;
        const targetStatus = isConnectedNow ? 'TERHUBUNG' : 'BELUM TERHUBUNG';
        if (ep.connectionStatus !== targetStatus) {
          await db
            .update(connectivityProviders)
            .set({ connectionStatus: targetStatus, updatedAt: new Date() })
            .where(eq(connectivityProviders.id, ep.id));
        }
      }

      // Seed Catalog Products
      const [prodCount] = await db.select({ value: count() }).from(connectivityProducts);
      if ((prodCount?.value ?? 0) === 0) {
        for (const item of CONNECTIVITY_SEED_PRODUCTS) {
          await db
            .insert(connectivityProducts)
            .values({
              ...item,
              isActive: true,
            })
            .onConflictDoNothing();
        }
      }
    } catch (err) {
      connectivityBootstrapPromise = null;
      throw err;
    }
  })();

  return connectivityBootstrapPromise;
}
