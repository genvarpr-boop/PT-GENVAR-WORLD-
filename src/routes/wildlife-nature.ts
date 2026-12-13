import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import QRCode from 'qrcode';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  gwnAnimalHealthCareRecords,
  gwnAnimalIndividuals,
  gwnAnimalSpecies,
  gwnAuditAndBackups,
  gwnConservationFacilities,
  gwnDocumentariesAndMedia,
  gwnGeologicalPeriods,
  gwnNatureDestinations,
  gwnRoleAssignments,
  gwnScientificReferences,
  gwnUserFavoritesAndPlans,
} from '../db/schema.ts';
import { type AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';
import {
  ALLOWED_GWN_ROLES,
  ensureWildlifeNatureBootstrap,
  isValidGwnSafeUrl,
  resolveUserGwnRole,
  slugifyGwnUid,
} from '../lib/wildlife-nature-engine.ts';
import {
  GWN_HERO_IMG,
  GWN_MOUNTAIN_IMG,
  GWN_PALEO_IMG,
  GWN_ZOO_IMG,
} from '../lib/wildlife-nature-seed.ts';
import type { GwnRoleType } from '../types/ecosystem.ts';

export const wildlifeNatureRouter = Router();

const gwnRateBuckets = new Map<string, number[]>();
function createGwnLimiter(maxReq: number, windowMs: number) {
  return (
    req: AuthRequest,
    res: import('express').Response,
    next: import('express').NextFunction
  ) => {
    const key = `${req.ip || 'ip'}:${req.path}`;
    const now = Date.now();
    const hits = (gwnRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxReq) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu sebentar.',
      });
    }
    hits.push(now);
    gwnRateBuckets.set(key, hits);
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

function hasAnyGwnRole(role: GwnRoleType, allowed: GwnRoleType[]): boolean {
  if (role === 'super_admin') return true;
  return allowed.includes(role);
}

function sanitizePublicSpecies<T extends { isSensitiveLocation: boolean; distribution: string; habitat: string }>(
  row: T,
  gwnRole: GwnRoleType
): T {
  const isPrivileged = hasAnyGwnRole(gwnRole, [
    'super_admin',
    'researcher',
    'encyclopedia_editor',
    'zoo_manager',
    'veterinarian',
  ]);
  if (!row.isSensitiveLocation || isPrivileged) return row;
  return {
    ...row,
    distribution: `${row.distribution} (Koordinat sarang/lokasi mikro disembunyikan demi perlindungan dari perburuan liar)`,
  };
}

function sanitizePublicIndividual<
  T extends {
    isSensitiveLocation: boolean;
    careLocationPublic: string;
    keeperAccessNote: string;
  }
>(row: T, gwnRole: GwnRoleType): T {
  const canViewPrivateCare = hasAnyGwnRole(gwnRole, [
    'super_admin',
    'zoo_manager',
    'veterinarian',
    'researcher',
  ]);
  if (canViewPrivateCare) return row;
  return {
    ...row,
    keeperAccessNote: 'Rekam perawatan & koordinat kandang khusus terbatas untuk dokter hewan dan pengelola resmi.',
    careLocationPublic: row.isSensitiveLocation
      ? `${row.careLocationPublic || 'Lembaga Konservasi Mitra'} (Lokasi spesifik dilindungi)`
      : row.careLocationPublic,
  };
}

function sanitizePublicDestination<
  T extends { isSensitiveHabitat: boolean; latitude: number; longitude: number; accessInfo: string }
>(row: T, gwnRole: GwnRoleType): T {
  const isPrivileged = hasAnyGwnRole(gwnRole, [
    'super_admin',
    'researcher',
    'tourism_manager',
  ]);
  if (!row.isSensitiveHabitat || isPrivileged) return row;
  return {
    ...row,
    latitude: Number(row.latitude.toFixed(1)),
    longitude: Number(row.longitude.toFixed(1)),
    accessInfo: `${row.accessInfo} · Koordinat mikro habitat sensitif dibulatkan untuk konservasi.`,
  };
}

// 1. BOOTSTRAP
wildlifeNatureRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);

    const [
      periods,
      speciesRows,
      totalCountRows,
      categoryGroupRows,
      facilities,
      individualsRows,
      destinationsRows,
      documentaries,
      scientificReferences,
    ] = await Promise.all([
      db.select().from(gwnGeologicalPeriods).orderBy(asc(gwnGeologicalPeriods.sortOrder)),
      db
        .select()
        .from(gwnAnimalSpecies)
        .orderBy(desc(gwnAnimalSpecies.isFeatured), asc(gwnAnimalSpecies.id))
        .limit(120),
      db.select({ count: sql<number>`count(*)::int` }).from(gwnAnimalSpecies),
      db
        .select({
          category: gwnAnimalSpecies.category,
          count: sql<number>`count(*)::int`,
        })
        .from(gwnAnimalSpecies)
        .groupBy(gwnAnimalSpecies.category),
      db.select().from(gwnConservationFacilities).orderBy(asc(gwnConservationFacilities.id)),
      db.select().from(gwnAnimalIndividuals).orderBy(desc(gwnAnimalIndividuals.id)),
      db.select().from(gwnNatureDestinations).orderBy(asc(gwnNatureDestinations.id)),
      db.select().from(gwnDocumentariesAndMedia).orderBy(asc(gwnDocumentariesAndMedia.id)),
      db.select().from(gwnScientificReferences).orderBy(asc(gwnScientificReferences.id)),
    ]);

    const categoryCounts: Record<string, number> = {};
    for (const row of categoryGroupRows) {
      categoryCounts[row.category] = row.count;
    }

    const favoritesAndPlans = req.dbUser
      ? await db
          .select()
          .from(gwnUserFavoritesAndPlans)
          .where(eq(gwnUserFavoritesAndPlans.userId, req.dbUser.id))
          .orderBy(desc(gwnUserFavoritesAndPlans.createdAt))
      : [];

    const roleAssignments =
      myGwnRole === 'super_admin'
        ? await db.select().from(gwnRoleAssignments).orderBy(desc(gwnRoleAssignments.updatedAt))
        : [];

    res.json({
      periods,
      species: speciesRows.map((s) => sanitizePublicSpecies(s, myGwnRole)),
      totalSpeciesCount: totalCountRows[0]?.count || speciesRows.length,
      categoryCounts,
      facilities,
      individuals: individualsRows.map((ind) => sanitizePublicIndividual(ind, myGwnRole)),
      destinations: destinationsRows.map((dest) => sanitizePublicDestination(dest, myGwnRole)),
      documentaries,
      scientificReferences,
      favoritesAndPlans,
      myGwnRole,
      roleAssignments,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      mapsConfigured: Boolean(
        (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim()
      ),
    });
  } catch (err) {
    console.error('GWN bootstrap error:', err);
    res.status(500).json({ error: 'Gagal memuat data GENVAR WILDLIFE & NATURE WORLD.' });
  }
});

