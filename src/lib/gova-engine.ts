import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  govaCatalogItems,
  govaGlobalRegions,
  govaPartners,
  govaPromos,
  govaSettings,
  govaVehicles,
  megaModuleConfigs,
} from '../db/schema.ts';

let govaBootstrapPromise: Promise<void> | null = null;
const EPHEMERAL_ENCRYPTION_KEY = crypto.randomBytes(32);

export const GOVA_HERO_BANNER =
  '/src/assets/images/gova_hero_mobility_1795781668500.jpg';
export const GOVA_FOOD_BANNER =
  '/src/assets/images/gova_food_mart_banner_1795781668901.jpg';
export const GOVA_FLEET_BANNER =
  '/src/assets/images/gova_driver_fleet_1795781668990.jpg';

export const GOVA_RIDE_MODES = [
  { key: 'ojek_motor', label: 'Ojek Motor', multiplier: 1.0, minFareIdr: 8000, capacity: 1, isElectric: false },
  { key: 'taksi_online', label: 'Taksi Online', multiplier: 1.45, minFareIdr: 15000, capacity: 4, isElectric: false },
  { key: 'mobil_ekonomi', label: 'Mobil Ekonomi', multiplier: 1.35, minFareIdr: 14000, capacity: 4, isElectric: false },
  { key: 'mobil_premium', label: 'Mobil Premium', multiplier: 2.2, minFareIdr: 28000, capacity: 4, isElectric: false },
  { key: 'mobil_keluarga', label: 'Mobil Keluarga', multiplier: 1.75, minFareIdr: 22000, capacity: 7, isElectric: false },
  { key: 'mobil_listrik', label: 'Mobil Listrik (EV)', multiplier: 1.55, minFareIdr: 18000, capacity: 4, isElectric: true },
  { key: 'kendaraan_rombongan', label: 'Kendaraan Rombongan', multiplier: 2.6, minFareIdr: 45000, capacity: 14, isElectric: false },
  { key: 'sewa_kendaraan', label: 'Sewa Kendaraan', multiplier: 3.0, minFareIdr: 95000, capacity: 6, isElectric: false },
  { key: 'antar_jemput_sekolah', label: 'Antar-Jemput Sekolah', multiplier: 1.3, minFareIdr: 16000, capacity: 4, isElectric: false },
  { key: 'antar_jemput_kantor', label: 'Antar-Jemput Kantor', multiplier: 1.4, minFareIdr: 18000, capacity: 4, isElectric: false },
  { key: 'transportasi_wisata', label: 'Transportasi Wisata', multiplier: 2.4, minFareIdr: 65000, capacity: 10, isElectric: false },
] as const;

export const GOVA_SEND_MODES = [
  { key: 'kurir_instan', label: 'Kurir Instan', multiplier: 1.0, minFareIdr: 10000 },
  { key: 'dokumen', label: 'Dokumen Kilat', multiplier: 1.05, minFareIdr: 12000 },
  { key: 'barang_besar', label: 'Barang Besar / Kargo', multiplier: 2.1, minFareIdr: 35000 },
  { key: 'antarkota', label: 'Pengiriman Antarkota', multiplier: 2.4, minFareIdr: 55000 },
  { key: 'terjadwal', label: 'Pengiriman Terjadwal', multiplier: 0.95, minFareIdr: 11000 },
] as const;

function getEncryptionKey(): Buffer {
  const raw =
    process.env.GOVA_ENCRYPTION_KEY?.trim() ||
    process.env.CONNECT_SESSION_SECRET?.trim() ||
    '';
  if (!raw) return EPHEMERAL_ENCRYPTION_KEY;
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptGovaSecret(plain: string): string {
  const clean = plain.trim();
  if (!clean) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptGovaSecret(payload: string): string {
  if (!payload || !payload.includes(':')) return '';
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) return '';
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskIdNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (!clean) return '';
  if (clean.length <= 4) return '*'.repeat(clean.length);
  return `${'*'.repeat(Math.min(12, clean.length - 4))}${clean.slice(-4)}`;
}

export function isValidGovaUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyGovaText(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `gova-${Date.now()}`
  );
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const c =
    s1 * s1 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      s2 *
      s2;
  return Number((2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c))).toFixed(2));
}

