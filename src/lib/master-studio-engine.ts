import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { desc, eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  masterStudioConfigs,
  masterStudioMedia,
  masterStudioSlideshows,
  megaModuleConfigs,
} from '../db/schema.ts';
import type {
  MasterStudioBackgroundConfig,
  MasterStudioButtonIconConfig,
  MasterStudioColorTheme,
  MasterStudioEffects3dConfig,
  MasterStudioLogoConfig,
  MasterStudioPageSectionItem,
  MasterStudioTypographyConfig,
  MasterStudioWelcomeConfig,
} from '../types/ecosystem.ts';
import { seedEngineeringAndFutureTech } from './engineering-seed.ts';

let bootstrapPromise: Promise<void> | null = null;

export const DEFAULT_STUDIO_LOGO: MasterStudioLogoConfig = {
  mainLogoUrl: '',
  dashboardLogoUrl: '',
  loginLogoUrl: '',
  loadingLogoUrl: '',
  faviconUrl: '',
  sizePx: 36,
  position: 'left',
  opacity: 1,
  animation: 'pulse_glow',
  glow3dEnabled: true,
  glowColor: '#3B82F6',
  shadowEnabled: true,
  backdropColor: '#0B1A33',
  previousLogos: [],
};

export const DEFAULT_STUDIO_BACKGROUND: MasterStudioBackgroundConfig = {
  mode: '3d_futuristic',
  globalImageUrl: '',
  globalVideoUrl: '',
  gradientCss: 'radial-gradient(circle at 20% 20%, rgba(37,99,235,0.22), transparent 50%), radial-gradient(circle at 80% 80%, rgba(16,185,129,0.16), transparent 50%)',
  animationSpeed: 1,
  opacity: 0.92,
  brightness: 100,
  contrast: 100,
  blurPx: 0,
  imagePosition: 'center',
  imageSize: 'cover',
  parallaxEnabled: true,
  videoLoop: true,
  pageOverrides: {},
};

export const DEFAULT_STUDIO_THEME: MasterStudioColorTheme = {
  preset: 'futuristic_3d',
  primaryColor: '#2563EB',
  secondaryColor: '#10B981',
  buttonColor: '#2563EB',
  textColor: '#F1F5F9',
  menuColor: '#0B1A33',
  navColor: '#071224',
  sidebarColor: '#071224',
  footerColor: '#071224',
  backgroundColor: '#071224',
  iconColor: '#60A5FA',
  borderColor: '#1E293B',
  glowColor: '#38BDF8',
  animationColor: '#10B981',
};

export const DEFAULT_STUDIO_WELCOME: MasterStudioWelcomeConfig = {
  enabled: true,
  logoUrl: '',
  bgMode: 'dark_navy',
  bgPhotoUrl: '',
  bgVideoUrl: '',
  heading: 'WELCOME TO PT GENVAR WORLD',
  subtitle: 'THE FUTURE OF DIGITAL INNOVATION',
  tagline: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
  buttonText: 'Masuk ke Ekosistem PT GENVAR WORLD',
  openingAnimation: 'cinematic',
  soundEnabled: true,
  durationSec: 4,
  allowSkip: true,
};

export const DEFAULT_STUDIO_TYPOGRAPHY: MasterStudioTypographyConfig = {
  fontFamily: 'Inter, system-ui, sans-serif',
  baseSizePx: 14,
  headingWeight: '800',
  textColor: '#F1F5F9',
  letterSpacingEm: 0,
  lineHeight: 1.5,
  textAlign: 'left',
  textShadowEnabled: false,
  neonTextEnabled: false,
  gradientTextEnabled: false,
  textAnimation: 'none',
};

export const DEFAULT_STUDIO_BUTTON_ICON: MasterStudioButtonIconConfig = {
  iconStyle: 'lucide',
  buttonShape: 'rounded',
  borderRadiusPx: 12,
  buttonSize: 'md',
  buttonColor: '#2563EB',
  hoverEffect: 'lift',
  clickEffect: 'press',
  clickSoundEnabled: true,
};

