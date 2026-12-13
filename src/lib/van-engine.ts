import crypto from 'crypto';
import net from 'net';
import { count, eq, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  users,
  vanCrops,
  vanEducationGuides,
  vanMarketplaceProducts,
  vanMediaPhotos,
  vanMediaVideos,
  vanSiteSettings,
} from '../db/schema.ts';
import type { VanCropCategory } from '../types/ecosystem.ts';

const DEV_VAN_SECRET_FALLBACK = 'genvar-connect-dev-hmac-secret-2026';

export const VAN_ICON_KEYS = [
  'var_alam_nusantara',
  'pertanian',
  'perkebunan',
  'buah',
  'sayuran',
  'kalkulator',
  'cctv',
  'mesin_otomatis',
  'var_video',
  'upload',
  'galeri',
  'profil',
] as const;

export const VAN_MARKETPLACE_CATEGORIES = [
  'Sayuran',
  'Buah',
  'Bibit',
  'Benih',
  'Pupuk',
  'Perkebunan',
  'Hasil Panen',
  'Alat Pertanian',
  'Mesin Pertanian',
  'Peternakan',
  'Hidroponik',
  'Pertanian Modern',
] as const;

function getVanSecret(): string {
  const configured = (
    process.env.VAN_SESSION_SECRET ||
    process.env.CONNECT_SESSION_SECRET ||
    ''
  ).trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured.length < 32 || configured === DEV_VAN_SECRET_FALLBACK) {
      throw new Error(
        'PRODUCTION_CONFIG_ERROR: CONNECT_SESSION_SECRET / VAN_SESSION_SECRET wajib disetel (>= 32 karakter acak) di produksi.'
      );
    }
    return configured;
  }
  return configured || process.env.GEMINI_API_KEY || DEV_VAN_SECRET_FALLBACK;
}

function getVanAesKey(): Buffer {
  const rawKey = (
    process.env.VAN_ENCRYPTION_KEY ||
    process.env.CONNECT_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    DEV_VAN_SECRET_FALLBACK
  ).trim();
  return crypto.createHash('sha256').update(`var_alam_nusantara_aes:${rawKey}`).digest();
}

export function encryptVanField(plainText: string): string {
  const text = String(plainText || '');
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVanAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `van_enc1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptVanField(cipherText: string): string {
  const val = String(cipherText || '');
  if (!val) return '';
  if (!val.startsWith('van_enc1:')) return val;
  const parts = val.split(':');
  if (parts.length !== 4) return '';
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getVanAesKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '[Terenskripsi]';
  }
}

export function maskPhoneNumber(phone: string): string {
  const cleaned = String(phone || '').replace(/\s+/g, '');
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 4)}••••${cleaned.slice(-3)}`;
}

export function hashVanPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyVanPassword(password: string, stored: string): boolean {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashOtpOrToken(code: string): string {
  return crypto
    .createHmac('sha256', getVanSecret())
    .update(String(code || '').trim())
    .digest('hex');
}

export interface VanTokenPayload {
  uid: string;
  userId: number;
  email: string;
  exp: number;
}

export function signVanSessionToken(payload: Omit<VanTokenPayload, 'exp'>): string {
  const full: VanTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const dataB64 = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getVanSecret())
    .update(dataB64)
    .digest('base64url');
  return `van_sess_${dataB64}.${sig}`;
}

export function verifyVanSessionToken(token: string): VanTokenPayload | null {
  if (!token.startsWith('van_sess_')) return null;
  const raw = token.slice('van_sess_'.length);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getVanSecret())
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
    ) as VanTokenPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Strict SSRF Prevention for server-side farm device / CCTV endpoint probing
function isPrivateOrDisallowedIp(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    normalized === '0.0.0.0' ||
    normalized === '::1'
  ) {
    return true;
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts[0] === 127) return true; // 127.0.0.0/8 loopback
    if (parts[0] === 10) return true; // 10.0.0.0/8 private
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16
    if (parts[0] === 169 && parts[1] === 254) return true; // 169.254.0.0/16 metadata/link-local
    if (parts[0] === 0) return true;
  }
  if (net.isIPv6(normalized)) {
    if (
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80')
    ) {
      return true;
    }
  }
  return false;
}

export function validateExternalProbeUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'URL endpoint perangkat wajib diisi.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Format URL perangkat tidak valid.' };
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return {
      ok: false,
      error: 'Probe server hanya mendukung endpoint HTTP/HTTPS yang dapat dijangkau publik (gunakan gateway WebRTC/HLS/HTTP Bridge).',
    };
  }
  if (isPrivateOrDisallowedIp(parsed.hostname)) {
    return {
      ok: false,
      error:
        'Alamat IP privat, localhost, atau metadata cloud (SSRF) diblokir demi keamanan server. Gunakan domain publik HTTPS/gateway.',
    };
  }
  return { ok: true, url: parsed };
}

interface CropSeedDef {
  slug: string;
  name: string;
  latinName: string;
  category: VanCropCategory;
  varieties: string;
  plantingMethod: string;
  landPrep: string;
  soilType: string;
  waterNeeds: string;
  fertilizer: string;
  spacing: string;
  careGuide: string;
  pestControl: string;
  harvestTime: string;
  yieldEstimate: string;
  capitalEstimate: string;
  profitPotential: string;
  regionsSupported?: string;
}

