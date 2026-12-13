import React from 'react';
import { motion } from 'motion/react';
import {
  Tv,
  Newspaper,
  Film,
  Gamepad2,
  Sparkles,
  Radio,
  Globe,
  Brush,
  Landmark,
  Award,
  Eraser,
  Palette,
  Layout,
  Share2,
  Settings,
  Plus,
  Briefcase,
  FolderKanban,
  ArrowUpRight,
  Phone,
  Video,
  Wifi,
  FolderOpen,
  MessageCircle,
  ShoppingBag,
  Youtube,
  Sliders,
  Bot,
  ShieldCheck,
  Sprout,
  Moon,
  Music,
  Heart,
  HeartPulse,
  Compass,
  GraduationCap,
  Stethoscope,
  Plane,
  Utensils,
  Store,
  Briefcase as BriefcaseAlt,
  Building2,
  Car,
  PawPrint,
  Cpu,
  Trophy,
  Ticket,
  Users,
  Cloud,
  ScrollText,
  Orbit,
  Layers,
  Bell,
  Box,
  BadgeCheck,
  TrendingUp,
  ShieldAlert,
  Crown,
  CloudSun,
  Zap,
  Lightbulb,
  HardHat,
  Factory,
  Truck,
  Wheat,
  UsersRound,
  Trees,
  HandHeart,
  Wallet,
  Gavel,
  Handshake,
  Calculator,
  BookOpen,
  BarChart3,
  MessageSquare,
  ArrowLeftRight,
  Atom,
  FileText,
  Languages,
  Search,
  Ship,
  Siren,
  Rocket,
  Tractor,
  Wrench,
  AppWindow,
  Link2,
  Ghost,
} from 'lucide-react';
import { ModuleId } from '../types/ecosystem.ts';
import { Mascot3DStage } from '../components/Mascot3DStage.tsx';
import { DivisionEmblem, OFFICIAL_DIVISIONS } from '../components/BrandLogos.tsx';
import { useSiteConfig } from '../context/SiteConfigContext.tsx';
import { playInteractiveSfx } from '../components/AudioMotionEngine.tsx';
import { MasterWorldDirectory } from '../components/directory/MasterWorldDirectory.tsx';

interface DashboardHomeProps {
  onNavigate: (module: ModuleId) => void;
  onReplayIntro: () => void;
  isOwner: boolean;
  favorites?: string[];
  recentlyOpened?: string[];
  onToggleFavorite?: (module: ModuleId) => void;
}