export async function computeGovaQuote(params: {
  serviceType: 'ride' | 'food' | 'send' | 'mart';
  subService: string;
  distanceKm?: number;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropoffLat?: number | null;
  dropoffLng?: number | null;
  itemsSubtotalIdr?: number;
  promoCode?: string;
}) {
  const settingsRows = await db
    .select()
    .from(govaSettings)
    .where(eq(govaSettings.moduleKey, 'gova'))
    .limit(1);
  const cfg = settingsRows[0];
  const baseRide = cfg?.baseFareRideIdr ?? 10000;
  const perKmRide = cfg?.perKmRideIdr ?? 3500;
  const baseSend = cfg?.baseFareSendIdr ?? 12000;
  const perKmSend = cfg?.perKmSendIdr ?? 3000;

  let distanceKm = Number(params.distanceKm) || 0;
  if (
    distanceKm <= 0 &&
    typeof params.pickupLat === 'number' &&
    typeof params.pickupLng === 'number' &&
    typeof params.dropoffLat === 'number' &&
    typeof params.dropoffLng === 'number'
  ) {
    distanceKm = Math.max(
      1,
      haversineDistanceKm(
        { lat: params.pickupLat, lng: params.pickupLng },
        { lat: params.dropoffLat, lng: params.dropoffLng }
      )
    );
  }
  if (distanceKm <= 0) {
    distanceKm = params.serviceType === 'food' || params.serviceType === 'mart' ? 3.5 : 5;
  }
  distanceKm = Math.min(2500, Math.max(0.5, Number(distanceKm.toFixed(2))));

  const etaMinutes = Math.max(
    6,
    Math.round(distanceKm * (params.subService === 'ojek_motor' ? 2.2 : 2.9))
  );

  let estimatedFare = 0;
  if (params.serviceType === 'ride') {
    const mode =
      GOVA_RIDE_MODES.find((m) => m.key === params.subService || m.label === params.subService) ||
      GOVA_RIDE_MODES[0];
    const raw = (baseRide + distanceKm * perKmRide) * mode.multiplier;
    estimatedFare = Math.max(mode.minFareIdr, Math.round(raw / 500) * 500);
  } else if (params.serviceType === 'send') {
    const mode =
      GOVA_SEND_MODES.find((m) => m.key === params.subService || m.label === params.subService) ||
      GOVA_SEND_MODES[0];
    const raw = (baseSend + distanceKm * perKmSend) * mode.multiplier;
    estimatedFare = Math.max(mode.minFareIdr, Math.round(raw / 500) * 500);
  } else {
    const deliveryFee = Math.max(8000, Math.round((7000 + distanceKm * 2200) / 500) * 500);
    const itemsSubtotal = Math.max(0, Math.round(Number(params.itemsSubtotalIdr) || 0));
    estimatedFare = itemsSubtotal + deliveryFee;
  }

  let discountAmount = 0;
  let appliedPromoCode = '';
  const normalizedCode = (params.promoCode || '').trim().toUpperCase();
  if (normalizedCode) {
    const promos = await db
      .select()
      .from(govaPromos)
      .where(eq(govaPromos.code, normalizedCode))
      .limit(1);
    const promo = promos[0];
    if (
      promo &&
      promo.isActive &&
      (promo.serviceType === 'all' || promo.serviceType === params.serviceType)
    ) {
      discountAmount = Math.min(
        promo.maxDiscountIdr,
        Math.round((estimatedFare * promo.discountPercent) / 100)
      );
      appliedPromoCode = promo.code;
    }
  }

  const finalFare = Math.max(2000, estimatedFare - discountAmount);
  return {
    distanceKm,
    etaMinutes,
    estimatedFare,
    discountAmount,
    finalFare,
    appliedPromoCode,
    currency: 'IDR',
  };
}