const WORLD_CROPS_SEED: CropSeedDef[] = [
  // 1. SAYURAN
  {
    slug: 'cabai-merah',
    name: 'Cabai Merah Besar & Rawit',
    latinName: 'Capsicum annuum / frutescens',
    category: 'sayuran',
    varieties: 'Cabai Merah Keriting TM999, Rawit Ori 212, Habanero',
    plantingMethod: 'Semai benih di tray 25-30 hari hingga 4-5 daun sejati, pindah tanam sore hari pada bedengan mulsa.',
    landPrep: 'Olah tanah sedalam 30 cm, buat bedengan lebar 100 cm tinggi 35 cm, berikan kapur dolomit bila pH < 5.5, pasang mulsa plastik hitam perak.',
    soilType: 'Lempung berpasir gembur kaya bahan organik, pH 6.0 - 6.8',
    waterNeeds: 'Sedang-Tinggi (350-500 mm/musim), irigasi tetes 2 hari sekali tanpa genangan.',
    fertilizer: 'Kompos matang 15-20 ton/ha + NPK 16-16-16 (10g/tanaman), susulan KNO3 & Kalsium saat berbunga.',
    spacing: '60 cm x 60 cm (sekitar 18.000 - 20.000 tanaman/ha)',
    careGuide: 'Pemasangan ajir bambu, perempelan tunas air di bawah cabang Y, penyiangan rutin.',
    pestControl: 'Perangkap likat kuning untuk Thrips & kutu kebul, minyak nimba, fungisida nabati Trichoderma.',
    harvestTime: '75 - 90 HST (panen bertahap 15-22 kali setiap 4 hari)',
    yieldEstimate: '12 - 20 ton/ha (0.7 - 1.1 kg per tanaman)',
    capitalEstimate: 'Rp 45.000.000 - Rp 65.000.000 / ha',
    profitPotential: 'Sangat Tinggi (Margin bersih Rp 70 - 150 juta/ha saat harga stabil)',
  },
  {
    slug: 'tomat',
    name: 'Tomat Hibrida & Cherry',
    latinName: 'Solanum lycopersicum',
    category: 'sayuran',
    varieties: 'Servo F1, Gustavi F1, Beefsteak, Cherry Ruby',
    plantingMethod: 'Semai benih 21 hari di polybag/tray, tanam bibit kokoh ke bedengan bermulsa.',
    landPrep: 'Penggemburan tanah 25-30 cm, aplikasi dolomit dan pupuk kandang fermentasi.',
    soilType: 'Gembur subur berdrainase baik, pH 5.8 - 6.8',
    waterNeeds: 'Teratur 400-600 mm/siklus; fluktuasi air memicu pecah buah.',
    fertilizer: 'NPK 15-15-15 + Kalsium Boron untuk mencegah busuk pantat buah (blossom end rot).',
    spacing: '60 cm x 50 cm (24.000 tanaman/ha)',
    careGuide: 'Ikat batang ke ajir, pemangkasan tunas samping untuk memperbesar ukuran buah.',
    pestControl: 'Pengendalian ulat buah dengan Bt (Bacillus thuringiensis) & rotasi tanaman non-Solanaceae.',
    harvestTime: '60 - 75 HST',
    yieldEstimate: '35 - 55 ton/ha',
    capitalEstimate: 'Rp 40.000.000 / ha',
    profitPotential: 'Tinggi (ROI 80% - 140% per siklus 3 bulan)',
  },
  {
    slug: 'terong',
    name: 'Terong Ungu & Hijau',
    latinName: 'Solanum melongena',
    category: 'sayuran',
    varieties: 'Yuvita F1, Mustang, Terong Lalap Bulat',
    plantingMethod: 'Semai 25 hari di tray semai, pindah tanam saat memiliki 4 helai daun.',
    landPrep: 'Bedengan tinggi 30 cm dengan pupuk kandang 15 ton/ha.',
    soilType: 'Lempung subur kaya humus, pH 5.5 - 6.8',
    waterNeeds: 'Sedang, penyiraman rutin pagi/sore di fase pembesaran buah.',
    fertilizer: 'Kompos dasar + NPK 16-16-16 susulan tiap 14 hari.',
    spacing: '70 cm x 60 cm',
    careGuide: 'Pemasangan ajir penyangga, pangkas daun tua bagian bawah agar sirkulasi udara baik.',
    pestControl: 'Kendalikan kumbang daun & lalat buah dengan perangkap atraktan metil eugenol.',
    harvestTime: '55 - 65 HST',
    yieldEstimate: '30 - 45 ton/ha',
    capitalEstimate: 'Rp 28.000.000 / ha',
    profitPotential: 'Stabil & Menguntungkan (Panen kontinu hingga 4 bulan)',
  },
  {
    slug: 'kangkung',
    name: 'Kangkung Darat & Hidroponik',
    latinName: 'Ipomoea aquatica',
    category: 'sayuran',
    varieties: 'Bangkok LP-1, Kangkung Darat Unggul',
    plantingMethod: 'Tanam benih langsung (tugal atau larikan) atau sistem rakit apung hidroponik.',
    landPrep: 'Gemburkan bedengan halus tanpa gumpalan, campurkan pupuk kandang.',
    soilType: 'Lempung berhumus lembap, pH 5.5 - 7.0',
    waterNeeds: 'Tinggi, penyiraman setiap hari (pagi & sore) bila kemarau.',
    fertilizer: 'Kompos 10 ton/ha + Urea/ZA ringan pada 10 HST atau AB Mix 900 ppm (hidroponik).',
    spacing: '15 cm x 15 cm (atau baris 20 cm)',
    careGuide: 'Penyiangan gulma usia 10 HST.',
    pestControl: 'Semprot pestisida nabati daun sirsak untuk ulat grayak & belalang.',
    harvestTime: '21 - 28 HST (perputaran modal sangat cepat)',
    yieldEstimate: '15 - 22 ton/ha',
    capitalEstimate: 'Rp 8.000.000 - Rp 12.000.000 / ha',
    profitPotential: 'Perputaran Kas Harian Cepat (ROI 100%+ per bulan)',
  },
  {
    slug: 'bayam',
    name: 'Bayam Hijau & Bayam Merah',
    latinName: 'Amaranthus tricolor',
    category: 'sayuran',
    varieties: 'Maestro, Bayam Merah Mira, Bayam Jepang (Horenso)',
    plantingMethod: 'Sebar benih merata dicampur pasir halus atau sistem NFT hidroponik.',
    landPrep: 'Bedengan halus lebar 120 cm dicampur kompos fermentasi.',
    soilType: 'Gembur subur berdrainase baik, pH 6.0 - 7.0',
    waterNeeds: 'Sedang-Tinggi, siram kabut halus agar benih tidak hanyut.',
    fertilizer: 'Pupuk organik cair (POC) & NPK seimbang dosis ringan di hari ke-10.',
    spacing: 'Tabur larikan jarak antar baris 15 cm',
    careGuide: 'Penjarangan tanaman bila terlalu rapat untuk pertumbuhan optimal.',
    pestControl: 'Jaring pelindung serangga (insect net) atau ekstrak bawang putih.',
    harvestTime: '22 - 30 HST',
    yieldEstimate: '12 - 18 ton/ha',
    capitalEstimate: 'Rp 7.500.000 / ha',
    profitPotential: 'Cepat & Stabil untuk pasokan pasar modern & tradisional',
  },
  {
    slug: 'sawi',
    name: 'Sawi Hijau (Caisim) & Pakcoy',
    latinName: 'Brassica rapa',
    category: 'sayuran',
    varieties: 'Tosakan, Shinta, Pakcoy Nauli F1',
    plantingMethod: 'Semai 14 hari lalu pindah tanam ke bedengan atau netpot hidroponik.',
    landPrep: 'Bedengan 100 cm dengan kompos 10 ton/ha.',
    soilType: 'Lempung berpasir gembur, pH 6.0 - 6.8',
    waterNeeds: 'Sedang-Tinggi; membutuhkan kelembapan konsisten.',
    fertilizer: 'NPK 16-16-16 minggu ke-2 atau nutrisi hidroponik EC 1.6 mS/cm.',
    spacing: '20 cm x 20 cm',
    careGuide: 'Pencahayaan penuh minimal 6 jam/hari agar batang kokoh dan tidak etiolasi.',
    pestControl: 'Kendalikan ulat krop (Plutella) dengan Bacillus thuringiensis.',
    harvestTime: '30 - 40 HST',
    yieldEstimate: '20 - 30 ton/ha',
    capitalEstimate: 'Rp 14.000.000 / ha',
    profitPotential: 'Tinggi dengan panen 8-9 kali setahun',
  },
  {
    slug: 'kol',
    name: 'Kol / Kubis Dataran Tinggi & Rendah',
    latinName: 'Brassica oleracea var. capitata',
    category: 'sayuran',
    varieties: 'Green Coronet, Grand 11, Kubis Ungu',
    plantingMethod: 'Semai 25-30 hari di polybag kecil, pindah tanam pagi/sore.',
    landPrep: 'Olah tanah dalam, tambahkan dolomit untuk cegah akar gada (clubroot).',
    soilType: 'Andosol / latosol subur sejuk, pH 6.0 - 6.8',
    waterNeeds: 'Sedang-Tinggi saat pembentukan krop.',
    fertilizer: 'Kompos 20 ton/ha + NPK + unsur mikro Boron & Molibdenum.',
    spacing: '50 cm x 50 cm',
    careGuide: 'Pembumbunan pangkal batang dan pembersihan gulma pada umur 3 & 6 minggu.',
    pestControl: 'Rotasi dengan kacang-kacangan & semprot bio-fungisida anti akar gada.',
    harvestTime: '70 - 90 HST',
    yieldEstimate: '40 - 60 ton/ha',
    capitalEstimate: 'Rp 32.000.000 / ha',
    profitPotential: 'Tinggi untuk pasar ekspor & grosir sayur',
  },
  {
    slug: 'wortel',
    name: 'Wortel Organik & Kuroda',
    latinName: 'Daucus carota',
    category: 'sayuran',
    varieties: 'New Kuroda, Nantes, Wortel Brastagi',
    plantingMethod: 'Sebar benih langsung pada alur sedalam 1 cm di bedengan gembur.',
    landPrep: 'Tanah WAJIB digemburkan sedalam 35-40 cm bebas batu/kerikil agar umbi lurus.',
    soilType: 'Lempung berpasir (Andosol), pH 6.0 - 6.8',
    waterNeeds: 'Sedang, penyiraman merata tanpa memadatkan tanah.',
    fertilizer: 'Kompos matang sempurna (pupuk mentah membuat umbi bercabang) + Kalium.',
    spacing: '20 cm antar baris, penjarangan 8 cm dalam baris',
    careGuide: 'Penjarangan pada umur 30 HST dan pembumbunan bahu umbi agar tidak menghijau.',
    pestControl: 'Drainase baik untuk cegah busuk lunak & nematoda dengan tanaman marigold.',
    harvestTime: '85 - 105 HST',
    yieldEstimate: '25 - 38 ton/ha',
    capitalEstimate: 'Rp 24.000.000 / ha',
    profitPotential: 'Stabil & Permintaan Industri Makanan Tinggi',
  },
  {
    slug: 'kentang',
    name: 'Kentang Granola & Industri',
    latinName: 'Solanum tuberosum',
    category: 'sayuran',
    varieties: 'Granola L, Atlantic (keripik), Medians',
    plantingMethod: 'Tanam umbi bibit bertunas (G2/G3) sedalam 8-10 cm menghadap ke atas.',
    landPrep: 'Bajak dalam + guludan tinggi 35 cm agar umbi berkembang leluasa.',
    soilType: 'Andosol gembur dataran tinggi (>900 mdpl), pH 5.5 - 6.5',
    waterNeeds: 'Sedang, kritis pada fase inisiasi umbi (35-65 HST).',
    fertilizer: 'Pupuk kandang 20 ton/ha + NPK + KCl/ZK tinggi untuk rendemen pati.',
    spacing: '70 cm x 30 cm',
    careGuide: 'Pembumbunan di umur 30 & 45 HST agar umbi tidak terkena sinar matahari (solanin).',
    pestControl: 'Pantau busuk daun (Phytophthora) di musim hujan dengan aplikasi preventif tepat jadwal.',
    harvestTime: '95 - 110 HST',
    yieldEstimate: '22 - 32 ton/ha',
    capitalEstimate: 'Rp 65.000.000 / ha (termasuk umbi bibit bersertifikat)',
    profitPotential: 'Tinggi (Omzet Rp 180 - 280 juta/ha)',
  },
  {
    slug: 'mentimun',
    name: 'Mentimun Lalap & Kyuri Jepang',
    latinName: 'Cucumis sativus',
    category: 'sayuran',
    varieties: 'Baby Mentimun, Zatavy F1, Kyuri Roberto',
    plantingMethod: 'Tanam benih langsung 2 biji/lubang sedalam 2 cm di bedengan mulsa.',
    landPrep: 'Bedengan 100 cm + kompos + pemasangan ajir & jaring rambat (trellis).',
    soilType: 'Lempung berpasir subur, pH 6.0 - 7.0',
    waterNeeds: 'Tinggi (buah 95% air), siram teratur tiap hari saat berbuah.',
    fertilizer: 'NPK 16-16-16 kocor 7 hari sekali sejak umur 14 HST.',
    spacing: '60 cm x 40 cm',
    careGuide: 'Arahkan sulur memanjat jaring dan pangkas 3 cabang paling bawah.',
    pestControl: 'Kendalikan kumbang daun & embun bulu (downy mildew) dengan sirkulasi udara baik.',
    harvestTime: '35 - 42 HST (panen harian)',
    yieldEstimate: '30 - 50 ton/ha',
    capitalEstimate: 'Rp 22.000.000 / ha',
    profitPotential: 'Tinggi & Panen Cepat (35 Hari)',
  },
  {
    slug: 'bawang',
    name: 'Bawang Merah & Bawang Putih',
    latinName: 'Allium cepa / Allium sativum',
    category: 'sayuran',
    varieties: 'Bima Brebes, Bauji, Tajuk, Putih Lumbu Hijau',
    plantingMethod: 'Tanam umbi bibit sehat (atau TSS/biji) dengan 3/4 bagian masuk tanah.',
    landPrep: 'Bedengan dengan parit drainase dalam 40 cm + dolomit.',
    soilType: 'Lempung berpasir gembur full sun, pH 5.8 - 6.5',
    waterNeeds: 'Tinggi pada fase vegetatif & pembentukan umbi, kurangi menjelang panen.',
    fertilizer: 'SP-36 dasar + NPK + ZA + KCl untuk bobot dan daya simpan umbi.',
    spacing: '15 cm x 20 cm',
    careGuide: 'Penyiangan intensif karena perakaran dangkal.',
    pestControl: 'Perangkap lampu (light trap) untuk ngengat ulat bawang (Spodoptera exigua).',
    harvestTime: '60 - 70 HST (Bawang Merah) / 100-120 HST (Bawang Putih)',
    yieldEstimate: '12 - 18 ton/ha umbi kering panen',
    capitalEstimate: 'Rp 75.000.000 / ha',
    profitPotential: 'Sangat Tinggi (Komoditas strategis bernilai jual tinggi)',
  },
  {
    slug: 'jagung-manis',
    name: 'Jagung Manis (Sweet Corn)',
    latinName: 'Zea mays saccharata',
    category: 'sayuran',
    varieties: 'Bonanza F1, Talenta, Paragon',
    plantingMethod: 'Tugal langsung 1-2 biji per lubang sedalam 3-4 cm.',
    landPrep: 'Olah tanah minimum atau bajak ringan + saluran pembuangan air.',
    soilType: 'Lempung hingga latosol gembur, pH 5.5 - 7.0',
    waterNeeds: 'Tinggi saat fase pembungaan & pengisian tongkol (45-60 HST).',
    fertilizer: 'Urea + NPK Phonska pada 10 HST & 30 HST.',
    spacing: '70 cm x 25 cm',
    careGuide: 'Pembumbunan batang usia 25 HST agar tahan rebah.',
    pestControl: 'Pengendalian ulat grayak FAW dengan pestisida hayati tepat di pucuk daun.',
    harvestTime: '68 - 75 HST',
    yieldEstimate: '14 - 18 ton tongkol berkelobot/ha',
    capitalEstimate: 'Rp 14.000.000 / ha',
    profitPotential: 'Baik & Pasar Konsumen Luas',
  },
  {
    slug: 'selada',
    name: 'Selada Hidroponik & Romaine',
    latinName: 'Lactuca sativa',
    category: 'sayuran',
    varieties: 'Jonction RZ, Butterhead, Romaine, Lollo Rossa',
    plantingMethod: 'Semai di rockwool selama 12-14 hari lalu pindahkan ke sistem NFT/DFT.',
    landPrep: 'Greenhouse naungan UV 14% dengan instalasi pipa/gully dan tandon nutrisi.',
    soilType: 'Media rockwool / cocopeat steril hidroponik, pH larutan 5.8 - 6.2',
    waterNeeds: 'Sirkulasi air nutrisi kontinu 24 jam (atau timer 15 menit on/off).',
    fertilizer: 'Larutan AB Mix sayuran daun 600 - 950 ppm.',
    spacing: '20 cm x 20 cm pada netpot',
    careGuide: 'Pantau TDS, pH air, dan suhu tandon (< 26°C) untuk cegah busuk akar.',
    pestControl: 'Insect screen 50 mesh pada greenhouse bebas pestisida kimia.',
    harvestTime: '35 - 42 hari sejak semai',
    yieldEstimate: '150 - 250 gram per tanaman (bebas residu pestisida)',
    capitalEstimate: 'Rp 25.000.000 untuk greenhouse 1.000 lubang tanam',
    profitPotential: 'Premium (Harga jual supermarket & hotel 2-3x lipat sayur biasa)',
  },
  {
    slug: 'brokoli',
    name: 'Brokoli & Kembang Kol',
    latinName: 'Brassica oleracea var. italica',
    category: 'sayuran',
    varieties: 'Green Magic, Sakata, Lucky',
    plantingMethod: 'Semai 25 hari, pindah tanam di dataran sejuk (700-1.500 mdpl).',
    landPrep: 'Bedengan gembur kaya kompos + dolomit.',
    soilType: 'Andosol kaya humus, pH 6.0 - 6.8',
    waterNeeds: 'Tinggi & stabil tanpa genangan.',
    fertilizer: 'NPK + Boron (kekurangan Boron menyebabkan batang berongga).',
    spacing: '50 cm x 50 cm',
    careGuide: 'Pembersihan gulma & pengikatan daun penutup bunga bila diperlukan.',
    pestControl: 'Pestisida nabati & pengamatan ulat krop sejak dini.',
    harvestTime: '60 - 75 HST',
    yieldEstimate: '18 - 25 ton/ha',
    capitalEstimate: 'Rp 30.000.000 / ha',
    profitPotential: 'Tinggi di segmen pasar horeka & ekspor',
  },

  // 2. BUAH-BUAHAN
  {
    slug: 'mangga',
    name: 'Mangga Harumanis & Chokanan',
    latinName: 'Mangifera indica',
    category: 'buah',
    varieties: 'Harumanis 143, Gedong Gincu, Chokanan, Irwin Ungu',
    plantingMethod: 'Bibit okulasi/sambung pucuk ditanam di lubang 60x60x60 cm.',
    landPrep: 'Siapkan lubang tanam 2 minggu sebelumnya dengan kompos 20 kg + kapur.',
    soilType: 'Lempung berpasir drainase baik, pH 5.5 - 7.0',
    waterNeeds: 'Membutuhkan periode kering 2-3 bulan untuk memicu pembungaan serempak.',
    fertilizer: 'NPK seimbang fase vegetatif, NPK tinggi Kalium + KNO3 menjelang bunga.',
    spacing: '8 m x 8 m (atau 5 m x 5 m sistem UHD/pangkasan pendek)',
    careGuide: 'Pemangkasan bentuk 1-3-9 cabang, pembungkusan buah (brongsong) saat sebesar telur ayam.',
    pestControl: 'Perangkap lalat buah & pembersihan ranting berpenyakit.',
    harvestTime: 'Tahun ke-3 mulai berbuah (panen 95-110 hari setelah bunga mekar)',
    yieldEstimate: '12 - 20 ton/ha/tahun saat dewasa',
    capitalEstimate: 'Rp 35.000.000 / ha investasi awal',
    profitPotential: 'Tinggi Jangka Panjang (Produktif > 25 tahun)',
  },
  {
    slug: 'durian',
    name: 'Durian Musang King, Bawor & Montong',
    latinName: 'Durio zibethinus',
    category: 'buah',
    varieties: 'Musang King (D197), Duri Hitam (Ochee), Bawor, Montong',
    plantingMethod: 'Tanam bibit kaki ganda/okulasi di atas gundukan tanah (busut) setinggi 40-60 cm.',
    landPrep: 'Buat sistem busut & parit drainase agar akar tidak pernah tergenang air.',
    soilType: 'Lempung berpasir dalam & gembur, pH 5.5 - 6.5',
    waterNeeds: 'Tinggi namun anti-genangan; irigasi sprinkler/drip sangat disarankan.',
    fertilizer: 'Kompos matang 30 kg/pohon + NPK 16-16-16 + Asam Humat & NPK 12-12-17-2.',
    spacing: '8 m x 8 m hingga 10 m x 10 m',
    careGuide: 'Pemangkasan cabang air agar sinar matahari menembus tajuk; penjarangan bunga.',
    pestControl: 'Kendalikan penggerek batang & penyakit busuk akar Phytophthora dengan drainase & fungisida hayati.',
    harvestTime: '4 - 5 tahun mulai produksi (115 hari sejak bunga mekar)',
    yieldEstimate: '50 - 120 buah/pohon dewasa/tahun',
    capitalEstimate: 'Rp 55.000.000 / ha (tahun 1-3)',
    profitPotential: 'Sangat Tinggi (Ekspor & Agrowisata Premium)',
  },
  {
    slug: 'alpukat',
    name: 'Alpukat Mentega, Hass & Miki',
    latinName: 'Persea americana',
    category: 'buah',
    varieties: 'Alpukat Miki, Aligator, Hass (Ekspor), Kendil',
    plantingMethod: 'Bibit sambung pucuk ditanam pada lubang 60x60 cm dengan sedikit gundukan.',
    landPrep: 'Pastikan lahan tidak tergenang saat hujan lebat.',
    soilType: 'Lempung gembur berdrainase sangat baik, pH 5.5 - 6.5',
    waterNeeds: 'Sedang-Tinggi; sensitif terhadap kekeringan saat pengisian buah.',
    fertilizer: 'Kompos + NPK + Boron & Seng untuk mencegah buah rontok.',
    spacing: '6 m x 6 m (277 pohon/ha)',
    careGuide: 'Topping di ketinggian 3-4 meter agar panen mudah dan tajuk melebar.',
    pestControl: 'Pengendalian ulat kipas & antraknosa buah.',
    harvestTime: '3 - 4 tahun mulai panen',
    yieldEstimate: '15 - 25 ton/ha/tahun',
    capitalEstimate: 'Rp 32.000.000 / ha',
    profitPotential: 'Tinggi & Pasar Superfood Global Terus Tumbuh',
  },
  {
    slug: 'rambutan',
    name: 'Rambutan Binjai & Rapiah',
    latinName: 'Nephelium lappaceum',
    category: 'buah',
    varieties: 'Binjai, Rapiah, Lebak Bulus',
    plantingMethod: 'Bibit cangkok atau okulasi ditanam di awal musim hujan.',
    landPrep: 'Lubang tanam 60x60x60 cm dengan kompos & dolomit.',
    soilType: 'Lempung kaya bahan organik, pH 5.0 - 6.5',
    waterNeeds: 'Tinggi pada musim kemarau muda, butuh kering singkat menjelang bunga.',
    fertilizer: 'Pupuk kandang 2x setahun + NPK buah.',
    spacing: '8 m x 8 m',
    careGuide: 'Pangkas ranting pascapanen agar tunas produktif tumbuh seragam.',
    pestControl: 'Kendalikan penggerek buah & kutu putih.',
    harvestTime: '3 - 4 tahun tanam bibit okulasi',
    yieldEstimate: '10 - 16 ton/ha/tahun',
    capitalEstimate: 'Rp 24.000.000 / ha',
    profitPotential: 'Stabil untuk pasar buah segar & olahan kaleng',
  },
  {
    slug: 'pisang',
    name: 'Pisang Cavendish & Raja Bulu',
    latinName: 'Musa acuminata',
    category: 'buah',
    varieties: 'Cavendish Sunpride, Raja Bulu, Barangan, Kepok Tanjung',
    plantingMethod: 'Tanam bibit kultur jaringan bebas layu Fusarium pada lubang 50x50 cm.',
    landPrep: 'Pengolahan lahan bebas gulma, aplikasi Trichoderma di lubang tanam.',
    soilType: 'Subur berhumus dan berdrainase baik, pH 5.5 - 7.0',
    waterNeeds: 'Tinggi (daun lebar menguapkan banyak air), siram rutin di musim kemarau.',
    fertilizer: 'NPK + KCl tinggi (pisang sangat menyukai unsur Kalium).',
    spacing: '2.5 m x 2.5 m (1.600 rumpun/ha)',
    careGuide: 'Pengaturan anakan (1 induk + 1 anak + 1 cucu), potong jantung pisang & bungkus tandan.',
    pestControl: 'Sanitasi alat potong dengan disinfektan untuk cegah penyakit layu Panama.',
    harvestTime: '9 - 11 bulan panen pertama, berikutnya setiap 6-7 bulan',
    yieldEstimate: '35 - 50 ton/ha/tahun',
    capitalEstimate: 'Rp 42.000.000 / ha',
    profitPotential: 'Tinggi & Panen Sepanjang Tahun',
  },
  {
    slug: 'jeruk',
    name: 'Jeruk Keprok, Siem & Lemon California',
    latinName: 'Citrus reticulata / Citrus limon',
    category: 'buah',
    varieties: 'Siem Madu, Keprok Batu 55, Dekopon, Lemon California',
    plantingMethod: 'Tanam bibit okulasi bebas CVPD bersertifikat.',
    landPrep: 'Bedengan/guludan tinggi agar leher akar aman dari busuk pangkal.',
    soilType: 'Lempung berpasir gembur, pH 5.5 - 6.5',
    waterNeeds: 'Sedang-Tinggi saat pembesaran buah.',
    fertilizer: 'NPK + Magnesium + unsur mikro Zn & Fe.',
    spacing: '4 m x 4 m (625 pohon/ha)',
    careGuide: 'Pemangkasan cabang kering dan penjarangan buah agar ukuran seragam.',
    pestControl: 'Kendalikan kutu loncat (Diaphorina citri) vektor CVPD secara disiplin.',
    harvestTime: '2.5 - 3 tahun',
    yieldEstimate: '20 - 30 ton/ha/tahun',
    capitalEstimate: 'Rp 38.000.000 / ha',
    profitPotential: 'Tinggi (konsumsi harian & industri minuman)',
  },
  {
    slug: 'apel',
    name: 'Apel Manalagi, Fuji & Anna',
    latinName: 'Malus domestica',
    category: 'buah',
    varieties: 'Manalagi, Rome Beauty, Anna, Fuji (Iklim Sejuk/Subtropis)',
    plantingMethod: 'Bibit okulasi pada batang bawah tahan penyakit akar.',
    landPrep: 'Terasering pada lahan miring dataran tinggi sejuk (>900 mdpl).',
    soilType: 'Andosol / regosol kaya humus berdrainase baik, pH 6.0 - 6.8',
    waterNeeds: 'Sedang, irigasi teratur setelah perompesan daun.',
    fertilizer: 'Kompos + NPK seimbang + Kalsium.',
    spacing: '3 m x 3 m',
    careGuide: 'Teknik pelengkungan cabang & perompesan daun (defoliasi) untuk memicu bunga di daerah tropis.',
    pestControl: 'Pengendalian kutu daun, embun tepung & lalat buah.',
    harvestTime: '2x setahun (120 hari setelah bunga mekar)',
    yieldEstimate: '18 - 28 ton/ha/tahun',
    capitalEstimate: 'Rp 48.000.000 / ha',
    profitPotential: 'Tinggi (Buah meja & agrowisata petik apel)',
  },
  {
    slug: 'anggur',
    name: 'Anggur Impor Meja (Jupiter, Ninel, Shine Muscat)',
    latinName: 'Vitis vinifera',
    category: 'buah',
    varieties: 'Jupiter Seedless, Ninel, Transfiguration, Shine Muscat',
    plantingMethod: 'Tanam bibit grafting di media porous (sekam bakar + kompos + pasir + tanah).',
    landPrep: 'Bangun para-para/trellis & naungan atap UV (di daerah curah hujan tinggi).',
    soilType: 'Sangat porous kaya kalsium, pH 6.0 - 7.0',
    waterNeeds: 'Sedang, stres air ringan sebelum pemangkasan pembuahan.',
    fertilizer: 'NPK vegetatif lalu MKP + KNO3 + Boron saat pembuahan.',
    spacing: '3 m x 3 m per pohon sistem para-para',
    careGuide: 'Pangkas tersier (pruning pembuahan) + penjarangan berry agar dompol rapi dan manis (>18 Brix).',
    pestControl: 'Jaga daun kering dengan atap UV untuk tekan jamur karat & embun tepung.',
    harvestTime: '8 - 10 bulan sejak tanam pertama, siklus panen tiap 4-5 bulan',
    yieldEstimate: '10 - 20 kg per pohon per siklus',
    capitalEstimate: 'Rp 15.000.000 - Rp 25.000.000 per 1.000 m² green/UV house',
    profitPotential: 'Sangat Tinggi (Harga jual Rp 65.000 - Rp 150.000/kg)',
  },
  {
    slug: 'semangka',
    name: 'Semangka Non-Biji & Inul Kuning',
    latinName: 'Citrullus lanatus',
    category: 'buah',
    varieties: 'Amara F1 (Non-Biji), Madrid, Inul Kuning',
    plantingMethod: 'Semai 10 hari, pindah tanam ke bedengan lebar bermulsa.',
    landPrep: 'Bedengan lebar 2.5 - 3 meter menghadap sinar matahari penuh.',
    soilType: 'Berpasir subur drainase sempurna, pH 6.0 - 6.8',
    waterNeeds: 'Tinggi saat pembesaran buah, kurangi 10 hari sebelum panen agar manis.',
    fertilizer: 'NPK + Kalium Nitrat (KNO3 Putih) untuk meningkatkan kadar gula.',
    spacing: '3 m x 0.8 m',
    careGuide: 'Penyerbukan manual pagi hari (khusus non-biji dengan bantuan varietas berbiji), seleksi 1-2 buah terbaik/tanaman.',
    pestControl: 'Kendalikan kutu daun & virus gemini sejak pembibitan.',
    harvestTime: '60 - 68 HST',
    yieldEstimate: '25 - 35 ton/ha',
    capitalEstimate: 'Rp 22.000.000 / ha',
    profitPotential: 'Tinggi & Siklus Cepat (2 Bulan)',
  },
  {
    slug: 'melon',
    name: 'Melon Golden, Rock Melon & Intanon Greenhouse',
    latinName: 'Cucumis melo',
    category: 'buah',
    varieties: 'Golden Alisha, Intanon RZ, Rock Melon Sakata',
    plantingMethod: 'Semai 12 hari, pindah ke polybag cocopeat hidroponik drip atau bedengan mulsa.',
    landPrep: 'Greenhouse dengan instalasi tali gantung vertikal.',
    soilType: 'Cocopeat + arang sekam / tanah gembur, pH 6.0 - 6.8',
    waterNeeds: 'Terkontrol drip irrigation (1 - 1.8 liter/hari sesuai fase).',
    fertilizer: 'AB Mix buah / NPK + Kalsium + Kalium Sulfat.',
    spacing: '50 cm x 50 cm (dalam greenhouse gantung vertikal)',
    careGuide: 'Sisakan 1 buah di ruas ke-9 s/d ke-12, topping di daun ke-25, hentikan siram berlebih saat pematangan.',
    pestControl: 'Greenhouse kedap serangga menekan lalat buah & kutu kebul.',
    harvestTime: '65 - 75 HST',
    yieldEstimate: '1.5 - 2.2 kg per buah (bisa 2.500 tanaman / 1.000 m²)',
    capitalEstimate: 'Rp 28.000.000 per siklus greenhouse 1.000 m²',
    profitPotential: 'Sangat Tinggi (Grade A supermarket Rp 30.000 - 50.000/kg)',
  },
  {
    slug: 'stroberi',
    name: 'Stroberi Dataran Tinggi (Mencir & Sagahonoka)',
    latinName: 'Fragaria × ananassa',
    category: 'buah',
    varieties: 'Mencir, California, Sagahonoka, Sweet Charlie',
    plantingMethod: 'Tanam anakan stolon sehat pada polybag/talang gantung media sekam bakar + cocopeat.',
    landPrep: 'Sistem bedengan bertingkat atau rak vertikal dalam greenhouse sejuk.',
    soilType: 'Porous kaya organik, pH 5.5 - 6.2',
    waterNeeds: 'Teratur tiap pagi tanpa membasahi bunga & buah langsung.',
    fertilizer: 'AB Mix buah / NPK tinggi Fosfor & Kalium.',
    spacing: '25 cm x 25 cm',
    careGuide: 'Pangkas stolon yang tidak diperlukan agar energi fokus ke pembesaran buah.',
    pestControl: 'Kendalikan tungau & jamur abu-abu (Botrytis) dengan kebersihan daun tua.',
    harvestTime: '60 - 75 HST (panen berkelanjutan tiap 2-3 hari)',
    yieldEstimate: '400 - 700 gram/tanaman/musim',
    capitalEstimate: 'Rp 30.000.000 per 1.000 m²',
    profitPotential: 'Tinggi (Buah segar & paket wisata petik stroberi)',
  },
  {
    slug: 'nanas',
    name: 'Nanas Madu & Smooth Cayenne',
    latinName: 'Ananas comosus',
    category: 'buah',
    varieties: 'Nanas Madu Pemalang, Queen, MD2 Super Sweet',
    plantingMethod: 'Tanam tunas mahkota atau anakan batang langsung di bedengan.',
    landPrep: 'Olah tanah + buat alur drainase; nanas tahan lahan agak masam.',
    soilType: 'Berpasir hingga latosol gembur, pH 4.5 - 6.0',
    waterNeeds: 'Rendah-Sedang (sangat toleran kering).',
    fertilizer: 'NPK + Urea + KCl diaplikasikan pada ketiak daun.',
    spacing: '60 cm x 35 cm (45.000 - 55.000 tanaman/ha)',
    careGuide: 'Perangsangan pembungaan serempak menggunakan etilen/karbit pada umur 10-12 bulan.',
    pestControl: 'Kendalikan kutu putih (mealybug) agar terhindar dari penyakit layu.',
    harvestTime: '14 - 16 bulan sejak tanam',
    yieldEstimate: '45 - 70 ton/ha',
    capitalEstimate: 'Rp 35.000.000 / ha',
    profitPotential: 'Tinggi untuk pasar segar & ekspor kaleng',
  },
  {
    slug: 'pepaya',
    name: 'Pepaya Kalina (IPB-9) & Red Lady',
    latinName: 'Carica papaya',
    category: 'buah',
    varieties: 'Kalina IPB-9, Red Lady, Bangkok',
    plantingMethod: 'Semai benih di polybag 45 hari hingga tinggi 20 cm, tanam 1-2 bibit/lubang lalu seleksi hermafrodit.',
    landPrep: 'Buat gundukan & parit dalam; akar pepaya tidak tahan tergenang 24 jam.',
    soilType: 'Gembur kaya humus, pH 6.0 - 7.0',
    waterNeeds: 'Sedang-Tinggi namun wajib tuntas.',
    fertilizer: 'Kompos 20 kg/lubang + NPK + Boron tiap bulan.',
    spacing: '2.5 m x 2.5 m (1.600 pohon/ha)',
    careGuide: 'Buang tanaman jantan/bunga abnormal, pertahankan 1 tanaman hermafrodit (buah lonjong) per lubang.',
    pestControl: 'Kendalikan kutu putih pepaya (Paracoccus) & tungau.',
    harvestTime: '7 - 8 bulan mulai panen, berlanjut tiap minggu selama 2-3 tahun',
    yieldEstimate: '60 - 90 ton/ha/tahun',
    capitalEstimate: 'Rp 28.000.000 / ha',
    profitPotential: 'Sangat Cepat Balik Modal untuk Tanaman Buah',
  },
  {
    slug: 'kelapa',
    name: 'Kelapa Genjah Entog & Kelapa Dalam',
    latinName: 'Cocos nucifera',
    category: 'buah',
    varieties: 'Kelapa Genjah Pandan Wangi, Genjah Entog, Kelapa Hibrida',
    plantingMethod: 'Tanam bibit bertunas tinggi 60 cm pada lubang 80x80x80 cm.',
    landPrep: 'Bersihkan lahan dan buat lubang tanam dengan campuran kompos.',
    soilType: 'Berpasir pesisir hingga aluvial subur, pH 5.5 - 7.5',
    waterNeeds: 'Sedang-Tinggi (curah hujan 1.500 - 2.500 mm/tahun).',
    fertilizer: 'NPK + Kieserit + Borat setiap 6 bulan.',
    spacing: '7 m x 7 m (Genjah) atau 9 m x 9 m (Kelapa Dalam)',
    careGuide: 'Pembersihan pelepah tua & sanitasi tajuk.',
    pestControl: 'Kendalikan kumbang tanduk (Oryctes) dengan feromon trap & jamur Metarhizium.',
    harvestTime: '3 - 4 tahun (Genjah)',
    yieldEstimate: '80 - 140 butir/pohon/tahun',
    capitalEstimate: 'Rp 25.000.000 / ha',
    profitPotential: 'Jangka Panjang Stabil (Air kelapa muda, kopra, VCO, gula semut)',
  },

  // 3. TANAMAN PERKEBUNAN
  {
    slug: 'kelapa-sawit',
    name: 'Kelapa Sawit Unggul',
    latinName: 'Elaeis guineensis',
    category: 'perkebunan',
    varieties: 'Marihat PPKS (DxP Simalungun, Yangambi), Socfindo, Topaz',
    plantingMethod: 'Pembibitan pre-nursery 3 bulan & main-nursery 9 bulan menggunakan bibit bersertifikat resmi, lalu tanam lapangan.',
    landPrep: 'Pembuatan teras kontur (jika miring), drainase, dan tanam kacangan penutup tanah (Mucuna bracteata).',
    soilType: 'Latosol, podsolik hingga gambut terkelola, pH 4.5 - 6.0',
    waterNeeds: 'Curah hujan ideal 2.000 - 2.500 mm/tahun merata.',
    fertilizer: 'Urea, RP (Rock Phosphate), MOP (KCl), Kieserit & Borate berdasarkan analisis daun (LSU).',
    spacing: '9 m x 9 m x 9 m pola segitiga sama sisi (~136 - 143 pokok/ha)',
    careGuide: 'Kastrasi bunga muda (bulan 14-20), tunas pelepah (pruning) 40-48 pelepah, pengendalian gulma piringan.',
    pestControl: 'Burung hantu (Tyto alba) untuk tikus, musuh alami untuk ulat api.',
    harvestTime: '30 - 36 bulan mulai panen (TM1), produktif hingga 25 tahun',
    yieldEstimate: '22 - 32 ton TBS/ha/tahun pada umur prima',
    capitalEstimate: 'Rp 45.000.000 - Rp 65.000.000 / ha hingga menghasilkan',
    profitPotential: 'Industri Perkebunan Skala Besar Berkelanjutan',
  },
  {
    slug: 'kopi',
    name: 'Kopi Arabika & Robusta Nusantara',
    latinName: 'Coffea arabica / Coffea canephora',
    category: 'perkebunan',
    varieties: 'Arabika Gayo 1, Sigarar Utang, Robusta Tugusari, Liberika',
    plantingMethod: 'Tanam bibit naungan di bawah pohon pelindung (lamtoro/dadap) pada lubang 60x60 cm.',
    landPrep: 'Siapkan pohon penaung 1 tahun sebelumnya dan lubang kompos 3 bulan sebelum tanam.',
    soilType: 'Vulkanik kaya bahan organik, pH 5.5 - 6.5 (Arabika >900 mdpl; Robusta 300-800 mdpl)',
    waterNeeds: '1.500 - 2.500 mm/tahun dengan 2-3 bulan agak kering untuk stimulasi bunga.',
    fertilizer: 'Kompos kulit kopi + NPK + Kalium setelah panen raya.',
    spacing: '2.5 m x 2.5 m (1.600 pohon/ha)',
    careGuide: 'Pemangkasan bentuk, pangkas produksi (wuwung/balik), dan pemeliharaan penaung.',
    pestControl: 'Perangkap Hypothenemus hampei (PBKo) & pengolahan pascapanen petik merah.',
    harvestTime: '2.5 - 3 tahun',
    yieldEstimate: '1.2 - 2.5 ton green bean/ha/tahun',
    capitalEstimate: 'Rp 30.000.000 / ha',
    profitPotential: 'Sangat Tinggi untuk Specialty Coffee & Ekspor Global',
  },
  {
    slug: 'kakao',
    name: 'Kakao / Cokelat Sambung Pucuk',
    latinName: 'Theobroma cacao',
    category: 'perkebunan',
    varieties: 'MCC 02, Sulawesi 1, Sulawesi 2, Criollo Mulia',
    plantingMethod: 'Tanam bibit klon unggul di bawah naungan pisang atau gliricidia.',
    landPrep: 'Drainase teratur dan pemupukan lubang tanam dengan kompos.',
    soilType: 'Lempung subur berhumus, pH 5.5 - 6.8',
    waterNeeds: 'Tinggi merata 1.800 - 2.500 mm/tahun.',
    fertilizer: 'NPK + Urea + KCl 2x/tahun + kompos kulit buah kakao.',
    spacing: '3 m x 3 m (1.111 pohon/ha)',
    careGuide: 'Pemangkasan bentuk & pemeliharaan rutin, panen sering & fermentasi biji 5-6 hari.',
    pestControl: 'Konsep PsPSP (Panen sering, Pemangkasan, Sanitasi, Pemupukan) untuk basmi penggerek buah kakao (PBK).',
    harvestTime: '2.5 - 3 tahun (klon sambung samping/pucuk)',
    yieldEstimate: '1.8 - 2.8 ton biji kering/ha/tahun',
    capitalEstimate: 'Rp 28.000.000 / ha',
    profitPotential: 'Sangat Tinggi (Permintaan cokelat dunia terus menanjak)',
  },
  {
    slug: 'teh',
    name: 'Teh Pegunungan (Assamica & Sinensis)',
    latinName: 'Camellia sinensis',
    category: 'perkebunan',
    varieties: 'GMB 7, Sinensis (Teh Hijau/Putih), Assamica',
    plantingMethod: 'Tanam bibit stek pucuk berumur 10-12 bulan pada kontur pegunungan sejuk.',
    landPrep: 'Buat terasering kontur pada lahan miring (>800 mdpl).',
    soilType: 'Andosol asam subur kaya bahan organik, pH 4.5 - 5.5',
    waterNeeds: 'Tinggi (kelembapan >70%, curah hujan >2.000 mm/tahun).',
    fertilizer: 'Urea / ZA + TSP + MOP setelah pemetikan & pangkasan.',
    spacing: '120 cm x 60 cm (baris ganda kontur)',
    careGuide: 'Pemangkasan meja petik setinggi pinggang agar pucuk muda mudah dipetik rutin (p+2).',
    pestControl: 'Kendalikan kepik penghisap Helopeltis secara mekanik dan musuh alami.',
    harvestTime: '2 - 3 tahun tanam, petik berulang tiap 10 - 14 hari',
    yieldEstimate: '2.5 - 4 ton teh kering/ha/tahun',
    capitalEstimate: 'Rp 36.000.000 / ha',
    profitPotential: 'Stabil untuk Pasar Industri Minuman & Ekspor Matcha/Orthodox',
  },
  {
    slug: 'karet',
    name: 'Karet Alam Klon Unggul (PB 260 / IRR)',
    latinName: 'Hevea brasiliensis',
    category: 'perkebunan',
    varieties: 'PB 260, IRR 112, BPM 24',
    plantingMethod: 'Tanam bibit okulasi mata tidur atau polybag payung dua di lubang 60x60 cm.',
    landPrep: 'Pembukaan lahan, penanaman penutup tanah leguminosa, dan ajir jarak tanam.',
    soilType: 'Podsolik merah kuning hingga latosol, pH 4.5 - 6.0',
    waterNeeds: '2.000 - 3.000 mm/tahun.',
    fertilizer: 'Urea + SP-36 + KCl tiap 6 bulan pada masa TBM.',
    spacing: '6 m x 3 m (555 pohon/ha)',
    careGuide: 'Buang tunas palsu di bawah pertautan okulasi, jaga kebersihan jalur sadap.',
    pestControl: 'Kendalikan Jamur Akar Putih (JAP) dengan belerang & Trichoderma.',
    harvestTime: '4.5 - 5 tahun saat lilit batang mencapai 45 cm (buka sadap)',
    yieldEstimate: '1.8 - 2.4 ton karet kering/ha/tahun',
    capitalEstimate: 'Rp 34.000.000 / ha selama TBM',
    profitPotential: 'Jangka Panjang Stabil (> 25 tahun masa sadap)',
  },
  {
    slug: 'tebu',
    name: 'Tebu Manis Bahan Baku Gula & Bioenergi',
    latinName: 'Saccharum officinarum',
    category: 'perkebunan',
    varieties: 'BL (Bululawang), PS 862, PSBM',
    plantingMethod: 'Tanam bibit bagal (2-3 mata tunas) atau bud chip secara berjajar di alur (juringan).',
    landPrep: 'Bajak dalam, buat juringan kedalaman 25-30 cm berjarak 110 cm.',
    soilType: 'Aluvial hingga grumosol subur berdrainase baik, pH 6.0 - 7.5',
    waterNeeds: 'Tinggi saat pertumbuhan batang, kering menjelang panen untuk naikkan rendemen gula.',
    fertilizer: 'ZA + Phonska + KCl dalam 2 tahap, diikuti pembumbunan.',
    spacing: '110 cm antar juringan',
    careGuide: 'Klentek (buang daun kering) agar batang matang merata & tidak menjadi sarang hama.',
    pestControl: 'Pelepasan parasitoid Trichogramma untuk penggerek pucuk/batang.',
    harvestTime: '11 - 12 bulan (bisa dikepras/ratoon hingga 3-4 kali)',
    yieldEstimate: '85 - 120 ton tebu/ha (rendemen gula 8-10%)',
    capitalEstimate: 'Rp 28.000.000 / ha',
    profitPotential: 'Tinggi dengan jaminan serapan pabrik gula nasional',
  },
  {
    slug: 'vanili',
    name: 'Vanili Planifolia (Emas Hijau Ekspor)',
    latinName: 'Vanilla planifolia',
    category: 'perkebunan',
    varieties: 'Vanili Anggrek Planifolia Unggul',
    plantingMethod: 'Tanam stek sulur 5-7 ruas pada pohon panjatan (gamal/kelor) dengan mulsa sabut kelapa.',
    landPrep: 'Siapkan tiang panjat hidup atau paranet naungan 50-60%.',
    soilType: 'Sangat gembur kaya mulsa daun/humus (akar dangkal), pH 6.0 - 7.0',
    waterNeeds: 'Sedang-Tinggi, butuh periode kering singkat untuk memicu bunga.',
    fertilizer: 'Kompos daun + pupuk organik cair semprot daun + MKP saat generatif.',
    spacing: '1.5 m x 2 m',
    careGuide: 'Lengkungkan sulur yang mencapai 1.5m ke bawah, lakukan polinasi/penyerbukan manual bunga pada pagi hari (06.00-10.00).',
    pestControl: 'Jaga kebersihan mulsa dan drainase untuk mencegah busuk batang Fusarium.',
    harvestTime: '2.5 - 3 tahun tanam, polong dipanen 8-9 bulan setelah polinasi lalu dicuring',
    yieldEstimate: '500 - 1.000 kg polong kering/ha/tahun (perawatan intensif)',
    capitalEstimate: 'Rp 40.000.000 / ha (termasuk naungan & tiang panjat)',
    profitPotential: 'Ekstrem Tinggi (Polong vanili kering ekspor bernilai jutaan rupiah/kg)',
  },
  {
    slug: 'lada',
    name: 'Lada Putih Muntok & Lada Hitam',
    latinName: 'Piper nigrum',
    category: 'perkebunan',
    varieties: 'Petaling 1, Natar 1, Lada Perdu',
    plantingMethod: 'Tanam stek sulur panjat berakar pada tajar (tiang panjat hidup atau mati).',
    landPrep: 'Siapkan guludan di sekitar tiang panjat & saluran drainase.',
    soilType: 'Gembur berdrainase baik, pH 5.5 - 6.5',
    waterNeeds: 'Tinggi merata, tidak boleh tergenang.',
    fertilizer: 'Kompos + NPK 12-12-17 + Kieserit.',
    spacing: '2.5 m x 2.5 m',
    careGuide: 'Ikat sulur muda ke tajar dan pangkas sulur gantung agar tajuk rimbun produktif.',
    pestControl: 'Pengendalian busuk pangkal batang (Phytophthora capsici) dengan bio-fungisida & drainase ketat.',
    harvestTime: '2.5 - 3 tahun',
    yieldEstimate: '1.5 - 3 ton lada kering/ha/tahun',
    capitalEstimate: 'Rp 35.000.000 / ha',
    profitPotential: 'Tinggi untuk Komoditas Rempah Ekspor Dunia',
  },
  {
    slug: 'cengkeh',
    name: 'Cengkeh Zanzibar & Sikotok',
    latinName: 'Syzygium aromaticum',
    category: 'perkebunan',
    varieties: 'Zanzibar, Siputih, Sikotok',
    plantingMethod: 'Tanam bibit polibag umur 18 bulan di lubang berpeneduh sementara.',
    landPrep: 'Lubang tanam 80x80x80 cm diisi kompos matang & top soil.',
    soilType: 'Latosol/andosol dalam tanpa lapisan cadas, pH 5.5 - 6.5',
    waterNeeds: 'Sedang-Tinggi pada 3 tahun pertama.',
    fertilizer: 'NPK + pupuk kandang 2x/tahun menjelang dan akhir musim hujan.',
    spacing: '7 m x 7 m hingga 8 m x 8 m',
    careGuide: 'Jaga kebersihan piringan & peneduh awal untuk bibit muda.',
    pestControl: 'Kendalikan penggerek batang & penyakit mati bujang.',
    harvestTime: '4.5 - 6 tahun mulai panen bunga saat kelopak kemerahan sebelum mekar',
    yieldEstimate: '4 - 8 kg bunga kering/pohon/tahun saat dewasa',
    capitalEstimate: 'Rp 28.000.000 / ha',
    profitPotential: 'Tinggi untuk Rempah Nasional & Farmasi',
  },
  {
    slug: 'pala',
    name: 'Pala Banda & Pala Aceh',
    latinName: 'Myristica fragrans',
    category: 'perkebunan',
    varieties: 'Pala Banda, Pala Ternate, Pala Siau',
    plantingMethod: 'Tanam bibit sambung pucuk/okulasi (memastikan proporsi betina lebih dominan 8:1 dengan jantan).',
    landPrep: 'Siapkan naungan awal seperti pisang atau kelapa.',
    soilType: 'Vulkanik gembur lembap, pH 5.5 - 6.5',
    waterNeeds: 'Tinggi merata sepanjang tahun.',
    fertilizer: 'Kompos + NPK buah setiap 6 bulan.',
    spacing: '9 m x 9 m',
    careGuide: 'Panen buah pecah kulit secara teratur untuk mendapatkan biji & fuli (bunga pala) kualitas super.',
    pestControl: 'Sanitasi buah jatuh dan pengendalian penggerek ranting.',
    harvestTime: '4 - 5 tahun (bibit sambung)',
    yieldEstimate: '1.5 - 2.5 ton biji + fuli/ha/tahun',
    capitalEstimate: 'Rp 30.000.000 / ha',
    profitPotential: 'Sangat Tinggi (Fuli & biji pala sangat diminati pasar Eropa & Timur Tengah)',
  },

  // 4. TANAMAN PANGAN
  {
    slug: 'padi',
    name: 'Padi Sawah & Padi Organik Unggul',
    latinName: 'Oryza sativa',
    category: 'pangan',
    varieties: 'Inpari 32 HDB, Ciherang, Pandan Wangi, Beras Merah/Hitam',
    plantingMethod: 'Semai benih bermutu 18-21 hari lalu tanam sistem Jajar Legowo 2:1 atau 4:1 (1-2 bibit/rumpun).',
    landPrep: 'Bajak singkal, garu berlumpur rata, atur pematang dan irigasi macak-macak.',
    soilType: 'Aluvial / sawah berlempung mampu menahan air, pH 5.5 - 7.0',
    waterNeeds: 'Tinggi namun disarankan pengairan berselang (AWD / irigasi hemat air) agar anakan maksimal.',
    fertilizer: 'Kompos jerami + Urea (berdasarkan Bagan Warna Daun) + NPK Phonska + KCl.',
    spacing: '25 cm x 12.5 cm x 50 cm (Legowo 2:1)',
    careGuide: 'Penyiangan dini dengan gasrok/landak pada 15 & 30 HST.',
    pestControl: 'Pengendalian hama terpadu (PHT) tanam refugia bunga matahari/kenikir di pematang untuk predator alami wereng.',
    harvestTime: '105 - 115 HST',
    yieldEstimate: '6.5 - 9.5 ton Gabah Kering Panen (GKP)/ha',
    capitalEstimate: 'Rp 12.000.000 - Rp 15.000.000 / ha',
    profitPotential: 'Pangan Pokok Terjamin dengan Potensi Beras Organik Premium',
  },
  {
    slug: 'jagung-pipilan',
    name: 'Jagung Pakan & Pangan Hibrida',
    latinName: 'Zea mays',
    category: 'pangan',
    varieties: 'NK212, Bisi 18, Pioneer P32',
    plantingMethod: 'Tanam benih 1 biji/lubang tugal kedalaman 4 cm (atau mesin planter).',
    landPrep: 'Olah tanah sempurna atau tanpa olah tanah (TOT) + drainase baik.',
    soilType: 'Lempung hingga berpasir subur, pH 5.5 - 7.0',
    waterNeeds: 'Sedang (500 mm/musim), kritis saat pembungaan.',
    fertilizer: 'Urea + NPK 15-15-15 diberikan pada 7 HST & 30 HST.',
    spacing: '70 cm x 20 cm (~71.000 tanaman/ha)',
    careGuide: 'Pembumbunan batang dan pengendalian gulma sebelum kanopi menutup.',
    pestControl: 'Pemantauan ulat grayak & penyakit bulai (perlakuan benih metalaksil).',
    harvestTime: '100 - 110 HST (kelobot kering cokelat)',
    yieldEstimate: '8 - 11 ton pipilan kering/ha',
    capitalEstimate: 'Rp 11.000.000 / ha',
    profitPotential: 'Stabil & Permintaan Industri Pakan Ternak Tinggi',
  },
  {
    slug: 'singkong',
    name: 'Singkong Gajah & Singkong Industri Tapioka',
    latinName: 'Manihot esculenta',
    category: 'pangan',
    varieties: 'Singkong Gajah, Garuda, Adira 4, UJ-5 (Kasetsart)',
    plantingMethod: 'Tanam stek batang sehat sepanjang 25 cm tegak lurus atau miring di guludan.',
    landPrep: 'Bajak dalam dan buat guludan agar umbi besar dan mudah dipanen.',
    soilType: 'Lempung berpasir gembur (tahan lahan agak kering), pH 5.0 - 7.0',
    waterNeeds: 'Rendah-Sedang.',
    fertilizer: 'Kompos + Urea + SP-36 + KCl pada 1 & 3 bulan setelah tanam.',
    spacing: '100 cm x 80 cm (12.500 tanaman/ha)',
    careGuide: 'Wiwil/kurangi tunas menjadi 2 batang terbaik per rumpun di umur 1 bulan.',
    pestControl: 'Kendalikan tungau merah di musim kemarau panjang.',
    harvestTime: '8 - 10 bulan',
    yieldEstimate: '35 - 60 ton umbi segar/ha',
    capitalEstimate: 'Rp 13.000.000 / ha',
    profitPotential: 'Tinggi untuk Industri Tepung Tapioka, Mocaf & Bioetanol',
  },
  {
    slug: 'ubi-jalar',
    name: 'Ubi Jalar Cilembu & Ubi Ungu',
    latinName: 'Ipomoea batatas',
    category: 'pangan',
    varieties: 'Ubi Cilembu (Nirkum), Ubi Ungu Ayamurasaki, Beniazuma',
    plantingMethod: 'Tanam stek pucuk sepanjang 25-30 cm melingkar atau miring di atas guludan.',
    landPrep: 'Buat guludan tinggi 35-40 cm lebar 60 cm.',
    soilType: 'Lempung berpasir gembur subur, pH 5.5 - 6.8',
    waterNeeds: 'Sedang; hindari air menggenang agar umbi tidak busuk.',
    fertilizer: 'Kompos + Kalium (KCl) tinggi untuk rasa manis & ukuran umbi.',
    spacing: '80 cm x 30 cm',
    careGuide: 'Angkat/balik sulur pada umur 45 & 75 HST agar akar tidak tumbuh di ruas menjalar (fokus ke umbi utama).',
    pestControl: 'Kendalikan hama boleng (Cylas formicarius) dengan feromon & pembumbunan rapat.',
    harvestTime: '105 - 125 HST',
    yieldEstimate: '20 - 30 ton/ha',
    capitalEstimate: 'Rp 16.000.000 / ha',
    profitPotential: 'Tinggi untuk Ekspor Ubi Panggang Jepang & Olahan Tepung',
  },
  {
    slug: 'kedelai',
    name: 'Kedelai Kuning & Edamame Ekspor',
    latinName: 'Glycine max',
    category: 'pangan',
    varieties: 'Anjasmoro, Grobogan, Dega 1, Edamame Ryokkoh',
    plantingMethod: 'Tugal langsung 2 biji/lubang; dapat dicampur inokulan Rhizobium.',
    landPrep: 'Buat saluran drainase keliling terutama pada lahan bekas sawah.',
    soilType: 'Gembur subur pH 5.8 - 6.8',
    waterNeeds: 'Sedang; kritis pada saat berbunga dan pengisian polong.',
    fertilizer: 'NPK dosis sedang (karena akar kedelai mengikat Nitrogen udara sendiri via bintil akar).',
    spacing: '40 cm x 15 cm',
    careGuide: 'Penyiangan pada 21 & 42 HST.',
    pestControl: 'Pengendalian lalat kacang pada minggu ke-1 & ulat penggulung daun.',
    harvestTime: '75 - 85 HST (65 HST untuk Edamame segar)',
    yieldEstimate: '2.2 - 3.2 ton biji kering/ha (8-10 ton polong segar Edamame)',
    capitalEstimate: 'Rp 10.500.000 / ha',
    profitPotential: 'Baik & Mendukung Program Swasembada Protein Nabati',
  },
  {
    slug: 'kacang-tanah',
    name: 'Kacang Tanah Unggul',
    latinName: 'Arachis hypogaea',
    category: 'pangan',
    varieties: 'Hypoma 1, Kancil, Talam 1',
    plantingMethod: 'Tugal 1-2 biji sedalam 3 cm di bedengan gembur.',
    landPrep: 'Gemburkan lapisan atas 20 cm dan berikan dolomit/gipsum agar polong berisi padat.',
    soilType: 'Berpasir hingga lempung berpasir gembur (memudahkan ginofor menembus tanah), pH 6.0 - 6.8',
    waterNeeds: 'Sedang, hindari kekeringan saat pembentukan polong (35-70 HST).',
    fertilizer: 'SP-36 + KCl + Kalsium/Dolomit.',
    spacing: '40 cm x 15 cm',
    careGuide: 'Pembumbunan ringan di umur 30 HST untuk mendukung ginofor masuk tanah.',
    pestControl: 'Pengendalian bercak daun & aflatoksin pascapanen melalui pengeringan cepat.',
    harvestTime: '90 - 95 HST',
    yieldEstimate: '2.5 - 3.5 ton polong kering/ha',
    capitalEstimate: 'Rp 10.000.000 / ha',
    profitPotential: 'Stabil untuk Industri Makanan Ringan & Bumbu',
  },
  {
    slug: 'sorgum',
    name: 'Sorgum Pangan & Biomassa',
    latinName: 'Sorghum bicolor',
    category: 'pangan',
    varieties: 'Bioguma 1, Suri 3 Agritan, Kawali',
    plantingMethod: 'Tugal benih 2-3 butir/lubang di lahan kering maupun tegalan.',
    landPrep: 'Pengolahan tanah ringan dan bersihkan gulma awal.',
    soilType: 'Adaptif di tanah marjinal dan kering, pH 5.5 - 7.5',
    waterNeeds: 'Rendah (sangat tahan kekeringan dibandingkan jagung/padi).',
    fertilizer: 'Kompos + Urea + NPK dosis hemat.',
    spacing: '60 cm x 20 cm',
    careGuide: 'Penjarangan tinggal 2 batang sehat/lubang pada umur 14 HST (bisa diratoon 2-3x panen).',
    pestControl: 'Pengendalian burung pemakan biji menjelang masak.',
    harvestTime: '95 - 105 HST',
    yieldEstimate: '4 - 6 ton biji/ha + 30 ton hijauan pakan ternak',
    capitalEstimate: 'Rp 8.000.000 / ha',
    profitPotential: 'Sangat Efisien untuk Lahan Kering & Pangan Bebas Gluten',
  },

  // 5. TANAMAN OBAT & HERBAL
  {
    slug: 'jahe-merah',
    name: 'Jahe Merah & Jahe Emprit',
    latinName: 'Zingiber officinale var. rubrum',
    category: 'herbal',
    varieties: 'Jahe Merah Jahira, Jahe Gajah, Jahe Emprit',
    plantingMethod: 'Tanam rimpang bertunas sehat di bedengan tinggi atau sistem karung/polybag (30x50 cm).',
    landPrep: 'Campurkan tanah gembur, kompos fermentasi, dan sekam bakar (2:1:1).',
    soilType: 'Gembur subur drainase sempurna anti-genangan, pH 6.0 - 6.8',
    waterNeeds: 'Sedang; siram secukupnya bila media kering.',
    fertilizer: 'Pupuk kandang matang + kompos susulan tiap 2 bulan (bumbun).',
    spacing: '40 cm x 40 cm (atau dalam karung disusun rapi)',
    careGuide: 'Pembumbunan setiap 2 bulan agar rimpang baru bertumpuk subur dan tidak muncul ke permukaan.',
    pestControl: 'Sterilkan bibit rimpang & gunakan Trichoderma untuk mencegah layu bakteri (Ralstonia).',
    harvestTime: '8 - 10 bulan untuk jahe tua berkhasiat tinggi',
    yieldEstimate: '18 - 28 ton/ha (1.5 - 3 kg/karung)',
    capitalEstimate: 'Rp 38.000.000 / ha',
    profitPotential: 'Tinggi untuk Industri Jamu, Herbal & Ekspor Minyak Atsiri',
  },
  {
    slug: 'kunyit',
    name: 'Kunyit & Temulawak Nusantara',
    latinName: 'Curcuma longa / Curcuma zanthorrhiza',
    category: 'herbal',
    varieties: 'Kunyit Turina 1, Kunyit Hitam, Temulawak Cursina',
    plantingMethod: 'Tanam rimpang induk bertunas 5-7 cm pada awal musim penghujan.',
    landPrep: 'Gemburkan lahan + tambahkan kompos organik 15 ton/ha.',
    soilType: 'Latosol hingga aluvial di bawah naungan ringan (<30%) atau terbuka, pH 5.5 - 7.0',
    waterNeeds: 'Sedang (adaptif sebagai tanaman sela kebun buah/kayu).',
    fertilizer: 'Pupuk organik penuh atau NPK ringan.',
    spacing: '50 cm x 40 cm',
    careGuide: 'Penyiangan gulma & pembumbunan di umur 2 & 4 bulan.',
    pestControl: 'Tahan hama secara alami karena kandungan kurkumin & minyak atsiri.',
    harvestTime: '8 - 10 bulan saat daun mulai mengering alami',
    yieldEstimate: '20 - 30 ton rimpang segar/ha',
    capitalEstimate: 'Rp 20.000.000 / ha',
    profitPotential: 'Stabil untuk Farmasi Herbal, Kosmetik & Ekstrak Kurkumin',
  },
  {
    slug: 'serai-wangi',
    name: 'Serai Wangi Penyulingan Minyak Atsiri',
    latinName: 'Cymbopogon nardus',
    category: 'herbal',
    varieties: 'Sitrona 1 Agribun, Mahapengiri',
    plantingMethod: 'Tanam anakan/bonggol serai 2-3 batang per lubang.',
    landPrep: 'Pembersihan semak belukar dan cangkul lubang tanam.',
    soilType: 'Sangat adaptif di berbagai lahan termasuk lahan kritis/miring (konservasi erosi), pH 5.0 - 7.0',
    waterNeeds: 'Rendah-Sedang.',
    fertilizer: 'Kompos sisa sulingan serai dikembalikan ke kebun sebagai mulsa.',
    spacing: '100 cm x 100 cm',
    careGuide: 'Panen pangkas 15 cm dari tanah setiap 3-4 bulan sekali.',
    pestControl: 'Hampir bebas hama karena aroma sitronelal alami.',
    harvestTime: '6 bulan panen perdana, selanjutnya tiap 3 bulan hingga 5 tahun',
    yieldEstimate: '25 - 40 ton daun segar/ha/tahun (~200-350 kg minyak atsiri)',
    capitalEstimate: 'Rp 14.000.000 / ha',
    profitPotential: 'Tinggi untuk Industri Parfum, Sabun, Bio-Pestisida & Ekspor',
  },

  // 6. TANAMAN HIAS & BUNGA
  {
    slug: 'anggrek-bulan',
    name: 'Anggrek Bulan (Phalaenopsis) & Dendrobium',
    latinName: 'Phalaenopsis amabilis / Dendrobium',
    category: 'hias',
    varieties: 'Phalaenopsis Hybrid Putih/Ungu, Dendrobium Keriting Ekspor',
    plantingMethod: 'Tanam bibit botolan (kompot) atau remaja di pot berlubang bermedia moss / arang kayu / pakis.',
    landPrep: 'Greenhouse paranet 65-75% dengan rak ventilasi baik & sirkulasi udara.',
    soilType: 'Epifit (tanpa tanah) — spagnum moss, kulit pinus, arang kayu, atau pecahan bata.',
    waterNeeds: 'Penyiraman kabut pagi hari saat media mulai kering, jangan sampai tergenang di pucuk.',
    fertilizer: 'Pupuk daun NPK cair khusus anggrek konsentrasi rendah (1-2 g/liter) seminggu 2x.',
    spacing: '15 cm x 15 cm di atas meja rak greenhouse',
    careGuide: 'Pasang kawat penyangga tangkai bunga (staking) agar bunga tegak elegan.',
    pestControl: 'Jaga kebersihan greenhouse untuk cegah busuk lunak bakteri & siput.',
    harvestTime: '6 - 12 bulan dari bibit remaja hingga berbunga mekar',
    yieldEstimate: 'Rp 75.000 - Rp 350.000 per pot bunga siap pajang',
    capitalEstimate: 'Rp 25.000.000 untuk unit greenhouse hobi-komersial 1.000 pot',
    profitPotential: 'Margin Tinggi untuk Dekorasi Hotel, Hadiah & Ekspor Kolektor',
  },
  {
    slug: 'mawar-potong',
    name: 'Mawar Potong Holland & Semi-Holland',
    latinName: 'Rosa hybrida',
    category: 'hias',
    varieties: 'Avalanche Putih, Sexy Red, Pink Mondial, Peach',
    plantingMethod: 'Tanam bibit okulasi/stek di bedengan tinggi greenhouse dataran sejuk.',
    landPrep: 'Sterilisasi media tanah + sekam mentah + kompos matang dengan drip irrigation.',
    soilType: 'Gembur porous kaya bahan organik, pH 5.8 - 6.5',
    waterNeeds: 'Terkontrol via irigasi tetes agar daun tetap kering (mencegah jamur black spot).',
    fertilizer: 'Fertigasi NPK + Kalsium + Kalium untuk tangkai panjang & kelopak tebal.',
    spacing: '25 cm x 20 cm baris ganda',
    careGuide: 'Teknik bending (tekuk cabang lemah) untuk memacu tunas bunga batang panjang (>60 cm).',
    pestControl: 'Kendalikan tungau laba-laba & thrips secara rutin di bawah daun.',
    harvestTime: '3 - 4 bulan mulai panen, berlanjut produktif 4-5 tahun',
    yieldEstimate: '180 - 250 tangkai bunga/m²/tahun',
    capitalEstimate: 'Rp 45.000.000 per 500 m² greenhouse',
    profitPotential: 'Sangat Tinggi untuk Industri Florist, Pernikahan & Dekorasi',
  },
  {
    slug: 'monstera-variegata',
    name: 'Tanaman Hias Daun Tropis (Monstera & Philodendron)',
    latinName: 'Monstera deliciosa / Philodendron',
    category: 'hias',
    varieties: 'Monstera King, Thai Constellation, Albo Variegata, Philodendron Spiritus',
    plantingMethod: 'Perbanyakan stek batang berbuku (node) & kultur jaringan di media aroid super porous.',
    landPrep: 'Shade house naungan 60-70% dengan turus lumut (moss pole) pada setiap pot.',
    soilType: 'Campuran andam, perlite, kulit pinus, arang, & cocochips, pH 5.8 - 6.5',
    waterNeeds: 'Siram saat 50% media atas mulai mengering.',
    fertilizer: 'Pupuk slow-release Dekastar + Vitamin B1 + pupuk daun seimbang.',
    spacing: '40 cm x 40 cm antar pot dewasa',
    careGuide: 'Lap daun dari debu agar fotosintesis maksimal dan arahkan akar udara ke turus lumut.',
    pestControl: 'Kutu perisai/putih dibersihkan dengan alkohol 70% atau minyak nimba.',
    harvestTime: '3 - 6 bulan per siklus perbanyakan stek siap jual',
    yieldEstimate: '3 - 6 anakan baru per induk per tahun',
    capitalEstimate: 'Rp 15.000.000 unit koleksi pemula',
    profitPotential: 'Bernilai Tinggi untuk Ekspor Tanaman Hias Tropis Nusantara',
  },
];

