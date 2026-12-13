import type { ModuleId } from '../types/ecosystem.ts';

export type Suite51ModuleId =
  | 'genvar_google_world'
  | 'genvar_pahlawan'
  | 'genvar_world_language'
  | 'genvar_ethical_hacker'
  | 'genvar_bank_security'
  | 'genvar_fnb_industry'
  | 'genvar_government'
  | 'genvar_world_map'
  | 'genvar_knowledge'
  | 'genvar_science'
  | 'genvar_medical_science'
  | 'genvar_industry'
  | 'genvar_trade'
  | 'genvar_shipping'
  | 'genvar_environment_global'
  | 'genvar_public_service'
  | 'genvar_document_center'
  | 'genvar_world_data'
  | 'genvar_emergency'
  | 'genvar_verification';

export interface Suite51ModuleDef {
  slug: Suite51ModuleId;
  moduleNumber: number;
  name: string;
  shortLabel: string;
  tagline: string;
  description: string;
  categoryGroup: string;
  iconKey: string;
  primaryColor: string;
  accentColor: string;
  categories: string[];
  disclaimer?: string;
}

export const SUITE_51_70_CATALOG: Suite51ModuleDef[] = [
  {
    slug: 'genvar_google_world',
    moduleNumber: 51,
    name: 'GENVAR GOOGLE WORLD',
    shortLabel: 'Google World',
    tagline: 'Mesin Pencari Publik, Browser Multi-Tab, Penemuan Situs & Asisten Riset AI',
    description:
      'Pusat pencarian web terbuka, berita, gambar berlisensi Wikimedia, video edukasi, multi-tab browser, bookmark, riwayat pencarian, voice search, dan mode privat.',
    categoryGroup: 'Teknologi, Pencarian & AI',
    iconKey: 'search',
    primaryColor: '#1D4ED8',
    accentColor: '#06B6D4',
    categories: ['Semua', 'Portal Resmi', 'Pendidikan', 'Sains & Teknologi', 'Media & Berita', 'Direktori Global'],
    disclaimer:
      'Pencarian menggunakan API publik resmi (Wikipedia/Wikimedia & Search Grounding server-side bila aktif), bukan akses indeks internal privat Google.',
  },
  {
    slug: 'genvar_pahlawan',
    moduleNumber: 52,
    name: 'GENVAR PAHLAWAN INDONESIA',
    shortLabel: 'Pahlawan RI',
    tagline: 'Museum Digital Pahlawan Nasional, Sejarah Kemerdekaan & Kerajaan Nusantara',
    description:
      'Ensiklopedia sejarah Indonesia: profil pahlawan nasional dengan halaman detail individual, arsip sejarah, timeline kemerdekaan, kerajaan Nusantara, peta sejarah, dan kuis interaktif.',
    categoryGroup: 'Sejarah, Budaya & Edukasi',
    iconKey: 'landmark',
    primaryColor: '#B91C1C',
    accentColor: '#F59E0B',
    categories: [
      'Semua',
      'Pahlawan Nasional',
      'Sejarah Kemerdekaan',
      'Sejarah Kerajaan',
      'Sejarah Nusantara',
      'Sejarah Daerah',
      'Tokoh Pendidikan',
      'Tokoh Budaya',
      'Arsip Sejarah',
    ],
    disclaimer:
      'Data sejarah merujuk sumber kredibel (Kemdikbudristek RI, Perpustakaan Nasional RI, dan Keputusan Presiden RI tentang Gelar Pahlawan Nasional).',
  },
  {
    slug: 'genvar_world_language',
    moduleNumber: 53,
    name: 'GENVAR WORLD LANGUAGE',
    shortLabel: 'World Language',
    tagline: 'Pusat Bahasa Dunia, Aksara Kuno & Daerah, Kamus, Pengucapan & Percakapan AI',
    description:
      'Direktori bahasa internasional, bahasa kuno, bahasa daerah Nusantara, tabel alfabet & aksara, kosakata, latihan pelafalan Web Speech API, serta asisten penerjemah.',
    categoryGroup: 'Bahasa & Komunikasi Global',
    iconKey: 'languages',
    primaryColor: '#0284C7',
    accentColor: '#10B981',
    categories: [
      'Semua',
      'Bahasa Internasional',
      'Bahasa Daerah',
      'Bahasa Kuno',
      'Aksara & Sistem Penulisan',
      'Bahasa Terancam Punah',
      'Kamus & Frasa',
    ],
    disclaimer:
      'Katalog mencakup bahasa kurasi resmi dengan dukungan TTS/STT peramban sesuai kapabilitas perangkat. Cakupan bahasa terus diperluas secara bertahap.',
  },
  {
    slug: 'genvar_ethical_hacker',
    moduleNumber: 54,
    name: 'GENVAR ETHICAL HACKER',
    shortLabel: 'Ethical Hacker',
    tagline: 'Akademi Keamanan Siber Legal, Audit Header Situs Berizin & Proteksi Digital',
    description:
      'Pusat pembelajaran ethical hacking resmi & defensif: OWASP Top 10, keamanan jaringan, cek header keamanan situs milik sendiri/berizin, edukasi sandi, serta lab deteksi phishing.',
    categoryGroup: 'Keamanan Siber & Teknologi',
    iconKey: 'shield_alert',
    primaryColor: '#0F172A',
    accentColor: '#10B981',
    categories: [
      'Semua',
      'Dasar Keamanan Siber',
      'Keamanan Jaringan',
      'OWASP & Web Security',
      'Anti-Phishing & Malware',
      'Checklist Pentest Legal',
      'Laporan Keamanan',
    ],
    disclaimer:
      'KHUSUS EDUKASI & PENGUJIAN LEGAL BERIZIN. Pemeriksa situs hanya memeriksa header HTTP publik pada domain milik Anda atau yang memiliki izin tertulis; eksploitasi ilegal dilarang.',
  },
  {
    slug: 'genvar_bank_security',
    moduleNumber: 55,
    name: 'GENVAR BANK & FINANCIAL SECURITY',
    shortLabel: 'Bank & Security',
    tagline: 'Direktori Perbankan, BI/OJK/LPS, Kurs Mata Uang & Perlindungan Nasabah',
    description:
      'Informasi direktori bank Indonesia & internasional, bank sentral, regulasi OJK & penjaminan LPS, kurs mata uang transparan, edukasi keamanan transaksi, dan kanal pengaduan penipuan.',
    categoryGroup: 'Keuangan & Perlindungan Konsumen',
    iconKey: 'landmark',
    primaryColor: '#1E3A8A',
    accentColor: '#10B981',
    categories: [
      'Semua',
      'Bank Indonesia & Sentral',
      'Bank Umum Indonesia',
      'Bank Internasional',
      'OJK & LPS',
      'Sistem Pembayaran',
      'Keamanan & Anti-Penipuan',
    ],
    disclaimer:
      'Platform edukasi & informasi resmi. JANGAN PERNAH memasukkan PIN, OTP, CVV, atau kata sandi perbankan Anda di situs mana pun. PT GENVAR WORLD tidak memproses transfer bank langsung.',
  },
  {
    slug: 'genvar_fnb_industry',
    moduleNumber: 56,
    name: 'GENVAR FOOD & BEVERAGE INDUSTRY',
    shortLabel: 'F&B Industry',
    tagline: 'Ekosistem Industri Pangan, Minuman, Mesin Pabrik, Kalkulator & Standar BPOM/HACCP',
    description:
      '14 kategori industri pangan & minuman lengkap, resep & formulasi produksi, 4 kalkulator industri (Bahan Baku, Biaya, Harga Jual, Keuntungan), pemasok, mesin pabrik, serta standar BPOM & HACCP.',
    categoryGroup: 'Industri Pangan & Manufaktur',
    iconKey: 'utensils',
    primaryColor: '#B45309',
    accentColor: '#059669',
    categories: [
      'Semua',
      'Food Production',
      'Beverage Production',
      'Bakery Industry',
      'Snack Industry',
      'Traditional Food',
      'Modern Food',
      'Dairy Industry',
      'Agricultural Processing',
      'Fish Processing',
      'Meat Processing',
      'Food Packaging',
      'Production Machinery',
      'Factory Equipment',
      'Food Distribution',
    ],
    disclaimer:
      'Referensi standar pangan merujuk pada regulasi resmi BPOM RI, BPJPH Halal Indonesia, HACCP, dan ISO 22000.',
  },
  {
    slug: 'genvar_government',
    moduleNumber: 57,
    name: 'GENVAR GOVERNMENT',
    shortLabel: 'Government',
    tagline: 'Direktori Kementerian, Lembaga Negara & Tata Kelola Pemerintahan Dunia',
    description:
      'Referensi struktur kementerian RI, lembaga independen, portal resmi negara, tata kelola pemerintahan, dan tautan sumber resmi.',
    categoryGroup: 'Pemerintahan & Layanan Publik',
    iconKey: 'building_2',
    primaryColor: '#1E40AF',
    accentColor: '#38BDF8',
    categories: ['Semua', 'Kementerian RI', 'Lembaga Negara', 'Pemerintahan Daerah', 'Organisasi Internasional'],
  },
  {
    slug: 'genvar_world_map',
    moduleNumber: 58,
    name: 'GENVAR WORLD MAP',
    shortLabel: 'World Map',
    tagline: 'Peta 195 Negara, Kota Dunia, Bendera & Fakta Geografis Terintegrasi',
    description:
      'Eksplorasi direktori lengkap 195 negara dunia, kode telepon internasional, ibu kota, bentang alam, lautan, serta integrasi peta dunia.',
    categoryGroup: 'Geografi & Pemetaan Global',
    iconKey: 'globe',
    primaryColor: '#0369A1',
    accentColor: '#10B981',
    categories: ['Semua', 'Asia & ASEAN', 'Eropa', 'Amerika', 'Afrika', 'Oseania & Pasifik', 'Maritim & Samudera'],
  },
  {
    slug: 'genvar_knowledge',
    moduleNumber: 59,
    name: 'GENVAR KNOWLEDGE',
    shortLabel: 'Knowledge',
    tagline: 'Ensiklopedia Pengetahuan Umum, Sejarah Peradaban & Referensi Pendidikan',
    description:
      'Basis pengetahuan umum terkurasi mencakup peradaban dunia, literasi digital, ekonomi dasar, filosofi teknologi, dan referensi belajar.',
    categoryGroup: 'Pengetahuan & Sains',
    iconKey: 'book_open',
    primaryColor: '#2563EB',
    accentColor: '#34D399',
    categories: ['Semua', 'Ensiklopedia Umum', 'Literasi Digital', 'Ekonomi & Bisnis', 'Seni & Humaniora'],
  },
  {
    slug: 'genvar_science',
    moduleNumber: 60,
    name: 'GENVAR SCIENCE',
    shortLabel: 'Science',
    tagline: 'Pusat Riset Fisika, Kimia, Biologi, Astronomi & Inovasi Ilmiah',
    description:
      'Kumpulan materi fisika modern, tabel periodik & kimia terapan, biologi molekuler, astronomi tata surya, serta rujukan riset ilmiah terpercaya.',
    categoryGroup: 'Pengetahuan & Sains',
    iconKey: 'atom',
    primaryColor: '#4338CA',
    accentColor: '#06B6D4',
    categories: ['Semua', 'Fisika', 'Kimia', 'Biologi', 'Astronomi & Antariksa', 'Riset BRIN & NASA'],
  },
  {
    slug: 'genvar_medical_science',
    moduleNumber: 61,
    name: 'GENVAR MEDICAL SCIENCE',
    shortLabel: 'Medical Science',
    tagline: 'Ensiklopedia Kesehatan, Edukasi Medis & Pencegahan Penyakit Terpercaya',
    description:
      'Referensi anatomi tubuh, nutrisi klinis, kesehatan masyarakat, pencegahan penyakit menular, serta literasi farmasi dari sumber resmi WHO & Kemenkes RI.',
    categoryGroup: 'Kesehatan & Kedokteran',
    iconKey: 'stethoscope',
    primaryColor: '#0F766E',
    accentColor: '#38BDF8',
    categories: ['Semua', 'Anatomi & Fisiologi', 'Kesehatan Masyarakat', 'Nutrisi & Gizi', 'Pencegahan Penyakit', 'Farmakologi Dasar'],
    disclaimer:
      'Informasi bersifat edukatif dan BUKAN pengganti diagnosis, resep, atau konsultasi dokter berlisensi. Dalam kondisi gawat darurat hubungi 118/119 atau 112.',
  },
  {
    slug: 'genvar_industry',
    moduleNumber: 62,
    name: 'GENVAR INDUSTRY',
    shortLabel: 'Industry',
    tagline: 'Direktori Pabrik, Sektor Manufaktur, Otomasi Industri 4.0 & Standar Mutu',
    description:
      'Pusat informasi industri strategis, manufaktur modern, teknologi produksi, standar keselamatan kerja (K3), dan rantai pasok industri.',
    categoryGroup: 'Industri & Ekonomi Global',
    iconKey: 'factory',
    primaryColor: '#334155',
    accentColor: '#F59E0B',
    categories: ['Semua', 'Manufaktur & Otomasi', 'Energi & Petrokimia', 'Elektronik & Semikonduktor', 'K3 & Standar Mutu'],
  },
  {
    slug: 'genvar_trade',
    moduleNumber: 63,
    name: 'GENVAR TRADE',
    shortLabel: 'Global Trade',
    tagline: 'Perdagangan Internasional, Ekspor-Impor, Incoterms & Regulasi Kepabeanan',
    description:
      'Panduan perdagangan lintas negara, prosedur ekspor-impor Indonesia, kode HS, Incoterms 2020, serta portal resmi Kementerian Perdagangan & Bea Cukai.',
    categoryGroup: 'Industri & Ekonomi Global',
    iconKey: 'arrow_left_right',
    primaryColor: '#1D4ED8',
    accentColor: '#10B981',
    categories: ['Semua', 'Ekspor & Impor', 'Incoterms & Kepabeanan', 'Komoditas Unggulan', 'Perjanjian Dagang'],
  },
  {
    slug: 'genvar_shipping',
    moduleNumber: 64,
    name: 'GENVAR SHIPPING',
    shortLabel: 'Shipping',
    tagline: 'Direktori Pelabuhan Dunia, Kapal Kargo, Logistik Laut & Standar Maritim',
    description:
      'Informasi pelabuhan utama Nusantara & dunia, klasifikasi kapal kontainer & tanker, dokumen Bill of Lading, dan panduan pelacakan kargo maritim.',
    categoryGroup: 'Maritim & Logistik',
    iconKey: 'ship',
    primaryColor: '#0E7490',
    accentColor: '#38BDF8',
    categories: ['Semua', 'Pelabuhan Indonesia', 'Pelabuhan Dunia', 'Armada Kapal', 'Dokumen & Logistik Laut'],
  },
  {
    slug: 'genvar_environment_global',
    moduleNumber: 65,
    name: 'GENVAR ENVIRONMENT',
    shortLabel: 'Environment',
    tagline: 'Hutan Tropis, Lautan, Iklim Global, Konservasi & Transisi Energi Bersih',
    description:
      'Pusat informasi ekosistem hutan hujan, terumbu karang Nusantara, pemantauan iklim & emisi karbon, serta program pelestarian alam KLHK & UNEP.',
    categoryGroup: 'Lingkungan & Keberlanjutan',
    iconKey: 'trees',
    primaryColor: '#047857',
    accentColor: '#34D399',
    categories: ['Semua', 'Hutan & Kehutanan', 'Kelautan & Terumbu Karang', 'Perubahan Iklim', 'Konservasi Satwa & Alam'],
  },
  {
    slug: 'genvar_public_service',
    moduleNumber: 66,
    name: 'GENVAR PUBLIC SERVICE',
    shortLabel: 'Public Service',
    tagline: 'Direktori Layanan Masyarakat, Administrasi Kependudukan & Pengaduan Resmi',
    description:
      'Panduan lengkap layanan warga negara: Dukcapil (KTP/KK/Akta), Paspor Imigrasi, BPJS Kesehatan, Coretax Pajak, SIM/STNK, serta kanal pengaduan SP4N-LAPOR!.',
    categoryGroup: 'Pemerintahan & Layanan Publik',
    iconKey: 'users_round',
    primaryColor: '#1D4ED8',
    accentColor: '#10B981',
    categories: ['Semua', 'Kependudukan & Sipil', 'Kesehatan & Sosial', 'Perizinan & Pajak', 'Pengaduan Masyarakat'],
  },
  {
    slug: 'genvar_document_center',
    moduleNumber: 67,
    name: 'GENVAR DOCUMENT CENTER',
    shortLabel: 'Document Center',
    tagline: 'Pusat Dokumen, Template Formulir Siap Cetak, Arsip Legal & Upload File',
    description:
      'Kelola dokumen operasional, cetak surat resmi/formulir siap pakai, arsip SOP, serta unggah berkas PDF/Dokumen Anda secara aman di database.',
    categoryGroup: 'Dokumentasi & Arsip Digital',
    iconKey: 'file_text',
    primaryColor: '#334155',
    accentColor: '#38BDF8',
    categories: ['Semua', 'Template Surat Resmi', 'Formulir Bisnis', 'SOP & Panduan', 'Arsip Pribadi'],
  },
  {
    slug: 'genvar_world_data',
    moduleNumber: 68,
    name: 'GENVAR WORLD DATA',
    shortLabel: 'World Data',
    tagline: 'Statistik Global, Grafik 2D/3D Interaktif & Sumber Data Internasional Resmi',
    description:
      'Visualisasi statistik demografi, ekonomi digital, energi terbarukan, dan indikator pembangunan dunia lengkap dengan sumber BPS, World Bank, IMF, dan PBB.',
    categoryGroup: 'Data & Analitik Global',
    iconKey: 'bar_chart_3',
    primaryColor: '#1E40AF',
    accentColor: '#10B981',
    categories: ['Semua', 'Populasi & Demografi', 'Ekonomi & PDB', 'Teknologi & Internet', 'Energi & Iklim'],
    disclaimer:
      'Seluruh angka statistik menampilkan periode tahun rujukan dan sumber resmi (BPS RI, World Bank Open Data, IEA, UNESCO).',
  },
  {
    slug: 'genvar_emergency',
    moduleNumber: 69,
    name: 'GENVAR EMERGENCY',
    shortLabel: 'Emergency',
    tagline: 'Nomor Darurat Resmi Indonesia & Dunia, Panduan Keselamatan & Pertolongan Pertama',
    description:
      'Akses cepat nomor darurat resmi nasional (112, 110, 113, 115, 118/119, 129), panduan evakuasi gempa, kebakaran, banjir, dan pertolongan pertama.',
    categoryGroup: 'Keselamatan & Darurat',
    iconKey: 'siren',
    primaryColor: '#DC2626',
    accentColor: '#F59E0B',
    categories: ['Semua', 'Nomor Darurat Resmi', 'Bencana Alam', 'Darurat Medis & P3K', 'Kebakaran & SAR'],
    disclaimer:
      'Dalam keadaan darurat mengancam nyawa di Indonesia, segera hubungi 112 (Bebas Pulsa), 110 (Polisi), 113 (Pemadam), 115 (Basarnas), atau 118/119 (Ambulans).',
  },
  {
    slug: 'genvar_verification',
    moduleNumber: 70,
    name: 'GENVAR VERIFICATION',
    shortLabel: 'Verification',
    tagline: 'Pusat Pemeriksaan Keaslian Informasi, Registri Publik & Status Verifikasi Resmi',
    description:
      'Verifikasi keaslian entitas bisnis, tautan registri resmi pemerintah (AHU Kemenkumham, PSE Komdigi, CekBPOM, OJK), dan verifikasi kanal resmi PT GENVAR WORLD.',
    categoryGroup: 'Verifikasi & Kepercayaan',
    iconKey: 'badge_check',
    primaryColor: '#059669',
    accentColor: '#2563EB',
    categories: ['Semua', 'Registri Pemerintah RI', 'Verifikasi Keuangan & Obat', 'Kanal Resmi PT GENVAR WORLD', 'Cek Hoaks & Fakta'],
  },
];

export const SUITE_51_70_MAP: Record<string, Suite51ModuleDef> = Object.fromEntries(
  SUITE_51_70_CATALOG.map((m) => [m.slug, m])
);

export function isSuite51ModuleId(slug: string): slug is Suite51ModuleId {
  return slug in SUITE_51_70_MAP;
}

export const SUITE_51_70_IDS: ModuleId[] = SUITE_51_70_CATALOG.map((m) => m.slug);
