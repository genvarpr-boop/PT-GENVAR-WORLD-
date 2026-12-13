import type { ModuleId } from '../types/ecosystem.ts';

export interface MasterWorldModuleEntry {
  num: string;
  worldCode: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
  worldTitle: string;
  name: string;
  moduleId: ModuleId;
  slugPath: string;
  description: string;
  hasRealBackend: boolean;
}

export const MODULE_TO_SLUG: Partial<Record<ModuleId, string>> = {
  home: '/',
  genvar_strategi_struktur: '/genvar-strategi',
  television: '/gjtv',
  news: '/gjtv-news',
  movie: '/gjtv-movie',
  animation: '/gjtv-animation',
  genvar_drama_movie: '/genvar-cinema',
  opening_tv: '/opening-tv',
  genvar_music: '/genvar-music',
  genvar_gaming: '/genvar-gaming',
  genvar_playstation: '/genvar-playstation',
  genvar_horror: '/genvar-horror',
  gjtv_sports: '/gjtv-sports',
  genvar_sports: '/genvar-sports',
  genvar_ai: '/genvar-ai',
  genvar_ai_center: '/genvar-ai-center',
  genvar_ai_world: '/genvar-ai-world',
  genvar_ai_3d: '/genvar-ai-3d',
  genvar_master_design_studio: '/genvar-master-studio',
  design_center: '/gj-studio',
  website_builder: '/website-builder',
  bg_remover: '/bg-remover',
  drawing: '/drawing-studio',
  map_3d: '/map-3d',
  genvar_space: '/genvar-space',
  genvar_url_world: '/genvar-url-world',
  genvar_app_world: '/genvar-app-world',
  genvar_tech: '/genvar-tech',
  genvar_robotics: '/genvar-robotics',
  genvar_engineering_world: '/genvar-engineering',
  genvar_future_tech_hub: '/genvar-future-tech',
  genvar_communication: '/genvar-chat',
  genvar_connect: '/genvar-connect',
  whatsapp_center: '/whatsapp-center',
  social_media: '/social-media',
  genvar_social: '/genvar-social',
  creator: '/creator-hub',
  creator_platforms: '/creator-platforms',
  settings: '/settings',
  genvar_governance: '/genvar-governance',
  private_business: '/private-business',
  genvar_marketplace: '/genvar-marketplace',
  genmart: '/genmart',
  ecommerce: '/ecommerce',
  genvar_finance_world: '/genvar-finance-world',
  genvar_banking: '/genvar-banking',
  genvar_finance: '/genvar-finance',
  genvar_invest: '/genvar-invest',
  gova: '/gova',
  genvar_jobs: '/genvar-jobs',
  genloker: '/genloker',
  genvar_property: '/genvar-property',
  genvar_automotive: '/genvar-automotive',
  genvar_construction: '/genvar-construction',
  genvar_building: '/genvar-building',
  genvar_factory: '/genvar-factory',
  genvar_logistics: '/genvar-logistics',
  genvar_energy: '/genvar-energy',
  genvar_partner_center: '/genvar-partners',
  genvar_education: '/genvar-education',
  genvar_life: '/genvar-life',
  genvar_family: '/genvar-family',
  genvar_hospital: '/genvar-hospital',
  genvar_medical_science: '/genvar-medical',
  museum: '/museum',
  genvar_pahlawan: '/genvar-pahlawan',
  genvar_world_language: '/genvar-language',
  genvar_knowledge: '/genvar-knowledge',
  genvar_travel: '/genvar-travel',
  genbumi: '/genbumi',
  genvar_weather: '/genvar-weather',
  genvar_world_map: '/genvar-world-map',
  global_world: '/global-world',
  genvar_spacecraft: '/genvar-spacecraft',
  genvar_muslim: '/genvar-muslim',
  genvar_masjid: '/genvar-masjid',
  var_alam_nusantara: '/var-alam-nusantara',
  genvar_agriculture: '/genvar-agriculture',
  genvar_animals: '/genvar-animals',
  genvar_wildlife_nature: '/genvar-wildlife-nature',
  genvar_environment: '/genvar-environment',
  genvar_emergency: '/genvar-emergency',
  genvar_smart_city: '/genvar-smart-city',
  genvar_security: '/genvar-security',
  genvar_trust_center: '/genvar-trust-center',
  genvar_future: '/genvar-future',
  genvar_recovery: '/genvar-recovery',
  genvar_beauty: '/genvar-beauty',
  genvar_wedding: '/genvar-wedding',
  genvar_master_control: '/master-control',
  global_control_center: '/global-control',
  admin_control: '/admin-control',
  auth_portal: '/login',
  qr_authorize: '/qr-authorize',
  admin_auth: '/admin-auth',
  user_dashboard: '/dashboard',
  profile_center: '/profile',
  membership_center: '/membership',
  security_center: '/security',
  notification_center: '/notifications',
  genvar_health_world: '/genvar-health-world',
  corp_about: '/about',
  corp_company_profile: '/company-profile',
  corp_ecosystem: '/our-ecosystem',
  corp_contact: '/contact-center',
  corp_help: '/help-center',
  corp_privacy: '/privacy-policy',
  corp_terms: '/terms-conditions',
  corp_announcements: '/announcements',
  corp_download: '/download',
  asset_preservation: '/asset-preservation',
  genvar_api_center: '/api-center',
};