const EDUCATION_GUIDES_SEED = [
  {
    slug: 'cara-bertanam-dari-nol',
    topic: 'Pemula',
    title: 'Cara Bertanam dari Nol untuk Pemula',
    summary: 'Panduan lengkap memilih lahan atau pot, memahami pH tanah, penyemaian benih, penyiraman awal, hingga panen pertama.',
    stepsJson: [
      'Tentukan komoditas cepat panen terlebih dahulu seperti kangkung, bayam, sawi, atau cabai.',
      'Siapkan media tanam subur dengan perbandingan Tanah Gembur : Kompos Matang : Sekam Bakar = 2 : 1 : 1.',
      'Lakukan penyemaian di tempat teduh berventilasi baik selama 10–25 hari hingga tumbuh 4 daun sejati.',
      'Pindahkan bibit ke bedengan atau pot pada sore hari agar tanaman tidak stres panas matahari.',
      'Catat jadwal penyiraman pagi/sore dan pemupukan mingguan menggunakan Kalkulator Pertanian VAR ALAM NUSANTARA.',
    ],
    difficulty: 'Pemula',
    sortOrder: 10,
  },
  {
    slug: 'cara-menanam-hidroponik',
    topic: 'Hidroponik',
    title: 'Cara Menanam Hidroponik (NFT, DFT & Rakit Apung)',
    summary: 'Budidaya sayuran dan buah bersih tanpa tanah dengan efisiensi air hingga 90% dan bebas residu pestisida.',
    stepsJson: [
      'Pilih sistem hidroponik sesuai anggaran: Wick/Rakit Apung (pemula tanpa listrik) atau NFT/DFT (skala komersial).',
      'Semai benih di media rockwool yang dibasahi air bersih hingga pecah tunas (2–3 hari), lalu kenalkan ke sinar matahari penuh.',
      'Siapkan tandon larutan nutrisi AB Mix dengan kadar PPM ideal (600–950 PPM untuk sayur daun, 1200–1800 PPM untuk buah).',
      'Jaga pH air berada di rentang 5.8 – 6.2 agar unsur hara diserap sempurna oleh akar.',
      'Pantau suhu tandon (< 26°C) dan oksigen terlarut menggunakan pompa/aerator.',
    ],
    difficulty: 'Pemula - Menengah',
    sortOrder: 20,
  },
  {
    slug: 'pembuatan-pupuk-organik',
    topic: 'Pupuk Organik',
    title: 'Pembuatan Pupuk Organik Padat (Kompos) & Pupuk Cair (POC)',
    summary: 'Mengubah limbah hijauan, kohe ternak, dan sisa panen menjadi pupuk kaya mikroorganisme bermanfaat dan hemat biaya.',
    stepsJson: [
      'Kumpulkan bahan hijau kaya Nitrogen (daun segar, sisa sayur) dan bahan cokelat kaya Karbon (sekam, jerami, serbuk kayu) rasio 1:2.',
      'Larutkan bio-aktivator EM4 dan molase/gula merah ke dalam air bersih sebagai starter fermentasi.',
      'Siramkan larutan aktivator secara merata ke tumpukan bahan hingga kelembapan 50% (digenggam terasa lembap namun tidak menetes).',
      'Tutup rapat dengan terpal dan balik tumpukan setiap 5–7 hari agar suhu fermentasi terkontrol.',
      'Setelah 21–30 hari kompos tidak berbau, berwarna cokelat kehitaman, dingin, dan siap dipakai di lahan.',
    ],
    difficulty: 'Pemula',
    sortOrder: 30,
  },
  {
    slug: 'pengolahan-tanah-modern',
    topic: 'Pengolahan Tanah',
    title: 'Pengolahan Tanah, Kapur Dolomit & Pemulihan Kesuburan Lahan',
    summary: 'Teknik membajak, mengukur pH tanah, membuat bedengan ideal, dan memasang mulsa untuk produktivitas maksimal.',
    stepsJson: [
      'Ukur pH tanah aktual di 5 titik lahan. Mayoritas tanaman tumbuh optimal pada pH 6.0 – 6.8.',
      'Jika pH masam (< 5.5), aplikasikan kapur pertanian (dolomit) 2–3 minggu sebelum tanam.',
      'Bajak/gemburkan tanah sedalam 25–35 cm dan buat saluran drainase untuk mencegah genangan akar.',
      'Tambahkan pupuk kandang fermentasi & bio-fungisida Trichoderma di sepanjang bedengan.',
      'Pasang mulsa plastik hitam perak untuk menahan kelembapan tanah dan menekan pertumbuhan gulma.',
    ],
    difficulty: 'Menengah',
    sortOrder: 40,
  },
  {
    slug: 'sistem-pengairan-modern',
    topic: 'Pengairan Modern',
    title: 'Sistem Pengairan Modern: Irigasi Tetes (Drip) & Sprinkler Otomatis',
    summary: 'Menghemat air dan tenaga kerja dengan penyiraman presisi langsung ke zona perakaran.',
    stepsJson: [
      'Rancang jaringan pipa utama (main line) dan selang tetes (drip tape) mengikuti panjang barisan tanaman.',
      'Pasang filter cakram (disc filter) setelah pompa air agar kotoran tidak menyumbat lubang emiter tetes.',
      'Hubungkan katup selenoid elektrik ke Smart Farming Controller VAR ALAM NUSANTARA untuk jadwal siram otomatis.',
      'Integrasikan injektor venturi apabila ingin menyalurkan pupuk cair bersamaan dengan penyiraman (fertigasi).',
    ],
    difficulty: 'Menengah',
    sortOrder: 50,
  },
  {
    slug: 'pengendalian-hama-ramah-lingkungan',
    topic: 'Pengendalian Hama',
    title: 'Pengendalian Hama Terpadu (PHT) Ramah Lingkungan',
    summary: 'Mengendalikan ulat, thrips, kutu kebul, dan jamur tanaman secara aman dengan musuh alami dan pestisida nabati.',
    stepsJson: [
      'Tanam bunga refugia (kenikir, marigold, bunga matahari) di pinggir lahan sebagai rumah predator serangga hama.',
      'Pasang perangkap likat kuning/biru (yellow sticky trap) dan perangkap feromon lalat buah.',
      'Buat pestisida nabati dari ekstrak daun mimba, bawang putih, serai wangi, dan tembakau untuk semprotan preventif.',
      'Gunakan agensia hayati (Trichoderma, Beauveria bassiana, Bacillus thuringiensis) agar tanah tetap sehat.',
    ],
    difficulty: 'Menengah',
    sortOrder: 60,
  },
  {
    slug: 'panen-dan-pasca-panen',
    topic: 'Panen & Pascapanen',
    title: 'Standar Panen, Sortasi, Pengemasan & Penyimpanan Pascapanen',
    summary: 'Menjaga kesegaran, kadar gula, dan bobot hasil panen agar diterima pasar modern, supermarket, dan eksportir.',
    stepsJson: [
      'Panen pada pagi hari saat suhu masih sejuk agar respirasi tanaman rendah dan hasil tetap segar.',
      'Lakukan sortasi dan grading berdasarkan ukuran, warna, dan bebas cacat mekanis.',
      'Lakukan pre-cooling (pendinginan awal) untuk buah/sayur segar sebelum dikemas dalam keranjang berventilasi.',
      'Untuk komoditas kering (padi, kopi, kakao, lada), keringkan hingga kadar air standar (11–14%) dan simpan di gudang beralas palet.',
    ],
    difficulty: 'Semua Level',
    sortOrder: 70,
  },
  {
    slug: 'manajemen-pertanian-perkebunan',
    topic: 'Perkebunan',
    title: 'Manajemen Perkebunan Berkelanjutan (Sawit, Kopi, Kakao & Rempah)',
    summary: 'Tata kelola kebun skala menengah hingga korporasi dengan pemetaan blok, pemeliharaan tajuk, dan rotasi panen.',
    stepsJson: [
      'Bagi area kebun ke dalam blok bernomor lengkap dengan catatan tahun tanam, jumlah pokok, dan jenis klon.',
      'Pastikan hanya menggunakan bibit resmi bersertifikat guna menjamin potensi hasil 25 tahun ke depan.',
      'Terapkan penanaman kacangan penutup tanah (LCC) dan pembuatan rorak penahan air pada lahan miring.',
      'Jadwalkan analisis daun (Leaf Sampling Unit) tahunan agar dosis pemupukan tepat sasaran dan efisien.',
    ],
    difficulty: 'Lanjutan',
    sortOrder: 80,
  },
  {
    slug: 'cara-usaha-tani-menguntungkan',
    topic: 'Bisnis Tani',
    title: 'Membangun Usaha Tani Menguntungkan & Terhubung ke Pasar',
    summary: 'Strategi kalkulasi HPP, diversifikasi waktu tanam, kemitraan offtaker, dan penjualan langsung di Marketplace.',
    stepsJson: [
      'Hitung seluruh biaya tetap dan biaya variabel menggunakan 12 Kalkulator Pertanian sebelum menanam.',
      'Terapkan pola tanam bertahap (staggered planting) setiap 2 minggu agar panen berkesinambungan setiap pekan.',
      'Jalin kontrak pasokan dengan restoran, katering, pasar induk, atau buka lapak Seller di Marketplace VAR ALAM NUSANTARA.',
      'Buat dokumentasi video proses budidaya organik Anda di VAR VIDEO untuk membangun kepercayaan pembeli.',
    ],
    difficulty: 'Semua Level',
    sortOrder: 90,
  },
  {
    slug: 'pertanian-modern-dan-otomatis',
    topic: 'Smart Farming IoT',
    title: 'Pertanian Modern, Greenhouse IoT, Sensor & Otomatisasi Mesin',
    summary: 'Menghubungkan sensor kelembapan tanah, CCTV pengawas lahan, dan pompa otomatis ke dashboard digital.',
    stepsJson: [
      'Pasang sensor kelembapan tanah, suhu udara, dan pH pada zona kritis kebun atau greenhouse.',
      'Hubungkan kamera CCTV kompatibel (WebRTC/HLS/MJPEG) untuk pemantauan visual 24 jam jarak jauh.',
      'Atur ambang batas (misal: jika kelembapan tanah < 35%, aktifkan pompa penyiraman otomatis selama 15 menit).',
      'Gunakan VAR AI PERTANIAN untuk menganalisis foto daun tanaman yang menunjukkan gejala kekurangan nutrisi atau penyakit.',
    ],
    difficulty: 'Lanjutan',
    sortOrder: 100,
  },
  {
    slug: 'tutorial-video-budidaya',
    topic: 'Video Tutorial',
    title: 'Panduan Produksi Video Edukasi Pertanian & Monetisasi Kreator',
    summary: 'Cara merekam tutorial budidaya di lapangan, menyuntingnya di VAR STUDIO, dan membangun kanal edukasi agritech.',
    stepsJson: [
      'Rekam kondisi sebelum tanam, teknik pencampuran media, perawatan mingguan, hingga momen panen dengan pencahayaan pagi alami.',
      'Gunakan VAR STUDIO untuk memotong klip, menambahkan teks langkah-langkah budidaya, dan memilih audio musik berlisensi.',
      'Unggah sebagai Video Panjang edukasi atau VAR SHORT VIDEO berdurasi 30–60 detik dengan hashtag relevan.',
      'Aktifkan program Monetisasi Kreator setelah memenuhi syarat tayangan & pengikut untuk menerima bagi hasil resmi.',
    ],
    difficulty: 'Semua Level',
    sortOrder: 110,
  },
];