// 2. PAGINATED SPECIES SEARCH & FILTER
wildlifeNatureRouter.get('/species', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const existenceStatus =
      typeof req.query.existenceStatus === 'string' ? req.query.existenceStatus.trim() : '';
    const conservation =
      typeof req.query.conservation === 'string' ? req.query.conservation.trim() : '';
    const periodCode =
      typeof req.query.periodCode === 'string' ? req.query.periodCode.trim() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(gwnAnimalSpecies.localName, pattern),
          ilike(gwnAnimalSpecies.internationalName, pattern),
          ilike(gwnAnimalSpecies.scientificName, pattern),
          ilike(gwnAnimalSpecies.speciesUid, pattern),
          ilike(gwnAnimalSpecies.habitat, pattern),
          ilike(gwnAnimalSpecies.originRegion, pattern),
          ilike(gwnAnimalSpecies.family, pattern)
        )
      );
    }
    if (category && category !== 'all') {
      conditions.push(eq(gwnAnimalSpecies.category, category));
    }
    if (existenceStatus && existenceStatus !== 'all') {
      conditions.push(eq(gwnAnimalSpecies.existenceStatus, existenceStatus));
    }
    if (conservation && conservation !== 'all') {
      conditions.push(eq(gwnAnimalSpecies.conservationStatus, conservation));
    }
    if (periodCode && periodCode !== 'all') {
      conditions.push(eq(gwnAnimalSpecies.geologicalPeriodCode, periodCode));
    }

    const whereExpr = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(gwnAnimalSpecies)
        .where(whereExpr)
        .orderBy(desc(gwnAnimalSpecies.isFeatured), asc(gwnAnimalSpecies.localName))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(gwnAnimalSpecies)
        .where(whereExpr),
    ]);

    res.json({
      items: items.map((s) => sanitizePublicSpecies(s, myGwnRole)),
      total: countRows[0]?.count || 0,
      page,
      limit,
    });
  } catch (err) {
    console.error('GWN species query error:', err);
    res.status(500).json({ error: 'Gagal mencari spesies satwa.' });
  }
});

// 3. SINGLE SPECIES DIGITAL IDENTITY
wildlifeNatureRouter.get('/species/:uid', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    const uid = String(req.params.uid || '').trim();
    if (!uid) return res.status(400).json({ error: 'Species UID wajib diisi.' });

    const rows = await db
      .select()
      .from(gwnAnimalSpecies)
      .where(eq(gwnAnimalSpecies.speciesUid, uid))
      .limit(1);

    const species = rows[0];
    if (!species) return res.status(404).json({ error: 'Spesies tidak ditemukan.' });

    const periodRows = await db
      .select()
      .from(gwnGeologicalPeriods)
      .where(eq(gwnGeologicalPeriods.periodCode, species.geologicalPeriodCode))
      .limit(1);

    res.json({
      species: sanitizePublicSpecies(species, myGwnRole),
      period: periodRows[0] || null,
    });
  } catch (err) {
    console.error('GWN single species error:', err);
    res.status(500).json({ error: 'Gagal memuat profil spesies.' });
  }
});

// 4. LIVE GBIF SPECIES API SEARCH (FIXED SAFE HOST)
wildlifeNatureRouter.get('/gbif/search', createGwnLimiter(20, 60_000), async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2 || q.length > 100) {
      return res.status(400).json({ error: 'Masukkan minimal 2 karakter nama spesies atau ilmiah.' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const targetUrl = new URL('https://api.gbif.org/v1/species/search');
    targetUrl.searchParams.set('q', q);
    targetUrl.searchParams.set('limit', '12');

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': 'PT-GENVAR-WORLD-GWN/1.0' },
        signal: controller.signal,
      });
      if (!upstream.ok) {
        return res.status(502).json({
          error: `GBIF Species API merespons status ${upstream.status}.`,
          items: [],
          source: 'GBIF Live API',
        });
      }
      const data = (await upstream.json()) as {
        count?: number;
        results?: Array<{
          key?: number;
          scientificName?: string;
          canonicalName?: string;
          vernacularNames?: Array<{ vernacularName?: string; language?: string }>;
          kingdom?: string;
          phylum?: string;
          class?: string;
          order?: string;
          family?: string;
          genus?: string;
          taxonomicStatus?: string;
          rank?: string;
          extinct?: boolean;
        }>;
      };

      const mapped = (data.results || [])
        .filter((r) => r.scientificName || r.canonicalName)
        .map((r) => {
          const engOrIdName =
            r.vernacularNames?.find((v) => v.language === 'ind')?.vernacularName ||
            r.vernacularNames?.find((v) => v.language === 'eng')?.vernacularName ||
            r.vernacularNames?.[0]?.vernacularName ||
            r.canonicalName ||
            r.scientificName ||
            '';
          return {
            gbifKey: r.key || 0,
            scientificName: r.canonicalName || r.scientificName || '',
            fullScientificName: r.scientificName || '',
            vernacularName: engOrIdName,
            kingdom: r.kingdom || 'Animalia',
            phylum: r.phylum || '',
            taxClass: r.class || '',
            taxOrder: r.order || '',
            family: r.family || '',
            rank: r.rank || '',
            taxonomicStatus: r.taxonomicStatus || '',
            extinct: Boolean(r.extinct),
          };
        });

      res.json({
        source: 'Global Biodiversity Information Facility (api.gbif.org)',
        totalMatchedInGbif: data.count || mapped.length,
        items: mapped,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(504).json({
      error: isAbort
        ? 'Koneksi ke GBIF API melebihi batas waktu (8 detik).'
        : 'Gagal menghubungi GBIF Live API.',
      items: [],
    });
  }
});