export const DEFAULT_STUDIO_EFFECTS_3D: MasterStudioEffects3dConfig = {
  effects3dEnabled: true,
  particlesEnabled: true,
  lightingGlowEnabled: true,
  neonAccentEnabled: true,
  hologramGridEnabled: false,
  glassmorphismEnabled: true,
  glassBlurPx: 12,
  rotate3dCards: true,
  floatingMotionEnabled: true,
  cinematicTransitions: true,
  loading3dEnabled: true,
  scrollRevealEnabled: true,
  intensityPct: 80,
};

export const DEFAULT_STUDIO_PAGE_SECTIONS: Record<string, MasterStudioPageSectionItem[]> = {
  Homepage: [
    { id: 'hero', label: 'Hero Utama PT GENVAR WORLD', visible: true, layoutMode: 'banner', spacingPx: 24 },
    { id: 'slideshow', label: 'Slideshow Sorotan Ekosistem', visible: true, layoutMode: 'banner', spacingPx: 20 },
    { id: 'mascots_3d', label: 'Maskot 3D GENVA & NARA', visible: true, layoutMode: 'split', spacingPx: 24 },
    { id: 'modules_grid', label: 'Grid Seluruh Modul Terintegrasi', visible: true, layoutMode: 'grid', spacingPx: 24 },
    { id: 'divisions', label: 'Identitas Resmi Divisi PT GENVAR WORLD', visible: true, layoutMode: 'grid', spacingPx: 20 },
  ],
  Login: [
    { id: 'login_logo', label: 'Logo Resmi Halaman Login', visible: true, layoutMode: 'compact', spacingPx: 16 },
    { id: 'login_form', label: 'Form Autentikasi Google & Akun', visible: true, layoutMode: 'compact', spacingPx: 16 },
  ],
  Register: [
    { id: 'register_banner', label: 'Header Pendaftaran Anggota Baru', visible: true, layoutMode: 'banner', spacingPx: 16 },
  ],
  Dashboard: [
    { id: 'kpi_bar', label: 'Ringkasan Statistik & Kontrol Cepat', visible: true, layoutMode: 'grid', spacingPx: 20 },
    { id: 'engineering_spotlight', label: 'Pusat Rekayasa & Teknologi Masa Depan', visible: true, layoutMode: 'grid', spacingPx: 20 },
  ],
  'Company Profile': [
    { id: 'about_genvar', label: 'Profil Resmi PT GENVAR WORLD International', visible: true, layoutMode: 'split', spacingPx: 24 },
  ],
  Services: [
    { id: 'service_list', label: 'Katalog Layanan Digital, Media, Telko & Rekayasa', visible: true, layoutMode: 'grid', spacingPx: 20 },
  ],
  Products: [
    { id: 'product_grid', label: 'Produk & Solusi Industri', visible: true, layoutMode: 'grid', spacingPx: 20 },
  ],
  Promo: [
    { id: 'promo_banner', label: 'Banner Promo & Paket Ekosistem', visible: true, layoutMode: 'banner', spacingPx: 16 },
  ],
  'Drama & Movie': [
    { id: 'cinema_hero', label: 'GENVAR WORLD Entertainment Stage', visible: true, layoutMode: 'banner', spacingPx: 20 },
  ],
  'GENVAR CONNECT': [
    { id: 'connect_hub', label: 'Pusat Nomor Virtual Internasional & Komunikasi', visible: true, layoutMode: 'grid', spacingPx: 16 },
  ],
  'GENVAR STUDIO': [
    { id: 'studio_tools', label: 'GJ STUDIO Creative & Print Pro', visible: true, layoutMode: 'grid', spacingPx: 20 },
  ],
  Contact: [
    { id: 'contact_info', label: 'Hubungi Kantor Pusat PT GENVAR WORLD', visible: true, layoutMode: 'split', spacingPx: 20 },
  ],
  Help: [
    { id: 'help_faq', label: 'Pusat Bantuan, Keamanan & Panduan', visible: true, layoutMode: 'grid', spacingPx: 16 },
  ],
  Footer: [
    { id: 'footer_links', label: 'Tautan Resmi & Sitemap XML', visible: true, layoutMode: 'compact', spacingPx: 16 },
  ],
};