const DASHBOARD_CARDS: Array<{
  id: ModuleId;
  num: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'television',
    num: '01',
    title: 'GJTV TELEVISION',
    subtitle: 'Live Studio, VOD, Music & Podcast',
    accent: 'bg-blue-600',
    icon: Tv,
  },
  {
    id: 'news',
    num: '02',
    title: 'GJTV NEWS',
    subtitle: 'Portal Berita Redaksi & Sitemap',
    accent: 'bg-sky-600',
    icon: Newspaper,
  },
  {
    id: 'movie',
    num: '03',
    title: 'GJTV MOVIE & FILM',
    subtitle: 'Produksi Film & Multi-Track Timeline',
    accent: 'bg-indigo-600',
    icon: Film,
  },
  {
    id: 'animation',
    num: '04',
    title: 'GJTV ANIMATION STUDIO',
    subtitle: 'Kartun 2D/3D & Karakter Orisinal',
    accent: 'bg-emerald-600',
    icon: Sparkles,
  },
  {
    id: 'genvar_drama_movie',
    num: '05',
    title: 'GENVAR WORLD DRAMA & MOVIE CENTER',
    subtitle: 'Drama A–G, Film Dunia, 17 Genre, Live TV & Streaming HD/4K',
    accent: 'bg-red-600',
    icon: Film,
  },
  {
    id: 'opening_tv',
    num: '05B',
    title: 'GJTV OPENING TV',
    subtitle: '14 Template Ident & Bumper Siaran',
    accent: 'bg-blue-700',
    icon: Radio,
  },
  {
    id: 'map_3d',
    num: '06',
    title: 'GJTV 3D MAP',
    subtitle: 'Google Maps Platform & Dunia 3D',
    accent: 'bg-teal-600',
    icon: Globe,
  },
  {
    id: 'drawing',
    num: '07',
    title: 'GJTV DRAWING STUDIO',
    subtitle: 'Kanvas Ilustrasi, Komik & Ekspor PDF',
    accent: 'bg-cyan-600',
    icon: Brush,
  },
  {
    id: 'museum',
    num: '08',
    title: 'GJTV MUSEUM',
    subtitle: 'Koleksi Arsip Privat Terproteksi',
    accent: 'bg-slate-700',
    icon: Landmark,
  },
  {
    id: 'creator',
    num: '09',
    title: 'GJTV CREATOR & MONETIZATION',
    subtitle: 'Badge Resmi, Afiliasi & Pembayaran RI',
    accent: 'bg-emerald-700',
    icon: Award,
  },
  {
    id: 'bg_remover',
    num: '10',
    title: 'BACKGROUND REMOVER',
    subtitle: 'Hapus Latar Foto HD Transparan',
    accent: 'bg-blue-500',
    icon: Eraser,
  },
  {
    id: 'design_center',
    num: '11',
    title: 'GJ STUDIO — CREATIVE & PRINT PRO',
    subtitle: 'AI Designer, Logo 3D, Enhancer 4K–8K, Watermark Cleaner & PDF 300 DPI',
    accent: 'bg-amber-600',
    icon: Palette,
  },
  {
    id: 'website_builder',
    num: '12',
    title: 'GJTV WEBSITE & APP BUILDER',
    subtitle: 'Visual Builder Desktop & Mobile',
    accent: 'bg-sky-700',
    icon: Layout,
  },
  {
    id: 'productivity',
    num: '13',
    title: 'WORKSPACE & PROJECT HUB',
    subtitle: 'Dokumen, Cloud Files, Kalender & Tim',
    accent: 'bg-emerald-600',
    icon: FolderKanban,
  },
  {
    id: 'social_media',
    num: '14',
    title: 'SOCIAL MEDIA CENTER',
    subtitle: '10 Kanal Resmi GJTV & OAuth',
    accent: 'bg-blue-600',
    icon: Share2,
  },
  {
    id: 'settings',
    num: '15',
    title: 'ACCOUNT & SETTINGS',
    subtitle: 'Profil, PWA, RBAC & Bahasa',
    accent: 'bg-slate-600',
    icon: Settings,
  },
  {
    id: 'genvar_connect',
    num: '16',
    title: 'GENVAR CONNECT',
    subtitle: 'Nokos Sendiri Gratis, 195 Negara & OTP Otomatis',
    accent: 'bg-cyan-600',
    icon: Phone,
  },
  {
    id: 'genvar_connectivity',
    num: '16B',
    title: 'GENVAR INTERNET, PULSA, DATA, WIFI & LISTRIK',
    subtitle: 'Paket Internet FUP, Pulsa, Kuota, Kontrol Router WiFi & PLN Listrik',
    accent: 'bg-orange-600',
    icon: Wifi,
  },
  {
    id: 'creative_studio',
    num: '17',
    title: 'GENVAR CREATIVE STUDIO',
    subtitle: 'Edit Video, Gabung Klip, Audio & Ekspor WebM/PNG',
    accent: 'bg-blue-600',
    icon: Video,
  },
  {
    id: 'creator_platforms',
    num: '18',
    title: 'YOUTUBE, TIKTOK & AI CREATOR',
    subtitle: 'OAuth Resmi, AI 11 Tugas & Scheduler Otomatis',
    accent: 'bg-rose-600',
    icon: Youtube,
  },
  {
    id: 'media_gallery',
    num: '19',
    title: 'GENVAR MEDIA GALLERY',
    subtitle: '10 Kategori Aset Cloud, Folder & Arsip Karya',
    accent: 'bg-emerald-600',
    icon: FolderOpen,
  },
  {
    id: 'whatsapp_center',
    num: '20',
    title: 'WHATSAPP & WA BUSINESS',
    subtitle: 'Layanan Resmi Terpisah, Template & Katalog',
    accent: 'bg-emerald-700',
    icon: MessageCircle,
  },
  {
    id: 'ecommerce',
    num: '21',
    title: 'GENVAR E-COMMERCE',
    subtitle: 'Toko Resmi & Integrasi Katalog WhatsApp',
    accent: 'bg-indigo-600',
    icon: ShoppingBag,
  },
  {
    id: 'genvar_recovery',
    num: '22',
    title: 'GENVAR RECOVERY',
    subtitle: 'Pemulihan Akun WhatsApp, Google, Foto, Email & Keamanan Digital',
    accent: 'bg-blue-700',
    icon: ShieldCheck,
  },
  {
    id: 'genvar_ai',
    num: '23',
    title: 'GENVAR AI GLOBAL',
    subtitle: 'Asisten AI Multibahasa 24 Jam (Global AI Assistant)',
    accent: 'bg-sky-600',
    icon: Bot,
  },
  {
    id: 'global_world',
    num: '24',
    title: 'GLOBAL WORLD',
    subtitle: 'Portal Internasional PT GENVAR WORLD & Pilihan Bahasa Dunia',
    accent: 'bg-slate-800',
    icon: Globe,
  },
  {
    id: 'genvar_gaming',
    num: '72',
    title: 'GENVAR GAME WORLD',
    subtitle: '26 Kategori A–Z, AI Game Generator, Studio 2D/3D, Import Sandbox & PlayStation Hub',
    accent: 'bg-gradient-to-br from-blue-600 to-emerald-500',
    icon: Gamepad2,
  },
  {
    id: 'var_alam_nusantara',
    num: '26',
    title: 'VAR ALAM NUSANTARA',
    subtitle: 'Pusat Pertanian Dunia, 12 Kalkulator, Smart Farm, Marketplace & VAR VIDEO',
    accent: 'bg-emerald-600',
    icon: Sprout,
  },
  {
    id: 'genvar_music',
    num: '27',
    title: 'GENVAR MUSIC WORLD',
    subtitle: 'Musik Dunia, Karaoke, DJ Studio, 16 Alat Musik, Disco Light & Offline',
    accent: 'bg-amber-600',
    icon: Music,
  },
  {
    id: 'genvar_muslim',
    num: '28',
    title: 'GENVAR MUSLIM CENTER',
    subtitle: 'Al-Qur’an 30 Juz, Jadwal Salat, Adzan, Ngaji, Doa, Zakat & Sejarah Islam',
    accent: 'bg-emerald-700',
    icon: Moon,
  },
  {
    id: 'genvar_beauty',
    num: '29',
    title: 'GENVAR BEAUTY STUDIO',
    subtitle: 'Skincare, Makeup, 24+ Alat Salon, Beauty AI, Academy & Beauty Designer',
    accent: 'bg-blue-700',
    icon: Sparkles,
  },
  {
    id: 'genvar_wedding',
    num: '30',
    title: 'GENVAR WEDDING',
    subtitle: 'Undangan Digital Adat & Global, RSVP QR, Studio 3D, WO & Live GJTV',
    accent: 'bg-gradient-to-br from-blue-700 to-amber-500',
    icon: Heart,
  },
  {
    id: 'genvar_future',
    num: '31',
    title: 'GENVAR FUTURE & SUCCESS',
    subtitle: 'Dashboard Masa Depan 3D, Impian, Bisnis, Keuangan, 14 Kalkulator & AI',
    accent: 'bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-600',
    icon: Compass,
  },
  { id: 'mega_dashboard_3d', num: '32', title: 'MEGA DASHBOARD 3D', subtitle: 'Statistik 3D Real-Time, Widget Fleksibel, Kalender & 6 Kalkulator', accent: 'bg-gradient-to-br from-blue-700 to-emerald-600', icon: Box },
  { id: 'genvar_education', num: '33', title: 'GENVAR EDUCATION', subtitle: 'Sekolah Online, Kelas Virtual, Ujian, Nilai & Sertifikat', accent: 'bg-blue-700', icon: GraduationCap },
  { id: 'genvar_hospital', num: '34', title: 'GENVAR HOSPITAL', subtitle: 'Direktori Dokter, Klinik, Edukasi & Janji Konsultasi Privat', accent: 'bg-sky-600', icon: Stethoscope },
  { id: 'genvar_travel', num: '35', title: 'GENVAR TRAVEL', subtitle: 'Wisata Nusantara & Dunia, Hotel, Tiket, Peta & Itinerary', accent: 'bg-blue-600', icon: Plane },
  { id: 'genvar_food', num: '36', title: 'GENVAR FOOD', subtitle: 'Restoran Mitra, Kuliner Nusantara, Resep & Pemesanan', accent: 'bg-emerald-600', icon: Utensils },
  { id: 'genvar_marketplace', num: '37', title: 'GENVAR MARKETPLACE', subtitle: 'Toko Online, Penjual Terverifikasi & Produk Fisik/Digital', accent: 'bg-indigo-600', icon: Store },
  { id: 'genvar_jobs', num: '38', title: 'GENVAR JOB CENTER', subtitle: 'Lowongan Kerja, Pembuat CV Privat & Lamaran', accent: 'bg-blue-800', icon: BriefcaseAlt },
  { id: 'genvar_banking', num: '39', title: 'GENVAR BANKING', subtitle: 'Buku Kas Pribadi, Anggaran & Kalkulator Finansial', accent: 'bg-slate-800', icon: Landmark },
  { id: 'genvar_property', num: '40', title: 'GENVAR PROPERTY', subtitle: 'Rumah, Tanah, Apartemen, Peta Lokasi & Kalkulator KPR', accent: 'bg-teal-600', icon: Building2 },
  { id: 'genvar_automotive', num: '41', title: 'GENVAR AUTOMOTIVE', subtitle: 'Mobil, Motor, Bengkel Resmi, Suku Cadang & Servis', accent: 'bg-blue-600', icon: Car },
  { id: 'genvar_animals', num: '42', title: 'GENVAR ANIMAL WORLD', subtitle: 'Edukasi Satwa, Peternakan, Perawatan Hewan & Komunitas', accent: 'bg-emerald-700', icon: PawPrint },
  { id: 'genvar_agriculture', num: '43', title: 'GENVAR AGRICULTURE', subtitle: 'Pertanian Cerdas, Pupuk, Panen, Kalkulator & CCTV Resmi', accent: 'bg-emerald-600', icon: Sprout },
  { id: 'genvar_tech', num: '44', title: 'GENVAR TECHNOLOGY', subtitle: 'Gadget, Komputer, AI, Hardware, Tutorial & Berita Tech', accent: 'bg-blue-600', icon: Cpu },
  { id: 'genvar_sports', num: '45', title: 'GENVAR SPORTS', subtitle: 'Sepak Bola, Olahraga Dunia, Klasemen & Turnamen', accent: 'bg-indigo-600', icon: Trophy },
  { id: 'genvar_live_event', num: '46', title: 'GENVAR LIVE EVENT', subtitle: 'Konser, Acara Resmi, Undangan Digital, Tiket QR & Stream', accent: 'bg-sky-700', icon: Ticket },
  { id: 'genvar_social', num: '47', title: 'GENVAR SOCIAL', subtitle: 'Profil Publik, Komunitas, Forum Diskusi & Pesan Privat', accent: 'bg-blue-700', icon: Users },
  { id: 'genvar_cloud', num: '48', title: 'GENVAR CLOUD', subtitle: 'Penyimpanan Foto, Video, Dokumen, Folder & Kuota Nyata', accent: 'bg-cyan-600', icon: Cloud },
  { id: 'genvar_ai_center', num: '49', title: 'GENVAR AI ASSISTANT', subtitle: 'Chat AI, Penulis, Ide Kreatif, Penerjemah & Analis Dokumen', accent: 'bg-blue-600', icon: Bot },
  { id: 'genvar_security', num: '50', title: 'GENVAR SECURITY', subtitle: 'Verifikasi Akun, Perangkat & Sesi, Audit Log & Pemulihan', accent: 'bg-slate-800', icon: ShieldCheck },
  { id: 'genvar_gov_info', num: '51', title: 'GENVAR GOVERNMENT INFO', subtitle: 'Panduan Layanan Publik, Daftar Cek Dokumen & Portal Resmi', accent: 'bg-blue-900', icon: ScrollText },
  { id: 'genvar_space', num: '52', title: 'GENVAR SPACE 3D', subtitle: 'Dunia Virtual 3D Interaktif, Avatar & Gedung Virtual', accent: 'bg-gradient-to-br from-blue-600 to-emerald-500', icon: Orbit },
  { id: 'module_manager', num: '53', title: 'GENVAR MODULE MANAGER', subtitle: 'Tambah Modul & Submodul Tanpa Batas, Template & 8 Role', accent: 'bg-emerald-700', icon: Layers },
  { id: 'mega_notifications', num: '54', title: 'PUSAT NOTIFIKASI (8 KATEGORI)', subtitle: 'Pesan, Pesanan, Jadwal, Pengumuman, Keamanan & Audit', accent: 'bg-blue-700', icon: Bell },
  { id: 'mega_global_settings', num: '55', title: 'TAMPILAN GLOBAL & RBAC 8 ROLE', subtitle: 'Edit Logo, Font, Tema, Warna, Live Preview & Hak Akses', accent: 'bg-slate-700', icon: Sliders },
  { id: 'genbumi', num: '56', title: 'GENBUMI — GLOBAL EARTH INTELLIGENCE', subtitle: 'Bumi 3D Real-Time, Gempa BMKG, Cuaca Dunia & Satelit/ISS', accent: 'bg-gradient-to-br from-sky-600 to-emerald-600', icon: Globe },
  { id: 'genloker', num: '57', title: 'GENLOKER — GLOBAL JOB CENTER', subtitle: 'Lowongan Dunia, CV Privat, Interview AI, FX Kurs & Portal Visa Resmi', accent: 'bg-blue-700', icon: Briefcase },
  { id: 'genvar_building', num: '58', title: 'GENVAR BUILDING — ARCHITECTURE 3D', subtitle: 'Viewer 3D Bangunan, 11 Kalkulator Konstruksi, Alat Berat & AI Arsitek', accent: 'bg-gradient-to-br from-slate-800 to-amber-600', icon: Building2 },
  { id: 'genvar_verified', num: '59', title: 'GENVAR VERIFIED — BLUE CHECK', subtitle: 'Direktori Resmi Centang Biru 16+ Platform & Pelacak Status Transparan', accent: 'bg-blue-600', icon: BadgeCheck },
  { id: 'genvar_trust_center', num: '60', title: 'GENVAR TRUST CENTER — ANTI PENIPUAN', subtitle: 'Detektor Phishing/APK/Homoglyph, AI Edukasi & Maskot 3D Guardian', accent: 'bg-emerald-700', icon: ShieldAlert },
  { id: 'genvar_account_health', num: '61', title: 'ACCOUNT HEALTH & SUCCESS', subtitle: 'Checklist 2FA, Pemulihan Resmi, Catatan Metrik Nyata & AI Coach', accent: 'bg-gradient-to-br from-blue-700 to-emerald-600', icon: TrendingUp },
  { id: 'genvar_ai_3d', num: '62', title: 'GENVAR AI ASSISTANT 3D', subtitle: '4 Maskot 3D Interaktif (Guardian, Owl, Lumina, Archon) & Chat AI', accent: 'bg-indigo-700', icon: Bot },
  { id: 'global_control_center', num: '63', title: 'GLOBAL CONTROL & DEVELOPER CENTER', subtitle: 'Kendali 63+ Modul, 16 Fitur Developer Center, Cloud SQL & App Directory', accent: 'bg-gradient-to-br from-slate-900 via-blue-900 to-emerald-700', icon: Cpu },
  { id: 'genvar_master_control', num: '64', title: 'GENVAR MASTER CONTROL CENTER', subtitle: 'Pusat Kendali Ekosistem, + Tambah Modul, 9 Role RBAC, Cloud SQL & Backup', accent: 'bg-gradient-to-br from-blue-900 via-indigo-900 to-emerald-700', icon: Crown },
  { id: 'genvar_universal_tools', num: '65', title: 'KALENDER & 7 KALKULATOR UNIVERSAL', subtitle: 'Kalender Harian/Mingguan/Bulanan/Tahunan + 7 Kalkulator Sektor', accent: 'bg-emerald-700', icon: Calculator },
  { id: 'genvar_weather', num: '66', title: 'GENVAR WEATHER CENTER', subtitle: 'Cuaca Dunia Real-Time Open-Meteo, Kualitas Udara AQI & BMKG', accent: 'bg-sky-600', icon: CloudSun },
  { id: 'genvar_energy', num: '67', title: 'GENVAR ENERGY', subtitle: 'Energi Surya, Angin, Listrik, Kalkulator kWh & Efisiensi', accent: 'bg-amber-600', icon: Zap },
  { id: 'genvar_robotics', num: '68', title: 'GENVAR ROBOTICS 3D', subtitle: 'Simulator Lengan Robot 6-DOF 3D, Rover Otonom & Otomatisasi', accent: 'bg-blue-700', icon: Bot },
  { id: 'genvar_invention', num: '69', title: 'GENVAR INVENTION LAB', subtitle: 'Cetak Biru Riset, Paten & Laboratorium Inovasi Masa Depan', accent: 'bg-indigo-600', icon: Lightbulb },
  { id: 'genvar_ai_world', num: '70', title: 'GENVAR AI WORLD (8 MODE)', subtitle: '8 Mode AI Server-Side (@google/genai) untuk Seluruh Divisi', accent: 'bg-blue-600', icon: Bot },
  { id: 'genvar_digital_twin', num: '71', title: 'GENVAR DIGITAL TWIN 3D', subtitle: 'Kembaran Digital 3D Gedung, Lingkungan & Smart City Grid', accent: 'bg-cyan-700', icon: Layers },
  { id: 'genvar_smart_city', num: '72', title: 'GENVAR SMART CITY', subtitle: 'Laporan Warga Kota Pintar, Fasilitas Publik & Mobilitas Urban', accent: 'bg-teal-700', icon: Building2 },
  { id: 'genvar_inventor', num: '73', title: 'GENVAR INVENTOR HUB', subtitle: 'Komunitas Inventor, Karya Inovasi & Pameran Teknologi', accent: 'bg-sky-700', icon: Lightbulb },
  { id: 'genvar_future_world', num: '74', title: 'GENVAR FUTURE WORLD', subtitle: 'Visi Kota Masa Depan, Proyeksi Jangka Panjang & Arsitektur Global', accent: 'bg-indigo-700', icon: Compass },
  { id: 'genvar_construction', num: '75', title: 'GENVAR CONSTRUCTION', subtitle: 'Kalkulator RAB Proyek, Estimasi Material & Kemitraan Kontraktor', accent: 'bg-amber-700', icon: HardHat },
  { id: 'genvar_factory', num: '76', title: 'GENVAR FACTORY & INDUSTRY', subtitle: 'Log Batch Produksi, Quality Control & Inventaris Pabrik', accent: 'bg-slate-700', icon: Factory },
  { id: 'genvar_logistics', num: '77', title: 'GENVAR LOGISTICS & DELIVERY', subtitle: 'Kalkulator Ongkir Volumetrik & Pelacakan Resi Internal', accent: 'bg-blue-700', icon: Truck },
  { id: 'genvar_agribusiness', num: '78', title: 'GENVAR AGRIBUSINESS', subtitle: 'Kalkulator Margin Agribisnis, Komoditas & Rantai Pasok Pangan', accent: 'bg-emerald-700', icon: Wheat },
  { id: 'genvar_family', num: '79', title: 'GENVAR FAMILY (PRIVAT)', subtitle: 'Silsilah Keluarga, Album & Agenda Keluarga Terproteksi Privat', accent: 'bg-rose-700', icon: UsersRound },
  { id: 'genvar_environment', num: '80', title: 'GENVAR ENVIRONMENT', subtitle: 'Konservasi Alam, Bank Sampah & Aksi Lingkungan Hijau', accent: 'bg-emerald-600', icon: Trees },
  { id: 'genvar_volunteer', num: '81', title: 'GENVAR VOLUNTEER & SOCIAL', subtitle: 'Pendaftaran Relawan, Bantuan Sosial & Transparansi Program', accent: 'bg-teal-600', icon: HandHeart },
  { id: 'genvar_finance', num: '82', title: 'GENVAR FINANCE & BUDGET', subtitle: 'Buku Kas & Anggaran Pribadi Mulai Rp 0 Secara Transparan', accent: 'bg-slate-800', icon: Wallet },
  { id: 'genvar_invest', num: '83', title: 'GENVAR INVEST (EDUKASI)', subtitle: 'Kalkulator Bunga Majemuk & Simulasi Edukasi Risiko Investasi', accent: 'bg-blue-800', icon: TrendingUp },
  { id: 'genvar_auction', num: '84', title: 'GENVAR AUCTION', subtitle: 'Lelang Digital Terverifikasi dengan Riwayat Penawaran PostgreSQL', accent: 'bg-amber-600', icon: Gavel },
  { id: 'genvar_franchise', num: '85', title: 'GENVAR FRANCHISE CENTER', subtitle: 'Pengajuan Mitra Waralaba & Manajemen Cabang Usaha', accent: 'bg-indigo-600', icon: Handshake },
  { id: 'genvar_export_import', num: '86', title: 'GENVAR EXPORT & IMPORT', subtitle: 'Kalkulator CIF & Bea Masuk + Pratinjau Commercial Invoice', accent: 'bg-cyan-700', icon: Globe },
  { id: 'genvar_governance', num: '87', title: 'GENVAR GOVERNANCE & CORPS', subtitle: 'Registri Perusahaan, Divisi, Direktur & Struktur Karyawan', accent: 'bg-slate-800', icon: Landmark },
  { id: 'genvar_communication', num: '88', title: 'GENVAR COMMUNICATION', subtitle: 'Pengumuman Internal, Pesan Antar Divisi & Dukungan Resmi', accent: 'bg-blue-700', icon: MessageSquare },
  { id: 'genvar_analytics', num: '89', title: 'GENVAR DATA & ANALYTICS 3D', subtitle: 'Statistik Ekosistem Nyata dalam Grafik 2D & Three.js 3D', accent: 'bg-emerald-700', icon: BarChart3 },
  { id: 'genvar_partner_center', num: '90', title: 'GENVAR PARTNER & B2B', subtitle: 'Pengajuan Proposal Kemitraan B2B & Direktori Mitra', accent: 'bg-blue-600', icon: Handshake },
  { id: 'genvar_knowledge_center', num: '91', title: 'GENVAR KNOWLEDGE & SOP', subtitle: 'Pusat Dokumentasi SOP, Tutorial & Basis Pengetahuan', accent: 'bg-indigo-600', icon: BookOpen },
  { id: 'genvar_google_world', num: 'M51', title: 'GENVAR GOOGLE WORLD', subtitle: 'Mesin Pencari Publik, Browser Multi-Tab, Bookmark, Suara & Asisten AI', accent: 'bg-blue-700', icon: Search },
  { id: 'genvar_pahlawan', num: 'M52', title: 'GENVAR PAHLAWAN INDONESIA', subtitle: 'Museum Digital Pahlawan RI, Sejarah Kemerdekaan, Kerajaan & Kuis', accent: 'bg-red-700', icon: Landmark },
  { id: 'genvar_world_language', num: 'M53', title: 'GENVAR WORLD LANGUAGE', subtitle: 'Direktori Bahasa Dunia, Kuno, Daerah, Aksara, Pelafalan & Tutor AI', accent: 'bg-sky-600', icon: Languages },
  { id: 'genvar_ethical_hacker', num: 'M54', title: 'GENVAR ETHICAL HACKER', subtitle: 'Akademi Keamanan Siber Legal, Audit Header Situs Berizin & Proteksi', accent: 'bg-slate-800', icon: ShieldAlert },
  { id: 'genvar_bank_security', num: 'M55', title: 'GENVAR BANK & FINANCIAL SECURITY', subtitle: 'Direktori BI/OJK/LPS, Bank Global, Kurs Live & Perlindungan Nasabah', accent: 'bg-blue-900', icon: Landmark },
  { id: 'genvar_fnb_industry', num: 'M56', title: 'GENVAR FOOD & BEVERAGE INDUSTRY', subtitle: '14 Sektor F&B, Mesin Pabrik, 4 Kalkulator Industri & Standar BPOM', accent: 'bg-amber-700', icon: Utensils },
  { id: 'genvar_government', num: 'M57', title: 'GENVAR GOVERNMENT', subtitle: 'Kementerian RI, Lembaga Negara & Organisasi Tata Kelola Dunia', accent: 'bg-blue-800', icon: Building2 },
  { id: 'genvar_world_map', num: 'M58', title: 'GENVAR WORLD MAP', subtitle: 'Direktori 195 Negara, Kode Telepon, Bentang Alam & Peta Dunia', accent: 'bg-cyan-700', icon: Globe },
  { id: 'genvar_knowledge', num: 'M59', title: 'GENVAR KNOWLEDGE', subtitle: 'Ensiklopedia Pengetahuan Umum, Peradaban & Literasi Digital', accent: 'bg-blue-600', icon: BookOpen },
  { id: 'genvar_science', num: 'M60', title: 'GENVAR SCIENCE', subtitle: 'Fisika, Kimia, Biologi, Astronomi & Referensi Riset Ilmiah', accent: 'bg-indigo-700', icon: Atom },
  { id: 'genvar_medical_science', num: 'M61', title: 'GENVAR MEDICAL SCIENCE', subtitle: 'Ensiklopedia Kesehatan, Gizi & Edukasi Pencegahan Penyakit', accent: 'bg-teal-700', icon: Stethoscope },
  { id: 'genvar_industry', num: 'M62', title: 'GENVAR INDUSTRY', subtitle: 'Manufaktur 4.0, Pabrik, Otomasi PLC/SCADA & Keselamatan Kerja K3', accent: 'bg-slate-700', icon: Factory },
  { id: 'genvar_trade', num: 'M63', title: 'GENVAR TRADE', subtitle: 'Perdagangan Internasional, Ekspor-Impor, Incoterms 2020 & Kode HS', accent: 'bg-blue-700', icon: ArrowLeftRight },
  { id: 'genvar_shipping', num: 'M64', title: 'GENVAR SHIPPING', subtitle: 'Pelabuhan Indonesia & Dunia, Armada Kapal & Logistik Maritim', accent: 'bg-cyan-800', icon: Ship },
  { id: 'genvar_environment_global', num: 'M65', title: 'GENVAR ENVIRONMENT', subtitle: 'Hutan Tropis, Coral Triangle, Konservasi Alam & Perubahan Iklim', accent: 'bg-emerald-700', icon: Trees },
  { id: 'genvar_public_service', num: 'M66', title: 'GENVAR PUBLIC SERVICE', subtitle: 'Panduan Dukcapil, BPJS, Layanan Warga Negara & SP4N-LAPOR!', accent: 'bg-sky-700', icon: UsersRound },
  { id: 'genvar_document_center', num: 'M67', title: 'GENVAR DOCUMENT CENTER', subtitle: 'Template Surat Resmi A4 Siap Cetak, Formulir & Upload Arsip', accent: 'bg-slate-700', icon: FileText },
  { id: 'genvar_world_data', num: 'M68', title: 'GENVAR WORLD DATA', subtitle: 'Statistik Global BPS/World Bank & Grafik Interaktif 2D/3D', accent: 'bg-blue-800', icon: BarChart3 },
  { id: 'genvar_emergency', num: 'M69', title: 'GENVAR EMERGENCY', subtitle: 'Nomor Darurat Resmi 112/110/113/115/118/129 & Protokol Bencana', accent: 'bg-rose-700', icon: Siren },
  { id: 'genvar_verification', num: 'M70', title: 'GENVAR VERIFICATION', subtitle: 'Pusat Verifikasi Registri AHU, BPOM, OJK & Kanal Resmi PT GENVAR WORLD', accent: 'bg-emerald-600', icon: BadgeCheck },
  { id: 'genvar_master_design_studio', num: 'M71', title: '🎨 EDIT WEBSITE + MASTER STUDIO', subtitle: 'GENVAR WORLD Master Design Studio — Logo, Background, Warna, Slideshow, Font & 3D', accent: 'bg-gradient-to-br from-blue-600 to-emerald-500', icon: Palette },
  { id: 'genvar_engineering_world', num: 'M72', title: 'GENVAR ENGINEERING WORLD', subtitle: 'Kendaraan, Zero Emission, 14 Mesin Pabrik, Robotika, 3D CAD Studio, Simulator & Akademi', accent: 'bg-gradient-to-br from-sky-600 to-blue-800', icon: Wrench },
  { id: 'genvar_future_tech_hub', num: 'M73', title: 'FUTURE TECHNOLOGY CONTROL CENTER', subtitle: 'Pusat Kendali 12 Divisi Rekayasa, AI Master Engineer & Global Project 7 Tahap', accent: 'bg-gradient-to-br from-blue-700 to-indigo-800', icon: Cpu },
  { id: 'genvar_spacecraft', num: 'M74', title: 'GENVAR SPACECRAFT', subtitle: 'Roket Sipil, Satelit Pengamatan Bumi, Stasiun Orbit & Kalkulator Delta-V', accent: 'bg-blue-700', icon: Rocket },
  { id: 'genvar_energy_lab', num: 'M75', title: 'GENVAR ENERGY LAB', subtitle: 'Solar PV, Turbin Angin, Baterai BESS, Hidrogen Hijau & Kalkulator Kekekalan Energi', accent: 'bg-emerald-700', icon: Zap },
  { id: 'genvar_medical_tech', num: 'M76', title: 'GENVAR MEDICAL TECH', subtitle: 'Konsep Instrumen Biomedis Non-Diagnostik, Rehabilitasi & Aksesibilitas', accent: 'bg-teal-700', icon: Stethoscope },
  { id: 'genvar_agri_machinery', num: 'M77', title: 'GENVAR AGRI MACHINERY', subtitle: 'Traktor Hybrid, Harvester, Drone Pertanian Regulasi Sipil & Kalkulator Lahan', accent: 'bg-green-700', icon: Tractor },
  { id: 'genvar_app_world', num: 'M78', title: 'GENVAR APP WORLD', subtitle: 'Global Application Center — Direktori Aplikasi Android, iPhone, Tablet, PC & Web Dunia', accent: 'bg-gradient-to-br from-blue-600 to-emerald-600', icon: AppWindow },
  { id: 'genvar_url_world', num: 'M79', title: 'GENVAR URL WORLD', subtitle: 'Global Internet & Smart Link Center — Browser, 17 Kategori Link, Smart Shopping & Image Search AI', accent: 'bg-gradient-to-br from-blue-700 to-emerald-500', icon: Link2 },
  { id: 'gjtv_sports', num: 'M80', title: 'GJTV SPORTS NETWORK', subtitle: 'International Sports Broadcasting — Live TV, Football Center (Liga Indonesia, Persib, Persija, EPL, UCL, World Cup) & Smart TV', accent: 'bg-gradient-to-br from-blue-700 to-emerald-600', icon: Trophy },
  { id: 'gova', num: 'M81', title: 'GOVA — POWERED BY PT GENVAR WORLD', subtitle: 'Superapp Mobilitas, 11 Mode Ride, Food, Send, Mart, Google Maps Platform, Driver, Partner, Safety SOS & Payment', accent: 'bg-gradient-to-br from-blue-700 via-emerald-600 to-red-600', icon: Car },
  { id: 'genvar_finance_world', num: 'M82', title: 'GENVAR FINANCE WORLD (GFW)', subtitle: 'Global Financial Dashboard, Banking (14), Live FX, Payment (12), Investasi, Bisnis, Peta 3D, Media Studio, Berita, Edukasi & Keamanan', accent: 'bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-600', icon: Landmark },
  { id: 'genvar_strategi_struktur', num: 'M83', title: 'STRATEGI STRUKTUR PT GENVAR WORLD', subtitle: 'Main Control Center 3D, Struktur 4 Tier, 18 Divisi Bisnis, Roadmap 5 Fase, Kunci Sukses & AI Strategy', accent: 'bg-gradient-to-br from-[#07142B] via-blue-800 to-emerald-600', icon: Crown },
  { id: 'genvar_horror', num: 'M84', title: 'GENVAR HORROR', subtitle: 'Paranormal & Mystery World — Senter 3D, Kamera Filter Horor Berizin, Folklor & Paranormal Visual Lab AI', accent: 'bg-gradient-to-br from-red-700 to-purple-800', icon: Ghost },
  { id: 'genvar_life', num: 'M85', title: 'GENVAR LIFE — BAYI SAMPAI TUA', subtitle: '8 Tahap Kehidupan, Album Keluarga Privat, Kalender Ulang Tahun & Kesejahteraan Lintas Generasi', accent: 'bg-gradient-to-br from-blue-600 to-emerald-600', icon: Heart },
  { id: 'genvar_masjid', num: 'M86', title: "GENVAR MASJID & KA'BAH", subtitle: "Islamic World — 3D Ka'bah & Masjidil Haram, 12 Kategori Masjid Dunia, Waktu Sholat Riil & Haji/Umrah", accent: 'bg-gradient-to-br from-emerald-700 to-amber-600', icon: Landmark },
  { id: 'genvar_wildlife_nature', num: 'M87', title: 'GENVAR WILDLIFE & NATURE WORLD (GWN)', subtitle: 'Ensiklopedia Satwa Dunia & Zaman Purba, Kebun Binatang, Digital Animal ID QR, Gunung, Laut & GENVAR AI Nature', accent: 'bg-gradient-to-br from-[#0B3D2E] via-[#1E8449] to-sky-700', icon: Trees },
  { id: 'genmart', num: 'M83-GM', title: 'GENMART — GLOBAL MARKETPLACE WORLD', subtitle: 'Official Module M83 · Marketplace Global, 12 Kategori A–L, Live Shopping, Video Commerce, Grosir B2B, Affiliasi, QR Scanner & Owner Control Center', accent: 'bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-600', icon: ShoppingBag },
  { id: 'genvar_health_world', num: 'M95', title: 'GENVAR HEALTH WORLD', subtitle: 'ONE WORLD. ONE HEALTH. ONE FUTURE. · 50 Pusat Kesehatan, Rumah Sakit Global, Tenaga Medis, Obat Dunia, Digital Hospital, Body Measure, Peta Kesehatan & Health AI', accent: 'bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-500', icon: HeartPulse },
];

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  onNavigate,
  onReplayIntro,
  isOwner,
  favorites = [],
  recentlyOpened = [],
  onToggleFavorite = () => {},
}) => {
  const { activeConfig, masterSlideshows } = useSiteConfig();
  const [slideIdx, setSlideIdx] = React.useState(0);

  const activeHomepageShow = masterSlideshows.find(
    (s) => s.isActive && (s.targetSlot === 'homepage' || s.targetSlot === 'banner') && (s.slidesJson || []).length > 0
  );
  const homepageSlides = activeHomepageShow?.slidesJson || [];

  React.useEffect(() => {
    if (homepageSlides.length <= 1) return;
    const sec = Math.max(3, homepageSlides[slideIdx % homepageSlides.length]?.durationSec || 5);
    const timer = window.setTimeout(() => {
      setSlideIdx((p) => (p + 1) % homepageSlides.length);
    }, sec * 1000);
    return () => window.clearTimeout(timer);
  }, [homepageSlides, slideIdx]);

  const handleOpen = (mod: ModuleId) => {
    playInteractiveSfx(activeConfig.uiSfxEnabled);
    onNavigate(mod);
  };

  const motionDuration =
    activeConfig.motionPreset === 'minimal'
      ? 0.12
      : activeConfig.motionPreset === 'energetic'
      ? 0.35
      : 0.55;

  const visibleCards = DASHBOARD_CARDS.filter(
    (card) => activeConfig.moduleVisibilityJson?.[card.id] !== false
  );

  const heroImageHeight =
    activeConfig.heroImageSize === 'sm'
      ? 'min-h-[200px] max-h-[250px]'
      : activeConfig.heroImageSize === 'lg'
      ? 'min-h-[320px] lg:min-h-[380px]'
      : 'min-h-[250px]';

  return (
    <div className="space-y-8">
      {homepageSlides.length > 0 && (() => {
        const cur = homepageSlides[slideIdx % homepageSlides.length];
        return (
          <div className="relative rounded-2xl border border-blue-500/40 bg-[#0B1A33] overflow-hidden shadow-xl">
            {cur.mediaKind === 'video' ? (
              <video src={cur.mediaUrl} autoPlay muted loop playsInline className="w-full h-44 sm:h-56 object-cover opacity-55" />
            ) : (
              <img src={cur.mediaUrl} alt={cur.title} className="w-full h-44 sm:h-56 object-cover opacity-55" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#071224]/95 via-[#071224]/70 to-transparent p-5 sm:p-7 flex flex-col justify-end">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {activeHomepageShow?.name}
              </p>
              <h2 className="text-lg sm:text-2xl font-extrabold text-white">{cur.title}</h2>
              {cur.subtitle && <p className="text-xs text-slate-300 mt-1 max-w-xl">{cur.subtitle}</p>}
              {homepageSlides.length > 1 && (
                <div className="flex gap-1.5 mt-3">
                  {homepageSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      onClick={() => setSlideIdx(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === slideIdx % homepageSlides.length ? 'w-6 bg-emerald-400' : 'w-2 bg-slate-600'
                      }`}
                      aria-label={`Slide ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {/* Premium Hero Showcase (Admin-Controlled Live Config) */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: motionDuration }}
        className="relative rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden shadow-2xl"
      >
        {activeConfig.heroVideoBgUrl && (
          <video
            src={activeConfig.heroVideoBgUrl}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
        )}

        {activeConfig.heroImagePosition === 'background' && activeConfig.heroImageUrl && (
          <img
            src={activeConfig.heroImageUrl}
            alt="Hero Backdrop"
            className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
          />
        )}

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div
            className={`${
              activeConfig.heroImagePosition === 'background'
                ? 'lg:col-span-12'
                : activeConfig.heroImagePosition === 'left'
                ? 'lg:col-span-7 lg:order-2'
                : 'lg:col-span-7'
            } p-6 sm:p-8 flex flex-col justify-between gap-6`}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {activeConfig.heroProfilePhotoUrl && (
                  <img
                    src={activeConfig.heroProfilePhotoUrl}
                    alt="PT GENVAR WORLD Profile"
                    className="w-11 h-11 rounded-full object-cover border-2 border-emerald-400/70 shrink-0 shadow-lg"
                  />
                )}
                <p
                  className="text-xs font-semibold tracking-wider uppercase"
                  style={{ color: activeConfig.accentColor }}
                >
                  {activeConfig.heroTagline}
                </p>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-white tracking-tight text-balance">
                {activeConfig.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                {activeConfig.heroSubtitle}
              </p>
              <p className="text-xs text-blue-300 font-medium">
                {activeConfig.heroSlogan}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => handleOpen('television')}
                style={{ backgroundColor: activeConfig.primaryColor }}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Tv className="w-4 h-4" />
                {activeConfig.heroPrimaryBtnText}
              </button>
              <button
                onClick={() => handleOpen('creative_studio')}
                style={{ backgroundColor: activeConfig.accentColor }}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Video className="w-4 h-4" />
                {activeConfig.heroSecondaryBtnText}
              </button>
              <button
                onClick={() => handleOpen('genvar_connectivity')}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-500 transition-colors cursor-pointer"
              >
                <Wifi className="w-4 h-4" />
                INTERNET, WIFI & LISTRIK
              </button>
              <button
                onClick={() => handleOpen('genvar_connect')}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-[#071224] hover:bg-cyan-400 transition-colors cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                GENVAR CONNECT
              </button>
              <button
                onClick={() => handleOpen('genvar_recovery')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#050B18] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                GENVAR RECOVERY
              </button>
              <button
                onClick={() => handleOpen('genvar_ai')}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-500/60 bg-blue-950/70 px-4 py-2.5 text-xs font-bold text-blue-200 hover:bg-blue-900/70 transition-colors cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                GLOBAL AI
              </button>
              <button
                onClick={() => handleOpen('genvar_gaming')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                GENVAR GAME WORLD
              </button>
              <button
                onClick={() => handleOpen('var_alam_nusantara')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
              >
                <Sprout className="w-4 h-4" />
                VAR ALAM NUSANTARA
              </button>
              <button
                onClick={() => handleOpen('genvar_music')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <Music className="w-4 h-4" />
                GENVAR MUSIC WORLD
              </button>
              <button
                onClick={() => handleOpen('genvar_drama_movie')}
                className="inline-flex items-center gap-2 rounded-xl border border-red-400/70 bg-gradient-to-r from-red-600 via-rose-600 to-purple-700 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Film className="w-4 h-4" />
                DRAMA & MOVIE CENTER
              </button>
              <button
                onClick={() => handleOpen('genvar_muslim')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 transition-colors cursor-pointer"
              >
                <Moon className="w-4 h-4 text-amber-300" />
                GENVAR MUSLIM CENTER
              </button>
              <button
                onClick={() => handleOpen('genvar_beauty')}
                className="inline-flex items-center gap-2 rounded-xl border border-pink-300/70 bg-gradient-to-r from-blue-700 via-purple-600 to-pink-500 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-pink-100" />
                GENVAR BEAUTY STUDIO
              </button>
              <button
                onClick={() => handleOpen('genvar_wedding')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/80 bg-gradient-to-r from-blue-700 via-blue-800 to-amber-500 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Heart className="w-4 h-4 text-amber-200" />
                GENVAR WEDDING
              </button>
              <button
                onClick={() => handleOpen('genvar_future')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Compass className="w-4 h-4 text-emerald-200" />
                GENVAR FUTURE & SUCCESS
              </button>
              <button
                onClick={() => handleOpen('mega_dashboard_3d')}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-400/80 bg-gradient-to-r from-blue-700 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Box className="w-4 h-4 text-emerald-200" />
                MEGA DASHBOARD 3D (20 MODUL)
              </button>
              <button
                onClick={() => handleOpen('genvar_space')}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/70 bg-blue-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 transition-colors cursor-pointer"
              >
                <Orbit className="w-4 h-4 text-cyan-300" />
                GENVAR SPACE 3D
              </button>
              <button
                onClick={() => handleOpen('genbumi')}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/70 bg-sky-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-600 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-emerald-300" />
                GENBUMI 3D
              </button>
              <button
                onClick={() => handleOpen('genloker')}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-400/70 bg-blue-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Briefcase className="w-4 h-4 text-sky-300" />
                GENLOKER
              </button>
              <button
                onClick={() => handleOpen('genvar_building')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/70 bg-slate-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-amber-300" />
                BUILDING 3D
              </button>
              <button
                onClick={() => handleOpen('genvar_trust_center')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-emerald-200" />
                TRUST CENTER
              </button>
              <button
                onClick={() => handleOpen('global_control_center')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-800 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Cpu className="w-4 h-4 text-emerald-300" />
                GLOBAL CONTROL CENTER
              </button>
              <button
                onClick={() => handleOpen('genvar_master_control')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-blue-900 via-indigo-900 to-emerald-800 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-300" />
                MASTER CONTROL CENTER
              </button>
              <button
                onClick={() => handleOpen('genvar_universal_tools')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 transition-colors cursor-pointer"
              >
                <Calculator className="w-4 h-4 text-emerald-200" />
                KALENDER & 7 KALKULATOR
              </button>
              <button
                onClick={() => handleOpen('genvar_weather')}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/70 bg-sky-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-600 transition-colors cursor-pointer"
              >
                <CloudSun className="w-4 h-4 text-sky-200" />
                WEATHER LIVE
              </button>
              <button
                onClick={() => handleOpen('genvar_engineering_world')}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/70 bg-gradient-to-r from-sky-600 to-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-cyan-200" />
                GENVAR ENGINEERING WORLD
              </button>
              <button
                onClick={() => handleOpen('genvar_future_tech_hub')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/70 bg-gradient-to-r from-blue-700 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Rocket className="w-4 h-4 text-emerald-200" />
                FUTURE TECH CONTROL CENTER
              </button>
              <button
                onClick={() => handleOpen('genvar_app_world')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <AppWindow className="w-4 h-4 text-white" />
                GENVAR APP WORLD
              </button>
              <button
                onClick={() => handleOpen('genvar_url_world')}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/80 bg-gradient-to-r from-blue-700 to-emerald-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Link2 className="w-4 h-4 text-white" />
                GENVAR URL WORLD
              </button>
              <button
                onClick={() => handleOpen('gjtv_sports')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-blue-700 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-white" />
                GJTV SPORTS NETWORK
              </button>
              <button
                onClick={() => handleOpen('gova')}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-400/80 bg-gradient-to-r from-blue-700 via-emerald-600 to-red-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Car className="w-4 h-4 text-white" />
                GOVA SUPERAPP
              </button>
              <button
                onClick={() => handleOpen('genvar_finance_world')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-blue-700 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Landmark className="w-4 h-4 text-white" />
                GENVAR FINANCE WORLD
              </button>
              <button
                onClick={() => handleOpen('genvar_strategi_struktur')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-[#07142B] via-blue-800 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-300" />
                STRATEGI STRUKTUR PT GENVAR WORLD
              </button>
              <button
                onClick={() => handleOpen('genvar_horror')}
                className="inline-flex items-center gap-2 rounded-xl border border-red-500/80 bg-gradient-to-r from-black via-red-800 to-purple-800 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Ghost className="w-4 h-4 text-red-300" />
                GENVAR HORROR
              </button>
              <button
                onClick={() => handleOpen('genvar_life')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-blue-600 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Heart className="w-4 h-4 text-white" />
                GENVAR LIFE (BAYI–TUA)
              </button>
              <button
                onClick={() => handleOpen('genvar_masjid')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-emerald-700 to-amber-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Landmark className="w-4 h-4 text-amber-200" />
                GENVAR MASJID &amp; KA&apos;BAH
              </button>
              <button
                onClick={() => handleOpen('genvar_wildlife_nature')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-[#0B3D2E] via-[#1E8449] to-teal-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Trees className="w-4 h-4 text-amber-300" />
                GENVAR WILDLIFE &amp; NATURE (GWN)
              </button>
              <button
                onClick={() => handleOpen('genmart')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-200" />
                GENMART MARKETPLACE (M83)
              </button>
              <button
                onClick={() => handleOpen('genvar_health_world')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/80 bg-gradient-to-r from-[#0B1F4D] via-blue-600 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
              >
                <HeartPulse className="w-4 h-4 text-emerald-200" />
                GENVAR HEALTH WORLD
              </button>
              <button
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Putar Motion Penyambutan
              </button>
              {isOwner && (
                <>
                  <button
                    onClick={() => handleOpen('genvar_master_design_studio')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/70 bg-gradient-to-r from-blue-600 to-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <Palette className="w-4 h-4" />
                    🎨 EDIT WEBSITE + MASTER STUDIO
                  </button>
                  <button
                    onClick={() => handleOpen('admin_control')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/60 bg-blue-950/60 px-4 py-2.5 text-xs font-bold text-blue-200 hover:bg-blue-900/60 transition-colors cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Homepage & Logo Editor
                  </button>
                  <button
                    onClick={() => handleOpen('private_business')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/60 bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/50 transition-colors cursor-pointer"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    Genvar Private Vault
                  </button>
                </>
              )}
            </div>
          </div>

          {activeConfig.heroImagePosition !== 'background' && (
            <div
              className={`lg:col-span-5 relative ${heroImageHeight} bg-slate-900 ${
                activeConfig.heroImagePosition === 'left' ? 'lg:order-1' : ''
              }`}
            >
              <img
                src={
                  activeConfig.heroImageUrl ||
                  '/src/assets/images/gjtv_studio_hero_1794926039434.jpg'
                }
                alt="PT GENVAR WORLD & GJTV TELEVISIÓN HD Broadcast Headquarters"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#071224]/90 via-[#071224]/25 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                <span>Pusat Penyiaran & Studio Digital</span>
                <span className="font-mono-tabular text-emerald-300">
                  Premium v{activeConfig.versionNumber}
                </span>
              </div>
            </div>
          )}
        </div>
      </motion.section>

      {/* Exclusive 3D Mascots Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              Maskot 3D Resmi GJTV TELEVISIÓN HD
            </h2>
            <p className="text-xs text-slate-400">
              Karakter orisinal GENVA (Biru) & NARA (Hijau) dengan animasi interaktif untuk pembukaan televisi & promosi.
            </p>
          </div>
        </div>
        <Mascot3DStage />
      </section>

      {/* Complete 92-Module Global Navigation Center (Worlds A-J, Favorites, Recently Opened) */}
      <MasterWorldDirectory
        onNavigate={handleOpen}
        favorites={favorites}
        recentlyOpened={recentlyOpened}
        onToggleFavorite={onToggleFavorite}
      />

      {/* All Ecosystem Modules Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold font-display text-white">
              Menu Utama Ekosistem Digital ({visibleCards.length} Modul Terintegrasi)
            </h2>
            <p className="text-xs text-slate-400">
              Klik modul untuk membuka ruang kerja penuh, atau klik tombol + untuk langsung membuat proyek baru.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: motionDuration * 0.7,
                  delay: Math.min(idx * 0.02, 0.25),
                }}
                whileHover={{ y: -2 }}
                className="group rounded-2xl border border-slate-800 bg-[#0B1A33] hover:border-blue-500/60 transition-colors p-4 flex items-start justify-between gap-3"
              >
                <button
                  onClick={() => handleOpen(card.id)}
                  className="flex items-start gap-3.5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`w-12 h-12 rounded-xl ${card.accent} text-white flex items-center justify-center shrink-0 shadow-sm`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono-tabular text-slate-400">
                      {card.num}
                    </p>
                    <h3 className="text-sm font-bold font-display text-white group-hover:text-blue-300 transition-colors truncate">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                      {card.subtitle}
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => handleOpen(card.id)}
                  title={`Buat baru di ${card.title}`}
                  aria-label={`Tambah di ${card.title}`}
                  className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-blue-600 hover:text-white hover:border-blue-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Var Alam Nusantara & Division Logos */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col">
          <div className="relative h-48 bg-slate-900">
            <img
              src="/src/assets/images/var_alam_nusantara_1794926041434.jpg"
              alt="VAR ALAM NUSANTARA Indonesian Heritage Landscape"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A33] via-transparent to-transparent" />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-400">
                DIVISI ALAM & DOKUMENTER
              </p>
              <h3 className="text-lg font-bold font-display text-white mt-1">
                VAR ALAM NUSANTARA
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Menghadirkan dokumentasi visual kekayaan alam, lingkungan, dan budaya kepulauan Indonesia dalam format film dokumenter, peta 3D, serta arsip berita lingkungan GJTV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={() => handleOpen('var_alam_nusantara')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Buka Platform VAR ALAM NUSANTARA
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleOpen('map_3d')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Jelajahi Peta 3D Nusantara
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold font-display text-white">
                Identitas & Logo Resmi Seluruh Divisi
              </h3>
              <p className="text-xs text-slate-400">
                {OFFICIAL_DIVISIONS.length} divisi resmi di bawah PT GENVAR WORLD International (dapat diubah via Admin Logo Editor).
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {OFFICIAL_DIVISIONS.map((div) => (
              <div
                key={div.id}
                className="flex items-center gap-2.5 rounded-xl border border-slate-800/90 bg-[#071224]/70 p-2.5"
              >
                <DivisionEmblem
                  divisionId={div.id}
                  size={34}
                  customUrl={activeConfig.divisionLogosJson?.[div.id]}
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-white truncate">
                    {div.name}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {div.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
