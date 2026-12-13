import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresUsingSqlHostFallback: boolean | undefined;
}

export interface DatabaseTargetInfo {
  driver: 'supabase_session_pooler' | 'postgres_url' | 'sql_host';
  sslEnabled: boolean;
  supabaseProjectRef: string;
  regionHint: string;
  fallbackActive?: boolean;
}

export function resolveDatabaseConnectionString(): string {
  return (
    process.env.DATABASE_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.SUPABASE_POOLER_URL ||
    ''
  ).trim();
}

export function hasSqlHostConfig(): boolean {
  return Boolean(
    process.env.SQL_HOST?.trim() &&
      process.env.SQL_USER?.trim() &&
      process.env.SQL_DB_NAME?.trim()
  );
}

function buildSqlHostPool(): Pool {
  const host = (process.env.SQL_HOST || '').trim();
  const isUnixSocket = host.startsWith('/');
  const isSupabaseHost = /supabase\.(co|com)/i.test(host);
  const sslEnabled = !isUnixSocket && (isSupabaseHost || process.env.SQL_SSL === 'true');
  const port = Number(process.env.SQL_PORT) || 5432;
  const p = new Pool({
    host: process.env.SQL_HOST,
    port,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.PG_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  });
  p.on('error', (err) => {
    console.error('Unexpected error on idle SQL pool client:', err);
  });
  return p;
}

export function getDatabaseTargetInfo(): DatabaseTargetInfo {
  const connStr = resolveDatabaseConnectionString();
  if (connStr && !global._postgresUsingSqlHostFallback) {
    const isSupabase = /supabase\.(co|com)/i.test(connStr);
    const refMatch = connStr.match(/postgres\.([a-z0-9]+)/i);
    const regionMatch = connStr.match(/(aws-\d+-[a-z0-9-]+)\.pooler\.supabase\.com/i);
    const isLocal = /(localhost|127\.0\.0\.1)/i.test(connStr);
    return {
      driver: isSupabase ? 'supabase_session_pooler' : 'postgres_url',
      sslEnabled: !isLocal || process.env.SQL_SSL === 'true',
      supabaseProjectRef:
        refMatch?.[1] || (isSupabase ? process.env.SUPABASE_PROJECT_REF || 'zdhhhbfgmsjjkxrmyhme' : ''),
      regionHint: regionMatch?.[1] || (isSupabase ? 'ap-southeast-1' : ''),
    };
  }

  const host = (process.env.SQL_HOST || '').trim();
  const isUnixSocket = host.startsWith('/');
  const isSupabaseHost = /supabase\.(co|com)/i.test(host);
  return {
    driver: isSupabaseHost ? 'supabase_session_pooler' : 'sql_host',
    sslEnabled: !isUnixSocket && (isSupabaseHost || process.env.SQL_SSL === 'true'),
    supabaseProjectRef: isSupabaseHost ? process.env.SUPABASE_PROJECT_REF || 'zdhhhbfgmsjjkxrmyhme' : '',
    regionHint: isSupabaseHost ? 'ap-southeast-1' : '',
    ...(global._postgresUsingSqlHostFallback ? { fallbackActive: true } : {}),
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connStr = resolveDatabaseConnectionString();
    const info = getDatabaseTargetInfo();

    if (connStr) {
      const p = new Pool({
        connectionString: connStr,
        ssl: info.sslEnabled ? { rejectUnauthorized: false } : undefined,
        max: Number(process.env.PG_POOL_MAX) || 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
      });
      p.on('error', (err) => {
        console.error('Unexpected error on idle SQL pool client:', err);
      });
      global._postgresPool = p;
    } else {
      global._postgresPool = buildSqlHostPool();
    }
  }
  return global._postgresPool;
};

const initialPool = createPool();

export async function ensureHealthyPool(): Promise<{ ok: boolean; fallbackUsed: boolean; code?: string }> {
  const active = createPool();
  try {
    await active.query('SELECT 1');
    return { ok: true, fallbackUsed: Boolean(global._postgresUsingSqlHostFallback) };
  } catch (err: unknown) {
    const pgErr = err as { code?: string; message?: string };
    const connStr = resolveDatabaseConnectionString();
    if (connStr && !global._postgresUsingSqlHostFallback && hasSqlHostConfig()) {
      console.warn(
        `[DB] Primary DATABASE_URL failed (${pgErr?.code || 'ERR'}), testing local SQL_HOST fallback...`
      );
      const fallbackPool = buildSqlHostPool();
      try {
        await fallbackPool.query('SELECT 1');
        global._postgresPool = fallbackPool;
        global._postgresUsingSqlHostFallback = true;
        active.end().catch(() => {});
        console.warn('[DB] Switched active pool to configured SQL_HOST runtime database.');
        return { ok: true, fallbackUsed: true, code: pgErr?.code };
      } catch (fallbackErr: unknown) {
        await fallbackPool.end().catch(() => {});
        const fErr = fallbackErr as { code?: string };
        return { ok: false, fallbackUsed: false, code: fErr?.code || pgErr?.code };
      }
    }
    return { ok: false, fallbackUsed: false, code: pgErr?.code };
  }
}

const pool = new Proxy(initialPool, {
  get(_target, prop) {
    const active = global._postgresPool || initialPool;
    const val = Reflect.get(active, prop, active);
    return typeof val === 'function' ? val.bind(active) : val;
  },
  set(_target, prop, value) {
    const active = global._postgresPool || initialPool;
    return Reflect.set(active, prop, value, active);
  },
});

export const db = drizzle(pool, { schema });
export { pool };