const DEFAULT_REGIONS = [
  {
    countryCode: 'ID',
    countryName: 'Indonesia',
    currencyCode: 'IDR',
    currencySymbol: 'Rp',
    exchangeRateFromIdr: 1,
    languageCode: 'id',
    languageName: 'Bahasa Indonesia',
    timezone: 'Asia/Jakarta',
    regionGroup: 'Asia-Pacific',
    isActive: true,
    sortOrder: 1,
  },
  {
    countryCode: 'SG',
    countryName: 'Singapore',
    currencyCode: 'SGD',
    currencySymbol: 'S$',
    exchangeRateFromIdr: 0.000085,
    languageCode: 'en',
    languageName: 'English',
    timezone: 'Asia/Singapore',
    regionGroup: 'Asia-Pacific',
    isActive: true,
    sortOrder: 2,
  },
  {
    countryCode: 'MY',
    countryName: 'Malaysia',
    currencyCode: 'MYR',
    currencySymbol: 'RM',
    exchangeRateFromIdr: 0.00028,
    languageCode: 'ms',
    languageName: 'Bahasa Melayu',
    timezone: 'Asia/Kuala_Lumpur',
    regionGroup: 'Asia-Pacific',
    isActive: true,
    sortOrder: 3,
  },
  {
    countryCode: 'CN',
    countryName: 'Global Mandarin Hub',
    currencyCode: 'CNY',
    currencySymbol: '¥',
    exchangeRateFromIdr: 0.00046,
    languageCode: 'zh',
    languageName: 'Mandarin (中文)',
    timezone: 'Asia/Shanghai',
    regionGroup: 'East Asia',
    isActive: true,
    sortOrder: 4,
  },
  {
    countryCode: 'JP',
    countryName: 'Japan',
    currencyCode: 'JPY',
    currencySymbol: '¥',
    exchangeRateFromIdr: 0.0096,
    languageCode: 'ja',
    languageName: 'Japanese (日本語)',
    timezone: 'Asia/Tokyo',
    regionGroup: 'East Asia',
    isActive: true,
    sortOrder: 5,
  },
  {
    countryCode: 'KR',
    countryName: 'South Korea',
    currencyCode: 'KRW',
    currencySymbol: '₩',
    exchangeRateFromIdr: 0.088,
    languageCode: 'ko',
    languageName: 'Korean (한국어)',
    timezone: 'Asia/Seoul',
    regionGroup: 'East Asia',
    isActive: true,
    sortOrder: 6,
  },
  {
    countryCode: 'SA',
    countryName: 'Saudi Arabia',
    currencyCode: 'SAR',
    currencySymbol: '﷼',
    exchangeRateFromIdr: 0.00024,
    languageCode: 'ar',
    languageName: 'Arabic (العربية)',
    timezone: 'Asia/Riyadh',
    regionGroup: 'Middle East',
    isActive: true,
    sortOrder: 7,
  },
  {
    countryCode: 'US',
    countryName: 'United States',
    currencyCode: 'USD',
    currencySymbol: '$',
    exchangeRateFromIdr: 0.000063,
    languageCode: 'en',
    languageName: 'English',
    timezone: 'America/New_York',
    regionGroup: 'Americas',
    isActive: true,
    sortOrder: 8,
  },
];