// 5. IMPORT VERIFIED GBIF TAXON INTO GWN DATABASE (EDITOR / RESEARCHER / SUPER ADMIN)
wildlifeNatureRouter.post('/gbif/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'encyclopedia_editor', 'researcher'])) {
      return res.status(403).json({
        error: 'Akses ditolak. Hanya Editor Ensiklopedia, Peneliti, atau Super Admin yang dapat mengimpor data GBIF.',
      });
    }

    const {
      gbifKey,
      scientificName,
      localName,
      internationalName,
      category,
      kingdom,
      phylum,
      taxClass,
      taxOrder,
      family,
      extinct,
      habitat,
      conservationStatus,
    } = req.body || {};

    if (!scientificName || typeof scientificName !== 'string' || scientificName.trim().length < 3) {
      return res.status(400).json({ error: 'Nama ilmiah GBIF wajib valid.' });
    }

    const cleanSci = scientificName.trim();
    const existing = await db
      .select()
      .from(gwnAnimalSpecies)
      .where(sql`lower(${gwnAnimalSpecies.scientificName}) = ${cleanSci.toLowerCase()}`)
      .limit(1);

    if (existing.length > 0) {
      return res.json({ item: existing[0], alreadyExisted: true });
    }

    const safeCat = [
      'mammals',
      'reptiles',
      'amphibians',
      'birds',
      'insects',
      'insects_arthropods',
      'marine_freshwater',
      'prehistoric_fossils',
    ].includes(String(category))
      ? String(category) === 'insects_arthropods'
        ? 'insects'
        : String(category)
      : 'mammals';

    const speciesUid = gbifKey
      ? `GBIF-${Number(gbifKey)}`
      : slugifyGwnUid('GWN-GBIF', cleanSci);

    const [created] = await db
      .insert(gwnAnimalSpecies)
      .values({
        speciesUid,
        localName: (typeof localName === 'string' && localName.trim()) || cleanSci,
        internationalName: (typeof internationalName === 'string' && internationalName.trim()) || cleanSci,
        scientificName: cleanSci,
        category: safeCat,
        existenceStatus: extinct ? 'extinct' : 'extant',
        kingdom: (typeof kingdom === 'string' && kingdom.trim()) || 'Animalia',
        phylum: (typeof phylum === 'string' && phylum.trim()) || 'Chordata',
        taxClass: typeof taxClass === 'string' ? taxClass.trim() : '',
        taxOrder: typeof taxOrder === 'string' ? taxOrder.trim() : '',
        family: typeof family === 'string' ? family.trim() : '',
        habitat:
          (typeof habitat === 'string' && habitat.trim()) ||
          'Data habitat detail dapat dilengkapi kurator dari referensi GBIF/EOL',
        originRegion: 'Global (Terverifikasi GBIF)',
        distribution: 'Berdasarkan rekaman taksonomi GBIF',
        conservationStatus:
          typeof conservationStatus === 'string' && conservationStatus.trim()
            ? conservationStatus.trim()
            : 'NE',
        geologicalPeriodCode: extinct ? 'pleistocene' : 'holocene',
        photoUrl: safeCat === 'marine_freshwater' ? GWN_HERO_IMG : safeCat === 'prehistoric_fossils' ? GWN_PALEO_IMG : GWN_HERO_IMG,
        scientificSource: `GBIF Species API (Key ${gbifKey || 'Live'})`,
        dataOrigin: 'gbif_api_verified',
        verificationStatus: 'verified',
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'import_gbif_species',
      targetTable: 'gwn_animal_species',
      targetUid: created.speciesUid,
      actorEmail: req.dbUser?.email || '',
      summary: `Impor spesies ${created.scientificName} dari GBIF Live API`,
      snapshotMetaJson: { gbifKey, role: myGwnRole },
    });

    res.status(201).json({ item: created, alreadyExisted: false });
  } catch (err) {
    console.error('GWN GBIF import error:', err);
    res.status(500).json({ error: 'Gagal menyimpan spesies impor GBIF.' });
  }
});

