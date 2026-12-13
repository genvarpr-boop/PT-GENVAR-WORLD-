export interface FutureSkillTrack {
  slug: string;
  name: string;
  category: string;
  level: string;
  durationLabel: string;
  summary: string;
  lessons: Array<{
    id: string;
    title: string;
    duration: string;
    content: string;
    exercise: string;
    videoGuideNote: string;
  }>;
  quiz: Array<{
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
  }>;
}

export const FUTURE_PLANNER_CATEGORIES = [
  'Kehidupan',
  'Bisnis',
  'Pendidikan',
  'Karier',
  'Keuangan',
  'Keluarga',
  'Investasi',
  'Masa Depan',
] as const;

export const FUTURE_KNOWLEDGE_CATEGORIES = [
  'Motivasi sukses',
  'Kisah pengusaha',
  'Kisah orang inspiratif',
  'Ilmu bisnis',
  'Ilmu teknologi',
  'Ilmu pertanian',
  'Ilmu pendidikan',
  'Pengembangan diri',
  'Kepemimpinan',
  'Kreativitas',
  'Manajemen waktu',
  'Keterampilan masa depan',
] as const;

export const FUTURE_COLLECTION_CATEGORIES = [
  'Ide',
  'Impian',
  'Target',
  'Bisnis',
  'Inspirasi',
  'Buku',
  'Gambar',
  'Video',
  'Dokumen',
  'Proyek',
  'Strategi',
  'Pencapaian',
] as const;

export const FUTURE_DOC_TYPES = [
  'Rencana sukses',
  'Jadwal',
  'Laporan',
  'Proposal usaha',
  'Target',
  'Catatan',
  'Strategi',
  'Artikel motivasi',
  'Rencana keuangan',
] as const;