export const MASTER_EXPANSION_MODULES_CATALOG = [
  {
    slug: 'genvar_master_design_studio',
    name: '🎨 EDIT WEBSITE + MASTER STUDIO',
    tagline: 'GENVAR WORLD MASTER DESIGN STUDIO — Official Website Customization & Creative Control Center',
    description:
      'Pusat kendali pengeditan seluruh tampilan website PT GENVAR WORLD (Logo, Background, Warna, Galeri, Video, Slideshow, Welcome, Page Designer, Font, Tombol, Efek 3D, Media Library, Live Preview, Backup & Auto Module Sync).',
    categoryGroup: 'Admin & Studio Master',
    iconKey: 'palette',
    primaryColor: '#2563EB',
    accentColor: '#10B981',
    sortOrder: 4,
    subcategories: ['Logo Editor', 'Background', 'Color & Theme', 'Slideshow', 'Welcome Page', '3D Animation', 'Media Library'],
  },
  {
    slug: 'genvar_engineering_world',
    name: 'GENVAR ENGINEERING WORLD',
    tagline: 'IMAGINE IT. DESIGN IT. ENGINEER THE FUTURE. — Global Engineering, Machinery & Invention Center',
    description:
      'Pusat teknologi rekayasa: Kendaraan Darat/Laut/Udara, Zero Emission Tech, Machine Factory (14 kategori), Electronics Factory, Robotics 3D, Home Invention, AI Engineering Designer, 3D CAD Studio, Simulator, Material Lab, Academy & Global Collaboration.',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'cpu',
    primaryColor: '#0EA5E9',
    accentColor: '#10B981',
    sortOrder: 5,
    subcategories: ['Vehicles', 'Zero Emission', 'Machine Factory', 'Electronics', 'Robotics', '3D Studio', 'Simulator', 'Material Lab', 'Invention Lab', 'Academy'],
  },
  {
    slug: 'genvar_future_tech_hub',
    name: 'GENVAR FUTURE TECHNOLOGY CONTROL CENTER',
    tagline: 'IMAGINE IT. DESIGN IT. BUILD A BETTER FUTURE. — Pusat Kendali 12 Divisi Rekayasa & Proyek Global',
    description:
      'Dashboard pusat penggabungan Spacecraft, Energy Lab, Smart City, Medical Tech, Agri Machinery, Engineering World, Robotics, AI Master Engineer & Global Project Center (7 Tahap Siklus Hidup).',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'orbit',
    primaryColor: '#1D4ED8',
    accentColor: '#38BDF8',
    sortOrder: 6,
    subcategories: ['Control Center', 'AI Master Engineer', 'Global Project Center', 'Safety Standards'],
  },
  {
    slug: 'genvar_spacecraft',
    name: 'GENVAR SPACECRAFT',
    tagline: 'Civilian Aerospace, Satellites, Orbital Stations & Orbital Physics Calculator',
    description:
      'Pusat konsep roket sipil, rekayasa satelit, stasiun luar angkasa, eksplorasi antariksa, 3D aerospace studio, kalkulator kecepatan orbit & delta-V (konsep edukatif sipil).',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'orbit',
    primaryColor: '#3B82F6',
    accentColor: '#A855F7',
    sortOrder: 7,
    subcategories: ['Civilian Rocket', 'Satellite Engineering', 'Space Station', 'Orbital Simulators'],
  },
  {
    slug: 'genvar_energy_lab',
    name: 'GENVAR ENERGY LAB',
    tagline: 'Solar, Wind, Battery Storage, Hydrogen & Clean Power Engineering Center',
    description:
      'Laboratorium rekayasa energi bersih: panel surya, turbin angin, sistem penyimpanan baterai (BESS), hidrogen hijau, mikrogrid, serta kalkulator energi berbasis hukum kekekalan energi.',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'zap',
    primaryColor: '#059669',
    accentColor: '#F59E0B',
    sortOrder: 8,
    subcategories: ['Solar PV', 'Wind Power', 'Battery Tech', 'Green Hydrogen', 'Microgrid'],
  },
  {
    slug: 'genvar_smart_city',
    name: 'GENVAR SMART CITY',
    tagline: 'Smart Buildings, Autonomous Transit Simulation, Urban Infrastructure & Eco Governance',
    description:
      'Pusat perencanaan kota pintar masa depan dengan 3D City Block Builder, kalkulator daya & air perkotaan, manajemen lalu lintas, dan AI Smart City Planner.',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'building2',
    primaryColor: '#0284C7',
    accentColor: '#10B981',
    sortOrder: 9,
    subcategories: ['Smart Buildings', 'Transit & Mobility', 'Urban Grid', 'Smart Environment'],
  },
  {
    slug: 'genvar_medical_tech',
    name: 'GENVAR MEDICAL TECHNOLOGY',
    tagline: 'Biomedical Instrumentation Concepts, Rehab Robotics, Accessibility & Digital Health Lab',
    description:
      'Laboratorium riset konsep alat kesehatan, robot rehabilitasi, aksesibilitas disabilitas, dan dokumentasi biomedis (konsep rekayasa non-diagnostik & wajib uji klinis/izin resmi).',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'stethoscope',
    primaryColor: '#0D9488',
    accentColor: '#38BDF8',
    sortOrder: 10,
    subcategories: ['Medical Devices', 'Lab Tech', 'Rehab Robotics', 'Accessibility Tech'],
  },
  {
    slug: 'genvar_agri_machinery',
    name: 'GENVAR AGRI MACHINERY',
    tagline: 'Smart Tractors, Harvesters, Agricultural Drones & Precision Irrigation Engineering',
    description:
      'Pusat rekayasa mesin pertanian modern: traktor pintar, mesin panen, drone pertanian sesuai regulasi, robot pertanian, pengolahan pascapanen & irigasi otomatis.',
    categoryGroup: 'Rekayasa & Teknologi Masa Depan',
    iconKey: 'wheat',
    primaryColor: '#16A34A',
    accentColor: '#EAB308',
    sortOrder: 11,
    subcategories: ['Smart Tractors', 'Harvest Machines', 'Agri Drones', 'Smart Irrigation'],
  },
];

