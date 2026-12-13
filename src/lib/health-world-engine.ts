import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import { db, pool } from '../db/index.ts';
import {
  healthAdminSettings,
  healthAuditLogs,
  healthCenters,
  healthHospitals,
  healthMedicines,
  healthProfessionals,
} from '../db/schema.ts';
import type {
  HealthApiIntegrationStatusItem,
  HealthCountryRegulationItem,
  HealthLanguageCode,
} from '../types/ecosystem.ts';
import {
  hasGeminiConfigured,
  resolveFirstValidEnv,
  resolveGoogleMapsKey,
} from './api-center-engine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let fallbackEphemeralKey: Buffer | null = null;
function getHealthEncryptionKey(): Buffer {
  const found = resolveFirstValidEnv([
    'HEALTH_RECORD_ENCRYPTION_KEY',
    'CONNECT_SESSION_SECRET',
    'AUTH_SESSION_SECRET',
    'TOKEN_ENCRYPTION_KEY',
    'RECOVERY_ENCRYPTION_KEY',
  ]);
  const configured = found ? found.value : '';
  if (configured.length >= 16) {
    return crypto.createHash('sha256').update(configured, 'utf8').digest();
  }
  if (!fallbackEphemeralKey) {
    fallbackEphemeralKey = crypto.randomBytes(32);
  }
  return fallbackEphemeralKey;
}