// 6. SPECIES CRUD (EDITOR / RESEARCHER / SUPER ADMIN)
wildlifeNatureRouter.post('/species', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'encyclopedia_editor', 'researcher'])) {
      return res.status(403).json({
        error: 'Akses ditolak. Membutuhkan role Editor Ensiklopedia, Peneliti, atau Super Admin.',
      });
    }

    const body = req.body || {};
    if (!body.localName || !body.scientificName) {
      return res.status(400).json({ error: 'Nama lokal dan nama ilmiah (scientificName) wajib diisi.' });
    }
    if (!isValidGwnSafeUrl(body.photoUrl || '') || !isValidGwnSafeUrl(body.videoUrl || '')) {
      return res.status(400).json({ error: 'Format URL foto atau video tidak valid.' });
    }

    const speciesUid = slugifyGwnUid('GWN-SP', String(body.scientificName));
    const [created] = await db
      .insert(gwnAnimalSpecies)
      .values({
        speciesUid,
        localName: String(body.localName).trim(),
        internationalName: String(body.internationalName || body.localName).trim(),
        scientificName: String(body.scientificName).trim(),
        category: String(body.category || 'mammals').trim(),
        existenceStatus: String(body.existenceStatus || 'extant').trim(),
        kingdom: String(body.kingdom || 'Animalia').trim(),
        phylum: String(body.phylum || 'Chordata').trim(),
        taxClass: String(body.taxClass || '').trim(),
        taxOrder: String(body.taxOrder || '').trim(),
        family: String(body.family || '').trim(),
        habitat: String(body.habitat || '').trim(),
        originRegion: String(body.originRegion || '').trim(),
        distribution: String(body.distribution || '').trim(),
        diet: String(body.diet || '').trim(),
        weightInfo: String(body.weightInfo || '').trim(),
        sizeInfo: String(body.sizeInfo || '').trim(),
        lifespanInfo: String(body.lifespanInfo || '').trim(),
        behavior: String(body.behavior || '').trim(),
        reproduction: String(body.reproduction || '').trim(),
        evolutionHistory: String(body.evolutionHistory || '').trim(),
        conservationStatus: String(body.conservationStatus || 'NE').trim(),
        extinctionThreats: String(body.extinctionThreats || '').trim(),
        geologicalPeriodCode: String(body.geologicalPeriodCode || 'holocene').trim(),
        photoUrl: String(body.photoUrl || GWN_HERO_IMG).trim(),
        videoUrl: String(body.videoUrl || '').trim(),
        scientificSource: String(body.scientificSource || 'Kontribusi Kurator GWN Terverifikasi').trim(),
        dataOrigin: 'curator_submission',
        verificationStatus: 'verified',
        isSensitiveLocation: Boolean(body.isSensitiveLocation),
        isFeatured: Boolean(body.isFeatured),
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'create_species',
      targetTable: 'gwn_animal_species',
      targetUid: created.speciesUid,
      actorEmail: req.dbUser?.email || '',
      summary: `Menambah spesies ${created.localName} (${created.scientificName})`,
    });

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN create species error:', err);
    res.status(500).json({ error: 'Gagal menambahkan spesies baru.' });
  }
});

wildlifeNatureRouter.delete('/species/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'encyclopedia_editor'])) {
      return res.status(403).json({ error: 'Hanya Super Admin atau Editor Ensiklopedia yang dapat menghapus spesies.' });
    }
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(gwnAnimalSpecies)
      .where(eq(gwnAnimalSpecies.id, id))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Spesies tidak ditemukan.' });

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'delete_species',
      targetTable: 'gwn_animal_species',
      targetUid: deleted.speciesUid,
      actorEmail: req.dbUser?.email || '',
      summary: `Menghapus entri spesies ${deleted.localName}`,
    });

    res.json({ deletedId: id });
  } catch (err) {
    console.error('GWN delete species error:', err);
    res.status(500).json({ error: 'Gagal menghapus spesies.' });
  }
});

// 7. CONSERVATION FACILITIES & ZOO DIRECTORY CRUD
wildlifeNatureRouter.post('/facilities', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'zoo_manager'])) {
      return res.status(403).json({ error: 'Akses ditolak. Khusus Pengelola Kebun Binatang / Super Admin.' });
    }
    const body = req.body || {};
    if (!body.name || !body.country || !body.city) {
      return res.status(400).json({ error: 'Nama lembaga, negara, dan kota wajib diisi.' });
    }
    if (
      !isValidGwnSafeUrl(body.officialWebsite || '') ||
      !isValidGwnSafeUrl(body.videoUrl || '')
    ) {
      return res.status(400).json({ error: 'Format URL situs atau video tidak valid.' });
    }

    const facilityUid = slugifyGwnUid('GWN-ZOO', String(body.name));
    const [created] = await db
      .insert(gwnConservationFacilities)
      .values({
        facilityUid,
        name: String(body.name).trim(),
        category: String(body.category || 'zoo').trim(),
        country: String(body.country).trim(),
        city: String(body.city).trim(),
        address: String(body.address || '').trim(),
        latitude: Number(body.latitude) || 0,
        longitude: Number(body.longitude) || 0,
        operatingHours: String(body.operatingHours || 'Periksa jadwal resmi pengelola').trim(),
        ticketInfo: String(body.ticketInfo || 'Cek tarif resmi pengelola').trim(),
        galleryJson: Array.isArray(body.galleryJson) ? body.galleryJson.slice(0, 6) : [GWN_ZOO_IMG],
        videoUrl: String(body.videoUrl || '').trim(),
        featuredSpeciesJson: Array.isArray(body.featuredSpeciesJson) ? body.featuredSpeciesJson : [],
        facilitiesListJson: Array.isArray(body.facilitiesListJson) ? body.facilitiesListJson : [],
        visitorInfo: String(body.visitorInfo || '').trim(),
        visitRules: String(body.visitRules || 'Dilarang memberi makan satwa sembarangan').trim(),
        officialContact: String(body.officialContact || '').trim(),
        officialWebsite: String(body.officialWebsite || '').trim(),
        conservationProgram: String(body.conservationProgram || '').trim(),
        partnerStatus: String(body.partnerStatus || 'registered_partner').trim(),
        verificationStatus: 'verified',
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN create facility error:', err);
    res.status(500).json({ error: 'Gagal menambahkan fasilitas konservasi.' });
  }
});

wildlifeNatureRouter.delete('/facilities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'zoo_manager'])) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(gwnConservationFacilities)
      .where(eq(gwnConservationFacilities.id, id))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Fasilitas tidak ditemukan.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('GWN delete facility error:', err);
    res.status(500).json({ error: 'Gagal menghapus fasilitas.' });
  }
});