export function validateStudioMediaUrl(
  rawUrl: string,
  allowedKinds: Array<'image' | 'video' | 'audio' | 'document'>
): { valid: boolean; cleaned: string; kind: 'image' | 'video' | 'audio' | 'document'; reason?: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, cleaned: '', kind: 'image', reason: 'URL atau file media wajib diisi.' };
  }
  if (trimmed.length > 14_000_000) {
    return { valid: false, cleaned: '', kind: 'image', reason: 'Ukuran media melebihi batas maksimal server (10 MB base64).' };
  }
  if (trimmed.startsWith('/')) {
    const isVid = /\.(mp4|webm|mov)$/i.test(trimmed);
    const isAud = /\.(mp3|wav|ogg|m4a)$/i.test(trimmed);
    const isDoc = /\.pdf$/i.test(trimmed);
    const detected = isVid ? 'video' : isAud ? 'audio' : isDoc ? 'document' : 'image';
    return { valid: true, cleaned: trimmed, kind: detected };
  }

  if (trimmed.startsWith('data:')) {
    const m = trimmed.match(/^data:([^;]+);base64,/i);
    if (!m) {
      return { valid: false, cleaned: '', kind: 'image', reason: 'Format data URL tidak valid.' };
    }
    const mime = m[1].toLowerCase();
    const okImage = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml', 'image/gif'].includes(mime);
    const okVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(mime);
    const okAudio = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm'].includes(mime);
    const okDoc = mime === 'application/pdf';

    if (okImage && allowedKinds.includes('image')) return { valid: true, cleaned: trimmed, kind: 'image' };
    if (okVideo && allowedKinds.includes('video')) return { valid: true, cleaned: trimmed, kind: 'video' };
    if (okAudio && allowedKinds.includes('audio')) return { valid: true, cleaned: trimmed, kind: 'audio' };
    if (okDoc && allowedKinds.includes('document')) return { valid: true, cleaned: trimmed, kind: 'document' };

    return { valid: false, cleaned: '', kind: 'image', reason: `Tipe file ${mime} tidak didukung oleh folder ini.` };
  }

  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, cleaned: '', kind: 'image', reason: 'Hanya URL http:// atau https:// yang diizinkan.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return { valid: false, cleaned: '', kind: 'image', reason: 'URL lokal atau internal diblokir demi keamanan SSRF.' };
    }
    const isVid = /\.(mp4|webm|m3u8)$/i.test(parsed.pathname);
    const isAud = /\.(mp3|wav|ogg)$/i.test(parsed.pathname);
    const isDoc = /\.pdf$/i.test(parsed.pathname);
    const detected = isVid ? 'video' : isAud ? 'audio' : isDoc ? 'document' : 'image';
    return { valid: true, cleaned: parsed.toString(), kind: detected };
  } catch {
    return { valid: false, cleaned: '', kind: 'image', reason: 'Format URL media tidak valid.' };
  }
}

export async function ensureMasterStudioAndEngineeringBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.master_studio_configs')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261126_017_master_studio_and_engineering.sql'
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
          }
        }
      }

      // Seed default Master Studio config if empty
      const existingConfig = await db
        .select()
        .from(masterStudioConfigs)
        .orderBy(desc(masterStudioConfigs.versionNumber))
        .limit(1);

      if (!existingConfig.length) {
        await db.insert(masterStudioConfigs).values({
          versionNumber: 1,
          isDraft: false,
          isPublished: true,
          studioName: 'GENVAR WORLD MASTER DESIGN STUDIO',
          logoConfigJson: DEFAULT_STUDIO_LOGO as unknown as Record<string, unknown>,
          backgroundConfigJson: DEFAULT_STUDIO_BACKGROUND as unknown as Record<string, unknown>,
          colorThemeJson: DEFAULT_STUDIO_THEME as unknown as Record<string, unknown>,
          welcomeConfigJson: DEFAULT_STUDIO_WELCOME as unknown as Record<string, unknown>,
          pageSectionsJson: DEFAULT_STUDIO_PAGE_SECTIONS as unknown as Record<string, unknown>,
          typographyJson: DEFAULT_STUDIO_TYPOGRAPHY as unknown as Record<string, unknown>,
          buttonIconJson: DEFAULT_STUDIO_BUTTON_ICON as unknown as Record<string, unknown>,
          effects3dJson: DEFAULT_STUDIO_EFFECTS_3D as unknown as Record<string, unknown>,
          videoEditorJson: { autoplayBg: true, loopBg: true, mutedBg: true, playbackRate: 1 },
          studioSettingsJson: {
            manualEditMode: true,
            autoSyncNewModules: true,
            requirePublishConfirm: true,
            maxUploadMb: 10,
          },
          notes: 'Official PT GENVAR WORLD Master Design Configuration v1',
          authorEmail: 'system@ptgenvarworld.id',
        });
      }

      // Seed starter Media Library items if empty
      const existingMedia = await db.select().from(masterStudioMedia).limit(1);
      if (!existingMedia.length) {
        await db.insert(masterStudioMedia).values([
          {
            folder: 'Background',
            mediaKind: 'image',
            title: 'GJTV Broadcast Studio Hero Backdrop',
            fileName: 'gjtv_studio_hero.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 245000,
            mediaUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
            tags: 'hero,studio,broadcast,gjtv',
            isInUse: true,
            usedInSlotsJson: ['homepage_hero'],
            ownerEmail: 'system@ptgenvarworld.id',
          },
          {
            folder: 'Banner',
            mediaKind: 'image',
            title: 'VAR ALAM NUSANTARA Conservation Panorama',
            fileName: 'var_alam_nusantara.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 210000,
            mediaUrl: '/src/assets/images/var_alam_nusantara_1794926041434.jpg',
            tags: 'alam,nusantara,banner,dokumentasi',
            isInUse: true,
            usedInSlotsJson: ['division_banner'],
            ownerEmail: 'system@ptgenvarworld.id',
          },
        ]);
      }

      // Seed starter Slideshow if empty
      const existingSlideshow = await db.select().from(masterStudioSlideshows).limit(1);
      if (!existingSlideshow.length) {
        await db.insert(masterStudioSlideshows).values({
          name: 'PT GENVAR WORLD — Official Ecosystem Showcase',
          targetSlot: 'homepage',
          slidesJson: [
            {
              id: 'slide-1',
              mediaUrl: '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
              mediaKind: 'image',
              title: 'PT GENVAR WORLD · GJTV TELEVISIÓN HD',
              subtitle: 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
              ctaLabel: 'Jelajahi Ekosistem',
              ctaTarget: 'television',
              durationSec: 6,
              transition: 'cinematic_3d',
            },
            {
              id: 'slide-2',
              mediaUrl: '/src/assets/images/var_alam_nusantara_1794926041434.jpg',
              mediaKind: 'image',
              title: 'GENVAR ENGINEERING & FUTURE TECH',
              subtitle: 'IMAGINE IT. DESIGN IT. ENGINEER THE FUTURE.',
              ctaLabel: 'Buka Engineering World',
              ctaTarget: 'genvar_engineering_world',
              durationSec: 6,
              transition: 'zoom',
            },
          ],
          audioUrl: '',
          isActive: true,
          isTemplate: true,
        });
      }

      // Register all 8 new core modules in mega_module_configs
      for (const mod of MASTER_EXPANSION_MODULES_CATALOG) {
        await db
          .insert(megaModuleConfigs)
          .values({
            slug: mod.slug,
            name: mod.name,
            tagline: mod.tagline,
            description: mod.description,
            categoryGroup: mod.categoryGroup,
            iconKey: mod.iconKey,
            bannerUrl: '',
            primaryColor: mod.primaryColor,
            accentColor: mod.accentColor,
            sortOrder: mod.sortOrder,
            isEnabled: true,
            isCorePermanent: true,
            parentSlug: '',
            allowedRolesJson: mod.slug === 'genvar_master_design_studio'
              ? ['super_admin', 'direktur', 'admin_genvar_world', 'admin_gjtv', 'admin_modul']
              : ['super_admin', 'direktur', 'admin_genvar_world', 'admin_gjtv', 'admin_modul', 'manager', 'staff', 'partner', 'mitra', 'member', 'moderator', 'editor', 'user', 'pengunjung'],
            subcategoriesJson: mod.subcategories,
            extraPagesJson: [],
            settingsJson: { permanentExpansion: true, integratedBy: 'Master Studio Auto-Sync' },
          })
          .onConflictDoNothing({ target: megaModuleConfigs.slug });
      }

      // Seed Engineering World & 5 Future Tech Centers catalogs
      await seedEngineeringAndFutureTech();
    } catch (err) {
      console.error('[MASTER_STUDIO_BOOTSTRAP] Error during bootstrap:', err);
    }
  })();

  return bootstrapPromise;
}

export async function getPublishedMasterStudioConfig() {
  await ensureMasterStudioAndEngineeringBootstrap();
  const rows = await db
    .select()
    .from(masterStudioConfigs)
    .where(eq(masterStudioConfigs.isPublished, true))
    .orderBy(desc(masterStudioConfigs.versionNumber))
    .limit(1);
  if (rows.length) return rows[0];
  const anyRow = await db
    .select()
    .from(masterStudioConfigs)
    .orderBy(desc(masterStudioConfigs.id))
    .limit(1);
  return anyRow[0] || null;
}