let schemaBootstrappedOnce = false;
let dataSeededOnce = false;

export async function ensureVanSchemaExists() {
  if (schemaBootstrappedOnce) return;
  try {
    const check = await pool.query(`SELECT to_regclass('public.van_site_settings') AS tbl`);
    const exists = Boolean(check.rows[0]?.tbl);
    if (!exists) {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.van_site_settings (
          id SERIAL PRIMARY KEY,
          brand_name TEXT NOT NULL DEFAULT 'VAR ALAM NUSANTARA',
          parent_company TEXT NOT NULL DEFAULT 'By PT GENVAR WORLD',
          tagline TEXT NOT NULL DEFAULT 'Pusat Pertanian, Perkebunan & Media Kreator Internasional',
          primary_green TEXT NOT NULL DEFAULT '#059669',
          secondary_white TEXT NOT NULL DEFAULT '#FFFFFF',
          accent_gold TEXT NOT NULL DEFAULT '#D97706',
          tech_blue TEXT NOT NULL DEFAULT '#0284C7',
          logo_url TEXT NOT NULL DEFAULT '/src/assets/images/van_brand_crest_1795422331148.jpg',
          hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/van_agritech_hero_1795422332324.jpg',
          profile_image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_brand_crest_1795422331148.jpg',
          video_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
          custom_icons_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_by_email TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_user_accounts (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL DEFAULT '',
          full_name TEXT NOT NULL DEFAULT 'Anggota Nusantara',
          phone_encrypted TEXT NOT NULL DEFAULT '',
          country_code TEXT NOT NULL DEFAULT 'ID',
          preferred_language TEXT NOT NULL DEFAULT 'id',
          account_role TEXT NOT NULL DEFAULT 'user',
          avatar_url TEXT NOT NULL DEFAULT '',
          channel_name TEXT NOT NULL DEFAULT '',
          channel_bio TEXT NOT NULL DEFAULT '',
          email_verified BOOLEAN NOT NULL DEFAULT FALSE,
          phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
          verification_otp_hash TEXT NOT NULL DEFAULT '',
          verification_expires_at TIMESTAMPTZ,
          reset_token_hash TEXT NOT NULL DEFAULT '',
          reset_expires_at TIMESTAMPTZ,
          follower_count INTEGER NOT NULL DEFAULT 0,
          monetization_status TEXT NOT NULL DEFAULT 'not_applied',
          payout_balance_idr INTEGER NOT NULL DEFAULT 0,
          is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
          last_login_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_crops (
          id SERIAL PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          latin_name TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL,
          varieties TEXT NOT NULL DEFAULT '',
          planting_method TEXT NOT NULL DEFAULT '',
          land_prep TEXT NOT NULL DEFAULT '',
          soil_type TEXT NOT NULL DEFAULT '',
          water_needs TEXT NOT NULL DEFAULT '',
          fertilizer TEXT NOT NULL DEFAULT '',
          spacing TEXT NOT NULL DEFAULT '',
          care_guide TEXT NOT NULL DEFAULT '',
          pest_control TEXT NOT NULL DEFAULT '',
          harvest_time TEXT NOT NULL DEFAULT '',
          yield_estimate TEXT NOT NULL DEFAULT '',
          capital_estimate TEXT NOT NULL DEFAULT '',
          profit_potential TEXT NOT NULL DEFAULT '',
          regions_supported TEXT NOT NULL DEFAULT 'Indonesia, Asia Tenggara, Tropis & Global',
          image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_crops_showcase_1795422332170.jpg',
          is_published BOOLEAN NOT NULL DEFAULT TRUE,
          created_by_email TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_education_guides (
          id SERIAL PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          topic TEXT NOT NULL,
          title TEXT NOT NULL,
          summary TEXT NOT NULL DEFAULT '',
          steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          tutorial_video_url TEXT NOT NULL DEFAULT '',
          difficulty TEXT NOT NULL DEFAULT 'Pemula',
          sort_order INTEGER NOT NULL DEFAULT 10,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_farm_devices (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          location_label TEXT NOT NULL DEFAULT 'Lahan Utama',
          device_type TEXT NOT NULL,
          protocol TEXT NOT NULL DEFAULT 'http_webhook',
          endpoint_url TEXT NOT NULL DEFAULT '',
          api_token_encrypted TEXT NOT NULL DEFAULT '',
          is_online BOOLEAN NOT NULL DEFAULT FALSE,
          is_on BOOLEAN NOT NULL DEFAULT FALSE,
          last_checked_at TIMESTAMPTZ,
          last_latency_ms INTEGER NOT NULL DEFAULT 0,
          last_error TEXT NOT NULL DEFAULT '',
          schedule_json JSONB NOT NULL DEFAULT '{"enabled":false,"onTime":"06:00","offTime":"07:00","autoMoistureThreshold":35}'::jsonb,
          telemetry_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          alerts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_marketplace_products (
          id SERIAL PRIMARY KEY,
          seller_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          seller_name TEXT NOT NULL DEFAULT 'Mitra Tani Nusantara',
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          price_idr INTEGER NOT NULL DEFAULT 25000,
          unit_label TEXT NOT NULL DEFAULT 'kg',
          stock_count INTEGER NOT NULL DEFAULT 50,
          country TEXT NOT NULL DEFAULT 'Indonesia',
          region TEXT NOT NULL DEFAULT 'Jawa Barat',
          image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_crops_showcase_1795422332170.jpg',
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_marketplace_orders (
          id SERIAL PRIMARY KEY,
          order_code TEXT NOT NULL UNIQUE,
          buyer_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          buyer_name TEXT NOT NULL,
          buyer_phone_encrypted TEXT NOT NULL DEFAULT '',
          shipping_address TEXT NOT NULL,
          country TEXT NOT NULL DEFAULT 'Indonesia',
          items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          total_idr INTEGER NOT NULL DEFAULT 0,
          payment_method TEXT NOT NULL DEFAULT 'QRIS / Transfer Bank',
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_ai_consultations (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          language TEXT NOT NULL DEFAULT 'id',
          question TEXT NOT NULL,
          has_image BOOLEAN NOT NULL DEFAULT FALSE,
          diagnosis_summary TEXT NOT NULL DEFAULT '',
          advice_text TEXT NOT NULL,
          model_used TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_media_videos (
          id SERIAL PRIMARY KEY,
          creator_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          creator_name TEXT NOT NULL DEFAULT 'Kreator Nusantara',
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL DEFAULT 'Pertanian',
          hashtags TEXT NOT NULL DEFAULT '#VarAlamNusantara #Pertanian',
          thumbnail_url TEXT NOT NULL DEFAULT '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
          video_url TEXT NOT NULL DEFAULT '',
          is_short BOOLEAN NOT NULL DEFAULT FALSE,
          audio_track_name TEXT NOT NULL DEFAULT 'Original Field Audio',
          edit_meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          privacy TEXT NOT NULL DEFAULT 'public',
          is_live BOOLEAN NOT NULL DEFAULT FALSE,
          duration_sec INTEGER NOT NULL DEFAULT 60,
          views_count INTEGER NOT NULL DEFAULT 0,
          likes_count INTEGER NOT NULL DEFAULT 0,
          comments_count INTEGER NOT NULL DEFAULT 0,
          is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_media_photos (
          id SERIAL PRIMARY KEY,
          owner_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          owner_name TEXT NOT NULL DEFAULT 'Anggota Nusantara',
          album TEXT NOT NULL DEFAULT 'publik',
          title TEXT NOT NULL,
          caption TEXT NOT NULL DEFAULT '',
          image_url TEXT NOT NULL,
          privacy TEXT NOT NULL DEFAULT 'public',
          likes_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_playlists (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          video_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_video_comments (
          id SERIAL PRIMARY KEY,
          video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          author_name TEXT NOT NULL,
          parent_id INTEGER,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_video_likes (
          id SERIAL PRIMARY KEY,
          video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(video_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS public.van_creator_follows (
          id SERIAL PRIMARY KEY,
          follower_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          creator_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(follower_user_id, creator_user_id)
        );
        CREATE TABLE IF NOT EXISTS public.van_watch_history (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
          watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_notifications (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'info',
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_creator_payouts (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
          amount_idr INTEGER NOT NULL,
          bank_or_wallet TEXT NOT NULL,
          account_ref_encrypted TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.van_content_reports (
          id SERIAL PRIMARY KEY,
          reporter_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
          target_type TEXT NOT NULL,
          target_id INTEGER NOT NULL,
          reason TEXT NOT NULL,
          details TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'open',
          reviewed_by_email TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    }
    schemaBootstrappedOnce = true;
  } catch (err) {
    console.error('VAN schema auto-bootstrap check error:', err);
  }
}

export async function ensureVanBootstrap() {
  await ensureVanSchemaExists();
  if (dataSeededOnce) return;

  // 1. Default Site Settings
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(vanSiteSettings);
  if (Number(settingsCount) === 0) {
    await db.insert(vanSiteSettings).values({
      brandName: 'VAR ALAM NUSANTARA',
      parentCompany: 'By PT GENVAR WORLD',
      tagline: 'Pusat Pertanian, Perkebunan & Media Kreator Internasional',
      primaryGreen: '#059669',
      secondaryWhite: '#FFFFFF',
      accentGold: '#D97706',
      techBlue: '#0284C7',
      logoUrl: '/src/assets/images/van_brand_crest_1795422331148.jpg',
      heroBannerUrl: '/src/assets/images/van_agritech_hero_1795422332324.jpg',
      profileImageUrl: '/src/assets/images/van_brand_crest_1795422331148.jpg',
      videoBannerUrl: '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
      customIconsJson: {},
      updatedByEmail: 'system@genvarworld.com',
    });
  }

  // 2. Seed Crops (43+ global & Nusantara crops across all 6 categories)
  for (const crop of WORLD_CROPS_SEED) {
    await db
      .insert(vanCrops)
      .values({
        slug: crop.slug,
        name: crop.name,
        latinName: crop.latinName,
        category: crop.category,
        varieties: crop.varieties,
        plantingMethod: crop.plantingMethod,
        landPrep: crop.landPrep,
        soilType: crop.soilType,
        waterNeeds: crop.waterNeeds,
        fertilizer: crop.fertilizer,
        spacing: crop.spacing,
        careGuide: crop.careGuide,
        pestControl: crop.pestControl,
        harvestTime: crop.harvestTime,
        yieldEstimate: crop.yieldEstimate,
        capitalEstimate: crop.capitalEstimate,
        profitPotential: crop.profitPotential,
        regionsSupported: crop.regionsSupported || 'Indonesia, Asia Tenggara, Tropis & Global',
        imageUrl: '/src/assets/images/van_crops_showcase_1795422332170.jpg',
        isPublished: true,
        createdByEmail: 'system@genvarworld.com',
      })
      .onConflictDoNothing();
  }

  // 3. Seed 11 Education Guides
  for (const guide of EDUCATION_GUIDES_SEED) {
    await db
      .insert(vanEducationGuides)
      .values({
        slug: guide.slug,
        topic: guide.topic,
        title: guide.title,
        summary: guide.summary,
        stepsJson: guide.stepsJson,
        tutorialVideoUrl: '',
        difficulty: guide.difficulty,
        sortOrder: guide.sortOrder,
      })
      .onConflictDoNothing();
  }

  // Ensure a system official creator/seller user exists for seeded showcase items
  let [officialUser] = await db
    .select()
    .from(users)
    .where(eq(users.uid, 'van_official_showcase'))
    .limit(1);
  if (!officialUser) {
    const insertedUsers = await db
      .insert(users)
      .values({
        uid: 'van_official_showcase',
        email: 'varalam@genvarworld.com',
        displayName: 'VAR ALAM NUSANTARA Official',
        role: 'creator',
        creatorTier: 'official',
        creatorProgram: 'AgriTech & Media',
        bio: 'Akun resmi pusat pertanian, perkebunan & media edukasi PT GENVAR WORLD.',
      })
      .onConflictDoNothing()
      .returning();
    officialUser = insertedUsers[0];
    if (!officialUser) {
      [officialUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, 'van_official_showcase'))
        .limit(1);
    }
  }

  if (officialUser) {
    // 4. Seed Marketplace Products across 12 categories if empty
    const [{ value: prodCount }] = await db
      .select({ value: count() })
      .from(vanMarketplaceProducts);
    if (Number(prodCount) === 0) {
      const seedProducts = [
        {
          category: 'Sayuran',
          title: 'Cabai Merah Keriting Segar Grade A',
          description: 'Hasil panen petani mitra Lembang & Garut, petik pagi hari bebas pestisida berlebih.',
          priceIdr: 42000,
          unitLabel: 'kg',
          stockCount: 180,
          region: 'Jawa Barat',
        },
        {
          category: 'Buah',
          title: 'Alpukat Mentega Miki Super (1 Dus 5 kg)',
          description: 'Daging buah kuning tebal, pulen, dipetik tua pohon siap matang merata.',
          priceIdr: 145000,
          unitLabel: 'dus 5 kg',
          stockCount: 65,
          region: 'Depok & Bogor',
        },
        {
          category: 'Bibit',
          title: 'Bibit Durian Musang King D197 Bersertifikat (Tinggi 80 cm)',
          description: 'Bibit okulasi sehat berlabel resmi, siap tanam di kebun maupun tabulampot.',
          priceIdr: 125000,
          unitLabel: 'batang',
          stockCount: 120,
          region: 'Banyumas, Jawa Tengah',
        },
        {
          category: 'Benih',
          title: 'Benih Padi Inpari 32 HDB Label Ungu (Kemasan 5 kg)',
          description: 'Daya tumbuh >92%, tahan hawar daun bakteri, potensi hasil hingga 8.4 ton/ha.',
          priceIdr: 78000,
          unitLabel: 'sak 5 kg',
          stockCount: 240,
          region: 'Subang',
        },
        {
          category: 'Pupuk',
          title: 'Pupuk Kompos Organik + Trichoderma Premium (25 kg)',
          description: 'Terfermentasi sempurna pH netral 6.8, memperkaya mikroba tanah & mencegah layu.',
          priceIdr: 55000,
          unitLabel: 'karung 25 kg',
          stockCount: 300,
          region: 'Malang, Jawa Timur',
        },
        {
          category: 'Perkebunan',
          title: 'Green Bean Kopi Arabika Gayo Specialty Grade 1',
          description: 'Biji kopi olah washed kadar air 11.5% siap sangrai untuk roastery domestik & ekspor.',
          priceIdr: 118000,
          unitLabel: 'kg',
          stockCount: 95,
          region: 'Aceh Tengah',
        },
        {
          category: 'Hasil Panen',
          title: 'Beras Organik Pandan Wangi Cianjur (5 kg)',
          description: 'Aroma wangi alami, pulen tanpa pemutih dan tanpa pengawet.',
          priceIdr: 92000,
          unitLabel: 'pack 5 kg',
          stockCount: 140,
          region: 'Cianjur',
        },
        {
          category: 'Alat Pertanian',
          title: 'Set Pemangkas Dahan & Gunting Okulasi Baja SK5',
          description: 'Bilah tajam presisi dengan pengunci ergonomis untuk kebun buah & bunga.',
          priceIdr: 165000,
          unitLabel: 'set',
          stockCount: 75,
          region: 'Jakarta',
        },
        {
          category: 'Mesin Pertanian',
          title: 'Mesin Sprayer Elektrik 16L Pompa Ganda Baterai Lithium',
          description: 'Tekanan semprot konstan hingga 110 PSI, baterai tahan 5 jam kerja lapangan.',
          priceIdr: 685000,
          unitLabel: 'unit',
          stockCount: 32,
          region: 'Surabaya',
        },
        {
          category: 'Peternakan',
          title: 'Silase Pakan Ternak Fermentasi + Molase (30 kg)',
          description: 'Pakan hijauan lengkap bernutrisi tinggi untuk sapi potong, perah, dan kambing.',
          priceIdr: 68000,
          unitLabel: 'drum 30 kg',
          stockCount: 90,
          region: 'Boyolali',
        },
        {
          category: 'Hidroponik',
          title: 'Starter Kit Hidroponik DFT 40 Lubang + Nutrisi AB Mix + TDS Meter',
          description: 'Instalasi PVC food grade lengkap pompa celup senyap, siap pasang di teras rumah.',
          priceIdr: 495000,
          unitLabel: 'paket lengkap',
          stockCount: 45,
          region: 'Bandung',
        },
        {
          category: 'Pertanian Modern',
          title: 'Modul Sensor Kelembapan Tanah & Selenoid Valve IoT (HTTP Bridge Ready)',
          description: 'Kompatibel dengan dashboard Smart Farming VAR ALAM NUSANTARA untuk irigasi presisi.',
          priceIdr: 540000,
          unitLabel: 'unit',
          stockCount: 28,
          region: 'Yogyakarta',
        },
      ];
      for (const p of seedProducts) {
        await db.insert(vanMarketplaceProducts).values({
          sellerUserId: officialUser.id,
          sellerName: 'VAR ALAM NUSANTARA Agro Hub',
          category: p.category,
          title: p.title,
          description: p.description,
          priceIdr: p.priceIdr,
          unitLabel: p.unitLabel,
          stockCount: p.stockCount,
          country: 'Indonesia',
          region: p.region,
          imageUrl:
            p.category === 'Pertanian Modern' || p.category === 'Hidroponik'
              ? '/src/assets/images/van_smart_farm_iot_1795422332894.jpg'
              : '/src/assets/images/van_crops_showcase_1795422332170.jpg',
          isActive: true,
        });
      }
    }

    // 5. Seed Featured Videos & Short Videos if empty
    const [{ value: vidCount }] = await db
      .select({ value: count() })
      .from(vanMediaVideos);
    if (Number(vidCount) === 0) {
      await db.insert(vanMediaVideos).values([
        {
          creatorUserId: officialUser.id,
          creatorName: 'GJTV AgriDoc Nusantara',
          title: 'Dokumenter Smart Terraces Nusantara: Irigasi Tetes & Sensor Cuaca Surya',
          description:
            'Liputan lapangan PT GENVAR WORLD mengenai transformasi pertanian terasering pegunungan dengan stasiun sensor surya dan pengelolaan air presisi.',
          category: 'Pertanian Modern',
          hashtags: '#VarAlamNusantara #SmartFarming #PertanianIndonesia',
          thumbnailUrl: '/src/assets/images/van_agritech_hero_1795422332324.jpg',
          videoUrl: '',
          isShort: false,
          audioTrackName: 'Acoustic Archipelago Horizon (Licensed)',
          privacy: 'public',
          durationSec: 245,
          viewsCount: 1240,
          likesCount: 186,
        },
        {
          creatorUserId: officialUser.id,
          creatorName: 'Studio Hidroponik Nusantara',
          title: 'Greenhouse Vertikal & Pemantauan Kelembapan Real-Time di Lahan Modern',
          description:
            'Cara merancang sistem hidroponik skala komersial yang hemat air 90% dan terintegrasi dengan kamera pemantau kebun.',
          category: 'Hidroponik',
          hashtags: '#Hidroponik #Greenhouse #VarVideo',
          thumbnailUrl: '/src/assets/images/van_smart_farm_iot_1795422332894.jpg',
          videoUrl: '',
          isShort: false,
          audioTrackName: 'Morning Greenhouse Ambient (Licensed)',
          privacy: 'public',
          durationSec: 185,
          viewsCount: 930,
          likesCount: 142,
        },
        {
          creatorUserId: officialUser.id,
          creatorName: 'Kebun Tropis Mandiri',
          title: '60 Detik Mengenal Ciri Bibit Durian & Kakao Siap Tanam',
          description: 'Tips cepat memilih bibit okulasi sehat sebelum pindah tanam ke kebun.',
          category: 'Edukasi Singkat',
          hashtags: '#VarShort #Durian #Kakao #TipsTani',
          thumbnailUrl: '/src/assets/images/van_crops_showcase_1795422332170.jpg',
          videoUrl: '',
          isShort: true,
          audioTrackName: 'Upbeat Harvest Rhythm (Licensed)',
          privacy: 'public',
          durationSec: 58,
          viewsCount: 2840,
          likesCount: 412,
        },
        {
          creatorUserId: officialUser.id,
          creatorName: 'Dokumenter Kreator PT GENVAR WORLD',
          title: 'Di Balik Layar VAR STUDIO: Merekam Keindahan Alam & Panen Raya',
          description: 'Alur penyuntingan film dokumenter alam resolusi tinggi untuk publikasi kreator.',
          category: 'Dokumentasi',
          hashtags: '#VarStudio #PtGenvarWorld #Filmmaker',
          thumbnailUrl: '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
          videoUrl: '',
          isShort: true,
          audioTrackName: 'Cinematic Nusantara Strings (Licensed)',
          privacy: 'public',
          durationSec: 45,
          viewsCount: 1620,
          likesCount: 274,
        },
      ]);
    }

    // 6. Seed Photo Gallery Albums if empty
    const [{ value: photoCount }] = await db
      .select({ value: count() })
      .from(vanMediaPhotos);
    if (Number(photoCount) === 0) {
      await db.insert(vanMediaPhotos).values([
        {
          ownerUserId: officialUser.id,
          ownerName: 'VAR ALAM NUSANTARA',
          album: 'pertanian',
          title: 'Terasering Teh & Padi Surya Pagi',
          caption: 'Integrasi stasiun sensor cuaca surya di kawasan terasering hijau Nusantara.',
          imageUrl: '/src/assets/images/van_agritech_hero_1795422332324.jpg',
          privacy: 'public',
          likesCount: 84,
        },
        {
          ownerUserId: officialUser.id,
          ownerName: 'VAR ALAM NUSANTARA',
          album: 'publik',
          title: 'Ragam Komoditas Unggulan Tropis',
          caption: 'Cabai merah, tomat, durian, alpukat, kopi, kakao, dan padi unggulan hasil bumi Nusantara.',
          imageUrl: '/src/assets/images/van_crops_showcase_1795422332170.jpg',
          privacy: 'public',
          likesCount: 112,
        },
        {
          ownerUserId: officialUser.id,
          ownerName: 'VAR ALAM NUSANTARA',
          album: 'kegiatan',
          title: 'Greenhouse Cerdas & CCTV Pemantau Lahan',
          caption: 'Instalasi irigasi drip otomatis lengkap kamera pemantau optik di dalam rumah kaca.',
          imageUrl: '/src/assets/images/van_smart_farm_iot_1795422332894.jpg',
          privacy: 'public',
          likesCount: 69,
        },
        {
          ownerUserId: officialUser.id,
          ownerName: 'VAR ALAM NUSANTARA',
          album: 'perjalanan',
          title: 'Pos Produksi Dokumenter Alam',
          caption: 'Stasiun kerja sineas alam PT GENVAR WORLD menghadap hamparan sawah hijau.',
          imageUrl: '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
          privacy: 'public',
          likesCount: 95,
        },
      ]);
    }
  }

  dataSeededOnce = true;
}