// 8. DIGITAL ANIMAL ID & QR PASSPORT (STRICT ZERO FAKE ANIMALS — VERIFIED PARTNERS ONLY)
wildlifeNatureRouter.get('/individuals/:uid', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    const uid = String(req.params.uid || '').trim();
    if (!uid) return res.status(400).json({ error: 'Animal UID wajib diisi.' });

    const rows = await db
      .select()
      .from(gwnAnimalIndividuals)
      .where(eq(gwnAnimalIndividuals.animalUid, uid))
      .limit(1);

    const individual = rows[0];
    if (!individual) {
      return res.status(404).json({
        error: 'ID Satwa Individual tidak ditemukan atau belum didaftarkan oleh lembaga konservasi mitra.',
      });
    }

    const canViewMedical = hasAnyGwnRole(myGwnRole, [
      'super_admin',
      'zoo_manager',
      'veterinarian',
      'researcher',
    ]);

    const [speciesRows, facilityRows, healthRows, qrDataUrl] = await Promise.all([
      db.select().from(gwnAnimalSpecies).where(eq(gwnAnimalSpecies.id, individual.speciesId)).limit(1),
      db
        .select()
        .from(gwnConservationFacilities)
        .where(eq(gwnConservationFacilities.id, individual.facilityId))
        .limit(1),
      canViewMedical
        ? db
            .select()
            .from(gwnAnimalHealthCareRecords)
            .where(eq(gwnAnimalHealthCareRecords.individualId, individual.id))
            .orderBy(desc(gwnAnimalHealthCareRecords.recordedDate))
        : Promise.resolve([]),
      QRCode.toDataURL(individual.qrPayload, {
        width: 280,
        margin: 2,
        color: { dark: '#0B3D2E', light: '#FFFFFF' },
      }),
    ]);

    const sanitized = sanitizePublicIndividual(individual, myGwnRole);
    res.json({
      individual: {
        ...sanitized,
        ...(canViewMedical ? { healthRecords: healthRows } : {}),
      },
      species: speciesRows[0] ? sanitizePublicSpecies(speciesRows[0], myGwnRole) : null,
      facility: facilityRows[0] || null,
      qrDataUrl,
      canViewMedical,
    });
  } catch (err) {
    console.error('GWN lookup individual error:', err);
    res.status(500).json({ error: 'Gagal memuat Digital Animal ID.' });
  }
});

wildlifeNatureRouter.post('/individuals', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureWildlifeNatureBootstrap();
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'zoo_manager', 'veterinarian'])) {
      return res.status(403).json({
        error: 'Akses ditolak. Hanya Lembaga Mitra / Pengelola Kebun Binatang / Dokter Hewan terverifikasi yang dapat menerbitkan Digital Animal ID.',
      });
    }

    const body = req.body || {};
    const speciesId = Number(body.speciesId);
    const facilityId = Number(body.facilityId);
    if (!Number.isFinite(speciesId) || !Number.isFinite(facilityId) || !body.givenName || !body.managingInstitution) {
      return res.status(400).json({
        error: 'Species ID, Facility ID, nama individu satwa, dan nama lembaga pengelola wajib diisi.',
      });
    }
    if (!isValidGwnSafeUrl(body.photoUrl || '') || !isValidGwnSafeUrl(body.developmentVideoUrl || '')) {
      return res.status(400).json({ error: 'Format URL foto/video tidak valid.' });
    }

    const [speciesExists, facilityExists] = await Promise.all([
      db.select().from(gwnAnimalSpecies).where(eq(gwnAnimalSpecies.id, speciesId)).limit(1),
      db.select().from(gwnConservationFacilities).where(eq(gwnConservationFacilities.id, facilityId)).limit(1),
    ]);

    if (!speciesExists[0] || !facilityExists[0]) {
      return res.status(404).json({ error: 'Spesies atau lembaga konservasi referensi tidak ditemukan.' });
    }

    const animalUid = slugifyGwnUid('GWN-ID', String(body.givenName));
    const appOrigin = (process.env.APP_URL || '').replace(/\/+$/, '');
    const qrPayload = `${appOrigin}/genvar-wildlife-nature?animal_id=${encodeURIComponent(animalUid)}`;

    const [created] = await db
      .insert(gwnAnimalIndividuals)
      .values({
        animalUid,
        speciesId,
        facilityId,
        qrPayload,
        photoUrl: String(body.photoUrl || speciesExists[0].photoUrl || GWN_ZOO_IMG).trim(),
        givenName: String(body.givenName).trim(),
        scientificName: speciesExists[0].scientificName,
        sex: ['male', 'female', 'unknown'].includes(String(body.sex)) ? String(body.sex) : 'unknown',
        birthOrAgeEstimate: String(body.birthOrAgeEstimate || '').trim(),
        birthPlace: String(body.birthPlace || '').trim(),
        originNote: String(body.originNote || '').trim(),
        careLocationPublic: String(body.careLocationPublic || facilityExists[0].name).trim(),
        conservationStatus: speciesExists[0].conservationStatus,
        managingInstitution: String(body.managingInstitution).trim(),
        lifeHistoryPublic: String(body.lifeHistoryPublic || '').trim(),
        developmentVideoUrl: String(body.developmentVideoUrl || '').trim(),
        keeperAccessNote: String(body.keeperAccessNote || 'Akses internal penjaga satwa & dokter hewan').trim(),
        isSensitiveLocation: body.isSensitiveLocation !== false,
        verificationStatus: 'verified_by_partner',
        verifiedByUserId: req.dbUser?.id || null,
      })
      .returning();

    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 280,
      margin: 2,
      color: { dark: '#0B3D2E', light: '#FFFFFF' },
    });

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'issue_digital_animal_id',
      targetTable: 'gwn_animal_individuals',
      targetUid: created.animalUid,
      actorEmail: req.dbUser?.email || '',
      summary: `Menerbitkan Digital Animal ID ${created.animalUid} untuk ${created.givenName} (${created.managingInstitution})`,
    });

    res.status(201).json({ item: created, qrDataUrl });
  } catch (err) {
    console.error('GWN create individual error:', err);
    res.status(500).json({ error: 'Gagal menerbitkan Digital Animal ID.' });
  }
});