const DEFAULT_PARTNERS = [
  {
    slug: 'dapur-nusantara-resto',
    businessName: 'Dapur Nusantara Resto',
    partnerType: 'Restoran',
    serviceVertical: 'food',
    city: 'Jakarta Pusat',
    address: 'Jl. M.H. Thamrin No. 28, Jakarta',
    licenseNumber: 'GOVA-FNB-001',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.9,
    employeesCount: 18,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'warung-sari-rasa-umkm',
    businessName: 'Warung Sari Rasa (UMKM)',
    partnerType: 'Warung & UMKM',
    serviceVertical: 'food',
    city: 'Bandung',
    address: 'Jl. Braga No. 42, Bandung',
    licenseNumber: 'GOVA-UMKM-002',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.8,
    employeesCount: 5,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'kopi-senja-genvar-cafe',
    businessName: 'Kopi Senja Kafe',
    partnerType: 'Kafe',
    serviceVertical: 'food',
    city: 'Surabaya',
    address: 'Jl. Tunjungan No. 15, Surabaya',
    licenseNumber: 'GOVA-CAFE-003',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.9,
    employeesCount: 9,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'gova-fresh-supermarket',
    businessName: 'Nusantara Fresh Supermarket',
    partnerType: 'Supermarket',
    serviceVertical: 'mart',
    city: 'Jakarta Selatan',
    address: 'Jl. Jenderal Sudirman Kav. 52, Jakarta',
    licenseNumber: 'GOVA-MKT-101',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.8,
    employeesCount: 42,
    vehiclesCount: 2,
    revenueIdr: 0,
  },
  {
    slug: 'minimarket-kita-24',
    businessName: 'Minimarket Kita 24 Jam',
    partnerType: 'Minimarket',
    serviceVertical: 'mart',
    city: 'Depok',
    address: 'Jl. Margonda Raya No. 110, Depok',
    licenseNumber: 'GOVA-MKT-102',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.7,
    employeesCount: 8,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'apotek-sehat-berizin',
    businessName: 'Apotek Sehat Medika (Berizin SIA/SIPA)',
    partnerType: 'Apotek Berizin',
    serviceVertical: 'mart',
    city: 'Jakarta Barat',
    address: 'Jl. S. Parman Kav. 21, Jakarta',
    licenseNumber: 'SIA-442/APOTEK/JKT/2025',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.9,
    employeesCount: 12,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'nusantara-elektronik-pro',
    businessName: 'Nusantara Elektronik & Gadget',
    partnerType: 'Toko Elektronik',
    serviceVertical: 'mart',
    city: 'Jakarta Utara',
    address: 'Kawasan Niaga Mangga Dua Lt. 2, Jakarta',
    licenseNumber: 'GOVA-ELK-104',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.8,
    employeesCount: 15,
    vehiclesCount: 1,
    revenueIdr: 0,
  },
  {
    slug: 'busana-raya-umkm-lokal',
    businessName: 'Busana Raya & Toko Lokal',
    partnerType: 'Toko Pakaian & Toko Lokal',
    serviceVertical: 'mart',
    city: 'Yogyakarta',
    address: 'Jl. Malioboro No. 88, Yogyakarta',
    licenseNumber: 'GOVA-FAS-105',
    logoUrl: '',
    bannerUrl: GOVA_FOOD_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.8,
    employeesCount: 11,
    vehiclesCount: 0,
    revenueIdr: 0,
  },
  {
    slug: 'genvar-armada-transportasi',
    businessName: 'PT Armada Nusantara GOVA Fleet',
    partnerType: 'Perusahaan Transportasi & Rental',
    serviceVertical: 'ride',
    city: 'Jakarta',
    address: 'Kompleks Logistik & Armada GENVAR, Jakarta',
    licenseNumber: 'SK-ANGKUTAN-GOVA-2026',
    logoUrl: '',
    bannerUrl: GOVA_FLEET_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.9,
    employeesCount: 65,
    vehiclesCount: 12,
    revenueIdr: 0,
  },
  {
    slug: 'gova-express-logistik',
    businessName: 'GOVA Express & Kargo Nusantara',
    partnerType: 'Perusahaan Logistik',
    serviceVertical: 'send',
    city: 'Jakarta & Antarkota',
    address: 'Hub Distribusi Pusat Cakung, Jakarta Timur',
    licenseNumber: 'IZIN-POS-GOVA-2026',
    logoUrl: '',
    bannerUrl: GOVA_FLEET_BANNER,
    isVerified: true,
    isOpen: true,
    ratingAvg: 4.9,
    employeesCount: 40,
    vehiclesCount: 15,
    revenueIdr: 0,
  },
];