export const SEED_KNOWLEDGE_ITEMS: Array<{
  slug: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  mediaType: 'article' | 'image' | 'video' | 'audio';
  authorName: string;
}> = [
  {
    slug: 'fondasi-motivasi-disiplin-jangka-panjang',
    category: 'Motivasi sukses',
    title: 'Disiplin Sistem: Mengapa Kebiasaan Harian Mengalahkan Semangat Sesaat',
    summary: 'Kerangka kerja membangun konsistensi harian berbasis target kecil yang terukur.',
    body: 'Motivasi memberi dorongan awal, namun sistem harian memastikan Anda tetap bergerak ketika energi sedang turun.\n\n1. Pecah impian 5 tahun menjadi target 90 hari yang jelas.\n2. Tentukan 3 tugas prioritas setiap pagi sebelum membuka gangguan digital.\n3. Catat kemajuan nyata setiap malam agar otak melihat bukti pertumbuhan.',
    mediaType: 'article',
    authorName: 'Divisi Pengembangan SDM PT GENVAR WORLD',
  },
  {
    slug: 'strategi-pengusaha-bertumbuh-dari-modal-kecil',
    category: 'Kisah pengusaha',
    title: 'Prinsip Pengusaha Tangguh: Validasi Pasar Sebelum Ekspansi Modal Besar',
    summary: 'Pelajaran nyata manajemen kas, perputaran stok, dan pelayanan pelanggan pada usaha rintisan.',
    body: 'Pengusaha berkelanjutan tidak memulai dari gedung megah, melainkan dari masalah nyata yang bersedia dibayar pelanggan.\n\nPisahkan uang usaha dan uang pribadi sejak hari pertama, hitung margin bersih setelah biaya operasional, dan bangun daftar pelanggan setia yang memberikan umpan balik langsung.',
    mediaType: 'article',
    authorName: 'Tim Riset Bisnis PT GENVAR WORLD',
  },
  {
    slug: 'ketekunan-tokoh-pembelajar-sepanjang-hayat',
    category: 'Kisah orang inspiratif',
    title: 'Belajar dari Daerah Keterbatasan Menuju Karya Berdampak Internasional',
    summary: 'Bagaimana ketekunan belajar teknologi dan dokumentasi karya membuka peluang lintas negara.',
    body: 'Banyak inovator besar berangkat dari akses terbatas, namun memaksimalkan waktu belajar mandiri, disiplin mencatat ide, dan membangun jejaring kolaborasi yang sehat.\n\nKunci utama adalah keberanian menyelesaikan satu proyek nyata hingga tuntas sebelum melompat ke proyek berikutnya.',
    mediaType: 'article',
    authorName: 'Redaksi Inspirasi GJTV',
  },
  {
    slug: 'manajemen-arus-kas-dan-unit-economics',
    category: 'Ilmu bisnis',
    title: 'Memahami Unit Economics, BEP, dan Arus Kas Sehat dalam Bisnis Modern',
    summary: 'Panduan menghitung titik impas, harga pokok penjualan, serta rasio laba kotor terhadap biaya pemasaran.',
    body: 'Omzet besar belum tentu menghasilkan laba bersih bila struktur biaya tidak terkendali.\n\nRumus dasar:\n- Laba Kotor = Pendapatan - HPP (Biaya Pokok)\n- Laba Bersih = Laba Kotor - Biaya Tetap & Pemasaran\n- Titik Impas (Unit) = Biaya Tetap / (Harga Jual per Unit - Biaya Variabel per Unit).',
    mediaType: 'article',
    authorName: 'Akademi Bisnis GENVAR',
  },
  {
    slug: 'arsitektur-cloud-ai-dan-otomasi-kerja',
    category: 'Ilmu teknologi',
    title: 'Menguasai AI, Cloud & Otomasi Digital untuk Produktivitas Individu dan Perusahaan',
    summary: 'Cara memanfaatkan AI sebagai asisten perencanaan yang tetap berada dalam kendali manusia.',
    body: 'Teknologi modern memungkinkan satu kreator atau tim kecil mengelola publikasi, analitik data, desain, dan penjadwalan secara terstruktur.\n\nGunakan AI untuk mempercepat draf awal, lalu selalu verifikasi angka keuangan, fakta hukum, serta keputusan strategis secara manual.',
    mediaType: 'article',
    authorName: 'GENVAR Digital Lab',
  },
  {
    slug: 'pertanian-presisi-dan-agribisnis-nusantara',
    category: 'Ilmu pertanian',
    title: 'Pertanian Modern Nusantara: Menghitung Kebutuhan Bibit, Pupuk, dan Proyeksi Panen',
    summary: 'Integrasi kalkulasi lahan presisi dengan pencatatan biaya tanam hingga pascapanen.',
    body: 'Keberhasilan agribisnis modern bertumpu pada akurasi jarak tanam, dosis pemupukan berimbang, ketersediaan irigasi, serta pencatatan biaya produksi per meter persegi atau per hektar.\n\nGunakan Kalkulator Pertanian pada modul ini atau integrasikan langsung dengan VAR ALAM NUSANTARA.',
    mediaType: 'article',
    authorName: 'Divisi VAR ALAM NUSANTARA',
  },
  {
    slug: 'metode-belajar-aktif-feynman-dan-spaced-repetition',
    category: 'Ilmu pendidikan',
    title: 'Metode Belajar Efektif: Teknik Feynman & Pengulangan Terjadwal',
    summary: 'Cara menguasai keterampilan baru dua kali lebih cepat dengan menyederhanakan konsep.',
    body: 'Jika Anda belum bisa menjelaskan sebuah topik dengan kalimat sederhana, berarti pemahaman tersebut masih berlubang.\n\nPraktikkan: Pelajari konsep -> Tulis ulang dengan bahasa sendiri -> Uji melalui latihan kasus -> Ulangi pada hari ke-1, ke-3, ke-7, dan ke-30.',
    mediaType: 'article',
    authorName: 'GENVAR Education Center',
  },
  {
    slug: 'membangun-kebiasaan-inti-dan-ketahanan-mental',
    category: 'Pengembangan diri',
    title: 'Audit Diri Mingguan: Mengelola Energi, Fokus, dan Kebiasaan Produktif',
    summary: 'Evaluasi rutin 15 menit setiap akhir pekan untuk menjaga arah hidup tetap selaras.',
    body: 'Setiap minggu luangkan 15 menit untuk menjawab 3 pertanyaan:\n1. Pencapaian nyata apa yang selesai minggu ini?\n2. Kebiasaan atau gangguan apa yang paling menyita waktu?\n3. Satu perbaikan prioritas apa yang akan diterapkan minggu depan?',
    mediaType: 'article',
    authorName: 'GENVAR Personal Mastery',
  },
  {
    slug: 'kepemimpinan-berbasis-kejelasan-dan-teladan',
    category: 'Kepemimpinan',
    title: 'Kepemimpinan Eksekutif: Kejelasan Visi, Delegasi Tepat, dan Akuntabilitas',
    summary: 'Prinsip memimpin tim lintas divisi dengan komunikasi terstruktur dan indikator kinerja nyata.',
    body: 'Pemimpin yang kuat menciptakan kejelasan di tengah ketidakpastian.\n\nTetapkan siapa penanggung jawab setiap target, kapan tenggat waktunya, bagaimana standar keberhasilannya, dan berikan umpan balik berbasis data yang membangun.',
    mediaType: 'article',
    authorName: 'PT GENVAR WORLD Leadership Institute',
  },
  {
    slug: 'sistem-menangkap-ide-dan-inovasi-produk',
    category: 'Kreativitas',
    title: 'Dari Catatan Ide Menjadi Prototipe Nyata: Metode Kreativitas Terstruktur',
    summary: 'Jangan biarkan ide berharga hilang; tangkap, kelompokkan, dan uji dalam 48 jam.',
    body: 'Kreativitas bukan menunggu ilham datang secara acak, melainkan kebiasaan mengumpulkan referensi, menggabungkan dua bidang berbeda, dan menyimpan setiap ide di Kotak Koleksi Masa Depan untuk ditindaklanjuti.',
    mediaType: 'article',
    authorName: 'GJ Studio Creative Lab',
  },
  {
    slug: 'time-blocking-dan-matriks-prioritas',
    category: 'Manajemen waktu',
    title: 'Time-Blocking & Matriks Prioritas: Menyelesaikan Hal Penting Sebelum Mendesak',
    summary: 'Teknik membagi blok waktu kerja fokus tanpa rapat atau distraksi notifikasi.',
    body: 'Bedakan tugas yang sekadar mendesak dengan tugas yang benar-benar berdampak bagi masa depan Anda.\n\nJadwalkan minimal 90 menit blok fokus setiap hari untuk mengerjakan target inti karier, bisnis, atau pendidikan.',
    mediaType: 'article',
    authorName: 'GENVAR Productivity Studio',
  },
  {
    slug: 'literasi-ai-data-dan-keterampilan-2030',
    category: 'Keterampilan masa depan',
    title: 'Peta Keterampilan Masa Depan: AI Literacy, Analitik Data, dan Komunikasi Global',
    summary: 'Kombinasi keahlian teknis digital dan kecakapan manusiawi yang paling dibutuhkan dekade ini.',
    body: 'Profesional masa depan memadukan pemahaman alat digital (AI, pemrograman, desain, analitik keuangan) dengan kemampuan berpikir kritis, kepemimpinan etis, dan kolaborasi lintas budaya.',
    mediaType: 'article',
    authorName: 'GENVAR Future Academy',
  },
];

