import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  megaModuleConfigs,
  ptgwHorrorEntries,
  ptgwMasjidDirectory,
  ptgwOrgUnits,
  ptgwPartnershipsAndDocs,
  ptgwRoadmapAndProjects,
  ptgwStrategySettings,
} from '../db/schema.ts';

let uecBootstrapPromise: Promise<void> | null = null;

export const PTGW_HQ_BANNER =
  '/src/assets/images/pt_genvar_strategy_hq_banner_1795788602107.jpg';
export const PTGW_LEGACY_BANNER =
  '/src/assets/images/pt_genvar_legacy_parents_1795788603196.jpg';
export const PTGW_HORROR_BANNER =
  '/src/assets/images/genvar_horror_hero_1795788602531.jpg';
export const PTGW_MASJID_BANNER =
  '/src/assets/images/genvar_masjid_kabah_hero_1795788604105.jpg';

export function isValidSafeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyClean(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'item'}-${Date.now().toString(36).slice(-5)}`;
}

async function runUltimateMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.ptgw_strategy_settings') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // Continue to execute DDL
  }

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261127_024_ultimate_ecosystem_command.sql'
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
      console.warn('Ultimate ecosystem admin migration notice:', err instanceof Error ? err.message : err);
    } finally {
      await adminPool.end().catch(() => {});
    }
  }

  await pool.query(ddl);
}

async function seedUltimateEcosystem(): Promise<void> {
  const existingSettings = await db
    .select()
    .from(ptgwStrategySettings)
    .where(eq(ptgwStrategySettings.moduleKey, 'genvar_strategi_struktur'))
    .limit(1);

  if (existingSettings.length === 0) {
    await db
      .insert(ptgwStrategySettings)
      .values({
        moduleKey: 'genvar_strategi_struktur',
        companyName: 'PT GENVAR WORLD',
        mainControlTitle: 'STRATEGI STRUKTUR PT GENVAR WORLD',
        tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
        successMotto: 'KUNCI SUKSES UNTUK SEMUA',
        vision:
          'Membangun satu ekosistem digital global terpadu yang menaungi teknologi, media, bisnis, pendidikan, keluarga, spiritualitas, dan kemanusiaan.',
        mission:
          'Menghadirkan setiap unit bisnis dan modul publik secara nyata, transparan, terukur, bebas klaim palsu, dan bermanfaat lintas generasi.',
        hqBannerUrl: PTGW_HQ_BANNER,
        legacyBannerUrl: PTGW_LEGACY_BANNER,
        horrorBannerUrl: PTGW_HORROR_BANNER,
        masjidBannerUrl: PTGW_MASJID_BANNER,
      })
      .onConflictDoNothing();
  }

  const existingUnits = await db.select().from(ptgwOrgUnits).limit(1);
  if (existingUnits.length === 0) {
    const units = [
      // Level 1: Holding
      {
        slug: 'pt-genvar-world',
        tierLevel: 1,
        unitType: 'holding',
        code: 'L1-HQ',
        title: 'PT GENVAR WORLD (INDONESIA & INTERNATIONAL HOLDING)',
        holderName: '', // Never invent fake names — Owner/Admin fills officially
        parentSlug: '',
        linkedModuleId: 'genvar_strategi_struktur',
        description:
          'Induk ekosistem digital global PT GENVAR WORLD dengan pusat komando STRATEGI STRUKTUR PT GENVAR WORLD.',
        operationalNotes: 'Mengawasi tata kelola, keamanan RBAC, arsitektur sistem, dan integrasi seluruh 92 modul ekosistem.',
        targetSummary: 'Integrasi permanen 100% modul & kesiapan ekspansi global bertahap.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 1,
      },
      // Level 2: Leadership Slots (Strict Zero Fake Names!)
      {
        slug: 'role-founder-owner',
        tierLevel: 2,
        unitType: 'leadership',
        code: 'L2-OWN',
        title: 'Founder / Owner PT GENVAR WORLD',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_master_control',
        description: 'Pemegang mandat visi utama ekosistem & otoritas tertinggi RBAC Owner.',
        operationalNotes: 'Nama pemegang jabatan diisi resmi oleh Administrator / Pemilik akun.',
        targetSummary: 'Arah strategis & persetujuan ekspansi global.',
        budgetIdr: 0,
        status: 'vacant_until_admin_set',
        sortOrder: 2,
      },
      {
        slug: 'role-direktur-utama',
        tierLevel: 2,
        unitType: 'leadership',
        code: 'L2-CEO',
        title: 'Direktur Utama (Chief Executive Officer)',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_strategi_struktur',
        description: 'Eksekusi strategi lintas divisi, kemitraan internasional & tata kelola perusahaan.',
        operationalNotes: 'Kosong hingga ditetapkan secara resmi melalui Admin Control Center.',
        targetSummary: 'Koordinasi 10 departemen & 18 unit bisnis.',
        budgetIdr: 0,
        status: 'vacant_until_admin_set',
        sortOrder: 3,
      },
      {
        slug: 'role-dewan-direksi',
        tierLevel: 2,
        unitType: 'leadership',
        code: 'L2-BOD',
        title: 'Dewan Direksi & Komite Eksekutif',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_governance',
        description: 'Pengawasan kepatuhan, legalitas AHU/OJK/PSE, serta persetujuan anggaran riil.',
        operationalNotes: 'Tidak ada nama fiktif — data anggota dewan diinput Admin.',
        targetSummary: 'Audit kepatuhan & keberlanjutan operasional.',
        budgetIdr: 0,
        status: 'vacant_until_admin_set',
        sortOrder: 4,
      },
      {
        slug: 'role-manajemen-eksekutif',
        tierLevel: 2,
        unitType: 'leadership',
        code: 'L2-EXEC',
        title: 'Manajemen Eksekutif Operasional',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'global_control_center',
        description: 'Pengendalian operasional harian, SLA layanan, dan pengembangan SDM.',
        operationalNotes: 'Siap diisi nama pejabat resmi via Administrator Control Center.',
        targetSummary: 'Kualitas layanan lintas seluruh unit.',
        budgetIdr: 0,
        status: 'vacant_until_admin_set',
        sortOrder: 5,
      },
      // Level 3: 10 Core Departments
      {
        slug: 'dept-technology',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-01',
        title: '1. Technology Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_tech',
        description: 'Infrastruktur cloud, arsitektur full-stack TypeScript, API, database PostgreSQL & 3D WebGL.',
        operationalNotes: 'Menjaga reliabilitas endpoint dan performa aplikasi.',
        targetSummary: 'Uptime server & integrasi API nyata.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 10,
      },
      {
        slug: 'dept-ai-data',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-02',
        title: '2. AI & Data Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_ai',
        description: 'GENVAR AI Global, pemrosesan Gemini API server-side, analitik data nyata & riset AI.',
        operationalNotes: 'Memisahkan fakta, asumsi, dan prediksi AI secara transparan.',
        targetSummary: 'Asisten AI multibahasa & analitik visual akurat.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 11,
      },
      {
        slug: 'dept-media-broadcast',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-03',
        title: '3. Media & Broadcast Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'television',
        description: 'GJTV Televisi HD, Berita Redaksi, Sports Network, Cinema & Live Event.',
        operationalNotes: 'Hanya menampilkan sumber siaran resmi/berlisensi atau kanal terverifikasi.',
        targetSummary: 'Penyiaran multimedia modern & jurnalisme terverifikasi.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 12,
      },
      {
        slug: 'dept-creative-design',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-04',
        title: '4. Creative & Design Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'design_center',
        description: 'GJ STUDIO, Master Design Studio, Animasi 2D/3D, Foto & Produksi Visual.',
        operationalNotes: 'Identitas visual korporasi dan aset kreatif lintas modul.',
        targetSummary: 'Standar estetika internasional di 92 modul.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 13,
      },
      {
        slug: 'dept-business-finance',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-05',
        title: '5. Business & Finance Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_finance_world',
        description: 'GENVAR FINANCE WORLD (GFW), pencatatan buku besar riil pengguna, FX ECB & tata kelola usaha.',
        operationalNotes: 'Strict Zero-Fake Data: tidak ada angka saldo atau profit perusahaan buatan.',
        targetSummary: 'Pencatatan keuangan transparan & edukasi finansial global.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 14,
      },
      {
        slug: 'dept-marketing-growth',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-06',
        title: '6. Marketing & Global Growth Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'social_media',
        description: 'Pertumbuhan komunitas, kanal sosial media, program kreator & ekspansi lintas negara.',
        operationalNotes: 'Mengelola kampanye terukur dan dokumentasi rilis.',
        targetSummary: 'Ekspansi adopsi pengguna Indonesia & global.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 15,
      },
      {
        slug: 'dept-partnership-intl',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-07',
        title: '7. Partnership & International Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_partner_center',
        description: 'Hubungan B2B, supplier, klien, kontrak kerja sama & portal proposal investor terbuka.',
        operationalNotes: 'Hanya menampilkan mitra/proposal nyata yang masuk ke sistem.',
        targetSummary: 'Jaringan mitra strategis domestik & mancanegara.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 16,
      },
      {
        slug: 'dept-security-legal',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-08',
        title: '8. Security & Legal Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_trust_center',
        description: 'RBAC, privasi data keluarga, keamanan akun (Recovery), anti-phishing & audit sistem.',
        operationalNotes: 'Melindungi setiap ruang privat dengan isolasi userId & kontrol akses server-side.',
        targetSummary: 'Zero data leak & kepatuhan privasi kamera/lokasi.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 17,
      },
      {
        slug: 'dept-hr-education',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-09',
        title: '9. Human Resource & Education Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_education',
        description: 'GENVAR EDUCATION, GENLOKER, GENVAR LIFE & pemberdayaan talenta manusia.',
        operationalNotes: 'Mendukung pembelajaran sepanjang hayat dari usia dini hingga lanjut usia.',
        targetSummary: 'Kurikulum terbuka & literasi digital merata.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 18,
      },
      {
        slug: 'dept-operations-support',
        tierLevel: 3,
        unitType: 'department',
        code: 'DEP-10',
        title: '10. Operations & Support Department',
        holderName: '',
        parentSlug: 'pt-genvar-world',
        linkedModuleId: 'genvar_recovery',
        description: 'Dukungan pengguna, pemulihan akun resmi, GOVA mobilitas & operasional layanan publik.',
        operationalNotes: 'Layanan bantuan terstruktur dan log aktivitas teraudit.',
        targetSummary: 'Respon dukungan cepat & terverifikasi.',
        budgetIdr: 0,
        status: 'active',
        sortOrder: 19,
      },
      // Level 4: 18 Real Existing Business Divisions
      { slug: 'div-gjtv-hd', tierLevel: 4, unitType: 'division', code: 'DIV-01', title: 'GJTV TELEVISIÓN HD', holderName: '', parentSlug: 'dept-media-broadcast', linkedModuleId: 'television', description: 'Pusat penyiaran televisi digital, berita & siaran langsung.', operationalNotes: 'Terintegrasi dengan News, Sports & Movie.', targetSummary: 'Penyiaran HD resmi.', budgetIdr: 0, status: 'active', sortOrder: 21 },
      { slug: 'div-gj-studio', tierLevel: 4, unitType: 'division', code: 'DIV-02', title: 'GJ STUDIO', holderName: '', parentSlug: 'dept-creative-design', linkedModuleId: 'design_center', description: 'Studio desain, cetak 300 DPI, AI designer & branding.', operationalNotes: 'Mendukung ekspor lokal dan proyek desain.', targetSummary: 'Produksi kreatif pro.', budgetIdr: 0, status: 'active', sortOrder: 22 },
      { slug: 'div-var-alam', tierLevel: 4, unitType: 'division', code: 'DIV-03', title: 'VAR ALAM NUSANTARA', holderName: '', parentSlug: 'dept-operations-support', linkedModuleId: 'var_alam_nusantara', description: 'Pertanian modern, agritech IoT, pasar tani & dokumenter alam.', operationalNotes: 'Mendukung ketahanan pangan & petani Nusantara.', targetSummary: 'Digitalisasi agribisnis.', budgetIdr: 0, status: 'active', sortOrder: 23 },
      { slug: 'div-genvar-ai', tierLevel: 4, unitType: 'division', code: 'DIV-04', title: 'GENVAR AI', holderName: '', parentSlug: 'dept-ai-data', linkedModuleId: 'genvar_ai', description: 'Kecerdasan buatan multibahasa 24/7 via Gemini API server.', operationalNotes: 'Terhubung ke strategi korporasi & visual lab.', targetSummary: 'AI cerdas & jujur.', budgetIdr: 0, status: 'active', sortOrder: 24 },
      { slug: 'div-genvar-app-world', tierLevel: 4, unitType: 'division', code: 'DIV-05', title: 'GENVAR APP WORLD', holderName: '', parentSlug: 'dept-technology', linkedModuleId: 'genvar_app_world', description: 'Pusat direktori aplikasi resmi multi-platform global.', operationalNotes: 'Tautan unduh hanya dari sumber resmi.', targetSummary: 'Katalog aplikasi tepercaya.', budgetIdr: 0, status: 'active', sortOrder: 25 },
      { slug: 'div-genvar-url-world', tierLevel: 4, unitType: 'division', code: 'DIV-06', title: 'GENVAR URL WORLD', holderName: '', parentSlug: 'dept-technology', linkedModuleId: 'genvar_url_world', description: 'Pusat browser, direktori tautan pintar & internet global.', operationalNotes: 'Akses 17 kategori tautan terverifikasi.', targetSummary: 'Navigasi internet aman.', budgetIdr: 0, status: 'active', sortOrder: 26 },
      { slug: 'div-genvar-game-world', tierLevel: 4, unitType: 'division', code: 'DIV-07', title: 'GENVAR GAME WORLD', holderName: '', parentSlug: 'dept-media-broadcast', linkedModuleId: 'genvar_gaming', description: 'Playable browser games, arcade & ruang multiplayer.', operationalNotes: 'Mendukung WebSocket & turnamen komunitas.', targetSummary: 'Hiburan interaktif lintas perangkat.', budgetIdr: 0, status: 'active', sortOrder: 27 },
      { slug: 'div-genvar-connect', tierLevel: 4, unitType: 'division', code: 'DIV-08', title: 'GENVAR CONNECT', holderName: '', parentSlug: 'dept-operations-support', linkedModuleId: 'genvar_connect', description: 'Layanan konektivitas nomor virtual & verifikasi internasional.', operationalNotes: 'Integrasi webhook & saldo layanan.', targetSummary: 'Konektivitas global stabil.', budgetIdr: 0, status: 'active', sortOrder: 28 },
      { slug: 'div-genvar-recovery', tierLevel: 4, unitType: 'division', code: 'DIV-09', title: 'GENVAR RECOVERY', holderName: '', parentSlug: 'dept-security-legal', linkedModuleId: 'genvar_recovery', description: 'Pusat panduan & pendampingan pemulihan akun digital resmi.', operationalNotes: 'Mengikuti prosedur penyedia resmi.', targetSummary: 'Keamanan & pemulihan akun.', budgetIdr: 0, status: 'active', sortOrder: 29 },
      { slug: 'div-gova', tierLevel: 4, unitType: 'division', code: 'DIV-10', title: 'GOVA SUPERAPP', holderName: '', parentSlug: 'dept-operations-support', linkedModuleId: 'gova', description: 'Mobilitas, transportasi, pesan antar makanan, paket & peta Google.', operationalNotes: 'Terintegrasi Google Maps Platform.', targetSummary: 'Mobilitas & UMKM terpadu.', budgetIdr: 0, status: 'active', sortOrder: 30 },
      { slug: 'div-gjtv-sports', tierLevel: 4, unitType: 'division', code: 'DIV-11', title: 'GJTV SPORTS NETWORK', holderName: '', parentSlug: 'dept-media-broadcast', linkedModuleId: 'gjtv_sports', description: 'Penyiaran olahraga, Football Center & Live Match Center.', operationalNotes: 'Menyajikan data skor & jadwal transparan.', targetSummary: 'Pusat olahraga global.', budgetIdr: 0, status: 'active', sortOrder: 31 },
      { slug: 'div-genvar-music', tierLevel: 4, unitType: 'division', code: 'DIV-12', title: 'GENVAR MUSIC WORLD', holderName: '', parentSlug: 'dept-media-broadcast', linkedModuleId: 'genvar_music', description: 'Platform musik, karaoke, DJ & studio suara kreator.', operationalNotes: 'Mendukung musik lokal hingga mancanegara.', targetSummary: 'Panggung musik global.', budgetIdr: 0, status: 'active', sortOrder: 32 },
      { slug: 'div-genvar-beauty', tierLevel: 4, unitType: 'division', code: 'DIV-13', title: 'GENVAR BEAUTY', holderName: '', parentSlug: 'dept-marketing-growth', linkedModuleId: 'genvar_beauty', description: 'Produk kecantikan, layanan salon & studio desain kecantikan.', operationalNotes: 'Katalog produk & pemesanan terhubung database.', targetSummary: 'Layanan kecantikan modern.', budgetIdr: 0, status: 'active', sortOrder: 33 },
      { slug: 'div-genvar-wedding', tierLevel: 4, unitType: 'division', code: 'DIV-14', title: 'GENVAR WEDDING', holderName: '', parentSlug: 'dept-marketing-growth', linkedModuleId: 'genvar_wedding', description: 'Undangan digital 3D, manajemen tamu RSVP & vendor acara.', operationalNotes: 'Mendukung tautan undangan publik per pasangan.', targetSummary: 'Ekosistem pernikahan digital.', budgetIdr: 0, status: 'active', sortOrder: 34 },
      { slug: 'div-genvar-finance-world', tierLevel: 4, unitType: 'division', code: 'DIV-15', title: 'GENVAR FINANCE WORLD', holderName: '', parentSlug: 'dept-business-finance', linkedModuleId: 'genvar_finance_world', description: 'Ekosistem keuangan dunia, kurs FX real ECB, perbankan & edukasi.', operationalNotes: 'Tanpa transaksi fiktif.', targetSummary: 'Literasi & alat keuangan dunia.', budgetIdr: 0, status: 'active', sortOrder: 35 },
      { slug: 'div-genvar-masjid', tierLevel: 4, unitType: 'division', code: 'DIV-16', title: 'GENVAR MASJID & KA\'BAH', holderName: '', parentSlug: 'dept-hr-education', linkedModuleId: 'genvar_masjid', description: 'Direktori masjid dunia, 3D Ka\'bah, waktu sholat riil & panduan haji.', operationalNotes: 'Terhubung dengan AlAdhan Prayer API & Genvar Muslim.', targetSummary: 'Edukasi & arsitektur Islam.', budgetIdr: 0, status: 'active', sortOrder: 36 },
      { slug: 'div-genvar-life', tierLevel: 4, unitType: 'division', code: 'DIV-17', title: 'GENVAR LIFE (BAYI–TUA)', holderName: '', parentSlug: 'dept-hr-education', linkedModuleId: 'genvar_life', description: '8 tahap kehidupan keluarga, album privat & kesejahteraan lansia.', operationalNotes: 'Privasi ketat per pengguna.', targetSummary: 'Pendamping keluarga sepanjang hayat.', budgetIdr: 0, status: 'active', sortOrder: 37 },
      { slug: 'div-genvar-horror', tierLevel: 4, unitType: 'division', code: 'DIV-18', title: 'GENVAR HORROR', holderName: '', parentSlug: 'dept-media-broadcast', linkedModuleId: 'genvar_horror', description: 'Dunia misteri, senter 3D, kamera filter berizin & lab visual AI.', operationalNotes: 'Hiburan & eksplorasi aman.', targetSummary: 'Hiburan misteri interaktif.', budgetIdr: 0, status: 'active', sortOrder: 38 },
    ];
    await db.insert(ptgwOrgUnits).values(units).onConflictDoNothing();
  }

  const existingRoadmap = await db.select().from(ptgwRoadmapAndProjects).limit(1);
  if (existingRoadmap.length === 0) {
    await db
      .insert(ptgwRoadmapAndProjects)
      .values([
        {
          slug: 'roadmap-01-foundation',
          recordKind: 'roadmap_stage',
          planningHorizon: 'strategic',
          phaseNumber: '01',
          title: '01 · FOUNDATION',
          subtitle: 'Fondasi Sistem, Database PostgreSQL, Autentikasi & RBAC',
          ownerUnit: 'Technology & Security Department',
          targetKpi: 'Integritas database, keamanan RBAC Owner/Admin & arsitektur permanen tanpa menghapus modul lama.',
          targetDate: 'Tahap 1 (Aktif)',
          progressPct: 100,
          budgetIdr: 0,
          status: 'completed',
          pinColor: '#1D4ED8',
          notes: 'Seluruh fondasi auth, audit log, dan 80+ modul telah berjalan di PT GENVAR WORLD.',
        },
        {
          slug: 'roadmap-02-development',
          recordKind: 'roadmap_stage',
          planningHorizon: 'annual',
          phaseNumber: '02',
          title: '02 · DEVELOPMENT',
          subtitle: 'Integrasi Penuh 92 Modul Lintas 10 Dunia (Worlds A–J)',
          ownerUnit: 'AI, Media, Creative & Engineering Dept',
          targetKpi: 'Setiap modul memiliki URL khusus, navigasi terpusat, dan fungsi riil sesuai kapasitas API.',
          targetDate: 'Tahap 2 (Aktif)',
          progressPct: 92,
          budgetIdr: 0,
          status: 'in_progress',
          pinColor: '#059669',
          notes: 'Termasuk STRATEGI STRUKTUR, GENVAR HORROR, GENVAR LIFE, dan GENVAR MASJID & KA\'BAH.',
        },
        {
          slug: 'roadmap-03-expansion',
          recordKind: 'roadmap_stage',
          planningHorizon: 'annual',
          phaseNumber: '03',
          title: '03 · EXPANSION',
          subtitle: 'Kemitraan B2B, Kreator, UMKM & Adopsi Nasional',
          ownerUnit: 'Partnership, Marketing & GOVA Dept',
          targetKpi: 'Pendaftaran mitra nyata, portal pengajuan B2B & perluasan layanan pengguna domestik.',
          targetDate: 'Tahap 3',
          progressPct: 45,
          budgetIdr: 0,
          status: 'in_progress',
          pinColor: '#0284C7',
          notes: 'Portal pengajuan proposal mitra/investor siap menerima entri nyata.',
        },
        {
          slug: 'roadmap-04-globalization',
          recordKind: 'roadmap_stage',
          planningHorizon: 'strategic',
          phaseNumber: '04',
          title: '04 · GLOBALIZATION',
          subtitle: 'Jejaring Internasional, Multibahasa & Lintas Negara',
          ownerUnit: 'International & Finance World Dept',
          targetKpi: 'Operasional multibahasa, data FX global & kolaborasi lintas negara terverifikasi.',
          targetDate: 'Tahap 4',
          progressPct: 30,
          budgetIdr: 0,
          status: 'planned',
          pinColor: '#D97706',
          notes: 'Dukungan peta dunia 3D, mata uang ECB FX, dan direktori global aktif.',
        },
        {
          slug: 'roadmap-05-sustainability',
          recordKind: 'roadmap_stage',
          planningHorizon: 'strategic',
          phaseNumber: '05',
          title: '05 · SUSTAINABILITY',
          subtitle: 'Warisan Kemanusiaan, Kesejahteraan Orang Tua & Lingkungan Hijau',
          ownerUnit: 'Corporate Legacy & Var Alam Nusantara',
          targetKpi: 'Program sosial berkelanjutan, edukasi sepanjang hayat & pelestarian alam Nusantara.',
          targetDate: 'Tahap 5 (Berkelanjutan)',
          progressPct: 40,
          budgetIdr: 0,
          status: 'active',
          pinColor: '#10B981',
          notes: 'Menjaga nilai luhur Kunci Sukses Untuk Semua lintas generasi.',
        },
        {
          slug: 'plan-risk-zero-fake',
          recordKind: 'strategic_plan',
          planningHorizon: 'risk',
          phaseNumber: 'RISK',
          title: 'Manajemen Risiko Data & Anti-Klaim Palsu',
          subtitle: 'Audit berkala agar tidak ada angka finansial, siaran, atau mitra fiktif.',
          ownerUnit: 'Security & Legal Department',
          targetKpi: '0% data fiktif pada modul korporasi & keuangan.',
          targetDate: 'Berkelanjutan',
          progressPct: 100,
          budgetIdr: 0,
          status: 'active',
          pinColor: '#DC2626',
          notes: 'Seluruh angka keuangan korporasi berasal dari input sah pengguna/admin.',
        },
      ])
      .onConflictDoNothing();
  }

  const existingPartnersDocs = await db.select().from(ptgwPartnershipsAndDocs).limit(1);
  if (existingPartnersDocs.length === 0) {
    await db
      .insert(ptgwPartnershipsAndDocs)
      .values([
        {
          docKind: 'legacy_pillar',
          category: 'Corporate Legacy & Humanity',
          organizationName: 'PT GENVAR WORLD',
          contactName: 'Mandat Ekosistem PT GENVAR WORLD',
          contactEmail: '',
          countryCode: 'ID',
          title: 'Kunci Sukses Untuk Semua — Memuliakan Orang Tua & Berbagi Kemanusiaan',
          summary:
            'Fondasi nilai PT GENVAR WORLD menempatkan bakti kepada orang tua, kesejahteraan keluarga, pendidikan anak, dan gotong royong sosial sebagai tujuan akhir kemajuan teknologi.',
          body:
            'Teknologi tidak pernah berhenti pada kode atau gedung tinggi semata. Setiap inovasi di PT GENVAR WORLD dirancang agar dapat mempermudah pekerjaan manusia, membuka peluang usaha masyarakat, mendampingi anak hingga lansia melalui GENVAR LIFE, serta menjaga kelestarian alam Nusantara melalui VAR ALAM NUSANTARA.',
          officialUrl: '',
          valueIdr: 0,
          status: 'published',
          isPublicLegacy: true,
        },
        {
          docKind: 'legacy_pillar',
          category: 'Environmental & Social Impact',
          organizationName: 'VAR ALAM NUSANTARA',
          contactName: 'Divisi Alam & Sosial',
          contactEmail: '',
          countryCode: 'ID',
          title: 'Sinergi Teknologi Digital, Pertanian Hijau & Edukasi Terbuka',
          summary:
            'Menghubungkan teknologi modern dengan ketahanan pangan, penghijauan wilayah, serta program relawan dan bantuan kemanusiaan yang transparan.',
          body:
            'Melalui VAR ALAM NUSANTARA, GENVAR ENERGY LAB, dan GENVAR VOLUNTEER, ekosistem ini mendorong penggunaan teknologi ramah lingkungan dan pemberdayaan petani serta pelaku UMKM.',
          officialUrl: '',
          valueIdr: 0,
          status: 'published',
          isPublicLegacy: true,
        },
      ])
      .onConflictDoNothing();
  }

  const existingHorror = await db.select().from(ptgwHorrorEntries).limit(1);
  if (existingHorror.length === 0) {
    await db
      .insert(ptgwHorrorEntries)
      .values([
        {
          entryKind: 'encyclopedia',
          category: 'Indonesian Ghost',
          region: 'Jawa & Nusantara',
          title: 'Ensiklopedia Folklor Nusantara: Penjaga Hutan Bambu & Jalur Lama',
          summary: 'Catatan budaya lisan Nusantara tentang mitos kawasan sunyi dan etika menjaga kelestarian alam malam.',
          storyBody:
            'Dalam tradisi lisan berbagai daerah di Indonesia, kisah penampakan sering berfungsi sebagai pesan kearifan lokal agar masyarakat menghormati batas hutan, sumber air, dan waktu malam dengan sikap sopan dan waspada.',
          isPublic: true,
        },
        {
          entryKind: 'story',
          category: 'Haunted Places',
          region: 'Bandung — Arsip Sejarah Kolonial',
          title: 'Lorong Stasiun Tua & Jam Dinding yang Berhenti di Tengah Malam',
          summary: 'Kisah misteri fiksi-atmosferik mengenai bangunan warisan tua dan suara langkah di peron kosong.',
          storyBody:
            'Penjelajah malam sering melaporkan hembusan angin dingin dari koridor batu abad ke-19 ketika kabut turun dari perbukitan utara. Gunakan fitur Senter 3D di GENVAR HORROR untuk merasakan eksplorasi lorong gelap interaktif.',
          isPublic: true,
        },
        {
          entryKind: 'legend',
          category: 'International Ghost',
          region: 'Skotlandia & Eropa Utara',
          title: 'Legenda Kastil Kabut & Cahaya Lentera di Menara Jam',
          summary: 'Folklor klasik Eropa tentang kastil batu berkabut dan tradisi penceritaan misteri.',
          storyBody:
            'Legenda dari dataran tinggi utara mengisahkan lentera biru yang tampak menyusuri lorong batu tua saat badai salju tiba. Kisah ini menjadi inspirasi arsitektur horor gotik modern.',
          isPublic: true,
        },
        {
          entryKind: 'urban_legend',
          category: 'Urban Legends',
          region: 'Metropolitan Asia',
          title: 'Misteri Lift Lantai Bayangan & Frekuensi Radio Tengah Malam',
          summary: 'Legenda urban modern tentang lantai tersembunyi di gedung perkantoran tua.',
          storyBody:
            'Cerita urban ini berkembang di era kota modern ketika pekerja lembur mengaku mendengar siaran radio antik di frekuensi kosong. Disajikan sebagai arsip hiburan misteri & budaya pop.',
          isPublic: true,
        },
        {
          entryKind: 'indigo',
          category: 'Indigo & Paranormal',
          region: 'Perspektif Budaya & Psikologi Persepsi',
          title: 'Memahami Fenomena Pareidolia, Indigo & Persepsi Visual di Ruang Gelap',
          summary: 'Penjelasan seimbang antara kisah pengalaman sensitivitas batin dan fenomena ilmiah cahaya-bayangan.',
          storyBody:
            'Saat mata beradaptasi di cahaya redup, otak manusia secara alami mencari pola wajah atau siluet pada bayangan (pareidolia). Di Paranormal Visual Lab GENVAR HORROR, analisis AI membedakan pantulan cahaya riil dan imajinasi hiburan.',
          isPublic: true,
        },
      ])
      .onConflictDoNothing();
  }

  const existingMasjid = await db.select().from(ptgwMasjidDirectory).limit(1);
  if (existingMasjid.length === 0) {
    await db
      .insert(ptgwMasjidDirectory)
      .values([
        {
          categorySlug: "KA'BAH",
          name: "Ka'bah Al-Musyarrafah",
          city: 'Makkah Al-Mukarramah',
          country: 'Arab Saudi',
          builtYear: 'Dibangun kembali Nabi Ibrahim AS & Ismail AS',
          architecturalStyle: 'Kubus Suci Batu Granit Makkah & Kain Kiswah Hitam-Emas',
          summary: 'Kiblat seluruh umat Islam sedunia yang terletak di tengah pelataran Masjidil Haram.',
          historyBody:
            "Ka'bah adalah Baitullah (Rumah Allah) yang menjadi arah sholat umat Islam di seluruh penjuru bumi dan pusat pelaksanaan thawaf dalam ibadah Haji dan Umrah. Dindingnya diselimuti Kiswah hitam bersulam kaligrafi emas benang perak berlapis emas.",
          officialUrl: 'https://www.gph.gov.sa',
          imageUrl: PTGW_MASJID_BANNER,
          lat: 21.4225,
          lng: 39.8262,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJIDIL HARAM',
          name: 'Masjidil Haram',
          city: 'Makkah Al-Mukarramah',
          country: 'Arab Saudi',
          builtYear: 'Perluasan Berkelanjutan sejak Masa Sahabat hingga Era Modern',
          architecturalStyle: 'Marmer Putih Thawaf, Menara Kembar & Kubah Bergerak',
          summary: 'Masjid terbesar dan tersuci dalam Islam yang mengelilingi Ka\'bah, Hijr Ismail, Maqam Ibrahim, dan Bukit Shafa-Marwah.',
          historyBody:
            'Masjidil Haram menampung jutaan jamaah dari berbagai negara terutama pada musim Haji dan bulan Ramadhan. Arsitekturnya memadukan keagungan marmer pemantul panas dengan teknologi payung serta pendingin terintegrasi.',
          officialUrl: 'https://www.gph.gov.sa',
          imageUrl: PTGW_MASJID_BANNER,
          lat: 21.4225,
          lng: 39.8262,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJID NABAWI',
          name: 'Masjid Nabawi (Al-Masjid An-Nabawi)',
          city: 'Madinah Al-Munawwarah',
          country: 'Arab Saudi',
          builtYear: '1 Hijriyah / 622 Masehi',
          architecturalStyle: 'Kubah Hijau (Qubbah Al-Khadra), Raudhah & 250+ Payung Hidrolik',
          summary: 'Masjid kedua tersuci umat Islam yang didirikan langsung oleh Nabi Muhammad SAW setelah hijrah ke Madinah.',
          historyBody:
            'Di dalam Masjid Nabawi terdapat kawasan Raudhah yang mulia serta Makam Rasulullah SAW beserta sahabat Abu Bakar Ash-Shiddiq RA dan Umar bin Khattab RA. Pelatarannya dikenal dengan payung-payung teduh raksasa yang membuka dan menutup otomatis.',
          officialUrl: 'https://www.gph.gov.sa',
          imageUrl: '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
          lat: 24.4672,
          lng: 39.6111,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJID INDONESIA',
          name: 'Masjid Istiqlal Jakarta',
          city: 'Jakarta Pusat',
          country: 'Indonesia',
          builtYear: 'Diresmikan 22 Februari 1978 (Arsitek Frederich Silaban)',
          architecturalStyle: 'Modernis Tropis Marmer & Kubah Baja 45 Meter',
          summary: 'Masjid terbesar di Asia Tenggara yang menjadi simbol kemerdekaan, persatuan, dan toleransi Indonesia.',
          historyBody:
            'Dirancang oleh arsitek Frederich Silaban dengan tema Ketuhanan dan kemerdekaan (angka 12 tiang utama, kubah berdiameter 45 meter melambangkan tahun 1945). Masjid Istiqlal kini juga terhubung Terowongan Silaturahmi dengan Gereja Katedral Jakarta.',
          officialUrl: 'https://istiqlal.or.id',
          imageUrl: '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
          lat: -6.1702,
          lng: 106.8314,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJID INDONESIA',
          name: 'Masjid Raya Baiturrahman Aceh',
          city: 'Banda Aceh',
          country: 'Indonesia',
          builtYear: 'Sejarah Kesultanan Aceh (1612 M / Pembangunan Ulang 1879 M)',
          architecturalStyle: 'Indo-Mughal Nusantara 7 Kubah Hitam & Payung Pelataran',
          summary: 'Ikon sejarah dan keteguhan spiritual masyarakat Serambi Mekkah yang kokoh melintasi abad.',
          historyBody:
            'Masjid Raya Baiturrahman merupakan pusat syiar Islam dan ilmu pengetahuan sejak era Kesultanan Aceh Darussalam serta menjadi saksi keteguhan rakyat Aceh saat musibah tsunami 2004.',
          officialUrl: 'https://acehprov.go.id',
          imageUrl: '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
          lat: 5.5536,
          lng: 95.3173,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJID BERSEJARAH',
          name: 'Masjid Agung Demak',
          city: 'Demak, Jawa Tengah',
          country: 'Indonesia',
          builtYear: 'Sekitar 1479 Masehi (Era Wali Songo)',
          architecturalStyle: 'Tajug Nusantara Atap Tumpang Tiga & Saka Guru Kayu Jati',
          summary: 'Salah satu masjid tertua di Pulau Jawa yang dibangun oleh para Wali Songo pada masa Kesultanan Demak.',
          historyBody:
            'Atap limas bertumpang tiga melambangkan Iman, Islam, dan Ihsan. Empat tiang utama (Saka Guru) terbuat dari kayu jati kokoh termasuk Saka Tatal warisan Sunan Kalijaga.',
          officialUrl: '',
          imageUrl: '/src/assets/images/muslim_history_horizon_1795425287913.jpg',
          lat: -6.8947,
          lng: 110.6373,
          isOfficial: true,
        },
        {
          categorySlug: 'MASJID DUNIA',
          name: 'Masjid Agung Sheikh Zayed',
          city: 'Abu Dhabi',
          country: 'Uni Emirat Arab',
          builtYear: '2007 Masehi',
          architecturalStyle: '82 Kubah Marmer Putih Yunani & Makedonia dengan Lapisan Emas',
          summary: 'Salah satu keajaiban arsitektur masjid kontemporer dunia yang memadukan seni Islam dari berbagai benua.',
          historyBody:
            'Memiliki karpet tenun tangan terbesar di dunia serta lampu gantung kristal bergaya seni Islam klasik. Kolam pantul di sekeliling masjid memancarkan cahaya biru-emas sesuai fase bulan.',
          officialUrl: 'https://www.szgmc.gov.ae',
          imageUrl: '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
          lat: 24.4128,
          lng: 54.475,
          isOfficial: true,
        },
        {
          categorySlug: 'MAKKAH',
          name: 'Panduan Kota Suci Makkah Al-Mukarramah',
          city: 'Makkah',
          country: 'Arab Saudi',
          builtYear: 'Situs Bersejarah Jabal Rahmah, Gua Hira, Mina & Muzdalifah',
          architecturalStyle: 'Lembah Suci Tempat Lahirnya Risalah Islam',
          summary: 'Informasi lengkap lokasi manasik di Makkah: Padang Arafah, Muzdalifah, Mina, Jamarat, dan Zamzam.',
          historyBody:
            'Makkah menjadi tujuan jutaan jamaah setiap tahun. Selain Masjidil Haram, wilayah ini mencakup Gua Hira di Jabal Nur (tempat turunnya wahyu pertama QS Al-Alaq 1-5) serta Arafah tempat wukuf 9 Dzulhijjah.',
          officialUrl: 'https://www.nusuk.sa',
          imageUrl: PTGW_MASJID_BANNER,
          lat: 21.3891,
          lng: 39.8579,
          isOfficial: true,
        },
        {
          categorySlug: 'MADINAH',
          name: 'Panduan Kota Suci Madinah Al-Munawwarah',
          city: 'Madinah',
          country: 'Arab Saudi',
          builtYear: 'Masjid Quba, Masjid Qiblatain & Jabal Uhud',
          architecturalStyle: 'Kota Cahaya Tempat Hijrah & Piagam Madinah',
          summary: 'Direktori tempat bersejarah di Madinah termasuk Masjid Quba (masjid pertama dalam Islam) dan pemakaman Baqi.',
          historyBody:
            'Di kota penuh kedamaian ini, Rasulullah SAW menyusun Piagam Madinah dan membangun persaudaraan kaum Muhajirin serta Anshar. Jamaah sangat dianjurkan mengunjungi Masjid Quba dan Jabal Uhud.',
          officialUrl: 'https://www.nusuk.sa',
          imageUrl: '/src/assets/images/muslim_history_horizon_1795425287913.jpg',
          lat: 24.5247,
          lng: 39.5692,
          isOfficial: true,
        },
        {
          categorySlug: 'SEJARAH ISLAM',
          name: 'Masjid Al-Aqsa & Peradaban Al-Quds',
          city: 'Al-Quds / Yerusalem',
          country: 'Palestina',
          builtYear: 'Kiblat Pertama Umat Islam & Tempat Isra Mi\'raj',
          architecturalStyle: 'Kompleks Haram Al-Sharif, Qibli Mosque & Qubbah As-Sakhrah',
          summary: 'Masjid ketiga tersuci dalam Islam dan titik awal perjalanan agung Mi\'raj Nabi Muhammad SAW.',
          historyBody:
            'Disebut langsung dalam Al-Qur\'an Surah Al-Isra ayat 1. Menjadi pusat keilmuan, sejarah para nabi, dan warisan arsitektur Islam klasik yang sangat dimuliakan umat Islam sedunia.',
          officialUrl: '',
          imageUrl: '/src/assets/images/muslim_history_horizon_1795425287913.jpg',
          lat: 31.7761,
          lng: 35.2358,
          isOfficial: true,
        },
        {
          categorySlug: "AL-QUR'AN EDUCATION",
          name: 'Akademi Tilawah, Tajwid & Tafsir Al-Qur\'an 30 Juz',
          city: 'Global Digital Learning',
          country: 'Indonesia & Dunia',
          builtYear: 'Terintegrasi dengan GENVAR MUSLIM CENTER',
          architecturalStyle: 'Kurikulum Tajwid, Makharijul Huruf & Tadabbur Ayat',
          summary: 'Pusat belajar membaca Al-Qur\'an 30 Juz, audio murottal resmi, dan terjemahan bahasa Indonesia/Inggris.',
          historyBody:
            'Terhubung langsung dengan modul GENVAR MUSLIM CENTER sehingga pengguna dapat membuka Mushaf 30 Juz lengkap, mendengarkan tilawah, belajar Iqra/Ngaji, serta menghitung zakat.',
          officialUrl: '',
          imageUrl: '/src/assets/images/muslim_quran_study_1795425288219.jpg',
          lat: -6.2088,
          lng: 106.8456,
          isOfficial: true,
        },
        {
          categorySlug: 'ISLAMIC LEARNING',
          name: 'Kajian Akhlak, Sirah Nabawiyah & Fiqih Kehidupan',
          city: 'Global Digital Academy',
          country: 'Indonesia & Dunia',
          builtYear: 'Program Edukasi Lintas Usia',
          architecturalStyle: 'Pembelajaran Akhlak, Doa Harian & Adab Keluarga',
          summary: 'Kajian terstruktur tentang sejarah para nabi, hadits sahih, dan adab memuliakan orang tua.',
          historyBody:
            'Menyajikan pembelajaran yang sejuk, moderat, dan berlandaskan rujukan mutamad untuk anak-anak, remaja, orang tua, hingga lansia.',
          officialUrl: '',
          imageUrl: '/src/assets/images/muslim_quran_study_1795425288219.jpg',
          lat: -6.2088,
          lng: 106.8456,
          isOfficial: true,
        },
        {
          categorySlug: 'HAJJ & UMRAH',
          name: 'Panduan Lengkap Manasik Haji & Umrah Resmi',
          city: 'Jakarta — Makkah — Madinah',
          country: 'Indonesia & Arab Saudi',
          builtYear: 'Rujukan Resmi Kementerian Agama RI & Nusuk',
          architecturalStyle: 'Tahapan Ihram, Thawaf, Sa\'i, Wukuf, Mabit & Tahallul',
          summary: 'Panduan langkah demi langkah rukun, wajib, doa manasik, serta informasi portal pendaftaran resmi Kemenag/Nusuk.',
          historyBody:
            'Urutan Umrah: 1. Niat Ihram di Miqat · 2. Thawaf 7 Putaran mengelilingi Ka\'bah · 3. Sholat sunnah di belakang Maqam Ibrahim · 4. Sa\'i 7 kali antara Shafa dan Marwah · 5. Tahallul (mencukur/memotong rambut). Haji menambah Wukuf di Arafah (9 Dzulhijjah), Mabit di Muzdalifah & Mina, serta Lempar Jumrah.',
          officialUrl: 'https://haji.kemenag.go.id',
          imageUrl: PTGW_MASJID_BANNER,
          lat: 21.4225,
          lng: 39.8262,
          isOfficial: true,
        },
      ])
      .onConflictDoNothing();
  }

  // Register new permanent modules in mega_module_configs
  const permanentModules = [
    {
      slug: 'genvar_strategi_struktur',
      name: 'STRATEGI STRUKTUR PT GENVAR WORLD',
      category: 'Corporate Command Center',
      tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY. · KUNCI SUKSES UNTUK SEMUA',
      description:
        'Pusat komando korporasi 3D, struktur 4 tingkat, 18 divisi bisnis, roadmap 5 fase, analitik riil, kemitraan, GENVAR AI Strategy & Admin Control.',
      iconName: 'Crown',
      accentColor: '#1D4ED8',
      isCorePermanent: true,
      isEnabled: true,
      sortOrder: 83,
    },
    {
      slug: 'genvar_horror',
      name: 'GENVAR HORROR — PARANORMAL & MYSTERY WORLD',
      category: 'Media & Entertainment',
      tagline: 'Senter 3D, Kamera Filter Horor Berizin, Ensiklopedia Mistis & Paranormal Visual Lab AI',
      description:
        'Modul misteri & hiburan gelap interaktif dengan ruang senter 3D, audio horor Web Audio, kamera berizin eksplisit & analisis visual AI.',
      iconName: 'Ghost',
      accentColor: '#DC2626',
      isCorePermanent: true,
      isEnabled: true,
      sortOrder: 84,
    },
    {
      slug: 'genvar_life',
      name: 'GENVAR LIFE — BAYI SAMPAI TUA',
      category: 'Education & Human Life',
      tagline: 'Pendamping 8 Tahap Kehidupan, Album Keluarga Privat & Kesejahteraan Lansia',
      description:
        'Ruang keluarga terisolasi privat untuk mendampingi perjalanan hidup dari bayi hingga lanjut usia.',
      iconName: 'HeartHandshake',
      accentColor: '#059669',
      isCorePermanent: true,
      isEnabled: true,
      sortOrder: 85,
    },
    {
      slug: 'genvar_masjid',
      name: "GENVAR MASJID & KA'BAH — ISLAMIC WORLD",
      category: 'Religion & Culture',
      tagline: "Eksplorasi Arsitektur 3D Ka'bah, 12 Kategori Masjid Dunia, Waktu Sholat Riil & Haji/Umrah",
      description:
        "Menjelajahi kemegahan Ka'bah 3D, Masjidil Haram, Masjid Nabawi, masjid bersejarah Nusantara, dan panduan ibadah Haji/Umrah.",
      iconName: 'Landmark',
      accentColor: '#D97706',
      isCorePermanent: true,
      isEnabled: true,
      sortOrder: 86,
    },
  ];

  for (const mod of permanentModules) {
    await db
      .insert(megaModuleConfigs)
      .values(mod)
      .onConflictDoNothing({ target: megaModuleConfigs.slug });
  }
}

export async function ensureUltimateEcosystemBootstrap(): Promise<void> {
  if (!uecBootstrapPromise) {
    uecBootstrapPromise = (async () => {
      await runUltimateMigrationIfNeeded();
      await seedUltimateEcosystem();
    })().catch((err) => {
      uecBootstrapPromise = null;
      throw err;
    });
  }
  await uecBootstrapPromise;
}