const DEFAULT_PROMOS = [
  {
    code: 'GOVAHEMAT',
    title: 'Diskon Ekosistem GOVA 20% (Maks. Rp 15.000)',
    serviceType: 'all',
    discountPercent: 20,
    maxDiscountIdr: 15000,
    isActive: true,
    validUntil: '2027-12-31',
  },
  {
    code: 'GOVARIDE',
    title: 'Potongan GOVA Ride & EV 25% (Maks. Rp 20.000)',
    serviceType: 'ride',
    discountPercent: 25,
    maxDiscountIdr: 20000,
    isActive: true,
    validUntil: '2027-12-31',
  },
  {
    code: 'GOVAFOOD',
    title: 'Kuliner Restoran & UMKM Diskon 15% (Maks. Rp 18.000)',
    serviceType: 'food',
    discountPercent: 15,
    maxDiscountIdr: 18000,
    isActive: true,
    validUntil: '2027-12-31',
  },
  {
    code: 'GOVASEND',
    title: 'Kirim Paket & Dokumen Diskon 15% (Maks. Rp 25.000)',
    serviceType: 'send',
    discountPercent: 15,
    maxDiscountIdr: 25000,
    isActive: true,
    validUntil: '2027-12-31',
  },
  {
    code: 'GOVAMART',
    title: 'Belanja Kebutuhan Harian Diskon 12% (Maks. Rp 22.000)',
    serviceType: 'mart',
    discountPercent: 12,
    maxDiscountIdr: 22000,
    isActive: true,
    validUntil: '2027-12-31',
  },
];

