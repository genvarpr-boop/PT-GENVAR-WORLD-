import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  gwnAnimalSpecies,
  gwnConservationFacilities,
  gwnDocumentariesAndMedia,
  gwnGeologicalPeriods,
  gwnNatureDestinations,
  gwnRoleAssignments,
  gwnScientificReferences,
  megaModuleConfigs,
} from '../db/schema.ts';
import { OWNER_EMAILS } from '../middleware/auth.ts';
import {
  GWN_DESTINATIONS_SEED,
  GWN_DOCUMENTARIES_SEED,
  GWN_FACILITIES_SEED,
  GWN_GEOLOGICAL_PERIODS_SEED,
  GWN_SCIENTIFIC_REFS_SEED,
  GWN_SPECIES_SEED,
} from './wildlife-nature-seed.ts';
import type { GwnRoleType } from '../types/ecosystem.ts';

let gwnBootstrapPromise: Promise<void> | null = null;

export const ALLOWED_GWN_ROLES: GwnRoleType[] = [
  'super_admin',
  'encyclopedia_editor',
  'researcher',
  'zoo_manager',
  'veterinarian',
  'tourism_manager',
  'visitor',
];

export function isValidGwnSafeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|file):/i.test(trimmed)) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyGwnUid(prefix: string, raw: string): string {
  const clean = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${clean || 'ENTRY'}-${ts}${rand}`;
}

export async function resolveUserGwnRole(dbUser?: {
  email?: string | null;
  role?: string | null;
} | null): Promise<GwnRoleType> {
  if (!dbUser) return 'visitor';
  const email = (dbUser.email || '').trim().toLowerCase();
  if (OWNER_EMAILS.includes(email)) return 'super_admin';
  if (
    dbUser.role === 'super_admin' ||
    dbUser.role === 'direktur' ||
    dbUser.role === 'admin_genvar_world'
  ) {
    return 'super_admin';
  }
  if (!email) return 'visitor';
  try {
    const rows = await db
      .select()
      .from(gwnRoleAssignments)
      .where(sql`lower(${gwnRoleAssignments.email}) = ${email}`)
      .limit(1);
    const assigned = rows[0]?.gwnRole as GwnRoleType | undefined;
    if (assigned && ALLOWED_GWN_ROLES.includes(assigned)) {
      return assigned;
    }
  } catch {
    // Fallback safely to visitor
  }
  return 'visitor';
}

async function runGwnMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.gwn_animal_species') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // Continue to execute DDL
  }

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261127_025_genvar_wildlife_nature_world.sql'
  );
  if (!fs.existsSync(sqlPath)) return;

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
    });
    try {
      await adminPool.query(ddl);
      return;
    } catch (err) {
      console.warn('GWN admin migration notice:', err instanceof Error ? err.message : err);
    } finally {
      await adminPool.end().catch(() => {});
    }
  }

  await pool.query(ddl);
}

async function seedWildlifeNatureWorld(): Promise<void> {
  // 1. Geological Periods (12 eras)
  for (const period of GWN_GEOLOGICAL_PERIODS_SEED) {
    await db
      .insert(gwnGeologicalPeriods)
      .values(period)
      .onConflictDoNothing({ target: gwnGeologicalPeriods.periodCode });
  }

  // 2. Scientific Species Dataset (156+ verified extant + extinct/fossil species)
  const existingSpeciesCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gwnAnimalSpecies);
  const existingSpeciesCount = existingSpeciesCountRows[0]?.count || 0;

  if (existingSpeciesCount < GWN_SPECIES_SEED.length) {
    const chunkSize = 40;
    for (let i = 0; i < GWN_SPECIES_SEED.length; i += chunkSize) {
      const batch = GWN_SPECIES_SEED.slice(i, i + chunkSize);
      await db
        .insert(gwnAnimalSpecies)
        .values(batch)
        .onConflictDoNothing({ target: gwnAnimalSpecies.speciesUid });
    }
  }

  // 3. Global Zoo & Conservation Facilities Directory (10 categories)
  const existingFacRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gwnConservationFacilities);
  if ((existingFacRows[0]?.count || 0) < GWN_FACILITIES_SEED.length) {
    await db
      .insert(gwnConservationFacilities)
      .values(GWN_FACILITIES_SEED)
      .onConflictDoNothing({ target: gwnConservationFacilities.facilityUid });
  }

  // 4. Global Nature Destinations (Mountains, Waterfalls, Rivers, Oceans, Beaches, Rice Fields, Biomes)
  const existingDestRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gwnNatureDestinations);
  if ((existingDestRows[0]?.count || 0) < GWN_DESTINATIONS_SEED.length) {
    await db
      .insert(gwnNatureDestinations)
      .values(GWN_DESTINATIONS_SEED)
      .onConflictDoNothing({ target: gwnNatureDestinations.destUid });
  }

  // 5. Global Scientific References (IUCN, GBIF, COL, EOL, PBDB, WWF, Smithsonian, NHM, MZB-BRIN, KLHK)
  const existingRefRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gwnScientificReferences);
  if ((existingRefRows[0]?.count || 0) < GWN_SCIENTIFIC_REFS_SEED.length) {
    await db
      .insert(gwnScientificReferences)
      .values(GWN_SCIENTIFIC_REFS_SEED)
      .onConflictDoNothing({ target: gwnScientificReferences.refCode });
  }

  // 6. Documentaries & Curated Media Archives
  const existingDocRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(gwnDocumentariesAndMedia);
  if ((existingDocRows[0]?.count || 0) < GWN_DOCUMENTARIES_SEED.length) {
    await db
      .insert(gwnDocumentariesAndMedia)
      .values(GWN_DOCUMENTARIES_SEED)
      .onConflictDoNothing({ target: gwnDocumentariesAndMedia.docUid });
  }

  // 7. Register permanent module in mega_module_configs (never touch/overwrite old modules)
  await db
    .insert(megaModuleConfigs)
    .values({
      slug: 'genvar_wildlife_nature',
      name: 'GENVAR WILDLIFE & NATURE WORLD (GWN)',
      categoryGroup: 'Nature & Environment',
      tagline: 'ONE EARTH. MILLIONS OF SPECIES. ENDLESS NATURE.',
      description:
        'Ensiklopedia satwa dunia & prasejarah, direktori kebun binatang & konservasi, Digital Animal ID QR, alam bumi, peta interaktif, dan asisten AI satwa.',
      iconKey: 'trees',
      primaryColor: '#0B3D2E',
      accentColor: '#1E8449',
      isCorePermanent: true,
      isEnabled: true,
      sortOrder: 87,
    })
    .onConflictDoNothing({ target: megaModuleConfigs.slug });
}

export async function ensureWildlifeNatureBootstrap(): Promise<void> {
  if (!gwnBootstrapPromise) {
    gwnBootstrapPromise = (async () => {
      await runGwnMigrationIfNeeded();
      await seedWildlifeNatureWorld();
    })().catch((err) => {
      gwnBootstrapPromise = null;
      throw err;
    });
  }
  await gwnBootstrapPromise;
}