export function resolveModuleFromPathname(pathname: string): ModuleId | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return null;
  for (const [modId, slug] of Object.entries(MODULE_TO_SLUG)) {
    if (slug && slug.toLowerCase() === clean.toLowerCase()) {
      return modId as ModuleId;
    }
  }
  return null;
}

export function getModuleSlugPath(mod: ModuleId): string {
  return MODULE_TO_SLUG[mod] || `/m/${mod}`;
}

export const WORLD_GROUPS: Array<{ code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J'; title: string }> = [
  { code: 'A', title: 'A. Media & Entertainment World' },
  { code: 'B', title: 'B. Technology & Digital World' },
  { code: 'C', title: 'C. Communication & Social World' },
  { code: 'D', title: 'D. Business, Finance & Economy World' },
  { code: 'E', title: 'E. Education, Health & Human Life World' },
  { code: 'F', title: 'F. Travel, Earth & Global World' },
  { code: 'G', title: 'G. Religion & Spiritual Heritage World' },
  { code: 'H', title: 'H. Nature, Agriculture & Environment World' },
  { code: 'I', title: 'I. Future, Security & Infrastructure World' },
  { code: 'J', title: 'J. Personal, Creative & Recovery World' },
];

export const MASTER_DIRECTORY_92: MasterWorldModuleEntry[] = [
  // A. Media & Entertainment (12)
  { num: '01', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV TELEVISION HD', moduleId: 'television', slugPath: '/gjtv', description: 'Live Studio, VOD, Siaran TV & Podcast GJTV', hasRealBackend: true },
  { num: '02', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV STUDIO / GJ STUDIO', moduleId: 'design_center', slugPath: '/gj-studio', description: 'Creative Design, AI Designer, Logo 3D & Print Pro', hasRealBackend: true },
  { num: '03', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV NEWS', moduleId: 'news', slugPath: '/gjtv-news', description: 'Portal Berita Redaksi Terverifikasi & Sitemap', hasRealBackend: true },
  { num: '04', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV DRAMA & MOVIE CENTER', moduleId: 'genvar_drama_movie', slugPath: '/genvar-cinema', description: 'Drama A–G, Film Dunia & Streaming HD/4K', hasRealBackend: true },
  { num: '05', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV MOVIE & FILM STUDIO', moduleId: 'movie', slugPath: '/gjtv-movie', description: 'Produksi Film & Multi-Track Timeline Studio', hasRealBackend: true },
  { num: '06', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR ANIMATION STUDIO', moduleId: 'animation', slugPath: '/gjtv-animation', description: 'Kartun 2D/3D & Karakter Orisinal PT GENVAR WORLD', hasRealBackend: true },
  { num: '07', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR MUSIC WORLD', moduleId: 'genvar_music', slugPath: '/genvar-music', description: 'Streaming Musik, Karaoke & Studio Audio Kreator', hasRealBackend: true },
  { num: '08', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR PODCAST & OPENING TV', moduleId: 'opening_tv', slugPath: '/opening-tv', description: 'Ident Siaran, Radio & Audio Broadcast', hasRealBackend: true },
  { num: '09', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR LIVE EVENT', moduleId: 'genvar_live_event', slugPath: '/m/genvar_live_event', description: 'Konser, Acara Publik & Siaran Event Langsung', hasRealBackend: true },
  { num: '10', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GJTV SPORTS NETWORK', moduleId: 'gjtv_sports', slugPath: '/gjtv-sports', description: 'Siaran Olahraga, Liga Indonesia & Dunia, Match Center', hasRealBackend: true },
  { num: '11', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR GAME WORLD', moduleId: 'genvar_gaming', slugPath: '/genvar-gaming', description: 'Playable Browser Games, Console Hub & Multiplayer', hasRealBackend: true },
  { num: '12', worldCode: 'A', worldTitle: 'Media & Entertainment', name: 'GENVAR HORROR', moduleId: 'genvar_horror', slugPath: '/genvar-horror', description: 'Paranormal & Mystery World, Senter 3D, Kamera & Visual Lab AI', hasRealBackend: true },

  // B. Tech & Digital (12)
  { num: '13', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR AI GLOBAL', moduleId: 'genvar_ai', slugPath: '/genvar-ai', description: 'Asisten AI Multibahasa 24/7 (Server Gemini API)', hasRealBackend: true },
  { num: '14', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR AI WORLD & 3D', moduleId: 'genvar_ai_world', slugPath: '/genvar-ai-world', description: '8 Mode AI Terintegrasi & Maskot Interaktif 3D', hasRealBackend: true },
  { num: '15', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR MASTER STUDIO', moduleId: 'genvar_master_design_studio', slugPath: '/genvar-master-studio', description: 'Editor Tampilan, Logo, Background & Slideshow Global', hasRealBackend: true },
  { num: '16', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR APP & WEB BUILDER', moduleId: 'website_builder', slugPath: '/website-builder', description: 'Visual Builder Website & Aplikasi Responsif', hasRealBackend: true },
  { num: '17', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR APP WORLD', moduleId: 'genvar_app_world', slugPath: '/genvar-app-world', description: 'Direktori Aplikasi Global Resmi Android, iOS, Desktop & Web', hasRealBackend: true },
  { num: '18', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR URL WORLD', moduleId: 'genvar_url_world', slugPath: '/genvar-url-world', description: 'Pusat Browser, Tautan Pintar & Katalog Internet Global', hasRealBackend: true },
  { num: '19', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR TECHNOLOGY', moduleId: 'genvar_tech', slugPath: '/genvar-tech', description: 'Inovasi Teknologi, Cloud & Sistem Digital PT GENVAR WORLD', hasRealBackend: true },
  { num: '20', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR ENGINEERING WORLD', moduleId: 'genvar_engineering_world', slugPath: '/genvar-engineering', description: 'CAD 3D, Kendaraan Zero Emission & 14 Mesin Pabrik', hasRealBackend: true },
  { num: '21', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR ROBOTICS 3D', moduleId: 'genvar_robotics', slugPath: '/genvar-robotics', description: 'Laboratorium Simulasi Robotika & Otomasi 3D', hasRealBackend: true },
  { num: '22', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'GENVAR SPACE 3D WORLD', moduleId: 'genvar_space', slugPath: '/genvar-space', description: 'Ruang Virtual 3D Interaktif & Avatar Ekosistem', hasRealBackend: true },
  { num: '23', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'BACKGROUND REMOVER & PHOTO PRO', moduleId: 'bg_remover', slugPath: '/bg-remover', description: 'Hapus Latar Foto HD & Pemrosesan Kanvas Lokal', hasRealBackend: true },
  { num: '24', worldCode: 'B', worldTitle: 'Technology & Digital', name: 'MASTER & DATABASE CONTROL CENTER', moduleId: 'genvar_master_control', slugPath: '/master-control', description: 'Pusat Kendali Tabel PostgreSQL, Modul & Audit RBAC', hasRealBackend: true },

  // C. Communication & Social (7)
  { num: '25', worldCode: 'C', worldTitle: 'Communication & Social', name: 'GENVAR CHAT & KOMUNIKASI', moduleId: 'genvar_communication', slugPath: '/genvar-chat', description: 'Pusat Komunikasi Internal & Kolaborasi Tim', hasRealBackend: true },
  { num: '26', worldCode: 'C', worldTitle: 'Communication & Social', name: 'GENVAR CONNECT (NOKOS & OTP)', moduleId: 'genvar_connect', slugPath: '/genvar-connect', description: 'Nomor Virtual 195 Negara & Verifikasi OTP Resmi', hasRealBackend: true },
  { num: '27', worldCode: 'C', worldTitle: 'Communication & Social', name: 'WHATSAPP & BUSINESS CENTER', moduleId: 'whatsapp_center', slugPath: '/whatsapp-center', description: 'Integrasi Layanan Pesan Bisnis & Pelanggan', hasRealBackend: true },
  { num: '28', worldCode: 'C', worldTitle: 'Communication & Social', name: 'GENVAR SOCIAL MEDIA CENTER', moduleId: 'social_media', slugPath: '/social-media', description: '10 Kanal Sosial Resmi & Tautan Terverifikasi', hasRealBackend: true },
  { num: '29', worldCode: 'C', worldTitle: 'Communication & Social', name: 'GENVAR CREATOR HUB', moduleId: 'creator', slugPath: '/creator-hub', description: 'Monetisasi Kreator, Badge Resmi & Manajemen Kanal', hasRealBackend: true },
  { num: '30', worldCode: 'C', worldTitle: 'Communication & Social', name: 'YOUTUBE, TIKTOK & CREATOR LAB', moduleId: 'creator_platforms', slugPath: '/creator-platforms', description: 'Integrasi Multi-Platform Konten & Publikasi', hasRealBackend: true },
  { num: '31', worldCode: 'C', worldTitle: 'Communication & Social', name: 'GENVAR COMMUNITY & FORUM', moduleId: 'genvar_social', slugPath: '/genvar-social', description: 'Komunitas Terbuka & Jejaring Anggota Ekosistem', hasRealBackend: true },

  // D. Business, Finance & Economy (16)
  { num: '32', worldCode: 'D', worldTitle: 'Business & Economy', name: 'STRATEGI STRUKTUR PT GENVAR WORLD', moduleId: 'genvar_strategi_struktur', slugPath: '/genvar-strategi', description: 'Pusat Komando Korporasi 3D, Roadmap, Organisasi & Kunci Sukses', hasRealBackend: true },
  { num: '33', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR PRIVATE BUSINESS VAULT', moduleId: 'private_business', slugPath: '/private-business', description: 'Catatan Bisnis Privat & Pengaturan Operasional Terenkripsi', hasRealBackend: true },
  { num: '34', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR MARKETPLACE', moduleId: 'genvar_marketplace', slugPath: '/genvar-marketplace', description: 'Katalog Produk Digital & Perdagangan Ekosistem', hasRealBackend: true },
  { num: '35', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR E-COMMERCE STORE', moduleId: 'ecommerce', slugPath: '/ecommerce', description: 'Toko Resmi & Manajemen Pesanan Produk', hasRealBackend: true },
  { num: '36', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR FINANCE WORLD (GFW)', moduleId: 'genvar_finance_world', slugPath: '/genvar-finance-world', description: 'Ekosistem Keuangan Dunia, Live FX, Banking, Bisnis & Edukasi', hasRealBackend: true },
  { num: '37', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GOVA SUPERAPP (MOBILITAS)', moduleId: 'gova', slugPath: '/gova', description: 'Ride, Food, Send, Mart, Google Maps & Safety SOS', hasRealBackend: true },
  { num: '38', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR BANKING & SECURITY', moduleId: 'genvar_bank_security', slugPath: '/m/genvar_bank_security', description: 'Direktori Bank Resmi & Keamanan Transaksi', hasRealBackend: true },
  { num: '39', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR INVESTMENT SIMULATOR', moduleId: 'genvar_invest', slugPath: '/genvar-invest', description: 'Edukasi & Simulasi Aset Pasar Global', hasRealBackend: true },
  { num: '40', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENLOKER & JOB CENTER', moduleId: 'genloker', slugPath: '/genloker', description: 'Lowongan Kerja Global, CV Builder & Panduan Visa Resmi', hasRealBackend: true },
  { num: '41', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR PROPERTY', moduleId: 'genvar_property', slugPath: '/genvar-property', description: 'Direktori & Manajemen Properti Ekosistem', hasRealBackend: true },
  { num: '42', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR AUTOMOTIVE', moduleId: 'genvar_automotive', slugPath: '/genvar-automotive', description: 'Katalog Otomotif, EV & Teknologi Kendaraan', hasRealBackend: true },
  { num: '43', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR CONSTRUCTION & BUILDING 3D', moduleId: 'genvar_building', slugPath: '/genvar-building', description: 'Arsitektur 3D Dunia, RAB & Kalkulator Konstruksi', hasRealBackend: true },
  { num: '44', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR FACTORY & INDUSTRY', moduleId: 'genvar_factory', slugPath: '/genvar-factory', description: 'Manufaktur, Quality Control & Produksi', hasRealBackend: true },
  { num: '45', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR LOGISTICS & SHIPPING', moduleId: 'genvar_logistics', slugPath: '/genvar-logistics', description: 'Logistik, Pengiriman Barang & Pelacakan Resi', hasRealBackend: true },
  { num: '46', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR EXPORT, IMPORT & TRADE', moduleId: 'genvar_export_import', slugPath: '/m/genvar_export_import', description: 'Perdagangan Lintas Negara, HS Code & Dokumen Ekspor', hasRealBackend: true },
  { num: '47', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENVAR PARTNER & FRANCHISE CENTER', moduleId: 'genvar_partner_center', slugPath: '/genvar-partners', description: 'Kemitraan B2B, Proposal Investor & Ekspansi Cabang', hasRealBackend: true },
  { num: '94', worldCode: 'D', worldTitle: 'Business & Economy', name: 'GENMART — GLOBAL MARKETPLACE WORLD (M83)', moduleId: 'genmart', slugPath: '/genmart', description: 'Marketplace Global, Live Shopping, Video Commerce, Grosir B2B, Affiliasi, QR Scanner & Owner Control Center', hasRealBackend: true },

  // E. Education, Health & Human Life (11)
  { num: '48', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR LIFE — BAYI SAMPAI TUA', moduleId: 'genvar_life', slugPath: '/genvar-life', description: '8 Tahap Kehidupan, Album Keluarga Privat, Kalender & Lansia', hasRealBackend: true },
  { num: '49', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR EDUCATION', moduleId: 'genvar_education', slugPath: '/genvar-education', description: 'Pusat Pembelajaran Digital & Kurikulum Global', hasRealBackend: true },
  { num: '50', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR FAMILY PRIVATE SPACE', moduleId: 'genvar_family', slugPath: '/genvar-family', description: 'Arsip & Komunikasi Keluarga Terisolasi Privat', hasRealBackend: true },
  { num: '51', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR HOSPITAL & MEDICAL SCIENCE', moduleId: 'genvar_hospital', slugPath: '/genvar-hospital', description: 'Informasi Medis Edukatif & Direktori Kesehatan', hasRealBackend: true },
  { num: '95', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR HEALTH WORLD (GLOBAL HEALTHCARE)', moduleId: 'genvar_health_world', slugPath: '/genvar-health-world', description: '50 Pusat Kesehatan, Jaringan RS Dunia, Tenaga Medis, Database Obat, Digital Hospital, Body Measure, Peta Kesehatan & Health AI', hasRealBackend: true },
  { num: '52', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR KNOWLEDGE & LIBRARY', moduleId: 'genvar_knowledge', slugPath: '/genvar-knowledge', description: 'Perpustakaan Pengetahuan, Riset & Referensi Ilmiah', hasRealBackend: true },
  { num: '53', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR SCIENCE & DISCOVERY', moduleId: 'genvar_science', slugPath: '/m/genvar_science', description: 'Sains Terapan, Eksperimen & Ensiklopedia Dunia', hasRealBackend: true },
  { num: '54', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR DOCUMENT CENTER', moduleId: 'genvar_document_center', slugPath: '/m/genvar_document_center', description: 'Template Surat Resmi A4 & Pengelola Dokumen', hasRealBackend: true },
  { num: '55', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GJTV MUSEUM (ARSIP SEJARAH)', moduleId: 'museum', slugPath: '/museum', description: 'Koleksi Artefak Sejarah & Memori Privat Terproteksi', hasRealBackend: true },
  { num: '56', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR PAHLAWAN INDONESIA', moduleId: 'genvar_pahlawan', slugPath: '/genvar-pahlawan', description: 'Museum Digital & Biografi Pahlawan Nasional Indonesia', hasRealBackend: true },
  { num: '57', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR WORLD LANGUAGE', moduleId: 'genvar_world_language', slugPath: '/genvar-language', description: 'Belajar Bahasa Dunia, Aksara & Kamus Multibahasa', hasRealBackend: true },
  { num: '58', worldCode: 'E', worldTitle: 'Education & Human Life', name: 'GENVAR UNIVERSAL TOOLS (7 KALKULATOR)', moduleId: 'genvar_universal_tools', slugPath: '/m/genvar_universal_tools', description: 'Kalender Global & 7 Kalkulator Finansial/Ilmiah', hasRealBackend: true },

  // F. Travel & Global (7)
  { num: '59', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GENVAR TRAVEL', moduleId: 'genvar_travel', slugPath: '/genvar-travel', description: 'Panduan Perjalanan Dunia, Destinasi & Perencanaan Rute', hasRealBackend: true },
  { num: '60', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GENBUMI 3D & BMKG LIVE', moduleId: 'genbumi', slugPath: '/genbumi', description: 'Globe Bumi 3D Interaktif, Info Gempa BMKG & Cuaca', hasRealBackend: true },
  { num: '61', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GENVAR WEATHER LIVE', moduleId: 'genvar_weather', slugPath: '/genvar-weather', description: 'Pemantau Cuaca Global Real-Time Multi Kota', hasRealBackend: true },
  { num: '62', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GENVAR WORLD MAP & DATA', moduleId: 'genvar_world_map', slugPath: '/genvar-world-map', description: 'Peta Negara Dunia & Statistik Pembangunan Global', hasRealBackend: true },
  { num: '63', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GJTV 3D MAP (GOOGLE MAPS)', moduleId: 'map_3d', slugPath: '/map-3d', description: 'Eksplorasi Peta 3D & Lokasi Global', hasRealBackend: true },
  { num: '64', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GLOBAL WORLD PORTAL', moduleId: 'global_world', slugPath: '/global-world', description: 'Direktori Negara, Budaya & Bahasa Internasional', hasRealBackend: true },
  { num: '65', worldCode: 'F', worldTitle: 'Travel & Global', name: 'GENVAR SPACECRAFT & ANTIKSA', moduleId: 'genvar_spacecraft', slugPath: '/genvar-spacecraft', description: 'Eksplorasi Satelit, Roket Sipil & Stasiun Orbit', hasRealBackend: true },

  // G. Religion & Spiritual Heritage (5)
  { num: '66', worldCode: 'G', worldTitle: 'Religion & Culture', name: 'GENVAR MASJID & KA\'BAH — ISLAMIC WORLD', moduleId: 'genvar_masjid', slugPath: '/genvar-masjid', description: '3D Ka\'bah, 12 Kategori Masjid Dunia, Tur Arsitektur & Haji/Umrah', hasRealBackend: true },
  { num: '67', worldCode: 'G', worldTitle: 'Religion & Culture', name: 'GENVAR MUSLIM CENTER', moduleId: 'genvar_muslim', slugPath: '/genvar-muslim', description: 'Al-Qur\'an 30 Juz, Jadwal Sholat AlAdhan, Hadits, Doa & Sejarah', hasRealBackend: true },
  { num: '68', worldCode: 'G', worldTitle: 'Religion & Culture', name: 'GENVAR INTERNET, WIFI & LISTRIK', moduleId: 'genvar_connectivity', slugPath: '/m/genvar_connectivity', description: 'Layanan Pulsa, Paket Data, WiFi & Token Listrik PLN', hasRealBackend: true },
  { num: '69', worldCode: 'G', worldTitle: 'Religion & Culture', name: 'GENVAR GOOGLE WORLD', moduleId: 'genvar_google_world', slugPath: '/m/genvar_google_world', description: 'Indeks Layanan & Produktivitas Pencarian Terintegrasi', hasRealBackend: true },
  { num: '70', worldCode: 'G', worldTitle: 'Religion & Culture', name: 'GENVAR WEDDING ECOSYSTEM', moduleId: 'genvar_wedding', slugPath: '/genvar-wedding', description: 'Undangan Digital 3D, RSVP, Vendor & Manajemen Acara', hasRealBackend: true },

  // H. Nature, Agriculture & Environment (6)
  { num: '71', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'VAR ALAM NUSANTARA', moduleId: 'var_alam_nusantara', slugPath: '/var-alam-nusantara', description: 'Pertanian Modern, Agrowisata, IoT Farm, Pasar & Video Alam', hasRealBackend: true },
  { num: '72', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR AGRICULTURE & AGRI MACHINERY', moduleId: 'genvar_agriculture', slugPath: '/genvar-agriculture', description: 'Agritech, Traktor Hybrid & Manajemen Lahan Pangan', hasRealBackend: true },
  { num: '73', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR ANIMAL WORLD', moduleId: 'genvar_animals', slugPath: '/genvar-animals', description: 'Ensiklopedia Satwa Dunia & Konservasi Fauna', hasRealBackend: true },
  { num: '74', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR ENVIRONMENT & GREEN EARTH', moduleId: 'genvar_environment', slugPath: '/genvar-environment', description: 'Pelestarian Ekosistem, Hijaukan Bumi & Iklim', hasRealBackend: true },
  { num: '75', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR EMERGENCY & BENCANA', moduleId: 'genvar_emergency', slugPath: '/genvar-emergency', description: 'Nomor Darurat Resmi 112/110/115 & Mitigasi Bencana', hasRealBackend: true },
  { num: '76', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR VOLUNTEER & KEMANUSIAAN', moduleId: 'genvar_volunteer', slugPath: '/m/genvar_volunteer', description: 'Program Relawan, Bakti Sosial & Kemanusiaan', hasRealBackend: true },
  { num: '93', worldCode: 'H', worldTitle: 'Nature & Environment', name: 'GENVAR WILDLIFE & NATURE WORLD (GWN)', moduleId: 'genvar_wildlife_nature', slugPath: '/genvar-wildlife-nature', description: 'Ensiklopedia Satwa Dunia & Prasejarah, Kebun Binatang, Digital Animal ID QR, Gunung, Laut & AI Nature', hasRealBackend: true },

  // I. Future, Security & Infrastructure (10)
  { num: '77', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR FUTURE & SUCCESS CENTER', moduleId: 'genvar_future', slugPath: '/genvar-future', description: 'Dream Board, Life Planner, Habit & Roadmap Kesuksesan', hasRealBackend: true },
  { num: '78', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'FUTURE TECHNOLOGY CONTROL CENTER', moduleId: 'genvar_future_tech_hub', slugPath: '/genvar-future-tech', description: 'Pusat Kendali 12 Divisi Rekayasa & Proyek Global', hasRealBackend: true },
  { num: '79', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR ENERGY LAB', moduleId: 'genvar_energy_lab', slugPath: '/m/genvar_energy_lab', description: 'Solar PV, Turbin Angin, Baterai BESS & Energi Bersih', hasRealBackend: true },
  { num: '80', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR SMART CITY', moduleId: 'genvar_smart_city', slugPath: '/genvar-smart-city', description: 'Tata Kota Cerdas, Transportasi & Utilitas Publik', hasRealBackend: true },
  { num: '81', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR SECURITY & ETHICAL HACKER', moduleId: 'genvar_security', slugPath: '/genvar-security', description: 'Keamanan Siber, Proteksi Data & Pertahanan Sistem', hasRealBackend: true },
  { num: '82', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR TRUST & VERIFICATION CENTER', moduleId: 'genvar_trust_center', slugPath: '/genvar-trust-center', description: 'Anti-Penipuan, Scanner URL Phishing & Verifikasi Resmi', hasRealBackend: true },
  { num: '83', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR ACCOUNT HEALTH', moduleId: 'genvar_account_health', slugPath: '/m/genvar_account_health', description: 'Kesehatan Akun Kreator, Checklist Privasi & Keamanan', hasRealBackend: true },
  { num: '84', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR VERIFIED (BLUE CHECK)', moduleId: 'genvar_verified', slugPath: '/m/genvar_verified', description: 'Verifikasi Kanal Resmi & Lencana Keaslian', hasRealBackend: true },
  { num: '85', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GENVAR GOVERNMENT & PUBLIC SERVICE', moduleId: 'genvar_government', slugPath: '/m/genvar_government', description: 'Direktori Layanan Pemerintahan & Informasi Publik Resmi', hasRealBackend: true },
  { num: '86', worldCode: 'I', worldTitle: 'Future & Infrastructure', name: 'GLOBAL CONTROL CENTER', moduleId: 'global_control_center', slugPath: '/global-control', description: 'Direktori Teknis Sistem & Manajemen Ekosistem Global', hasRealBackend: true },

  // J. Personal, Creative & Recovery (6)
  { num: '87', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'GENVAR DRAWING STUDIO', moduleId: 'drawing', slugPath: '/drawing-studio', description: 'Kanvas Ilustrasi Digital, Komik & Ekspor Gambar', hasRealBackend: true },
  { num: '88', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'GENVAR CREATIVE STUDIO & VIDEO', moduleId: 'creative_studio', slugPath: '/m/creative_studio', description: 'Produksi Konten Visual, Audio & Multimedia', hasRealBackend: true },
  { num: '89', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'GENVAR MEDIA GALLERY', moduleId: 'media_gallery', slugPath: '/m/media_gallery', description: 'Galeri Media Tersimpan, Foto & Arsip Proyek', hasRealBackend: true },
  { num: '90', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'GENVAR BEAUTY STUDIO', moduleId: 'genvar_beauty', slugPath: '/genvar-beauty', description: 'Produk Perawatan, Edukasi & Layanan Salon Profesional', hasRealBackend: true },
  { num: '91', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'GENVAR RECOVERY (PEMULIHAN AKUN)', moduleId: 'genvar_recovery', slugPath: '/genvar-recovery', description: 'Panduan & Pendampingan Pemulihan Akun Digital Resmi', hasRealBackend: true },
  { num: '92', worldCode: 'J', worldTitle: 'Personal & Creative', name: 'ACCOUNT, SETTINGS & RBAC ADMIN', moduleId: 'settings', slugPath: '/settings', description: 'Pengaturan Akun Pengguna, Bahasa, PWA & Kontrol Akses', hasRealBackend: true },
];