export const FUTURE_SKILL_TRACKS: FutureSkillTrack[] = [
  {
    slug: 'komputer',
    name: 'Komputer & Produktivitas Digital',
    category: 'Komputer',
    level: 'Dasar hingga Profesional',
    durationLabel: '4 Modul · 1 Jam',
    summary: 'Penguasaan manajemen sistem kerja digital, keamanan dokumen cloud, spreadsheet finansial, dan presentasi eksekutif.',
    lessons: [
      {
        id: 'komp-1',
        title: 'Arsitektur File Cloud, Backup & Keamanan Perangkat',
        duration: '15 Menit',
        content: 'Struktur folder proyek profesional (01_Rencana, 02_Keuangan, 03_Aset, 04_Laporan), aturan backup 3-2-1, serta otentikasi dua faktor untuk akun kerja.',
        exercise: 'Buat struktur folder digital di Kotak Koleksi Masa Depan dan lakukan ekspor cadangan JSON pertama Anda.',
        videoGuideNote: 'Praktik langsung manajemen aset & backup JSON terenkripsi.',
      },
      {
        id: 'komp-2',
        title: 'Otomatisasi Dokumen, Tabel Data & Rumus Efisiensi',
        duration: '20 Menit',
        content: 'Mengolah data anggaran, memformat laporan eksekutif, serta menggunakan pintasan kerja agar pengolahan dokumen lebih cepat dan bebas kesalahan.',
        exercise: 'Susun 1 tabel rencana anggaran bulanan di Perencana Keuangan.',
        videoGuideNote: 'Demonstrasi penyusunan laporan tabel terstruktur.',
      },
    ],
    quiz: [
      {
        id: 'qk-1',
        question: 'Apa tujuan utama strategi backup 3-2-1 dalam manajemen data profesional?',
        options: [
          'Memiliki 3 salinan data pada 2 media berbeda dengan 1 salinan di lokasi terpisah/cloud',
          'Menghapus data setiap 3 hari sekali',
          'Menyimpan seluruh kata sandi di catatan publik',
        ],
        correctIndex: 0,
      },
      {
        id: 'qk-2',
        question: 'Langkah pertama mengamankan akun kerja penting sebelum memakai cloud publik adalah?',
        options: [
          'Menggunakan kata sandi tanggal lahir',
          'Mengaktifkan verifikasi dua langkah (2FA) dan kata sandi unik',
          'Membagikan tautan login ke grup umum',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    slug: 'bisnis',
    name: 'Bisnis & Kewirausahaan Modern',
    category: 'Bisnis',
    level: 'Menengah hingga Strategis',
    durationLabel: '3 Modul · 1.5 Jam',
    summary: 'Merancang model bisnis, validasi pasar, penghitungan HPP & margin laba, serta strategi pertumbuhan pelanggan.',
    lessons: [
      {
        id: 'bis-1',
        title: 'Validasi Masalah Pelanggan & Proposisi Nilai',
        duration: '20 Menit',
        content: 'Identifikasi segmen pelanggan spesifik, ukur masalah yang ingin dipecahkan, dan rumuskan penawaran yang jelas nilainya sebelum memproduksi massal.',
        exercise: 'Catat minimal 1 Rencana Bisnis di menu Kesuksesan Bisnis.',
        videoGuideNote: 'Studi kasus validasi ide usaha tanpa pemborosan modal.',
      },
      {
        id: 'bis-2',
        title: 'Kalkulasi Modal, Harga Jual, BEP & Laba Bersih',
        duration: '25 Menit',
        content: 'Hitung seluruh komponen biaya bahan, tenaga, kemasan, pemasaran, serta target margin sehat agar bisnis dapat tumbuh berkelanjutan.',
        exercise: 'Uji skenario produk Anda di Kalkulator Harga Jual & Laba.',
        videoGuideNote: 'Simulasi penetapan harga jual anti-rugi.',
      },
    ],
    quiz: [
      {
        id: 'qb-1',
        question: 'Apa kesalahan paling umum saat menghitung laba usaha pemula?',
        options: [
          'Menghitung biaya tetap dan pemasaran',
          'Mencampur kas pribadi dengan kas usaha dan lupa menghitung biaya operasional',
          'Mencatat seluruh pemasukan harian',
        ],
        correctIndex: 1,
      },
      {
        id: 'qb-2',
        question: 'Titik impas (Break-Even Point) tercapai ketika?',
        options: [
          'Total pendapatan sama dengan total seluruh biaya tetap dan variabel',
          'Modal awal belum kembali sama sekali',
          'Harga jual ditetapkan di bawah HPP',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    slug: 'desain',
    name: 'Desain Visual & Identitas Produk',
    category: 'Desain',
    level: 'Dasar hingga Menengah',
    durationLabel: '3 Modul · 1 Jam',
    summary: 'Prinsip tata letak, hierarki tipografi, konsistensi warna merek, dan perancangan visual profesional.',
    lessons: [
      {
        id: 'des-1',
        title: 'Hierarki Visual, Kontras & Palet Warna Profesional',
        duration: '20 Menit',
        content: 'Gunakan aturan warna utama 60%, warna sekunder 30%, dan aksen 10%. Pastikan rasio kontras teks nyaman dibaca di layar ponsel maupun desktop.',
        exercise: 'Kumpulkan 3 referensi visual desain di Kotak Koleksi Kategori Gambar.',
        videoGuideNote: 'Panduan komposisi warna Royal Blue, White, Silver & Emerald.',
      },
      {
        id: 'des-2',
        title: 'Desain Presentasi & Poster Kampanye Berdampak',
        duration: '20 Menit',
        content: 'Fokus pada 1 pesan utama per layar, ruang kosong (whitespace) yang lega, serta tombol ajakan bertindak (CTA) yang tegas.',
        exercise: 'Rancang 1 dokumen proposal visual di Penulisan Otomatis.',
        videoGuideNote: 'Struktur grid 12 kolom untuk materi presentasi.',
      },
    ],
    quiz: [
      {
        id: 'qd-1',
        question: 'Mengapa whitespace (ruang kosong) penting dalam desain antarmuka modern?',
        options: [
          'Membuat teks tersembunyi',
          'Meningkatkan keterbacaan, fokus mata, dan kesan profesional elegan',
          'Mengurangi ukuran layar pengguna',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    slug: 'coding',
    name: 'Coding & Rekayasa Perangkat Lunak',
    category: 'Coding',
    level: 'Dasar hingga Lanjutan',
    durationLabel: '4 Modul · 2 Jam',
    summary: 'Logika pemrograman, struktur data, arsitektur API REST, basis data relasional, serta keamanan aplikasi web.',
    lessons: [
      {
        id: 'cod-1',
        title: 'Logika Algoritma, TypeScript & Pemisahan Frontend-Backend',
        duration: '25 Menit',
        content: 'Pahami tipe data ketat, validasi input di server, dan pemisahan tanggung jawab antara antarmuka pengguna, API, dan basis data PostgreSQL.',
        exercise: 'Buat rumus kalkulator kustom baru atau pelajari struktur formula variabel.',
        videoGuideNote: 'Alur data aman dari formulir klien ke basis data.',
      },
      {
        id: 'cod-2',
        title: 'Keamanan Dasar: Validasi Input, Autentikasi & Anti-Injection',
        duration: '25 Menit',
        content: 'Jangan pernah percaya input mentah pengguna: gunakan query terparameterisasi, hindari eksekusi kode dinamis seperti eval(), dan lindungi rute privat dengan token sesi.',
        exercise: 'Audit daftar target teknologi Anda di Perencana Sukses.',
        videoGuideNote: 'Standar keamanan aplikasi produksi PT GENVAR WORLD.',
      },
    ],
    quiz: [
      {
        id: 'qc-1',
        question: 'Mengapa validasi data dan otorisasi pengguna wajib dijalankan di sisi server (backend)?',
        options: [
          'Karena validasi di browser saja dapat dilewati oleh permintaan HTTP langsung',
          'Agar halaman web menjadi lambat',
          'Supaya rahasia server dapat dikirim ke klien',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    slug: 'ai',
    name: 'Kecerdasan Buatan (AI Engineering & Prompting)',
    category: 'AI',
    level: 'Praktis hingga Terapan',
    durationLabel: '3 Modul · 1.5 Jam',
    summary: 'Teknik menyusun instruksi AI terstruktur untuk strategi bisnis, penulisan laporan, analitik, serta verifikasi keluaran AI.',
    lessons: [
      {
        id: 'ai-1',
        title: 'Anatomi Prompt Efektif: Peran, Konteks, Batasan & Format Output',
        duration: '20 Menit',
        content: 'Prompt terbaik menyertakan tujuan spesifik, konteks pengguna nyata, batasan angka/aturan, serta format keluaran yang langsung siap diedit.',
        exercise: 'Uji fitur GENVAR Future AI atau Penulisan Otomatis lalu sunting hasilnya sesuai kebutuhan nyata Anda.',
        videoGuideNote: 'Workflow kolaborasi manusia + AI tanpa kehilangan kendali editorial.',
      },
      {
        id: 'ai-2',
        title: 'Etika, Privasi Data & Verifikasi Fakta AI',
        duration: '20 Menit',
        content: 'Jangan memasukkan data rahasia sensitif ke prompt tanpa kebutuhan, dan selalu periksa ulang angka finansial atau klaim hukum sebelum dipublikasikan.',
        exercise: 'Simpan 1 hasil dokumen strategis yang telah Anda sunting ke basis data.',
        videoGuideNote: 'Kontrol kualitas keluaran AI untuk standar korporasi.',
      },
    ],
    quiz: [
      {
        id: 'qai-1',
        question: 'Sikap profesional terbaik terhadap draf rencana usaha atau angka yang dihasilkan oleh AI adalah?',
        options: [
          'Langsung menerbitkan tanpa membaca',
          'Meninjau, memverifikasi keakuratan data, dan menyuntingnya agar sesuai kondisi nyata',
          'Menganggap draf AI sebagai saldo bank nyata',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    slug: 'komunikasi',
    name: 'Komunikasi Persuasif & Negosiasi Global',
    category: 'Komunikasi',
    level: 'Semua Level',
    durationLabel: '3 Modul · 1 Jam',
    summary: 'Public speaking, penulisan bisnis yang jernih, teknik mendengarkan aktif, dan negosiasi kemitraan win-win.',
    lessons: [
      {
        id: 'kom-1',
        title: 'Struktur Penyampaian Ide 60 Detik (Problem - Solusi - Bukti)',
        duration: '20 Menit',
        content: 'Mulai dengan inti persoalan, paparkan solusi terukur, dan sertakan satu bukti konkret atau rencana langkah berikutnya yang mudah disepakati.',
        exercise: 'Tulis ringkasan presentasi pribadi Anda di Buku Ide Produktivitas.',
        videoGuideNote: 'Teknik berbicara tenang dan meyakinkan di hadapan mitra.',
      },
    ],
    quiz: [
      {
        id: 'qkom-1',
        question: 'Apa kunci utama negosiasi jangka panjang yang sehat?',
        options: [
          'Memaksakan syarat sepihak tanpa mendengar mitra',
          'Memahami kebutuhan kedua pihak untuk mencapai kesepakatan saling menguntungkan (win-win)',
          'Menghindari perjanjian tertulis',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    slug: 'marketing',
    name: 'Pemasaran Digital & Pertumbuhan Merek',
    category: 'Marketing',
    level: 'Menengah',
    durationLabel: '3 Modul · 1.5 Jam',
    summary: 'Strategi konten organik, corong penjualan (funnel), retensi pelanggan, dan pengukuran ROI kampanye secara jujur.',
    lessons: [
      {
        id: 'mkt-1',
        title: 'Membangun Funnel Pelanggan: Kesadaran, Kepercayaan, Konversi & Retensi',
        duration: '25 Menit',
        content: 'Pemasaran terbaik bukan sekadar mengejar klik sesaat, melainkan membangun kepercayaan lewat edukasi konsisten sehingga pelanggan kembali membeli dan merekomendasikan merek Anda.',
        exercise: 'Isi strategi pemasaran pada modul Kesuksesan Bisnis Anda.',
        videoGuideNote: 'Menghubungkan konten edukasi GJTV dengan konversi produk nyata.',
      },
    ],
    quiz: [
      {
        id: 'qmkt-1',
        question: 'Mengapa tingkat retensi (pelanggan berulang) sering kali lebih berharga daripada sekadar trafik baru?',
        options: [
          'Biaya mempertahankan pelanggan puas jauh lebih efisien dan membangun reputasi organik',
          'Pelanggan lama tidak perlu dilayani',
          'Retensi mengurangi omzet',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    slug: 'kepemimpinan',
    name: 'Kepemimpinan Eksekutif & Manajemen Tim',
    category: 'Kepemimpinan',
    level: 'Lanjutan',
    durationLabel: '3 Modul · 1.5 Jam',
    summary: 'Penetapan visi, delegasi berbasis kompetensi, evaluasi kinerja objektif, dan budaya kerja berintegritas.',
    lessons: [
      {
        id: 'ldr-1',
        title: 'Delegasi Efektif & Penetapan Indikator Kinerja Jelas',
        duration: '25 Menit',
        content: 'Delegasikan hasil yang diharapkan beserta kewenangannya, tetapkan jadwal peninjauan berkala di Kalender, dan dukung tim menyelesaikan hambatan.',
        exercise: 'Susun 3 prioritas tim mingguan di Pusat Produktivitas.',
        videoGuideNote: 'Kerangka komunikasi pemimpin visioner PT GENVAR WORLD.',
      },
    ],
    quiz: [
      {
        id: 'qldr-1',
        question: 'Unsur terpenting saat mendelegasikan tugas besar kepada anggota tim adalah?',
        options: [
          'Tidak menjelaskan tujuan dan tenggat waktu',
          'Memberikan kejelasan tujuan, standar kualitas, sumber daya, dan tenggat waktu',
          'Mengambil alih kembali tanpa komunikasi',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    slug: 'teknologi-masa-depan',
    name: 'Teknologi Masa Depan & Transformasi Ekosistem',
    category: 'Teknologi masa depan',
    level: 'Visioner',
    durationLabel: '3 Modul · 1.5 Jam',
    summary: 'Analitik 3D real-time, ekonomi digital terintegrasi, energi bersih, dan kecakapan adaptasi perubahan global.',
    lessons: [
      {
        id: 'ft-1',
        title: 'Visualisasi Data 3D, IoT & Pengambilan Keputusan Berbasis Fakta',
        duration: '25 Menit',
        content: 'Organisasi masa depan memadukan data operasional langsung dengan visualisasi interaktif agar pemimpin cepat membaca tren dan mengambil tindakan.',
        exercise: 'Jelajahi modul Analitik 3D GENVAR setelah mencatat minimal 2 data target dan keuangan Anda.',
        videoGuideNote: 'Transformasi digital terpadu di PT GENVAR WORLD.',
      },
    ],
    quiz: [
      {
        id: 'qft-1',
        question: 'Apa syarat utama agar analitik dan grafik 3D benar-benar bermanfaat bagi pengambilan keputusan?',
        options: [
          'Mengisi grafik dengan angka acak agar terlihat tinggi',
          'Menggunakan data riil terverifikasi yang bersumber dari catatan aktivitas pengguna',
          'Menghilangkan filter waktu dan satuan nilai',
        ],
        correctIndex: 1,
      },
    ],
  },
];

export const SEED_CUSTOM_CALCULATORS = [
  {
    slug: 'bep-usaha-pt-genvar',
    name: 'Kalkulator Titik Impas (BEP Unit)',
    category: 'Bisnis',
    description: 'Menghitung jumlah unit minimal terjual agar seluruh biaya tetap tertutup oleh margin per unit.',
    inputsJson: [
      { key: 'fixed_cost', label: 'Biaya Tetap Bulanan', defaultVal: 3000000, unit: 'IDR' },
      { key: 'price', label: 'Harga Jual / Unit', defaultVal: 50000, unit: 'IDR' },
      { key: 'variable_cost', label: 'Biaya Modal / Unit', defaultVal: 30000, unit: 'IDR' },
    ],
    formulaExpr: 'fixed_cost / max(1, price - variable_cost)',
    resultUnit: 'Unit',
    isActive: true,
    createdByEmail: 'genvarpr@gmail.com',
  },
];