wildlifeNatureRouter.post('/individuals/:id/records', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'veterinarian', 'zoo_manager'])) {
      return res.status(403).json({
        error: 'Akses ditolak. Rekam medis & perawatan satwa hanya dapat ditambahkan oleh Dokter Hewan atau Pengelola Kebun Binatang.',
      });
    }

    const individualId = Number(req.params.id);
    if (!Number.isFinite(individualId) || individualId <= 0) {
      return res.status(400).json({ error: 'ID individu satwa tidak valid.' });
    }
    const existing = await db
      .select()
      .from(gwnAnimalIndividuals)
      .where(eq(gwnAnimalIndividuals.id, individualId))
      .limit(1);
    if (!existing[0]) return res.status(404).json({ error: 'Individu satwa tidak ditemukan.' });

    const body = req.body || {};
    if (!body.summary || !body.recordedDate) {
      return res.status(400).json({ error: 'Tanggal pencatatan dan ringkasan pemeriksaan wajib diisi.' });
    }

    const [created] = await db
      .insert(gwnAnimalHealthCareRecords)
      .values({
        individualId,
        recordType: String(body.recordType || 'vet_exam').trim(),
        recordedDate: String(body.recordedDate).trim(),
        summary: String(body.summary).trim(),
        medicalNotes: String(body.medicalNotes || '').trim(),
        dietPlan: String(body.dietPlan || '').trim(),
        weightKg: Number(body.weightKg) || 0,
        heightCm: Number(body.heightCm) || 0,
        vaccinationName: String(body.vaccinationName || '').trim(),
        recordedByRole: myGwnRole,
        recordedByUserId: req.dbUser?.id || null,
      })
      .returning();

    await db
      .update(gwnAnimalIndividuals)
      .set({ updatedAt: new Date() })
      .where(eq(gwnAnimalIndividuals.id, individualId));

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN create health record error:', err);
    res.status(500).json({ error: 'Gagal menyimpan rekam medis/perawatan satwa.' });
  }
});

// 9. NATURE DESTINATIONS CRUD (TOURISM MANAGER / ENCYCLOPEDIA EDITOR / SUPER ADMIN)
wildlifeNatureRouter.post('/destinations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'tourism_manager', 'encyclopedia_editor'])) {
      return res.status(403).json({
        error: 'Akses ditolak. Membutuhkan role Pengelola Wisata Alam, Editor, atau Super Admin.',
      });
    }
    const body = req.body || {};
    if (!body.name || !body.country || !body.regionLocation) {
      return res.status(400).json({ error: 'Nama destinasi, negara, dan wilayah wajib diisi.' });
    }
    if (!isValidGwnSafeUrl(body.photoUrl || '') || !isValidGwnSafeUrl(body.partnerReservationUrl || '')) {
      return res.status(400).json({ error: 'Format URL tidak valid.' });
    }

    const destUid = slugifyGwnUid('GWN-NAT', String(body.name));
    const [created] = await db
      .insert(gwnNatureDestinations)
      .values({
        destUid,
        name: String(body.name).trim(),
        category: String(body.category || 'mountain').trim(),
        subcategory: String(body.subcategory || '').trim(),
        country: String(body.country).trim(),
        regionLocation: String(body.regionLocation).trim(),
        latitude: Number(body.latitude) || 0,
        longitude: Number(body.longitude) || 0,
        elevationMeters: Number(body.elevationMeters) || 0,
        heightMeters: Number(body.heightMeters) || 0,
        lengthKm: Number(body.lengthKm) || 0,
        hikingRoutesJson: Array.isArray(body.hikingRoutesJson) ? body.hikingRoutesJson : [],
        difficultyLevel: String(body.difficultyLevel || '').trim(),
        durationInfo: String(body.durationInfo || '').trim(),
        weatherNotes: String(body.weatherNotes || '').trim(),
        trailCondition: String(body.trailCondition || '').trim(),
        safetyInfo: String(body.safetyInfo || '').trim(),
        accessInfo: String(body.accessInfo || '').trim(),
        ticketInfo: String(body.ticketInfo || 'Cek tarif resmi otoritas pengelola').trim(),
        operatingHours: String(body.operatingHours || '').trim(),
        facilitiesJson: Array.isArray(body.facilitiesJson) ? body.facilitiesJson : [],
        photoUrl: String(body.photoUrl || GWN_MOUNTAIN_IMG).trim(),
        videoUrl: String(body.videoUrl || '').trim(),
        scientificSource: String(body.scientificSource || 'Kontribusi Pengelola Destinasi Terverifikasi').trim(),
        partnerReservationUrl: String(body.partnerReservationUrl || '').trim(),
        isSensitiveHabitat: Boolean(body.isSensitiveHabitat),
        verificationStatus: 'verified',
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN create destination error:', err);
    res.status(500).json({ error: 'Gagal menambahkan destinasi alam.' });
  }
});

wildlifeNatureRouter.delete('/destinations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'tourism_manager'])) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(gwnNatureDestinations)
      .where(eq(gwnNatureDestinations.id, id))
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Destinasi tidak ditemukan.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('GWN delete destination error:', err);
    res.status(500).json({ error: 'Gagal menghapus destinasi.' });
  }
});