export function encryptMedicalPayload(plainText: string): string {
  const key = getHealthEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptMedicalPayload(cipherText: string): string {
  if (!cipherText) return '';
  if (!cipherText.startsWith('v1:')) return cipherText;
  const parts = cipherText.split(':');
  if (parts.length !== 4) return '';
  try {
    const key = getHealthEncryptionKey();
    const iv = Buffer.from(parts[1], 'base64');
    const tag = Buffer.from(parts[2], 'base64');
    const data = Buffer.from(parts[3], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '[Rekam medis terenkripsi — kunci dekripsi sesi berbeda]';
  }
}

export function sanitizeSafeMediaOrUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return trimmed;
  return '';
}

export function sanitizeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function computeBmiAndCategory(heightCm: number, weightKg: number): {
  bmiValue: number;
  bmiCategory: string;
} {
  const heightM = Math.max(0.5, heightCm / 100);
  const raw = weightKg / (heightM * heightM);
  const bmiValue = Math.round(raw * 10) / 10;
  let bmiCategory = 'Normal';
  if (bmiValue < 18.5) bmiCategory = 'Berat Badan Kurang (Underweight)';
  else if (bmiValue < 25) bmiCategory = 'Normal / Ideal (WHO Global)';
  else if (bmiValue < 30) bmiCategory = 'Berat Badan Berlebih (Overweight)';
  else bmiCategory = 'Obesitas (Perlu Evaluasi Dokter)';
  return { bmiValue, bmiCategory };
}

export const HEALTH_SUPPORTED_LANGUAGES: Array<{
  code: HealthLanguageCode;
  nativeName: string;
  englishName: string;
  rtl?: boolean;
}> = [
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian' },
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', rtl: true },
  { code: 'zh', nativeName: '中文 (简体)', englishName: 'Chinese' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese' },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish' },
  { code: 'fr', nativeName: 'Français', englishName: 'French' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali' },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian' },
];

export const HEALTH_COUNTRY_REGULATIONS: HealthCountryRegulationItem[] = [
  {
    code: 'ID-UU-PDP',
    country: 'Indonesia',
    authority: 'Kementerian Kesehatan RI / SATUSEHAT / BPOM / KKI',
    dataProtectionLaw: 'UU No. 27 Tahun 2022 (UU PDP) & UU Kesehatan No. 17 Tahun 2023',
    verificationRule: 'Wajib validasi STR (KKI/KTKI) & SIP aktif sebelum status Terverifikasi.',
    emergencyNumber: '112 / 119 (SPGDT Kemenkes RI)',
  },
  {
    code: 'US-HIPAA',
    country: 'United States',
    authority: 'HHS / FDA / FSMB',
    dataProtectionLaw: 'HIPAA Privacy & Security Rule',
    verificationRule: 'NPI & State Medical Board license verification required.',
    emergencyNumber: '911',
  },
  {
    code: 'EU-GDPR',
    country: 'European Union',
    authority: 'EMA / ECDC / National Health Ministries',
    dataProtectionLaw: 'EU GDPR Article 9 (Special Category Health Data)',
    verificationRule: 'Explicit revocable user consent & EU professional registry validation.',
    emergencyNumber: '112',
  },
  {
    code: 'UK-NHS-GDPR',
    country: 'United Kingdom',
    authority: 'NHS / MHRA / GMC',
    dataProtectionLaw: 'UK GDPR & Data Protection Act 2018',
    verificationRule: 'GMC / NMC / GPhC registration check required.',
    emergencyNumber: '999 / 111',
  },
  {
    code: 'SG-PDPA',
    country: 'Singapore',
    authority: 'MOH Singapore / HSA / SMC',
    dataProtectionLaw: 'PDPA & Healthcare Services Act (HCSA)',
    verificationRule: 'SMC / SNB / SPC registration verification.',
    emergencyNumber: '995',
  },
  {
    code: 'JP-APPI',
    country: 'Japan',
    authority: 'MHLW Japan / PMDA',
    dataProtectionLaw: 'APPI (Act on the Protection of Personal Information)',
    verificationRule: 'MHLW medical practitioner license confirmation.',
    emergencyNumber: '119',
  },
  {
    code: 'AU-MYHR',
    country: 'Australia',
    authority: 'TGA / AHPRA',
    dataProtectionLaw: 'Privacy Act 1988 & My Health Records Act',
    verificationRule: 'AHPRA registration number check required.',
    emergencyNumber: '000',
  },
  {
    code: 'AE-MOHAP',
    country: 'United Arab Emirates',
    authority: 'MOHAP / DHA / DOH',
    dataProtectionLaw: 'UAE Federal Law No. 2 of 2019 (ICT Health Law)',
    verificationRule: 'MOHAP / DHA / DOH unified license validation.',
    emergencyNumber: '998 / 999',
  },
  {
    code: 'SA-PDPL',
    country: 'Saudi Arabia',
    authority: 'MOH Saudi Arabia / SFDA / SCFHS',
    dataProtectionLaw: 'Saudi Personal Data Protection Law (PDPL)',
    verificationRule: 'SCFHS practitioner classification & licensing.',
    emergencyNumber: '997',
  },
];

export const HEALTH_API_INTEGRATIONS: HealthApiIntegrationStatusItem[] = [
  {
    code: 'GOOGLE_MAPS_PLACES',
    name: 'Google Maps Platform (Maps JS & Places API)',
    category: 'Peta & Lokasi Fasilitas Kesehatan',
    status: resolveGoogleMapsKey() ? 'TERINTEGRASI' : 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://maps.google.com',
    note: 'Pencarian langsung RS, Klinik, Apotek, Lab, Ambulans & Bank Darah nyata di peta.',
  },
  {
    code: 'GOOGLE_GEMINI_AI',
    name: 'Google Gemini Official API (GENVAR Health AI)',
    category: 'Edukasi & Asisten Kesehatan AI',
    status: hasGeminiConfigured() ? 'TERINTEGRASI' : 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://ai.google.dev',
    note: 'Edukasi penyakit, istilah medis, gizi & P3K dengan batasan tegas non-diagnosis.',
  },
  {
    code: 'KEMENKES_SATUSEHAT',
    name: 'Kemenkes RI — SIRS Online & SATUSEHAT (HL7 FHIR)',
    category: 'Registri Rumah Sakit & Rekam Medis Nasional (ID)',
    status: 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://satusehat.kemkes.go.id',
    note: 'Memerlukan kredensial organisasi resmi Kemenkes RI. Struktur modul FHIR & consent siap.',
  },
  {
    code: 'KKI_KTKI_STR',
    name: 'KKI & KTKI — Verifikasi STR Tenaga Medis',
    category: 'Verifikasi Lisensi Dokter, Bidan & Perawat',
    status: 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://kki.go.id',
    note: 'Verifikasi STR dilakukan secara manual oleh Admin / mitra resmi hingga API aktif.',
  },
  {
    code: 'BPOM_OPENFDA',
    name: 'BPOM CekProduk / OpenFDA / WHO Essential Medicines',
    category: 'Basis Data & Keamanan Obat Global',
    status: 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://cekbpom.pom.go.id',
    note: 'Berisi monografi referensi resmi WHO EML; sinkronisasi real-time BPOM/FDA belum tersambung.',
  },
  {
    code: 'WHO_ICD11_GHO',
    name: 'WHO ICD-11 & Global Health Observatory API',
    category: 'Klasifikasi Penyakit & Data Kesehatan Dunia',
    status: 'BELUM TERINTEGRASI',
    officialPortalUrl: 'https://icd.who.int',
    note: 'Siap disambungkan via OAuth2 WHO API Client ID bila kredensial tersedia.',
  },
  {
    code: 'BLE_WEIGHT_SCALE',
    name: 'Web Bluetooth GATT Weight Scale (0x181D)',
    category: 'Integrasi Timbangan Pintar Lokal',
    status: 'TERINTEGRASI',
    officialPortalUrl: 'https://developer.mozilla.org/docs/Web/API/Web_Bluetooth_API',
    note: 'Berjalan langsung di browser yang mendukung Web Bluetooth (Chrome/Edge HTTPS) tanpa server eksternal.',
  },
];

export interface CenterSeedDef {
  slug: string;
  sortOrder: number;
  name: string;
  categoryGroup: string;
  tagline: string;
  description: string;
  capabilities: string[];
  safetyNotice: string;
}

export const HEALTH_50_CENTERS_SEED: CenterSeedDef[] = [
  {
    slug: 'hospital-center',
    sortOrder: 1,
    name: 'Hospital Center',
    categoryGroup: 'Fasilitas Perawatan',
    tagline: 'Direktori & Manajemen Rumah Sakit Global',
    description: 'Pusat pencarian jaringan rumah sakit internasional, IGD 24 jam, rawat inap, rawat jalan, serta portal partner GENVAR Digital Hospital.',
    capabilities: ['Direktori RS per negara & kota', 'Info IGD & ambulans resmi', 'Pengajuan mitra RS terverifikasi'],
    safetyNotice: 'Untuk kondisi gawat darurat nyawa, segera hubungi nomor darurat lokal (112/119 di Indonesia) atau datangi IGD terdekat.',
  },
  {
    slug: 'clinic-center',
    sortOrder: 2,
    name: 'Clinic Center',
    categoryGroup: 'Fasilitas Perawatan',
    tagline: 'Klinik Pratama, Utama & Spesialis',
    description: 'Layanan informasi klinik umum, klinik gigi, klinik bersalin, dan klinik spesialis di berbagai negara.',
    capabilities: ['Filter klinik terdekat via Peta', 'Jadwal praktik terverifikasi', 'Permintaan janji temu'],
    safetyNotice: 'Pastikan klinik pilihan Anda memiliki izin operasional resmi dinas kesehatan setempat.',
  },
  {
    slug: 'doctor-center',
    sortOrder: 3,
    name: 'Doctor Center',
    categoryGroup: 'Tenaga Kesehatan',
    tagline: 'Jaringan Dokter Umum & Spesialis Dunia',
    description: 'Direktori dokter dengan nomor registrasi/STR, otoritas lisensi, afiliasi fasilitas kesehatan, dan verifikasi Admin resmi.',
    capabilities: ['Cari berdasarkan spesialisasi & negara', 'Cek otoritas lisensi (KKI/GMC/FSMB)', 'Pendaftaran profil dokter resmi'],
    safetyNotice: 'Selalu konfirmasi keabsahan STR/SIP dokter pada portal regulator resmi sebelum konsultasi medis.',
  },
  {
    slug: 'midwife-center',
    sortOrder: 4,
    name: 'Midwife Center',
    categoryGroup: 'Tenaga Kesehatan',
    tagline: 'Pusat Kebidanan & Kesehatan Ibu Bersalin',
    description: 'Informasi layanan bidan tersertifikasi untuk pendampingan kehamilan, persalinan aman, nifas, dan imunisasi dasar.',
    capabilities: ['Direktori bidan terverifikasi STR/IBI', 'Jadwal konsultasi KIA', 'Edukasi persalinan aman'],
    safetyNotice: 'Tanda bahaya kehamilan (perdarahan, kejang, nyeri hebat) wajib segera dirujuk ke RS IGD.',
  },
  {
    slug: 'nurse-center',
    sortOrder: 5,
    name: 'Nurse Center',
    categoryGroup: 'Tenaga Kesehatan',
    tagline: 'Layanan Keperawatan Profesional Global',
    description: 'Pusat koordinasi perawat terdaftar (RN/Ns) untuk perawatan klinis, pasca operasi, dan keperawatan komunitas.',
    capabilities: ['Registrasi perawat PPNI/NMC', 'Penjadwalan shift & home visit', 'Koordinasi rawat lanjutan'],
    safetyNotice: 'Tindakan medis invasif hanya boleh dilakukan oleh perawat berlisensi sesuai kewenangan klinis.',
  },
  {
    slug: 'pharmacy-center',
    sortOrder: 6,
    name: 'Pharmacy Center',
    categoryGroup: 'Farmasi & Obat',
    tagline: 'Jaringan Apotek Resmi & Apoteker',
    description: 'Pencarian lokasi apotek resmi melalui Peta Kesehatan Dunia dan direktori apoteker penanggung jawab.',
    capabilities: ['Cari apotek 24 jam di peta', 'Konsultasi informasi obat umum', 'Verifikasi apotek berizin'],
    safetyNotice: 'Obat keras hanya dapat dilayani dengan resep dokter resmi sesuai hukum tiap negara.',
  },
  {
    slug: 'medicine-center',
    sortOrder: 7,
    name: 'Medicine Center',
    categoryGroup: 'Farmasi & Obat',
    tagline: 'Ensiklopedia Obat Internasional',
    description: 'Database informasi obat global mencakup nama generik, zat aktif, efek samping, interaksi obat, dan kontraindikasi.',
    capabilities: ['Pencarian zat aktif & merek', 'Peringatan interaksi obat', 'Referensi WHO EML / BPOM / FDA'],
    safetyNotice: 'Informasi obat bersifat edukatif dan BUKAN resep. Jangan mengubah dosis obat tanpa dokter atau apoteker.',
  },
  {
    slug: 'medical-device-center',
    sortOrder: 8,
    name: 'Medical Device Center',
    categoryGroup: 'Farmasi & Obat',
    tagline: 'Alat Kesehatan, Kalibrasi & Inventaris RS',
    description: 'Direktori alat kesehatan, standar kalibrasi, serta pelacakan inventaris peralatan medis di Digital Hospital.',
    capabilities: ['Katalog alat diagnostik & monitoring', 'Log perawatan & kalibrasi', 'Integrasi Bluetooth timbangan'],
    safetyNotice: 'Gunakan hanya alat kesehatan yang memiliki izin edar resmi (AKL/AKD Kemenkes, FDA 510k, atau CE Medical).',
  },
  {
    slug: 'laboratory-center',
    sortOrder: 9,
    name: 'Laboratory Center',
    categoryGroup: 'Diagnostik & Klinis',
    tagline: 'Laboratorium Patologi Klinik & Biomolekuler',
    description: 'Pencarian laboratorium klinik, persiapan tes darah/urin, serta brankas hasil lab terenkripsi untuk pengguna.',
    capabilities: ['Lokasi lab terdekat di peta', 'Panduan persiapan puasa lab', 'Arsip hasil lab terenkripsi'],
    safetyNotice: 'Interpretasi final hasil laboratorium wajib dikonsultasikan kepada dokter yang meminta pemeriksaan.',
  },
  {
    slug: 'radiology-center',
    sortOrder: 10,
    name: 'Radiology Center',
    categoryGroup: 'Diagnostik & Klinis',
    tagline: 'Pencitraan Medis X-Ray, USG, CT & MRI',
    description: 'Informasi layanan pencitraan diagnostik radiologi, protokol keselamatan radiasi, dan antrean radiologi RS Digital.',
    capabilities: ['Direktori fasilitas CT/MRI/USG', 'Edukasi persiapan kontras', 'Penjadwalan ruang radiologi'],
    safetyNotice: 'Informasikan kepada petugas radiologi bila Anda sedang hamil atau memiliki implan logam.',
  },
  {
    slug: 'surgery-center',
    sortOrder: 11,
    name: 'Surgery Center',
    categoryGroup: 'Diagnostik & Klinis',
    tagline: 'Bedah Umum, Minimal Invasif & Jadwal OK',
    description: 'Pusat informasi kamar bedah, jadwal operasi terkoordinasi di Digital Hospital, serta edukasi pra dan pasca operasi.',
    capabilities: ['Koordinasi jadwal kamar operasi', 'Checklist keselamatan bedah WHO', 'Edukasi pemulihan pasca bedah'],
    safetyNotice: 'Prosedur bedah memerlukan informed consent tertulis langsung dengan tim bedah & anestesi.',
  },
  {
    slug: 'emergency-center',
    sortOrder: 12,
    name: 'Emergency Center',
    categoryGroup: 'Gawat Darurat',
    tagline: 'Pusat Informasi IGD & Respons Darurat Global',
    description: 'Akses cepat nomor darurat internasional berbagai negara, panduan P3K awal, dan pencarian IGD rumah sakit di peta.',
    capabilities: ['Direktori nomor darurat per negara', 'Pencarian IGD terdekat via Maps', 'Panduan P3K berbasis panduan resmi'],
    safetyNotice: 'Dalam kondisi mengancam nyawa (nyeri dada, sesak berat, perdarahan aktif, penurunan kesadaran), segera hubungi 112/119.',
  },
  {
    slug: 'ambulance-center',
    sortOrder: 13,
    name: 'Ambulance Center',
    categoryGroup: 'Gawat Darurat',
    tagline: 'Layanan Ambulans & Evakuasi Medis',
    description: 'Pemetaan layanan ambulans terverifikasi dan pengelolaan armada ambulans untuk rumah sakit mitra.',
    capabilities: ['Pencarian layanan ambulans di peta', 'Manajemen armada RS mitra', 'Status kesiapan unit darurat'],
    safetyNotice: 'Gunakan nomor darurat nasional (119 Indonesia, 911 AS, 112 UE) untuk pengiriman ambulans darurat resmi.',
  },
  {
    slug: 'blood-bank-center',
    sortOrder: 14,
    name: 'Blood Bank Center',
    categoryGroup: 'Gawat Darurat',
    tagline: 'Bank Darah, PMI & Donor Sukarela',
    description: 'Informasi lokasi unit donor darah (PMI & Bank Darah RS), edukasi syarat donor, serta pelacakan kebutuhan donor resmi.',
    capabilities: ['Peta unit bank darah terdekat', 'Edukasi kriteria kelayakan donor', 'Portal rujukan PMI resmi'],
    safetyNotice: 'Stok golongan darah live hanya berasal dari UDD PMI / Bank Darah RS yang terintegrasi resmi.',
  },
  {
    slug: 'organ-donation-center',
    sortOrder: 15,
    name: 'Organ Donation Center',
    categoryGroup: 'Gawat Darurat',
    tagline: 'Edukasi & Regulasi Donor Organ Resmi',
    description: 'Pusat informasi hukum, etika medis, dan prosedur resmi registrasi donor organ serta kornea sesuai regulasi negara.',
    capabilities: ['Referensi regulasi donor nasional', 'Edukasi transplantasi etis', 'Tautan komite transplantasi resmi'],
    safetyNotice: 'Transplantasi dan donor organ hanya sah melalui rumah sakit rujukan resmi di bawah pengawasan pemerintah.',
  },
  {
    slug: 'pregnancy-center',
    sortOrder: 16,
    name: 'Pregnancy Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Kesehatan Ibu Hamil, ANC & Persalinan',
    description: 'Panduan kunjungan antenatal care (ANC), nutrisi ibu hamil, pemantauan usia kehamilan, dan akses bidan/Sp.OG.',
    capabilities: ['Jadwal pemeriksaan trimester 1-3', 'Edukasi gizi & tanda bahaya hamil', 'Rekam ANC pribadi terenkripsi'],
    safetyNotice: 'Waspadai sakit kepala hebat, pandangan kabur, bengkak mendadak, atau gerakan janin berkurang — segera periksa.',
  },
  {
    slug: 'baby-center',
    sortOrder: 17,
    name: 'Baby Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Perawatan Bayi Baru Lahir & ASI',
    description: 'Informasi perawatan bayi 0–12 bulan, panduan menyusui eksklusif, skrining neonatus, dan jadwal imunisasi dasar.',
    capabilities: ['Checklist imunisasi dasar bayi', 'Edukasi MPASI usia 6 bulan+', 'Pantau pertumbuhan di Body Measure'],
    safetyNotice: 'Demam pada bayi di bawah usia 3 bulan memerlukan evaluasi medis dokter segera.',
  },
  {
    slug: 'child-health-center',
    sortOrder: 18,
    name: 'Child Health Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Tumbuh Kembang Anak & Imunisasi',
    description: 'Pemantauan kurva pertumbuhan anak, pencegahan stunting, kesehatan sekolah, dan konsultasi dokter anak (Sp.A).',
    capabilities: ['Pantau tinggi & berat anak', 'Jadwal imunisasi lanjutan', 'Edukasi gizi seimbang anak'],
    safetyNotice: 'Gunakan kurva pertumbuhan WHO dan konsultasikan kecurigaan keterlambatan tumbuh kembang dengan dokter anak.',
  },
  {
    slug: 'women-health-center',
    sortOrder: 19,
    name: 'Women Health Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Kesehatan Reproduksi, Hormon & Skrining',
    description: 'Edukasi siklus menstruasi, kesehatan reproduksi, skrining kanker serviks (Pap smear/HPV) & payudara (SADARI/mamografi).',
    capabilities: ['Panduan skrining berkala wanita', 'Konsultasi dokter kebidanan', 'Catatan kesehatan privat terenkripsi'],
    safetyNotice: 'Deteksi dini menyelamatkan nyawa. Lakukan pemeriksaan klinis rutin bersama tenaga medis.',
  },
  {
    slug: 'men-health-center',
    sortOrder: 20,
    name: 'Men Health Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Kebugaran Pria, Metabolik & Urologi',
    description: 'Pusat edukasi kesehatan kardiovaskular pria, kesehatan prostat, metabolisme, dan manajemen stres kerja.',
    capabilities: ['Panduan skrining prostat & jantung', 'Pemantauan BMI & berat target', 'Konsultasi urologi/penyakit dalam'],
    safetyNotice: 'Keluhan berkemih atau nyeri dada tidak boleh diabaikan; segera periksakan ke dokter.',
  },
  {
    slug: 'elderly-care-center',
    sortOrder: 21,
    name: 'Elderly Care Center',
    categoryGroup: 'Keluarga & Siklus Hidup',
    tagline: 'Geriatri, Pendampingan Lansia & Mobilitas',
    description: 'Layanan koordinasi kesehatan lanjut usia, pencegahan jatuh, pengelolaan polifarmasi obat kronis, dan home care geriatri.',
    capabilities: ['Pengelolaan jadwal kontrol kronis', 'Pencegahan interaksi multi-obat', 'Rujukan dokter geriatri'],
    safetyNotice: 'Lansia yang mengonsumsi beberapa obat rutin wajib mengevaluasi interaksi obat dengan dokter.',
  },
  {
    slug: 'dental-center',
    sortOrder: 22,
    name: 'Dental Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Kesehatan Gigi, Mulut & Ortodonti',
    description: 'Direktori klinik gigi dan dokter gigi spesialis, edukasi perawatan periodontal, serta pengingat kontrol setiap 6 bulan.',
    capabilities: ['Cari klinik gigi terdekat', 'Edukasi perawatan gigi keluarga', 'Pendaftaran jadwal dokter gigi'],
    safetyNotice: 'Pembengkakan wajah akibat infeksi gigi disertai demam memerlukan penanganan dokter gigi/IGD segera.',
  },
  {
    slug: 'eye-center',
    sortOrder: 23,
    name: 'Eye Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Oftalmologi, Refraksi & Bedah Mata',
    description: 'Informasi kesehatan mata, skrining glaukoma, retinopati diabetik, katarak, dan jaringan dokter spesialis mata (Sp.M).',
    capabilities: ['Direktori RS & klinik mata', 'Edukasi kesehatan retina & kornea', 'Pengingat skrining mata diabetik'],
    safetyNotice: 'Kehilangan penglihatan mendadak atau trauma mata merupakan kondisi darurat oftalmologi.',
  },
  {
    slug: 'mental-health-center',
    sortOrder: 24,
    name: 'Mental Health Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Kesehatan Jiwa, Psikologi & Psikiatri',
    description: 'Ruang dukungan kesehatan mental, direktori psikolog klinis dan psikiater, edukasi manajemen stres, kecemasan, dan depresi.',
    capabilities: ['Direktori psikiater & psikolog resmi', 'Edukasi teknik relaksasi & tidur', 'Akses jalur krisis resmi negara'],
    safetyNotice: 'Jika mengalami krisis emosional berat atau pikiran menyakiti diri, segera hubungi layanan krisis nasional (119 ext. 8 / 988) atau ke IGD terdekat.',
  },
  {
    slug: 'heart-center',
    sortOrder: 25,
    name: 'Heart Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Kardiologi, Hipertensi & Rehabilitasi Jantung',
    description: 'Pusat informasi kesehatan jantung dan pembuluh darah, hipertensi, kolesterol, aritmia, serta jaringan dokter spesialis jantung.',
    capabilities: ['Edukasi faktor risiko jantung', 'Persiapan pemeriksaan EKG & Echo', 'Direktori pusat jantung rujukan'],
    safetyNotice: 'Nyeri dada menekan yang menjalar ke lengan/rahang disertai keringat dingin adalah darurat medis — hubungi 112/119.',
  },
  {
    slug: 'cancer-center',
    sortOrder: 26,
    name: 'Cancer Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Onkologi, Deteksi Dini & Perawatan Suportif',
    description: 'Informasi skrining kanker berbasis bukti, direktori pusat onkologi, dan dukungan persiapan konsultasi kemoterapi/radioterapi.',
    capabilities: ['Panduan deteksi dini kanker', 'Direktori RS rujukan onkologi', 'Arsip hasil patologi terenkripsi'],
    safetyNotice: 'Diagnosis dan terapi kanker hanya ditetapkan berdasarkan biopsi serta tim dokter onkologi multidisiplin.',
  },
  {
    slug: 'brain-center',
    sortOrder: 27,
    name: 'Brain Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Neurologi, Stroke & Saraf Pusat',
    description: 'Edukasi pengenalan gejala stroke (SeGeRa Ke RS / FAST), epilepsi, migrain, dan penyakit neurodegeneratif.',
    capabilities: ['Panduan deteksi gejala FAST stroke', 'Direktori unit stroke rumah sakit', 'Persiapan konsultasi saraf'],
    safetyNotice: 'Wajah mencong, lengan lemah sebelah, dan bicara pelo mendadak harus tiba di IGD dalam golden period.',
  },
  {
    slug: 'kidney-center',
    sortOrder: 28,
    name: 'Kidney Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Nefrologi, Hemodialisis & Kesehatan Ginjal',
    description: 'Pusat edukasi penyakit ginjal kronis, hidrasi aman, diet rendah natrium/kalium sesuai anjuran dokter, dan pencarian unit dialisis.',
    capabilities: ['Peta unit hemodialisis resmi', 'Edukasi hasil eGFR & kreatinin', 'Pemantauan kontrol nefrologi'],
    safetyNotice: 'Penggunaan obat anti-nyeri (NSAID) jangka panjang pada gangguan ginjal harus seizin dokter.',
  },
  {
    slug: 'skin-center',
    sortOrder: 29,
    name: 'Skin Center',
    categoryGroup: 'Spesialis Medis',
    tagline: 'Dermatologi, Alergi Kulit & Estetika Medis',
    description: 'Informasi kesehatan kulit, eksim, infeksi jamur/bakteri, proteksi UV, dan jaringan dokter spesialis kulit dan kelamin (Sp.KK/Sp.DVE).',
    capabilities: ['Direktori klinik dermatologi', 'Edukasi perawatan luka & kulit aman', 'Peringatan steroid topikal tanpa resep'],
    safetyNotice: 'Hindari penggunaan krim pemutih atau steroid keras tanpa pengawasan dokter dan tanpa izin BPOM/FDA.',
  },
  {
    slug: 'nutrition-center',
    sortOrder: 30,
    name: 'Nutrition Center',
    categoryGroup: 'Gaya Hidup & Pencegahan',
    tagline: 'Gizi Klinis, Diet Medis & Edukasi Nutrisi',
    description: 'Panduan gizi seimbang, edukasi makronutrien/mikronutrien, serta dukungan konsultasi dokter spesialis gizi klinik & ahli gizi.',
    capabilities: ['Tanya GENVAR Health AI soal nutrisi', 'Keterhubungan dengan Body Measure', 'Referensi gizi kondisi khusus'],
    safetyNotice: 'Diet terapeutik untuk diabetes, ginjal, atau alergi berat harus dirancang oleh ahli gizi/dokter.',
  },
  {
    slug: 'fitness-center',
    sortOrder: 31,
    name: 'Fitness Center',
    categoryGroup: 'Gaya Hidup & Pencegahan',
    tagline: 'Kebugaran Jasmani & Kedokteran Olahraga',
    description: 'Panduan aktivitas fisik sesuai rekomendasi WHO (150 menit/minggu), pencegahan cedera olahraga, dan skrining kebugaran.',
    capabilities: ['Panduan latihan kardio & kekuatan aman', 'Integrasi target Body Measure', 'Edukasi hidrasi & pemulihan'],
    safetyNotice: 'Lakukan evaluasi dokter sebelum olahraga intensitas tinggi jika memiliki riwayat jantung atau hipertensi.',
  },
  {
    slug: 'body-measure',
    sortOrder: 32,
    name: 'Body Measure',
    categoryGroup: 'Gaya Hidup & Pencegahan',
    tagline: 'Pengukuran Tinggi, Berat, BMI & Tren Tubuh',
    description: 'Alat pengukuran berat badan, tinggi badan, kalkulator BMI WHO, grafik riwayat progres, target berat badan, dukungan timbangan Bluetooth, dan estimasi kamera.',
    capabilities: ['Kalkulator BMI & grafik progres', 'Bluetooth GATT Weight Scale (0x181D)', 'Mode webcam berlabel ESTIMASI KAMERA'],
    safetyNotice: 'Pengukuran berbasis kamera diberi label tegas ESTIMASI KAMERA dan tidak menggantikan timbangan serta meteran terkalibrasi.',
  },
  {
    slug: 'rehabilitation-center',
    sortOrder: 33,
    name: 'Rehabilitation Center',
    categoryGroup: 'Pemulihan & Perawatan',
    tagline: 'Kedokteran Fisik & Rehabilitasi Medis',
    description: 'Koordinasi pemulihan fungsi pasca stroke, pasca trauma ortopedi, terapi okupasi, dan terapi wicara.',
    capabilities: ['Direktori klinik rehabilitasi medis', 'Pelacakan jadwal terapi rutin', 'Edukasi alat bantu mobilitas'],
    safetyNotice: 'Program rehabilitasi intensif disusun oleh Dokter Spesialis Kedokteran Fisik dan Rehabilitasi (Sp.KFR).',
  },
  {
    slug: 'physiotherapy-center',
    sortOrder: 34,
    name: 'Physiotherapy Center',
    categoryGroup: 'Pemulihan & Perawatan',
    tagline: 'Fisioterapi Muskuloskeletal & Pernapasan',
    description: 'Jaringan fisioterapis berlisensi untuk pemulihan nyeri punggung, cedera sendi, postur kerja, dan fisioterapi dada.',
    capabilities: ['Direktori fisioterapis terverifikasi', 'Penjadwalan sesi fisioterapi', 'Panduan latihan peregangan aman'],
    safetyNotice: 'Hentikan latihan jika timbul nyeri tajam, kesemutan menjalar, atau pembengkakan sendi.',
  },
  {
    slug: 'home-care-center',
    sortOrder: 35,
    name: 'Home Care Center',
    categoryGroup: 'Pemulihan & Perawatan',
    tagline: 'Perawatan Medis Terjadwal di Rumah',
    description: 'Koordinasi layanan kunjungan perawat, bidan, dokter, dan fisioterapis resmi ke rumah pasien dengan standar sterilitas klinis.',
    capabilities: ['Permintaan layanan home care resmi', 'Verifikasi identitas tenaga medis', 'Pencatatan perawatan terenkripsi'],
    safetyNotice: 'Pastikan penyedia home care terdaftar di fasilitas kesehatan atau organisasi profesi resmi.',
  },
  {
    slug: 'disability-care-center',
    sortOrder: 36,
    name: 'Disability Care Center',
    categoryGroup: 'Pemulihan & Perawatan',
    tagline: 'Layanan Inklusif & Aksesibilitas Medis',
    description: 'Pusat informasi fasilitas kesehatan ramah disabilitas, alat bantu dengar/penglihatan/mobilitas, dan dukungan rehabilitasi inklusif.',
    capabilities: ['Filter aksesibilitas fasilitas kesehatan', 'Dukungan mode kontras & RTL', 'Panduan hak pasien disabilitas'],
    safetyNotice: 'Setiap pasien berhak atas akses layanan kesehatan yang setara, aman, dan bermartabat.',
  },
  {
    slug: 'vaccination-center',
    sortOrder: 37,
    name: 'Vaccination Center',
    categoryGroup: 'Pencegahan & Komunitas',
    tagline: 'Imunisasi Anak, Dewasa & Vaksin Perjalanan',
    description: 'Informasi jadwal imunisasi nasional dan internasional (termasuk vaksin perjalanan/meningitis/yellow fever) serta catatan vaksin pribadi.',
    capabilities: ['Catatan riwayat vaksin terenkripsi', 'Informasi lokasi klinik vaksinasi', 'Edukasi Kejadian Ikutan Pasca Imunisasi'],
    safetyNotice: 'Vaksinasi perjalanan internasional (ICV) hanya diterbitkan oleh klinik kesehatan pelabuhan atau RS terakreditasi.',
  },
  {
    slug: 'medical-checkup-center',
    sortOrder: 38,
    name: 'Medical Checkup Center',
    categoryGroup: 'Pencegahan & Komunitas',
    tagline: 'Skrining Kesehatan Berkala & Pra-Kerja',
    description: 'Panduan paket pemeriksaan kesehatan tahunan, persiapan puasa, serta bantuan AI memahami istilah pada hasil MCU.',
    capabilities: ['Penjadwalan MCU fasilitas mitra', 'Bantuan AI memahami laporan MCU', 'Brankas hasil checkup terenkripsi'],
    safetyNotice: 'Gunakan asisten AI hanya untuk memahami istilah; keputusan tindak lanjut klinis tetap di tangan dokter.',
  },
  {
    slug: 'health-insurance-center',
    sortOrder: 39,
    name: 'Health Insurance Center',
    categoryGroup: 'Tata Kelola & Sistem',
    tagline: 'Informasi Penjaminan & Asuransi Kesehatan',
    description: 'Informasi panduan alur penjaminan kesehatan nasional (seperti BPJS Kesehatan, NHS, Medicare) maupun asuransi swasta rekanan RS.',
    capabilities: ['Panduan alur rujukan berjenjang', 'Status penjaminan di Digital Hospital', 'Keamanan data klaim medis'],
    safetyNotice: 'Integrasi verifikasi kepesertaan asuransi real-time memerlukan koneksi API penjamin terkait (saat ini BELUM TERINTEGRASI).',
  },
  {
    slug: 'medical-research-center',
    sortOrder: 40,
    name: 'Medical Research Center',
    categoryGroup: 'Ilmu & Inovasi',
    tagline: 'Riset Biomedis, Jurnal & Etika Klinis',
    description: 'Direktori referensi riset kesehatan masyarakat global, uji klinis terdaftar, dan standar etika penelitian medis (Helsinki Declaration).',
    capabilities: ['Ringkasan topik riset kesehatan', 'Transparansi sumber data ilmiah', 'Kebijakan persetujuan riset ketat'],
    safetyNotice: 'Data pribadi pasien TIDAK PERNAH digunakan untuk riset tanpa persetujuan tertulis eksplisit pengguna.',
  },
  {
    slug: 'public-health-center',
    sortOrder: 41,
    name: 'Public Health Center',
    categoryGroup: 'Pencegahan & Komunitas',
    tagline: 'Kesehatan Masyarakat, Puskesmas & Epidemiologi',
    description: 'Informasi layanan puskesmas, sanitasi lingkungan, pencegahan penyakit menular, dan kesiapsiagaan wabah.',
    capabilities: ['Pencarian puskesmas/health center di peta', 'Edukasi pencegahan wabah & vektor', 'Referensi portal WHO & Kemenkes'],
    safetyNotice: 'Data epidemiologi resmi mengacu pada publikasi Kementerian Kesehatan dan WHO.',
  },
  {
    slug: 'occupational-health-center',
    sortOrder: 42,
    name: 'Occupational Health Center',
    categoryGroup: 'Pencegahan & Komunitas',
    tagline: 'Kesehatan Kerja, Ergonomi & K3 Medis',
    description: 'Panduan kesehatan dan keselamatan kerja (K3), pencegahan penyakit akibat kerja, ergonomi kantor, dan skrining berkala pekerja.',
    capabilities: ['Checklist ergonomi & paparan kerja', 'Rujukan dokter spesialis okupasi (Sp.Ok)', 'Jadwal MCU berkala perusahaan'],
    safetyNotice: 'Paparan bahan kimia atau kecelakaan kerja berat wajib mengikuti prosedur tanggap darurat K3 & IGD.',
  },
  {
    slug: 'veterinary-health-center',
    sortOrder: 43,
    name: 'Veterinary Health Center',
    categoryGroup: 'Spesialis & Lintas Sektor',
    tagline: 'Kesehatan Hewan, Zoonosis & One Health',
    description: 'Pendekatan One Health menghubungkan kesehatan manusia dan hewan, vaksinasi rabies, serta direktori klinik dokter hewan.',
    capabilities: ['Edukasi pencegahan zoonosis & rabies', 'Pencarian klinik hewan di peta', 'Panduan gigitan hewan penular rabies'],
    safetyNotice: 'Gigitan hewan berisiko rabies harus segera dicuci sabun 15 menit dan diperiksakan ke RS/Puskesmas untuk evaluasi VAR.',
  },
  {
    slug: 'traditional-medicine-center',
    sortOrder: 44,
    name: 'Traditional Medicine Center',
    categoryGroup: 'Farmasi & Obat',
    tagline: 'Pengobatan Tradisional Terstandar & Fitofarmaka',
    description: 'Edukasi obat tradisional terstandar (Jamu, OHT, Fitofarmaka), akupunktur medik, dan pemeriksaan keamanan interaksi dengan obat kimia.',
    capabilities: ['Peringatan interaksi herbal-obat', 'Referensi regulasi BPOM OHT/Fitofarmaka', 'Direktori layanan akupunktur medik'],
    safetyNotice: 'Jangan menghentikan obat resep dokter demi terapi alternatif tanpa persetujuan dokter penanggung jawab.',
  },
  {
    slug: 'telemedicine-center',
    sortOrder: 45,
    name: 'Telemedicine Center',
    categoryGroup: 'Digital & Telehealth',
    tagline: 'Konsultasi Kesehatan Jarak Jauh Terjadwal',
    description: 'Platform permintaan konsultasi telemedisin dengan tenaga medis terverifikasi, pengingat jadwal, dan riwayat konsultasi terenkripsi.',
    capabilities: ['Booking jadwal telekonsultasi', 'Ringkasan keluhan untuk dokter', 'Audit kepatuhan regulasi telemedisin'],
    safetyNotice: 'Telemedisin tidak sesuai untuk kegawatdaruratan akut. Dokter dapat meminta pemeriksaan fisik langsung di faskes.',
  },
  {
    slug: 'medical-education-center',
    sortOrder: 46,
    name: 'Medical Education Center',
    categoryGroup: 'Ilmu & Inovasi',
    tagline: 'Edukasi Medis Publik & Literasi Kesehatan',
    description: 'Perpustakaan literasi kesehatan global multibahasa mencakup anatomi dasar, pemahaman penyakit kronis, dan istilah medis populer.',
    capabilities: ['Materi literasi 13+ bahasa', 'Penjelasan istilah lab via AI', 'Panduan persiapan konsultasi dokter'],
    safetyNotice: 'Materi pendidikan kesehatan bertujuan meningkatkan literasi pasien, bukan pelatihan tindakan klinis mandiri.',
  },
  {
    slug: 'health-regulation-center',
    sortOrder: 47,
    name: 'Health Regulation Center',
    categoryGroup: 'Tata Kelola & Sistem',
    tagline: 'Kepatuhan Regulasi Medis Tiap Negara',
    description: 'Pusat referensi standar hukum kesehatan global: UU PDP & Kemenkes (ID), HIPAA (US), GDPR (EU), PDPA (SG), APPI (JP), MOHAP (AE).',
    capabilities: ['Matriks kepatuhan hukum 9+ kawasan', 'Konfigurasi aturan di Digital Hospital', 'Kontrol hak penghapusan data'],
    safetyNotice: 'Penerapan operasional di tiap negara wajib diverifikasi oleh tim legal & komite etik fasilitas kesehatan setempat.',
  },
  {
    slug: 'medical-records-center',
    sortOrder: 48,
    name: 'Medical Records Center',
    categoryGroup: 'Tata Kelola & Sistem',
    tagline: 'Brankas Rekam Medis Pribadi Terenkripsi',
    description: 'Penyimpanan catatan pemeriksaan, vaksinasi, alergi, dan ringkasan lab pribadi terenkripsi AES-256-GCM dengan persetujuan eksplisit pengguna.',
    capabilities: ['Enkripsi AES-256-GCM sisi server', 'Kontrol persetujuan (consent) granular', 'Ekspor backup JSON & hapus permanen'],
    safetyNotice: 'Data rekam medis bersifat PRIVAT mutlak: tidak pernah dipublikasikan dan hanya dapat diakses oleh pemilik akun terautentikasi.',
  },
  {
    slug: 'medical-tourism-center',
    sortOrder: 49,
    name: 'Medical Tourism Center',
    categoryGroup: 'Digital & Telehealth',
    tagline: 'Koordinasi Layanan Medis Lintas Negara',
    description: 'Direktori rumah sakit rujukan internasional terakreditasi untuk konsultasi opini kedua (second opinion) dan perawatan lintas negara.',
    capabilities: ['Filter negara & spesialisasi RS', 'Checklist dokumen medis perjalanan', 'Info regulasi kesehatan negara tujuan'],
    safetyNotice: 'Pastikan kelayakan terbang/perjalanan medis (fit-to-fly) telah disetujui secara tertulis oleh dokter.',
  },
  {
    slug: 'global-health-ai',
    sortOrder: 50,
    name: 'Global Health AI',
    categoryGroup: 'Ilmu & Inovasi',
    tagline: 'Asisten Edukasi Kesehatan AI Multibahasa 24/7',
    description: 'Didukung Google Gemini AI dengan 8 mode khusus: edukasi penyakit, penjelasan obat, istilah medis, gizi, persiapan konsultasi, P3K, pencarian fasilitas, dan baca hasil checkup.',
    capabilities: ['8 mode edukasi kesehatan AI', 'Mendukung 13+ bahasa global & RTL', 'Guardrail ketat non-diagnosis medis'],
    safetyNotice: 'AI BUKAN dokter, tidak menegakkan diagnosis pasti, tidak meresepkan obat, dan selalu mengarahkan ke tenaga medis berlisensi.',
  },
];

export async function logHealthAudit(params: {
  actorUserId?: number | null;
  actorEmail?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  countryCompliance?: string;
  details?: string;
}): Promise<void> {
  try {
    await db.insert(healthAuditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail || '',
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId || '',
      countryCompliance: params.countryCompliance || 'GLOBAL',
      details: params.details || '',
    });
  } catch (err) {
    console.warn('[HEALTH_WORLD] Audit log insert warning:', err);
  }
}