async function runGovaMigrationIfNeeded(): Promise<void> {
  const regRes = await pool.query<{ tbl: string | null }>(
    `SELECT to_regclass('public.gova_settings')::text AS tbl`
  );
  if (regRes.rows[0]?.tbl) return;

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261127_022_gova_superapp.sql'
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

export async function ensureGovaBootstrap(): Promise<void> {
  if (govaBootstrapPromise) return govaBootstrapPromise;

  govaBootstrapPromise = (async () => {
    try {
      await runGovaMigrationIfNeeded();

      await db
        .insert(govaSettings)
        .values({
          moduleKey: 'gova',
          brandName: 'GOVA',
          poweredBy: 'PT GENVAR WORLD',
          tagline: 'ONE APP. ALL MOVEMENT. ONE WORLD.',
          defaultCountryCode: 'ID',
          defaultCurrency: 'IDR',
          defaultLanguage: 'id',
          defaultTimezone: 'Asia/Jakarta',
          baseFareRideIdr: 10000,
          perKmRideIdr: 3500,
          baseFareSendIdr: 12000,
          perKmSendIdr: 3000,
          operationalRegionsJson: [
            'Jabodetabek',
            'Bandung',
            'Surabaya',
            'Yogyakarta',
            'Bali',
            'Medan',
            'Makassar',
            'Singapore',
            'Kuala Lumpur',
          ],
          paymentGatewayLabel: 'Gateway Pembayaran Resmi (Konfigurasi Server)',
          mapsProviderLabel: 'Google Maps Platform (Resmi)',
          updatedByEmail: '',
        })
        .onConflictDoNothing({ target: govaSettings.moduleKey });

      for (const region of DEFAULT_REGIONS) {
        await db
          .insert(govaGlobalRegions)
          .values(region)
          .onConflictDoNothing({ target: govaGlobalRegions.countryCode });
      }

      for (const partner of DEFAULT_PARTNERS) {
        await db
          .insert(govaPartners)
          .values(partner)
          .onConflictDoNothing({ target: govaPartners.slug });
      }

      for (const promo of DEFAULT_PROMOS) {
        await db
          .insert(govaPromos)
          .values(promo)
          .onConflictDoNothing({ target: govaPromos.code });
      }

      const existingCatalog = await db.select().from(govaCatalogItems).limit(1);
      if (existingCatalog.length === 0) {
        const allPartners = await db.select().from(govaPartners);
        const bySlug = new Map(allPartners.map((p) => [p.slug, p.id]));
        const seedItems = [
          {
            partnerId: bySlug.get('dapur-nusantara-resto') || allPartners[0]?.id,
            serviceVertical: 'food',
            category: 'Restoran',
            name: 'Nasi Goreng Rempah Nusantara',
            description: 'Nasi goreng rempah lengkap telur mata sapi, sate ayam & acar segar.',
            priceIdr: 34000,
            stockQty: 80,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('dapur-nusantara-resto') || allPartners[0]?.id,
            serviceVertical: 'food',
            category: 'Restoran',
            name: 'Soto Betawi Daging Kuah Santan',
            description: 'Kuah gurih rempah tradisional dengan daging sapi pilihan.',
            priceIdr: 42000,
            stockQty: 60,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('warung-sari-rasa-umkm') || allPartners[0]?.id,
            serviceVertical: 'food',
            category: 'Warung',
            name: 'Paket Nasi Ayam Penyet Sambal Ijo (UMKM)',
            description: 'Dukung kuliner UMKM lokal dengan ayam goreng bumbu kuning & lalapan.',
            priceIdr: 22000,
            stockQty: 120,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('kopi-senja-genvar-cafe') || allPartners[0]?.id,
            serviceVertical: 'food',
            category: 'Kafe',
            name: 'Es Kopi Susu Gula Aren Arabika',
            description: 'Double espresso Arabika Nusantara dengan susu segar & gula aren organik.',
            priceIdr: 26000,
            stockQty: 100,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('gova-fresh-supermarket') || allPartners[0]?.id,
            serviceVertical: 'mart',
            category: 'Supermarket',
            name: 'Beras Premium Pandan Wangi 5 Kg',
            description: 'Kebutuhan pokok rumah tangga kualitas pilihan.',
            priceIdr: 78000,
            stockQty: 90,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('minimarket-kita-24') || allPartners[0]?.id,
            serviceVertical: 'mart',
            category: 'Minimarket',
            name: 'Paket Air Mineral & Minuman Elektrolit (6 Botol)',
            description: 'Pengiriman cepat kebutuhan harian 24 jam.',
            priceIdr: 32000,
            stockQty: 140,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('apotek-sehat-berizin') || allPartners[0]?.id,
            serviceVertical: 'mart',
            category: 'Apotek Berizin',
            name: 'Paket Vitamin C + Zinc + Masker Medis',
            description: 'Produk kesehatan bebas (OTC) resmi dari Apotek Berizin SIA/SIPA.',
            priceIdr: 49000,
            stockQty: 75,
            requiresLicenseNote: 'Disalurkan apotek berizin resmi; obat keras tetap memerlukan resep dokter.',
          },
          {
            partnerId: bySlug.get('nusantara-elektronik-pro') || allPartners[0]?.id,
            serviceVertical: 'mart',
            category: 'Toko Elektronik',
            name: 'Kabel Pengisi Daya Fast-Charge USB-C 100W',
            description: 'Garansi resmi 12 bulan dari mitra Toko Elektronik terverifikasi.',
            priceIdr: 135000,
            stockQty: 45,
            requiresLicenseNote: '',
          },
          {
            partnerId: bySlug.get('busana-raya-umkm-lokal') || allPartners[0]?.id,
            serviceVertical: 'mart',
            category: 'Toko Pakaian',
            name: 'Kemeja Batik Modern Katun Primisima',
            description: 'Karya pengrajin UMKM lokal Yogyakarta.',
            priceIdr: 165000,
            stockQty: 35,
            requiresLicenseNote: '',
          },
        ].filter((i) => Boolean(i.partnerId));

        if (seedItems.length > 0) {
          await db.insert(govaCatalogItems).values(seedItems);
        }
      }

      const existingVehicles = await db.select().from(govaVehicles).limit(1);
      if (existingVehicles.length === 0) {
        const fleetPartner = await db
          .select()
          .from(govaPartners)
          .where(eq(govaPartners.slug, 'genvar-armada-transportasi'))
          .limit(1);
        const pid = fleetPartner[0]?.id ?? null;
        await db.insert(govaVehicles).values([
          { partnerId: pid, rideType: 'Ojek Motor', brandModel: 'Honda PCX 160 / EV Scooter', plateNumber: 'B 4102 GVA', year: '2025', isElectric: false, capacity: 1, hourlyRateIdr: 35000, status: 'active' },
          { partnerId: pid, rideType: 'Taksi Online', brandModel: 'Toyota Avanza / Transmover', plateNumber: 'B 1820 GVA', year: '2025', isElectric: false, capacity: 4, hourlyRateIdr: 65000, status: 'active' },
          { partnerId: pid, rideType: 'Mobil Listrik (EV)', brandModel: 'Hyundai Ioniq 5 / BYD Atto 3', plateNumber: 'B 2026 EVG', year: '2026', isElectric: true, capacity: 4, hourlyRateIdr: 85000, status: 'active' },
          { partnerId: pid, rideType: 'Mobil Premium', brandModel: 'Toyota Camry Hybrid Executive', plateNumber: 'B 9001 GVP', year: '2026', isElectric: false, capacity: 4, hourlyRateIdr: 145000, status: 'active' },
          { partnerId: pid, rideType: 'Mobil Keluarga', brandModel: 'Toyota Kijang Innova Zenix', plateNumber: 'B 3318 GVK', year: '2025', isElectric: false, capacity: 7, hourlyRateIdr: 110000, status: 'active' },
          { partnerId: pid, rideType: 'Kendaraan Rombongan', brandModel: 'Toyota HiAce Commuter 14 Seat', plateNumber: 'B 7742 GVR', year: '2025', isElectric: false, capacity: 14, hourlyRateIdr: 195000, status: 'active' },
          { partnerId: pid, rideType: 'Transportasi Wisata', brandModel: 'Medium Bus Pariwisata AC Panoramic', plateNumber: 'B 8821 GVW', year: '2026', isElectric: false, capacity: 28, hourlyRateIdr: 320000, status: 'active' },
        ]);
      }

      try {
        await db
          .insert(megaModuleConfigs)
          .values({
            slug: 'gova',
            name: 'GOVA — POWERED BY PT GENVAR WORLD',
            tagline: 'ONE APP. ALL MOVEMENT. ONE WORLD.',
            description:
              'Global Mobility, Ride, Food, Send, Mart, Google Maps Platform Navigation, Driver & Partner Network, Identity, Payment, Safety SOS & Admin Control Center.',
            categoryGroup: 'Mobilitas & Superapp',
            iconKey: 'car',
            primaryColor: '#1D4ED8',
            accentColor: '#10B981',
            sortOrder: 81,
            isEnabled: true,
            isCorePermanent: true,
            subcategoriesJson: [
              'GOVA Home & Interactive Journey',
              'GOVA Ride (11 Mode Transportasi)',
              'GOVA Food & GOVA Mart',
              'GOVA Send & Live Tracking',
              'GOVA Maps (Google Maps Platform)',
              'GOVA Driver, Partner, Safety & Payment',
            ],
          })
          .onConflictDoNothing({ target: megaModuleConfigs.slug });
      } catch (cfgErr) {
        console.warn('[GOVA] Skipping megaModuleConfigs seed:', cfgErr);
      }
    } catch (err) {
      console.error('[GOVA] Bootstrap error:', err);
    }
  })();

  return govaBootstrapPromise;
}