// 10. DOCUMENTARIES CRUD
wildlifeNatureRouter.post('/documentaries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (!hasAnyGwnRole(myGwnRole, ['super_admin', 'encyclopedia_editor'])) {
      return res.status(403).json({ error: 'Akses ditolak.' });
    }
    const body = req.body || {};
    if (!body.title || !body.summary) {
      return res.status(400).json({ error: 'Judul dan ringkasan dokumenter wajib diisi.' });
    }
    if (!isValidGwnSafeUrl(body.mediaUrl || '') || !isValidGwnSafeUrl(body.thumbnailUrl || '')) {
      return res.status(400).json({ error: 'Format URL media/thumbnail tidak valid.' });
    }

    const docUid = slugifyGwnUid('GWN-DOC', String(body.title));
    const [created] = await db
      .insert(gwnDocumentariesAndMedia)
      .values({
        docUid,
        title: String(body.title).trim(),
        category: String(body.category || 'wildlife').trim(),
        summary: String(body.summary).trim(),
        mediaType: body.mediaUrl ? 'video' : 'visual_archive',
        mediaUrl: String(body.mediaUrl || '').trim(),
        thumbnailUrl: String(body.thumbnailUrl || GWN_HERO_IMG).trim(),
        subtitleLangsJson: Array.isArray(body.subtitleLangsJson) ? body.subtitleLangsJson : ['id', 'en'],
        qualityLabel: String(body.qualityLabel || 'HD 1080p').trim(),
        licenseInfo: String(body.licenseInfo || 'Konten Resmi / Berlisensi Mitra').trim(),
        sourceAttribution: String(body.sourceAttribution || 'PT GENVAR WORLD Documentary Archive').trim(),
        durationLabel: String(body.durationLabel || '10:00').trim(),
        verificationStatus: 'verified',
        createdByUserId: req.dbUser?.id || null,
      })
      .returning();

    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN create documentary error:', err);
    res.status(500).json({ error: 'Gagal menambahkan dokumenter.' });
  }
});

// 11. USER FAVORITES & NATURE TRIP PLANS (USER-SCOPED)
wildlifeNatureRouter.post('/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    if (!body.itemUid || !body.itemTitle) {
      return res.status(400).json({ error: 'Item UID dan judul wajib diisi.' });
    }
    const [created] = await db
      .insert(gwnUserFavoritesAndPlans)
      .values({
        userId: req.dbUser.id,
        itemKind: String(body.itemKind || 'species').trim(),
        itemUid: String(body.itemUid).trim(),
        itemTitle: String(body.itemTitle).trim(),
        notes: String(body.notes || '').trim(),
        plannedDate: String(body.plannedDate || '').trim(),
        rating: Math.min(5, Math.max(0, Number(body.rating) || 0)),
      })
      .returning();
    res.status(201).json({ item: created });
  } catch (err) {
    console.error('GWN save favorite error:', err);
    res.status(500).json({ error: 'Gagal menyimpan favorit / rencana alam.' });
  }
});

wildlifeNatureRouter.delete('/favorites/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    const [deleted] = await db
      .delete(gwnUserFavoritesAndPlans)
      .where(
        and(
          eq(gwnUserFavoritesAndPlans.id, id),
          eq(gwnUserFavoritesAndPlans.userId, req.dbUser.id)
        )
      )
      .returning();
    if (!deleted) return res.status(404).json({ error: 'Item favorit tidak ditemukan.' });
    res.json({ deletedId: id });
  } catch (err) {
    console.error('GWN delete favorite error:', err);
    res.status(500).json({ error: 'Gagal menghapus favorit.' });
  }
});

// 12. RBAC ROLE ASSIGNMENT & BACKUP EXPORT (SUPER ADMIN ONLY)
wildlifeNatureRouter.post('/roles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (myGwnRole !== 'super_admin') {
      return res.status(403).json({ error: 'Hanya Super Admin yang berhak menetapkan role pengelola GWN.' });
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const gwnRole = req.body?.gwnRole as GwnRoleType;
    const institutionName =
      typeof req.body?.institutionName === 'string' ? req.body.institutionName.trim() : '';

    if (!email || !email.includes('@') || !ALLOWED_GWN_ROLES.includes(gwnRole)) {
      return res.status(400).json({ error: 'Email valid dan salah satu dari 7 role GWN wajib dipilih.' });
    }

    const [saved] = await db
      .insert(gwnRoleAssignments)
      .values({
        email,
        gwnRole,
        institutionName,
        assignedByEmail: req.dbUser?.email || '',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: gwnRoleAssignments.email,
        set: {
          gwnRole,
          institutionName,
          assignedByEmail: req.dbUser?.email || '',
          updatedAt: new Date(),
        },
      })
      .returning();

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'assign_gwn_role',
      targetTable: 'gwn_role_assignments',
      targetUid: email,
      actorEmail: req.dbUser?.email || '',
      summary: `Menetapkan role ${gwnRole} untuk ${email} (${institutionName || '-'})`,
    });

    res.json({ item: saved });
  } catch (err) {
    console.error('GWN role assign error:', err);
    res.status(500).json({ error: 'Gagal memperbarui role GWN.' });
  }
});

wildlifeNatureRouter.get('/backup', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myGwnRole = await resolveUserGwnRole(req.dbUser);
    if (myGwnRole !== 'super_admin') {
      return res.status(403).json({ error: 'Ekspor cadangan database GWN khusus Super Admin.' });
    }

    const [periods, species, facilities, individuals, destinations, documentaries, refs] =
      await Promise.all([
        db.select().from(gwnGeologicalPeriods),
        db.select().from(gwnAnimalSpecies),
        db.select().from(gwnConservationFacilities),
        db.select().from(gwnAnimalIndividuals),
        db.select().from(gwnNatureDestinations),
        db.select().from(gwnDocumentariesAndMedia),
        db.select().from(gwnScientificReferences),
      ]);

    await db.insert(gwnAuditAndBackups).values({
      actionType: 'export_json_backup',
      targetTable: 'all_gwn_tables',
      targetUid: 'GWN-SNAPSHOT',
      actorEmail: req.dbUser?.email || '',
      summary: `Backup ekspor JSON (${species.length} spesies, ${facilities.length} fasilitas, ${destinations.length} destinasi)`,
    });

    res.json({
      exportedAt: new Date().toISOString(),
      module: 'GENVAR WILDLIFE & NATURE WORLD (GWN)',
      counts: {
        periods: periods.length,
        species: species.length,
        facilities: facilities.length,
        individuals: individuals.length,
        destinations: destinations.length,
        documentaries: documentaries.length,
        scientificReferences: refs.length,
      },
      data: {
        periods,
        species,
        facilities,
        individuals,
        destinations,
        documentaries,
        scientificReferences: refs,
      },
    });
  } catch (err) {
    console.error('GWN backup export error:', err);
    res.status(500).json({ error: 'Gagal membuat ekspor cadangan data.' });
  }
});