let bootstrapPromise: Promise<void> | null = null;

async function runHealthMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.health_centers') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // Continue to migration execution
  }

  const migrationPath = path.resolve(
    __dirname,
    '../../supabase/migrations/20261129_030_genvar_health_world.sql'
  );
  if (!fs.existsSync(migrationPath)) return;
  const sqlText = fs.readFileSync(migrationPath, 'utf8');

  const adminUser = process.env.SQL_ADMIN_USER;
  const adminPassword = process.env.SQL_ADMIN_PASSWORD;
  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;

  if (adminUser && adminPassword && sqlHost && sqlDbName) {
    const isUnixSocket = sqlHost.trim().startsWith('/');
    const sslEnabled =
      !isUnixSocket && String(process.env.SQL_SSL || 'true').toLowerCase() !== 'false';
    const adminPool = new Pool({
      host: sqlHost,
      port: isUnixSocket ? undefined : Number(process.env.SQL_PORT || 5432),
      database: sqlDbName,
      user: adminUser,
      password: adminPassword,
      ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
      max: 2,
    });
    try {
      await adminPool.query(sqlText);
      const runtimeUser = (process.env.SQL_USER || '').trim();
      if (runtimeUser && /^[a-zA-Z0-9_]+$/.test(runtimeUser)) {
        const quoted = `"${runtimeUser}"`;
        await adminPool.query(`
          GRANT SELECT, INSERT, UPDATE, DELETE ON
            health_centers,
            health_hospitals,
            health_professionals,
            health_medicines,
            health_digital_hospital_records,
            health_appointments,
            health_medical_records,
            health_body_measurements,
            health_ai_sessions,
            health_user_consents,
            health_admin_settings,
            health_audit_logs
          TO ${quoted};
          GRANT USAGE, SELECT ON
            health_centers_id_seq,
            health_hospitals_id_seq,
            health_professionals_id_seq,
            health_medicines_id_seq,
            health_digital_hospital_records_id_seq,
            health_appointments_id_seq,
            health_medical_records_id_seq,
            health_body_measurements_id_seq,
            health_ai_sessions_id_seq,
            health_user_consents_id_seq,
            health_admin_settings_id_seq,
            health_audit_logs_id_seq
          TO ${quoted};
        `);
      }
      return;
    } finally {
      await adminPool.end();
    }
  } else {
    await pool.query(sqlText);
  }
}

