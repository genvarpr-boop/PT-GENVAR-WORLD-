import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const connectionString = (
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  process.env.SUPABASE_POOLER_URL ||
  ''
).trim();

const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

if (!connectionString && (!sqlHost || !sqlDbName || !user || !password)) {
  throw new Error(
    'Set DATABASE_URL (Supabase Session Pooler) or SQL_HOST/SQL_DB_NAME/SQL_USER/SQL_PASSWORD in environment variables.'
  );
}

const isRemoteSsl =
  Boolean(connectionString && !/(localhost|127\.0\.0\.1)/i.test(connectionString)) ||
  Boolean(sqlHost && /supabase\.(co|com)/i.test(sqlHost)) ||
  process.env.SQL_SSL === 'true';

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: connectionString
    ? {
        url: connectionString,
        ssl: isRemoteSsl ? { rejectUnauthorized: false } : false,
      }
    : {
        host: sqlHost!,
        port: Number(process.env.SQL_PORT) || 5432,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: isRemoteSsl ? { rejectUnauthorized: false } : false,
      },
  verbose: true,
});