// 13. GENVAR AI WILDLIFE ASSISTANT (SERVER-SIDE GEMINI ONLY)
wildlifeNatureRouter.post('/ai/ask', createGwnLimiter(12, 60_000), async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan GEMINI_API_KEY untuk mengaktifkan GENVAR AI Wildlife Assistant.',
      });
    }

    const { prompt, mode, language, imageDataUrl } = req.body || {};
    const validModes = [
      'ask',
      'compare',
      'quiz',
      'identify_photo',
      'kids',
      'student',
      'researcher',
      'hiking_safety',
      'earth_history',
    ];
    const safeMode = validModes.includes(String(mode)) ? String(mode) : 'ask';
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';

    if (!cleanPrompt && !imageDataUrl) {
      return res.status(400).json({ error: 'Pertanyaan atau gambar satwa/alam wajib diberikan.' });
    }
    if (cleanPrompt.length > 2500) {
      return res.status(400).json({ error: 'Pertanyaan terlalu panjang (maksimal 2.500 karakter).' });
    }

    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
    if (typeof imageDataUrl === 'string' && imageDataUrl.trim()) {
      const match = imageDataUrl
        .trim()
        .match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) {
        return res.status(400).json({
          error: 'Format gambar harus PNG, JPEG, atau WEBP base64 yang valid.',
        });
      }
      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const rawBase64 = match[2].replace(/\s+/g, '');
      const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);
      if (estimatedBytes > 4 * 1024 * 1024) {
        return res.status(400).json({ error: 'Ukuran gambar maksimal 4 MB.' });
      }
      parts.push({
        inlineData: {
          data: rawBase64,
          mimeType,
        },
      });
    }

    const langInstruction =
      language === 'en'
        ? 'Respond clearly in English.'
        : 'Jawablah secara terstruktur dan akurat dalam Bahasa Indonesia.';

    const modeDirectives: Record<string, string> = {
      ask: 'Bertindak sebagai ahli zoologi & peneliti alam GENVAR WILDLIFE & NATURE WORLD.',
      compare: 'Bandingkan dua spesies satwa atau dua ekosistem secara objektif (taksonomi, ukuran, habitat, diet, status IUCN, dan evolusi).',
      quiz: 'Buat 3 soal kuis edukasi satwa & alam Bumi beserta pilihan A-D dan kunci jawaban serta penjelasan ilmiah singkat.',
      identify_photo: 'Identifikasi kemungkinan spesies, famili, atau bentang alam dari gambar yang diunggah. Nyatakan tingkat keyakinan secara jujur dan sebutkan ciri diagnostiknya. Jangan mengarang kepastian apabila foto buram.',
      kids: 'Gunakan mode edukasi ramah anak-anak yang menyenangkan, aman, mudah dipahami, namun tetap faktual.',
      student: 'Gunakan mode pelajar/mahasiswa lengkap dengan klasifikasi ilmiah, adaptasi morfologi, dan ekologi.',
      researcher: 'Gunakan mode peneliti tingkat lanjut dengan nomenklatur taksonomi resmi, status IUCN, catatan filogeni, dan metodologi konservasi.',
      hiking_safety: 'Berikan panduan keselamatan pendakian gunung, air terjun, sungai, atau wisata alam secara bertanggung jawab, termasuk perlengkapan wajib, pencegahan hipotermia, dan etika Leave No Trace.',
      earth_history: 'Jelaskan sejarah kehidupan Bumi & era geologi (Prakambrium, Paleozoikum, Mesozoikum/Dinosaurus, Kenozoikum/Mamalia Purba, hingga Holosen) dengan memisahkan fakta fosil dari rekonstruksi ilmiah.',
    };

    const systemPrompt = `${modeDirectives[safeMode]} ${langInstruction}
ATURAN INTEGRITAS ILMIAH KETAT:
- Jangan mengarang nama ilmiah, fosil, atau angka populasi liar yang tidak pasti.
- Jika membahas spesies punah/fosil, tandai dengan jelas mana fakta lapisan fosil dan mana rekonstruksi ilmiah.
- Jika tidak tahu atau data bergantung pada pembaruan lokal (seperti harga tiket masuk atau cuaca hari ini), nyatakan dengan jujur agar pengguna mengecek pengelola resmi atau BMKG/prakiraan setempat.`;

    parts.push({
      text: `${systemPrompt}\n\nPermintaan Pengguna:\n${cleanPrompt || 'Tolong analisis dan identifikasi gambar alam/satwa ini.'}`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: parts,
    });

    res.json({
      answer: response.text || 'Tidak ada respons teks dari model.',
      mode: safeMode,
      modelLabel: 'GENVAR AI Nature (Server-Side Gemini)',
      disclaimer:
        'Jawaban dihasilkan oleh AI untuk edukasi & eksplorasi. Untuk keputusan medis veteriner, perizinan pendakian, atau klasifikasi resmi, rujuk lembaga ilmiah dan pengelola resmi.',
    });
  } catch (err) {
    console.error('GWN AI error:', err);
    res.status(500).json({ error: 'Gagal memproses permintaan GENVAR AI Wildlife Assistant.' });
  }
});