export async function ensureHealthWorldBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    // 1. Ensure migration SQL has been executed idempotently
    await runHealthMigrationIfNeeded();

    // 2. Seed all 50 centers idempotently
    for (const c of HEALTH_50_CENTERS_SEED) {
      await db
        .insert(healthCenters)
        .values({
          slug: c.slug,
          sortOrder: c.sortOrder,
          name: c.name,
          categoryGroup: c.categoryGroup,
          tagline: c.tagline,
          description: c.description,
          capabilitiesJson: c.capabilities,
          safetyNotice: c.safetyNotice,
          sourceName: 'PT GENVAR WORLD — GENVAR HEALTH WORLD Architecture',
          verificationStatus: 'TERVERIFIKASI INTERNAL (MODUL RESMI)',
          updatedDate: '2026-11-29',
          countryOrigin: 'Global / Indonesia',
          accuracyNote:
            'Katalog layanan terstruktur; data fasilitas nyata dan lisensi eksternal mengikuti status integrasi resmi masing-masing registri.',
          apiIntegrationStatus:
            c.slug === 'global-health-ai'
              ? hasGeminiConfigured()
                ? 'TERINTEGRASI'
                : 'BELUM TERINTEGRASI'
              : 'BELUM TERINTEGRASI',
          defaultLanguage: 'id',
          isEnabled: true,
          settingsJson: {
            notificationsEnabled: true,
            strictMedicalDisclaimer: true,
            allowAppointments: true,
          },
        })
        .onConflictDoNothing({ target: healthCenters.slug });
    }

    // 3. Seed verified official national/global portal reference nodes (NO fake street addresses, NO fake phones)
    const hospitalPortalSeeds = [
      {
        slug: 'portal-sirs-kemenkes-ri',
        name: 'Portal Resmi Registri Rumah Sakit Kemenkes RI (SIRS Online / SATUSEHAT)',
        facilityType: 'Official Health Registry Portal',
        country: 'Indonesia',
        province: 'Nasional (Seluruh Provinsi)',
        city: 'Registri Nasional RI',
        address: 'Portal verifikasi resmi Kemenkes RI — gunakan Peta Kesehatan Google Maps untuk alamat RS fisik terdekat.',
        phone: '119 (SPGDT Darurat Nasional RI)',
        website: 'https://sirs.kemkes.go.id',
        email: '',
        latitude: -6.2297,
        longitude: 106.8322,
        photoUrl: '',
        specialtiesJson: ['Registri RS Terakreditasi Kemenkes RI', 'SATUSEHAT HL7 FHIR', 'Rujukan SPGDT 119'],
        serviceSchedule: 'Portal daring resmi Kemenkes RI (cek peta untuk jam operasional RS spesifik)',
        hasEmergencyIgd: false,
        igdInfo: 'Hubungi 112 atau 119 untuk layanan kegawatdaruratan nasional Indonesia.',
        inpatientInfo: 'Ketersediaan tempat tidur live memerlukan integrasi SIRANAP / SATUSEHAT.',
        outpatientInfo: 'Pendaftaran rawat jalan mengikuti kebijakan masing-masing rumah sakit.',
        hasAmbulance: false,
        ambulanceInfo: 'Koordinasi ambulans darurat resmi nasional melalui 119.',
        sourceName: 'Kementerian Kesehatan Republik Indonesia',
        verificationStatus: 'verified_official_portal',
        updatedDate: '2026-11-29',
        countryOrigin: 'Indonesia',
        accuracyNote: 'Node portal rujukan resmi Kemenkes RI. Integrasi API langsung SIRS/SATUSEHAT belum tersambung.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'portal-pmi-blood-bank-id',
        name: 'Unit Donor Darah (UDD) Palang Merah Indonesia — Portal Rujukan Nasional',
        facilityType: 'Blood Bank',
        country: 'Indonesia',
        province: 'Nasional',
        city: 'Seluruh Indonesia',
        address: 'Gunakan tab Peta Kesehatan Dunia untuk menemukan lokasi UDD PMI terdekat secara real-time.',
        phone: '',
        website: 'https://www.pmi.or.id',
        email: '',
        latitude: -6.245,
        longitude: 106.838,
        photoUrl: '',
        specialtiesJson: ['Donor Darah Sukarela', 'Bank Darah & Komponen Darah', 'Edukasi Kelayakan Donor'],
        serviceSchedule: 'Mengikuti jam operasional UDD PMI cabang setempat',
        hasEmergencyIgd: false,
        igdInfo: 'Permintaan darah darurat dikoordinasikan oleh bank darah rumah sakit merujuk ke UDD PMI.',
        inpatientInfo: 'Tidak melayani rawat inap.',
        outpatientInfo: 'Pelayanan donor darah sukarela di UDD PMI.',
        hasAmbulance: false,
        ambulanceInfo: 'Mobil unit donor darah tersedia di UDD PMI daerah.',
        sourceName: 'Palang Merah Indonesia (PMI)',
        verificationStatus: 'verified_official_portal',
        updatedDate: '2026-11-29',
        countryOrigin: 'Indonesia',
        accuracyNote: 'Portal informasi resmi PMI. Stok kantong darah real-time BELUM TERINTEGRASI.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'portal-who-global-health-observatory',
        name: 'World Health Organization (WHO) — Global Health Observatory & Emergency Portal',
        facilityType: 'Public Health Authority',
        country: 'Global (Switzerland HQ)',
        province: 'International',
        city: 'Global Reference',
        address: 'Referensi otoritas kesehatan dunia (gunakan Google Maps Health Map untuk fasilitas fisik lokal).',
        phone: '',
        website: 'https://www.who.int',
        email: '',
        latitude: 46.2328,
        longitude: 6.1342,
        photoUrl: '',
        specialtiesJson: ['WHO ICD-11', 'Model List of Essential Medicines', 'Global Outbreak & Public Health Alerts'],
        serviceSchedule: 'Referensi standar kesehatan internasional',
        hasEmergencyIgd: false,
        igdInfo: 'WHO tidak mengoperasikan IGD langsung; gunakan nomor darurat negara setempat.',
        inpatientInfo: 'Tidak berlaku.',
        outpatientInfo: 'Tidak berlaku.',
        hasAmbulance: false,
        ambulanceInfo: 'Tidak berlaku.',
        sourceName: 'World Health Organization (WHO)',
        verificationStatus: 'verified_official_portal',
        updatedDate: '2026-11-29',
        countryOrigin: 'Global (WHO)',
        accuracyNote: 'Referensi resmi standar kesehatan global. Feed API langsung WHO GHO/ICD-11 BELUM TERINTEGRASI.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'portal-nhs-uk-directory',
        name: 'NHS UK Official Health Service Finder Portal',
        facilityType: 'Official Health Registry Portal',
        country: 'United Kingdom',
        province: 'United Kingdom',
        city: 'National Registry',
        address: 'Gunakan portal resmi NHS atau Google Maps Health Map untuk alamat faskes NHS fisik.',
        phone: '111 / 999 (UK Official)',
        website: 'https://www.nhs.uk/nhs-services/',
        email: '',
        latitude: 51.5072,
        longitude: -0.1276,
        photoUrl: '',
        specialtiesJson: ['NHS Hospitals', 'GP Clinics', 'UK Urgent Care 111'],
        serviceSchedule: 'NHS 111 non-darurat 24/7; 999 untuk kondisi gawat darurat UK',
        hasEmergencyIgd: false,
        igdInfo: 'Kondisi darurat medis di UK hubungi 999.',
        inpatientInfo: 'Sesuai registri NHS Trust.',
        outpatientInfo: 'Sesuai GP / NHS Clinic.',
        hasAmbulance: false,
        ambulanceInfo: 'Layanan ambulans NHS via 999.',
        sourceName: 'National Health Service (NHS) UK',
        verificationStatus: 'verified_official_portal',
        updatedDate: '2026-11-29',
        countryOrigin: 'United Kingdom',
        accuracyNote: 'Portal rujukan resmi NHS UK. Sinkronisasi API langsung NHS Directory BELUM TERINTEGRASI.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
    ];

    for (const h of hospitalPortalSeeds) {
      await db.insert(healthHospitals).values(h).onConflictDoNothing({ target: healthHospitals.slug });
    }

    // 4. Seed Official Licensing Verification Authorities ONLY (NEVER invent fake doctor names or fake STR numbers)
    const authoritySeeds = [
      {
        slug: 'authority-kki-indonesia',
        fullName: 'Konsil Kedokteran Indonesia (KKI) — Portal Cek STR Dokter & Dokter Gigi',
        photoUrl: '',
        title: 'Otoritas Lisensi Medis Resmi Nasional',
        specialty: 'Verifikasi STR Dokter Umum, Spesialis & Dokter Gigi (Indonesia)',
        professionType: 'licensing_authority',
        country: 'Indonesia',
        facilityName: 'Portal Resmi Registrasi Nasional KKI',
        practiceAddress: 'Verifikasi publik di https://kki.go.id / SATUSEHAT SDMK',
        scheduleText: 'Portal verifikasi daring resmi pemerintah RI',
        registrationNumber: 'PORTAL-VERIFIKASI-RESMI-KKI',
        licenseAuthority: 'Konsil Kedokteran Indonesia (KKI)',
        verificationStatus: 'verified_authority_portal',
        sourceName: 'Konsil Kedokteran Indonesia',
        updatedDate: '2026-11-29',
        countryOrigin: 'Indonesia',
        accuracyNote: 'Otoritas resmi verifikasi STR dokter Indonesia. Integrasi API langsung KKI/SATUSEHAT SDMK BELUM TERINTEGRASI — tenaga medis individu dapat mengajukan profil untuk diverifikasi Admin.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'authority-ktki-ibi-ppni-iai-indonesia',
        fullName: 'KTKI / IBI / PPNI / IAI — Portal Cek STR Bidan, Perawat, Apoteker & Fisioterapis',
        photoUrl: '',
        title: 'Otoritas Lisensi Tenaga Kesehatan Resmi Nasional',
        specialty: 'Verifikasi STR Bidan, Perawat, Apoteker, Ahli Gizi & Fisioterapis (Indonesia)',
        professionType: 'licensing_authority',
        country: 'Indonesia',
        facilityName: 'Konsil Tenaga Kesehatan Indonesia (KTKI) & Organisasi Profesi',
        practiceAddress: 'Verifikasi resmi melalui SATUSEHAT SDMK Kemenkes RI',
        scheduleText: 'Portal verifikasi resmi pemerintah RI',
        registrationNumber: 'PORTAL-VERIFIKASI-RESMI-KTKI',
        licenseAuthority: 'KTKI / Kemenkes RI',
        verificationStatus: 'verified_authority_portal',
        sourceName: 'KTKI — Kementerian Kesehatan RI',
        updatedDate: '2026-11-29',
        countryOrigin: 'Indonesia',
        accuracyNote: 'Referensi resmi verifikasi tenaga kesehatan non-dokter di Indonesia. API langsung KTKI BELUM TERINTEGRASI.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'authority-gmc-fsmb-ahpra-global',
        fullName: 'Global Medical Licensing Registries (GMC UK, FSMB US, AHPRA Australia, SMC Singapore)',
        photoUrl: '',
        title: 'International Medical Regulatory Authorities',
        specialty: 'Cross-Border Medical Practitioner Verification Reference',
        professionType: 'licensing_authority',
        country: 'Global (UK / US / AU / SG)',
        facilityName: 'National Statutory Medical Boards',
        practiceAddress: 'Each practitioner requires country-specific statutory board verification',
        scheduleText: 'Official statutory verification reference',
        registrationNumber: 'GLOBAL-STATUTORY-PORTALS',
        licenseAuthority: 'GMC / FSMB / AHPRA / SMC',
        verificationStatus: 'verified_authority_portal',
        sourceName: 'International Association of Medical Regulatory Authorities (IAMRA)',
        updatedDate: '2026-11-29',
        countryOrigin: 'Global',
        accuracyNote: 'Tidak menampilkan profil dokter fiktif. Pendaftar tenaga medis nyata wajib melewati verifikasi Admin/mitra resmi.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
    ];

    for (const p of authoritySeeds) {
      await db.insert(healthProfessionals).values(p).onConflictDoNothing({ target: healthProfessionals.slug });
    }

    // 5. Seed WHO Model List of Essential Medicines / BPOM / FDA Factual Educational Monographs
    const medicineSeeds = [
      {
        slug: 'paracetamol-acetaminophen',
        genericName: 'Paracetamol (Acetaminophen)',
        brandNames: 'Beragam merek generik & dagang terdaftar (cek nomor izin BPOM/FDA)',
        activeIngredient: 'Paracetamol',
        usesSummary: 'Analgesik (pereda nyeri ringan hingga sedang) dan antipiretik (penurun demam) pada daftar obat esensial WHO.',
        dosageForm: 'Tablet, Kaplet, Sirup, Supositoria, Infus (dosis disesuaikan usia, berat badan & kondisi hati oleh dokter/apoteker)',
        sideEffects: 'Umumnya ditoleransi baik pada dosis terapi; reaksi alergi kulit jarang terjadi; risiko kerusakan hati serius bila melebihi batas aman atau dikonsumsi bersama alkohol.',
        drugInteractions: 'Warfarin (peningkatan risiko perdarahan pada penggunaan rutin), alkohol kronis, obat hepatotoksik tertentu, serta produk kombinasi flu/nyeri yang juga mengandung paracetamol.',
        warnings: 'Periksa label semua obat lain agar tidak terjadi duplikasi zat aktif paracetamol.',
        contraindications: 'Hipersensitivitas terhadap paracetamol; gagal hati berat.',
        storageInfo: 'Simpan pada suhu ruang kering (< 30°C), terlindung dari cahaya langsung dan jangkauan anak-anak.',
        prescriptionStatus: 'Obat Bebas (OTC untuk sediaan oral standar; sediaan infus memerlukan resep & pengawasan RS)',
        manufacturer: 'Berbagai produsen farmasi terakreditasi GMP (lihat kemasan resmi)',
        regulatorRef: 'WHO Model List of Essential Medicines (23rd List) / BPOM / FDA',
        countryOrigin: 'Global (WHO / BPOM / FDA)',
        sourceName: 'WHO Essential Medicines & Monografi Farmakologi Standar',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Informasi edukasi farmakologi umum; bukan resep individual. Sinkronisasi API BPOM/OpenFDA BELUM TERINTEGRASI.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'oral-rehydration-salts-ors',
        genericName: 'Oral Rehydration Salts (ORS / Oralit)',
        brandNames: 'Oralit & formulasi rehidrasi oral standar WHO',
        activeIngredient: 'Sodium Chloride, Trisodium Citrate, Potassium Chloride, Glucose Anhydrous',
        usesSummary: 'Mencegah dan mengatasi dehidrasi ringan hingga sedang akibat diare akut atau kehilangan cairan.',
        dosageForm: 'Serbuk larut air sesuai takaran kemasan resmi',
        sideEffects: 'Mual ringan jika diminum terlalu cepat; hipernatremia bila dilarutkan dengan volume air yang tidak sesuai petunjuk kemasan.',
        drugInteractions: 'Minimal pada pasien fungsi ginjal normal; perlu pemantauan pada pasien dengan pembatasan natrium/kalium ketat.',
        warnings: 'Jika pasien muntah terus-menerus, lemah hebat, atau mengalami tanda dehidrasi berat, segera bawa ke fasilitas kesehatan.',
        contraindications: 'Ileus paralitik, obstruksi usus, atau ketidakmampuan minum akibat penurunan kesadaran.',
        storageInfo: 'Simpan sachet kering di tempat sejuk; larutan yang telah dicampur tidak boleh disimpan melebihi batas waktu kemasan (umumnya 24 jam).',
        prescriptionStatus: 'Obat Bebas (OTC)',
        manufacturer: 'Berbagai produsen farmasi bersertifikat WHO GMP',
        regulatorRef: 'WHO / UNICEF Low-Osmolarity ORS Formula / BPOM',
        countryOrigin: 'Global (WHO / BPOM)',
        sourceName: 'WHO Essential Medicines & Panduan Rehidrasi',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Monografi edukatif standar WHO. Selalu ikuti takaran air bersih pada kemasan resmi.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'amoxicillin',
        genericName: 'Amoxicillin',
        brandNames: 'Generik Amoxicillin & merek terdaftar sesuai izin edar',
        activeIngredient: 'Amoxicillin trihydrate (Antibiotik golongan Penisilin)',
        usesSummary: 'Antibiotik spektrum luas untuk infeksi bakteri tertentu yang telah dikonfirmasi/dipertimbangkan secara klinis oleh dokter.',
        dosageForm: 'Kapsul, Tablet, Sirup Kering (wajib sesuai resep dokter)',
        sideEffects: 'Diare ringan, mual, ruam kulit, kandidiasis; reaksi anafilaksis berat pada individu yang alergi penisilin.',
        drugInteractions: 'Allopurinol (meningkatkan risiko ruam), antikoagulan oral (warfarin), metotreksat, probenesid.',
        warnings: 'DILARANG menggunakan antibiotik tanpa resep dokter karena berisiko resistensi antimikroba dan reaksi alergi fatal.',
        contraindications: 'Riwayat alergi atau anafilaksis terhadap golongan penisilin atau beta-laktam.',
        storageInfo: 'Simpan kapsul/tablet pada suhu ruang kering; suspensi sirup yang telah dilarutkan mengikuti instruksi label apotek.',
        prescriptionStatus: 'OBAT KERAS (WAJIB RESEP DOKTER)',
        manufacturer: 'Produsen farmasi berizin resmi',
        regulatorRef: 'WHO Essential Medicines (Access Group) / BPOM / FDA',
        countryOrigin: 'Global (WHO / BPOM / FDA)',
        sourceName: 'WHO AWaRe Antibiotic Classification & Monografi Standar',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Informasi edukatif; GENVAR HEALTH WORLD tidak menerbitkan resep atau dosis antibiotik individual.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'ibuprofen',
        genericName: 'Ibuprofen',
        brandNames: 'Generik & merek terdaftar golongan NSAID',
        activeIngredient: 'Ibuprofen',
        usesSummary: 'Obat antiinflamasi nonsteroid (OAINS/NSAID) untuk meredakan demam, nyeri inflamasi, dan nyeri muskuloskeletal.',
        dosageForm: 'Tablet, Kapsul, Suspensi Oral',
        sideEffects: 'Iritasi lambung, nyeri ulu hati, mual, pusing; penggunaan berkepanjangan dapat meningkatkan risiko ulkus lambung, gangguan ginjal, dan kejadian kardiovaskular.',
        drugInteractions: 'Aspirin, antikoagulan (warfarin), kortikosteroid, ACE inhibitor/ARB, diuretik, litium, NSAID lain.',
        warnings: 'Hindari penggunaan saat kehamilan trimester ketiga, riwayat tukak lambung aktif, atau gangguan ginjal tanpa instruksi dokter.',
        contraindications: 'Alergi NSAID/aspirin (termasuk asma tercetus aspirin), perdarahan saluran cerna aktif, gagal jantung/ginjal berat.',
        storageInfo: 'Simpan di tempat kering suhu ruang (< 25–30°C), jauh dari kelembapan.',
        prescriptionStatus: 'Obat Bebas Terbatas / Obat Keras tergantung kekuatan sediaan & regulasi negara',
        manufacturer: 'Produsen farmasi terstandar GMP',
        regulatorRef: 'WHO Essential Medicines / BPOM / FDA / EMA',
        countryOrigin: 'Global',
        sourceName: 'WHO EML & Farmakope Standar',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Bukan pengganti konsultasi medis atau apoteker.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'metformin-hydrochloride',
        genericName: 'Metformin Hydrochloride',
        brandNames: 'Generik Metformin & merek terdaftar diabetes tipe 2',
        activeIngredient: 'Metformin HCl',
        usesSummary: 'Terapi lini pertama yang diresepkan dokter untuk mengontrol kadar glukosa darah pada diabetes melitus tipe 2.',
        dosageForm: 'Tablet Immediate-Release & Extended-Release (wajib resep dokter)',
        sideEffects: 'Gangguan pencernaan sementara (mual, kembung, diare), penurunan vitamin B12 jangka panjang; risiko sangat jarang namun serius: asidosis laktat.',
        drugInteractions: 'Media kontras radiologi beryodium (perlu evaluasi penghentian sementara sesuai protokol dokter), alkohol berlebih, cimetidine.',
        warnings: 'Memerlukan pemantauan fungsi ginjal (eGFR) berkala oleh dokter. Informasikan petugas radiologi sebelum pemeriksaan CT dengan kontras.',
        contraindications: 'Penurunan fungsi ginjal berat, asidosis metabolik akut/kronis, dehidrasi berat, atau sepsis.',
        storageInfo: 'Simpan pada suhu ruang terlindung dari kelembapan.',
        prescriptionStatus: 'OBAT KERAS (WAJIB RESEP & PEMANTAUAN DOKTER)',
        manufacturer: 'Produsen farmasi berizin resmi',
        regulatorRef: 'WHO Essential Medicines / ADA / BPOM / FDA',
        countryOrigin: 'Global',
        sourceName: 'WHO EML & Panduan Diabetes Klinis',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Pengaturan dosis terapi diabetes wajib dilakukan langsung oleh dokter.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'cetirizine-hydrochloride',
        genericName: 'Cetirizine Hydrochloride',
        brandNames: 'Generik Cetirizine & merek antihistamin generasi kedua',
        activeIngredient: 'Cetirizine HCl',
        usesSummary: 'Antihistamin untuk meredakan gejala rinitis alergi dan urtikaria (biduran).',
        dosageForm: 'Tablet salut selaput, Sirup, Drops',
        sideEffects: 'Rasa kantuk ringan pada sebagian individu, mulut kering, lelah ringan.',
        drugInteractions: 'Alkohol dan obat penekan sistem saraf pusat dapat meningkatkan efek kantuk.',
        warnings: 'Berhati-hatilah saat mengemudi atau mengoperasikan mesin jika merasakan kantuk.',
        contraindications: 'Hipersensitivitas terhadap cetirizine atau hydroxyzine; gagal ginjal tahap akhir tanpa penyesuaian medis.',
        storageInfo: 'Simpan di tempat sejuk dan kering.',
        prescriptionStatus: 'Sesuai regulasi lokal (OTC di banyak negara / Obat Keras di beberapa yurisdiksi)',
        manufacturer: 'Produsen farmasi berizin resmi',
        regulatorRef: 'WHO / BPOM / FDA / EMA',
        countryOrigin: 'Global',
        sourceName: 'Monografi Antihistamin Standar',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Untuk reaksi alergi berat (bengkak bibir/lidah, sesak napas), segera ke IGD.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'omeprazole',
        genericName: 'Omeprazole',
        brandNames: 'Generik Omeprazole & merek golongan PPI',
        activeIngredient: 'Omeprazole',
        usesSummary: 'Penghambat pompa proton (PPI) untuk menurunkan produksi asam lambung pada GERD, tukak lambung, atau sindrom dispepsia tertentu.',
        dosageForm: 'Kapsul lepas tunda (wajib tidak dikunyah), Injeksi RS',
        sideEffects: 'Sakit kepala, nyeri perut ringan, kembung; penggunaan jangka panjang perlu evaluasi kadar magnesium, vitamin B12, serta risiko tulang.',
        drugInteractions: 'Clopidogrel (mengurangi aktivasi clopidogrel), methotrexate dosis tinggi, obat yang absorpsinya bergantung pH lambung (ketoconazole, rilpivirine).',
        warnings: 'Gejala nyeri ulu hati disertai penurunan berat badan tanpa sebab, muntah darah, atau nyeri dada harus dievaluasi dokter.',
        contraindications: 'Hipersensitivitas terhadap PPI dan penggunaan bersamaan dengan rilpivirine.',
        storageInfo: 'Simpan kapsul tertutup rapat, terlindung cahaya dan kelembapan.',
        prescriptionStatus: 'Umumnya Obat Keras (beberapa sediaan dosis rendah OTC terbatas 14 hari)',
        manufacturer: 'Produsen farmasi terstandar',
        regulatorRef: 'WHO Essential Medicines / BPOM / FDA',
        countryOrigin: 'Global',
        sourceName: 'WHO EML & Monografi Gastroenterologi',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Jangan menggantikan evaluasi dokter jantung jika nyeri terasa seperti nyeri dada.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
      {
        slug: 'salbutamol-albuterol',
        genericName: 'Salbutamol (Albuterol)',
        brandNames: 'Inhaler Salbutamol / Albuterol terstandar',
        activeIngredient: 'Salbutamol sulfate',
        usesSummary: 'Bronkodilator kerja cepat (SABA) untuk meredakan bronkospasme pada asma dan penyakit paru obstruktif sesuai rencana terapi dokter.',
        dosageForm: 'Inhaler MDI, Larutan Nebulizer (penggunaan medis terarah)',
        sideEffects: 'Gemetar ringan pada tangan (tremor), jantung berdebar (takikardia), sakit kepala ringan.',
        drugInteractions: 'Beta-blocker non-selektif (dapat meniadakan efek), diuretik tertentu atau kortikosteroid (risiko hipokalemia).',
        warnings: 'Bila kebutuhan inhaler pereda meningkat atau sesak napas tidak membaik setelah penggunaan darurat, segera ke IGD.',
        contraindications: 'Hipersensitivitas terhadap salbutamol.',
        storageInfo: 'Simpan tabung inhaler bertekanan di bawah 30°C; jangan ditusuk atau dibakar.',
        prescriptionStatus: 'OBAT KERAS (PERLU RESEP & RENCANA AKSI ASMA DOKTER)',
        manufacturer: 'Produsen farmasi terstandar GMP',
        regulatorRef: 'WHO Essential Medicines / GINA Guidelines / BPOM / FDA',
        countryOrigin: 'Global',
        sourceName: 'WHO EML & Panduan Respirasi Global',
        verificationStatus: 'verified_reference',
        updatedDate: '2026-11-29',
        accuracyNote: 'Serangan asma berat adalah kondisi gawat darurat medis.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      },
    ];

    for (const m of medicineSeeds) {
      await db.insert(healthMedicines).values(m).onConflictDoNothing({ target: healthMedicines.slug });
    }

    // 6. Seed Global Health Admin Settings singleton
    const existingSettings = await db.select().from(healthAdminSettings).limit(1);
    if (!existingSettings.length) {
      await db.insert(healthAdminSettings).values({
        defaultLanguage: 'id',
        strictMedicalDisclaimer: true,
        enforceCountryCompliance: true,
        countryRegulationsJson: HEALTH_COUNTRY_REGULATIONS as unknown as Array<Record<string, unknown>>,
        apiIntegrationsJson: HEALTH_API_INTEGRATIONS as unknown as Array<Record<string, unknown>>,
        updatedByEmail: 'system@genvarworld.com',
      });
    }
  })().catch((err) => {
    bootstrapPromise = null;
    throw err;
  });

  return bootstrapPromise;
}
