import { asc } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  musicAlbums,
  musicArtists,
  musicCategories,
  musicCountries,
  musicInstruments,
  musicPlaylists,
  musicSiteSettings,
  musicTracks,
} from '../db/schema.ts';
import type { MusicLyricLine } from '../types/ecosystem.ts';

const HERO_IMG = '/src/assets/images/music_world_hero_1795423641072.jpg';
const DJ_IMG = '/src/assets/images/music_dj_booth_1795423643452.jpg';
const INST_IMG = '/src/assets/images/music_instruments_stage_1795423641190.jpg';
const KARAOKE_IMG = '/src/assets/images/music_karaoke_lounge_1795423641452.jpg';

const SEED_CATEGORIES: Array<{
  slug: string;
  name: string;
  groupType: 'genre' | 'regional';
  description: string;
  sortOrder: number;
}> = [
  { slug: 'dangdut', name: 'Dangdut', groupType: 'genre', description: 'Musik rakyat Indonesia dengan ketukan gendang khas dan cengkok vokal.', sortOrder: 1 },
  { slug: 'dangdut-koplo', name: 'Dangdut Koplo', groupType: 'genre', description: 'Variasi tempo cepat berenergi tinggi dari panggung Nusantara.', sortOrder: 2 },
  { slug: 'dj-remix', name: 'DJ Remix', groupType: 'genre', description: 'Aransemen ulang klub & pesta dengan transisi beat elektronik.', sortOrder: 3 },
  { slug: 'dj-slow', name: 'DJ Slow', groupType: 'genre', description: 'Beat santai bass dalam untuk perjalanan malam & chill.', sortOrder: 4 },
  { slug: 'dj-jedag-jedug', name: 'DJ Jedag-Jedug', groupType: 'genre', description: 'Bass drop bertenaga dengan sinkronisasi lampu panggung & BPM cepat.', sortOrder: 5 },
  { slug: 'remix-terbaru', name: 'Remix Terbaru', groupType: 'genre', description: 'Karya remix studio terkini dari kreator dan DJ GENVAR.', sortOrder: 6 },
  { slug: 'karaoke', name: 'Karaoke', groupType: 'genre', description: 'Lagu siap nyanyi lengkap dengan lirik tersinkron waktu.', sortOrder: 7 },
  { slug: 'pop-indonesia', name: 'Pop Indonesia', groupType: 'genre', description: 'Lagu pop modern berbahasa Indonesia penuh melodi.', sortOrder: 8 },
  { slug: 'pop-internasional', name: 'Pop Internasional', groupType: 'genre', description: 'Hits pop lintas negara dalam berbagai bahasa dunia.', sortOrder: 9 },
  { slug: 'rock', name: 'Rock', groupType: 'genre', description: 'Gitar distorsi bertenaga, drum solid, dan energi panggung.', sortOrder: 10 },
  { slug: 'jazz', name: 'Jazz', groupType: 'genre', description: 'Harmoni elegan, improvisasi piano, bass berjalan, dan saksofon.', sortOrder: 11 },
  { slug: 'reggae', name: 'Reggae', groupType: 'genre', description: 'Irama off-beat santai penuh kehangatan tropis.', sortOrder: 12 },
  { slug: 'hip-hop', name: 'Hip-Hop', groupType: 'genre', description: 'Beat ritmis, bass 808 dalam, dan ekspresi lirik cepat.', sortOrder: 13 },
  { slug: 'r-and-b', name: 'R&B', groupType: 'genre', description: 'Groove lembut penuh jiwa dan harmonisasi vokal modern.', sortOrder: 14 },
  { slug: 'edm', name: 'EDM', groupType: 'genre', description: 'Electronic Dance Music berenergi festival internasional.', sortOrder: 15 },
  { slug: 'musik-klasik', name: 'Musik Klasik', groupType: 'genre', description: 'Komposisi orkestra abadi, dawai, dan piano konser.', sortOrder: 16 },
  { slug: 'musik-tradisional', name: 'Musik Tradisional', groupType: 'genre', description: 'Warisan instrumen tradisional dari berbagai belahan dunia.', sortOrder: 17 },
  { slug: 'musik-religi', name: 'Musik Religi', groupType: 'genre', description: 'Lantunan damai penuh syukur dan ketenangan batin.', sortOrder: 18 },
  { slug: 'musik-instrumental', name: 'Musik Instrumental', groupType: 'genre', description: 'Komposisi murni tanpa vokal untuk fokus & inspirasi.', sortOrder: 19 },
  { slug: 'musik-santai', name: 'Musik Santai', groupType: 'genre', description: 'Akustik ringan dan lofi untuk menemani kerja atau bersantai.', sortOrder: 20 },
  { slug: 'musik-pengantar-tidur', name: 'Musik Pengantar Tidur', groupType: 'genre', description: 'Frekuensi hangat lembut untuk relaksasi dan tidur nyenyak.', sortOrder: 21 },
  { slug: 'musik-pesta', name: 'Musik Pesta', groupType: 'genre', description: 'Daftar putar berenergi tinggi untuk merayakan momen bersama.', sortOrder: 22 },
  { slug: 'musik-nostalgia', name: 'Musik Nostalgia', groupType: 'genre', description: 'Melodi klasik penuh kenangan lintas dekade.', sortOrder: 23 },
  { slug: 'musik-daerah', name: 'Musik Daerah', groupType: 'genre', description: 'Kekayaan lagu daerah dari seluruh penjuru Nusantara.', sortOrder: 24 },
  // Regional Nusantara
  { slug: 'musik-sunda', name: 'Musik Sunda', groupType: 'regional', description: 'Kecapi suling, degung, pop Sunda, dan jaipongan modern.', sortOrder: 25 },
  { slug: 'musik-jawa', name: 'Musik Jawa', groupType: 'regional', description: 'Gamelan, campursari, langgam Jawa, hingga koplo modern.', sortOrder: 26 },
  { slug: 'musik-bali', name: 'Musik Bali', groupType: 'regional', description: 'Gamelan rindik, beleganjur, dan fusi etnik Pulau Dewata.', sortOrder: 27 },
  { slug: 'musik-batak', name: 'Musik Batak', groupType: 'regional', description: 'Gondang sabangunan, hasapi, dan harmoni vokal Toba.', sortOrder: 28 },
  { slug: 'musik-minang', name: 'Musik Minang', groupType: 'regional', description: 'Saluang, talempong, dan lagu Minangkabau penuh makna.', sortOrder: 29 },
  { slug: 'musik-melayu', name: 'Musik Melayu', groupType: 'regional', description: 'Zapin, gambus, dan syair merdu pesisir Melayu.', sortOrder: 30 },
  { slug: 'musik-papua', name: 'Musik Papua', groupType: 'regional', description: 'Tabuhan tifa yang dinamis dan melodi ceria Timur Indonesia.', sortOrder: 31 },
  { slug: 'musik-nusantara-lainnya', name: 'Musik Nusantara Lainnya', groupType: 'regional', description: 'Sasando NTT, kolintang Minahasa, dan musik kepulauan lainnya.', sortOrder: 32 },
];

const SEED_COUNTRIES = [
  { code: 'ID', name: 'Indonesia', languageLabel: 'Indonesia, Sunda, Jawa', traditionalStyle: 'Gamelan, Angklung, Kecapi Suling, Sasando, Tifa', modernScene: 'Pop Indonesia, Dangdut Koplo, DJ Remix Nusantara', featuredGenres: 'dangdut-koplo,pop-indonesia,musik-sunda,musik-jawa,musik-bali' },
  { code: 'MY', name: 'Malaysia', languageLabel: 'Melayu', traditionalStyle: 'Zapin, Dikir Barat, Gambus', modernScene: 'Pop Melayu & Irama Malaysia Kontemporer', featuredGenres: 'musik-melayu,pop-internasional,musik-religi' },
  { code: 'JP', name: 'Jepang', languageLabel: '日本語 (Japanese)', traditionalStyle: 'Koto, Shakuhachi, Taiko', modernScene: 'J-Pop, City Pop, Anime & Electronic Synth', featuredGenres: 'pop-internasional,edm,musik-instrumental' },
  { code: 'SA', name: 'Arab Saudi', languageLabel: 'العربية (Arabic)', traditionalStyle: 'Oud, Qanun, Rebana', modernScene: 'Khaleeji Pop & Instrumental Religi Timur Tengah', featuredGenres: 'musik-religi,musik-tradisional,musik-santai' },
  { code: 'US', name: 'Amerika Serikat', languageLabel: 'English', traditionalStyle: 'Blues, Country Acoustic, Gospel', modernScene: 'Hip-Hop, R&B, Pop, Rock, Jazz & EDM', featuredGenres: 'hip-hop,r-and-b,jazz,rock,edm' },
  { code: 'GB', name: 'Inggris', languageLabel: 'English', traditionalStyle: 'Celtic Folk & Chamber Strings', modernScene: 'Britpop, Alternative Rock, Drum & Bass', featuredGenres: 'rock,pop-internasional,musik-klasik' },
  { code: 'KR', name: 'Korea Selatan', languageLabel: '한국어 (Korean)', traditionalStyle: 'Gayageum & Samulnori', modernScene: 'K-Pop Dance, R&B & Festival EDM', featuredGenres: 'pop-internasional,edm,musik-pesta' },
  { code: 'IN', name: 'India', languageLabel: 'हिन्दी (Hindi)', traditionalStyle: 'Sitar, Tabla & Bansuri', modernScene: 'Filmi Pop, Bhangra & Fusion Electronic', featuredGenres: 'musik-tradisional,musik-pesta,dj-remix' },
  { code: 'BR', name: 'Brasil', languageLabel: 'Português', traditionalStyle: 'Samba & Bossa Nova', modernScene: 'Baile Funk & Tropical Electronic', featuredGenres: 'jazz,reggae,musik-pesta' },
  { code: 'ES', name: 'Spanyol', languageLabel: 'Español', traditionalStyle: 'Gitar Flamenco & Perkusi Kajon', modernScene: 'Latin Pop & Reggaeton Fusion', featuredGenres: 'pop-internasional,musik-santai,dj-remix' },
];

const SEED_ARTISTS = [
  { name: 'Orkes Nusantara GENVAR', artistType: 'orchestra', countryCode: 'ID', genreSlug: 'dangdut-koplo', bio: 'Ansambel studio resmi PT GENVAR WORLD yang memadukan kendang koplo, suling bambu, dan brass modern.', avatarUrl: HERO_IMG, followerCount: 18400 },
  { name: 'DJ Genvar Bass', artistType: 'dj', countryCode: 'ID', genreSlug: 'dj-jedag-jedug', bio: 'Produser & DJ utama panggung GENVAR Music World dengan spesialisasi Jedag-Jedug & EDM Festival.', avatarUrl: DJ_IMG, followerCount: 24500 },
  { name: 'Sunda Harmoni Studio', artistType: 'band', countryCode: 'ID', genreSlug: 'musik-sunda', bio: 'Kolektif musisi Bandung yang menghadirkan kecapi suling dan pop Sunda berlisensi resmi.', avatarUrl: INST_IMG, followerCount: 9200 },
  { name: 'Rasa Jawa Collective', artistType: 'band', countryCode: 'ID', genreSlug: 'musik-jawa', bio: 'Karya campursari, gamelan ambient, dan koplo halus dari Solo dan Yogyakarta.', avatarUrl: HERO_IMG, followerCount: 11300 },
  { name: 'Dewata Rindik Ensemble', artistType: 'orchestra', countryCode: 'ID', genreSlug: 'musik-bali', bio: 'Musisi Bali yang memadukan rindik bambu dengan gitar akustik hangat.', avatarUrl: INST_IMG, followerCount: 7800 },
  { name: 'Toba Gondang Project', artistType: 'band', countryCode: 'ID', genreSlug: 'musik-batak', bio: 'Harmoni vokal dan tabuhan gondang khas Sumatera Utara.', avatarUrl: KARAOKE_IMG, followerCount: 6400 },
  { name: 'Ranah Minang Acoustic', artistType: 'singer', countryCode: 'ID', genreSlug: 'musik-minang', bio: 'Melodi saluang bambu dan balada Minangkabau modern.', avatarUrl: HERO_IMG, followerCount: 5900 },
  { name: 'Cenderawasih Tifa Beat', artistType: 'band', countryCode: 'ID', genreSlug: 'musik-papua', bio: 'Irama penuh semangat tifa Papua dengan sentuhan pop tropis.', avatarUrl: HERO_IMG, followerCount: 8300 },
  { name: 'Nara Midnight Jazz', artistType: 'band', countryCode: 'US', genreSlug: 'jazz', bio: 'Kuartet jazz studio GJTV: electric piano Rhodes, upright bass, dan saxophone.', avatarUrl: INST_IMG, followerCount: 12100 },
  { name: 'Kuroshio City Synth', artistType: 'creator', countryCode: 'JP', genreSlug: 'pop-internasional', bio: 'Nuansa City Pop Tokyo dan instrumen analog synthesizer 80an.', avatarUrl: DJ_IMG, followerCount: 14700 },
  { name: 'Al-Noor Serenity', artistType: 'orchestra', countryCode: 'SA', genreSlug: 'musik-religi', bio: 'Lantunan oud akustik dan melodi religi penuh ketenangan.', avatarUrl: HERO_IMG, followerCount: 10900 },
  { name: 'Solana Acoustic', artistType: 'singer', countryCode: 'ES', genreSlug: 'musik-santai', bio: 'Gitar nilon Spanyol dan ketukan santai untuk relaksasi malam.', avatarUrl: KARAOKE_IMG, followerCount: 8700 },
];

const SEED_ALBUMS = [
  { title: 'Satu Dunia, Sejuta Irama', artistName: 'Orkes Nusantara GENVAR', countryCode: 'ID', genreSlug: 'pop-indonesia', releaseYear: '2026', coverUrl: HERO_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
  { title: 'Panggung Jedag-Jedug 2026', artistName: 'DJ Genvar Bass', countryCode: 'ID', genreSlug: 'dj-jedag-jedug', releaseYear: '2026', coverUrl: DJ_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
  { title: 'Warisan Nusantara Harmoni', artistName: 'Sunda Harmoni Studio', countryCode: 'ID', genreSlug: 'musik-sunda', releaseYear: '2026', coverUrl: INST_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
  { title: 'Jakarta Midnight Sessions', artistName: 'Nara Midnight Jazz', countryCode: 'US', genreSlug: 'jazz', releaseYear: '2026', coverUrl: KARAOKE_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
  { title: 'Ketenangan Hati & Malam', artistName: 'Al-Noor Serenity', countryCode: 'SA', genreSlug: 'musik-religi', releaseYear: '2026', coverUrl: HERO_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
  { title: 'Tokyo Neon Horizon', artistName: 'Kuroshio City Synth', countryCode: 'JP', genreSlug: 'edm', releaseYear: '2026', coverUrl: DJ_IMG, licenseType: 'Lisensi Resmi Studio PT GENVAR WORLD' },
];

function makeLyrics(lines: Array<[number, string]>): MusicLyricLine[] {
  return lines.map(([timeSec, line]) => ({ timeSec, line }));
}

const SEED_TRACKS = [
  {
    slug: 'gendang-nusantara-koplo',
    title: 'Gendang Nusantara (Koplo Arena)',
    artistName: 'Orkes Nusantara GENVAR',
    albumTitle: 'Satu Dunia, Sejuta Irama',
    categorySlug: 'dangdut-koplo',
    countryCode: 'ID',
    regionLabel: 'Jawa Timur & Nasional',
    bpm: 138,
    musicalKey: 'D Minor',
    durationSec: 120,
    coverUrl: HERO_IMG,
    synthPreset: 'dangdut_koplo',
    isFeaturedToday: true,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 1420,
    likesCount: 380,
    lyricsJson: makeLyrics([
      [0, '♪ Intro Kendang Koplo & Suling Nusantara ♪'],
      [6, 'Dari Sabang melangkah hingga Tanah Papua'],
      [13, 'Satukan suara dalam irama gembira'],
      [20, 'Dentuman gendang membangkitkan semangat jiwa'],
      [27, 'Bernyanyi bersama di panggung GENVAR dunia'],
      [35, 'Reff: Ayo goyang bersama irama Nusantara'],
      [43, 'Satu dunia sejuta musik menyatukan kita'],
      [51, 'Jangan ragu lepaskan penat hari ini'],
      [59, 'Musik hidup selamanya di dalam hati'],
    ]),
  },
  {
    slug: 'jedag-jedug-galaksi-2026',
    title: 'Jedag-Jedug Galaksi (Club Drop)',
    artistName: 'DJ Genvar Bass',
    albumTitle: 'Panggung Jedag-Jedug 2026',
    categorySlug: 'dj-jedag-jedug',
    countryCode: 'ID',
    regionLabel: 'Jakarta Club Mix',
    bpm: 142,
    musicalKey: 'F# Minor',
    durationSec: 115,
    coverUrl: DJ_IMG,
    synthPreset: 'jedag_jedug',
    isFeaturedToday: true,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 2150,
    likesCount: 640,
    lyricsJson: makeLyrics([
      [0, '♪ Synth Rise & Countdown 3... 2... 1... ♪'],
      [8, 'Lampu disko menyala menembus malam'],
      [16, 'Bass bergetar seirama detak jantung'],
      [24, 'Angkat tanganmu sambut dentuman baru'],
      [32, 'GENVAR DJ Studio menyalakan pesta biru'],
      [40, '♪ Heavy Sub-Bass Drop Instrumental ♪'],
    ]),
  },
  {
    slug: 'dj-slow-senja-jakarta',
    title: 'Senja di Jakarta (DJ Slow Remix)',
    artistName: 'DJ Genvar Bass',
    albumTitle: 'Panggung Jedag-Jedug 2026',
    categorySlug: 'dj-slow',
    countryCode: 'ID',
    regionLabel: 'DKI Jakarta',
    bpm: 98,
    musicalKey: 'A Minor',
    durationSec: 110,
    coverUrl: DJ_IMG,
    synthPreset: 'dj_slow',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 980,
    likesCount: 245,
    lyricsJson: makeLyrics([
      [0, '♪ Slow Deep Sub & Warm Pad ♪'],
      [8, 'Lampu kota perlahan mulai menyapa'],
      [16, 'Langkah tenang menembus gerimis senja'],
      [24, 'Alunan pelan membawa damai di dada'],
      [34, 'Nikmati malam bersama nada cinta'],
    ]),
  },
  {
    slug: 'parahyangan-kecapi-suling',
    title: 'Cahaya Parahyangan (Sunda Harmoni)',
    artistName: 'Sunda Harmoni Studio',
    albumTitle: 'Warisan Nusantara Harmoni',
    categorySlug: 'musik-sunda',
    countryCode: 'ID',
    regionLabel: 'Jawa Barat · Tanah Sunda',
    bpm: 88,
    musicalKey: 'C Pelog',
    durationSec: 125,
    coverUrl: INST_IMG,
    synthPreset: 'sunda_kecapi',
    isFeaturedToday: true,
    isEditorPick: true,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 870,
    likesCount: 310,
    lyricsJson: makeLyrics([
      [0, '♪ Petikan Kecapi & Suling Bambu Parahyangan ♪'],
      [8, 'Angin gunung lembut menyapa pagi'],
      [16, 'Suling merdu mengalun di tanah Pasundan'],
      [24, 'Air jernih mengalir menyuburkan bumi'],
      [32, 'Harmoni Sunda lestari sepanjang zaman'],
    ]),
  },
  {
    slug: 'langgam-solo-gamelan',
    title: 'Kidung Malam Surakarta (Jawa Modern)',
    artistName: 'Rasa Jawa Collective',
    albumTitle: 'Warisan Nusantara Harmoni',
    categorySlug: 'musik-jawa',
    countryCode: 'ID',
    regionLabel: 'Jawa Tengah & DIY',
    bpm: 92,
    musicalKey: 'G Slendro',
    durationSec: 130,
    coverUrl: HERO_IMG,
    synthPreset: 'jawa_gamelan',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 790,
    likesCount: 260,
    lyricsJson: makeLyrics([
      [0, '♪ Tabuhan Saron, Bonang & Gong Agung ♪'],
      [8, 'Rembulan bersinar tenang di atas keraton'],
      [16, 'Gamelan berbisik menyentuh relung kalbu'],
      [25, 'Warisan luhur budaya Tanah Jawa'],
      [34, 'Menjadi cahaya damai bagi dunia'],
    ]),
  },
  {
    slug: 'rindik-dewata-senja',
    title: 'Rindik Ombak Uluwatu (Bali Fusion)',
    artistName: 'Dewata Rindik Ensemble',
    albumTitle: 'Warisan Nusantara Harmoni',
    categorySlug: 'musik-bali',
    countryCode: 'ID',
    regionLabel: 'Pulau Bali',
    bpm: 108,
    musicalKey: 'D Pentatonic',
    durationSec: 112,
    coverUrl: INST_IMG,
    synthPreset: 'bali_rindik',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 650,
    likesCount: 195,
    lyricsJson: makeLyrics([
      [0, '♪ Bambu Rindik Bali & Ombak Samudra ♪'],
      [10, 'Cahaya jingga menyentuh tebing Uluwatu'],
      [20, 'Irama bambu menari riang penuh restu'],
    ]),
  },
  {
    slug: 'gondang-danau-toba',
    title: 'Semangat Danau Toba (Gondang Batak)',
    artistName: 'Toba Gondang Project',
    albumTitle: 'Warisan Nusantara Harmoni',
    categorySlug: 'musik-batak',
    countryCode: 'ID',
    regionLabel: 'Sumatera Utara',
    bpm: 124,
    musicalKey: 'C Major',
    durationSec: 105,
    coverUrl: KARAOKE_IMG,
    synthPreset: 'batak_gondang',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 540,
    likesCount: 180,
    lyricsJson: makeLyrics([
      [0, '♪ Tabuhan Gondang & Hasapi Toba ♪'],
      [8, 'Horas Tano Batak di tepian Danau Toba'],
      [16, 'Suara emas menyatu dalam persaudaraan'],
      [24, 'Menari Tor-Tor penuh sukacita dan hormat'],
    ]),
  },
  {
    slug: 'saluang-ranah-minang',
    title: 'Dendang Saluang Bukittinggi (Minang)',
    artistName: 'Ranah Minang Acoustic',
    albumTitle: 'Warisan Nusantara Harmoni',
    categorySlug: 'musik-minang',
    countryCode: 'ID',
    regionLabel: 'Sumatera Barat',
    bpm: 96,
    musicalKey: 'E Minor',
    durationSec: 118,
    coverUrl: HERO_IMG,
    synthPreset: 'minang_saluang',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 495,
    likesCount: 150,
    lyricsJson: makeLyrics([
      [0, '♪ Tiupan Saluang & Talempong Minangkabau ♪'],
      [9, 'Di balik ngarai indah angin berhembus'],
      [18, 'Rindu kampung halaman tak pernah putus'],
    ]),
  },
  {
    slug: 'papua-tifa-bersinar',
    title: 'Mentari Timur Papua (Tifa Fiesta)',
    artistName: 'Cenderawasih Tifa Beat',
    albumTitle: 'Satu Dunia, Sejuta Irama',
    categorySlug: 'musik-papua',
    countryCode: 'ID',
    regionLabel: 'Papua & Maluku',
    bpm: 128,
    musicalKey: 'G Major',
    durationSec: 108,
    coverUrl: HERO_IMG,
    synthPreset: 'papua_tifa',
    isFeaturedToday: true,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 890,
    likesCount: 305,
    lyricsJson: makeLyrics([
      [0, '♪ Tifa Papua & Gitar Tropis Timur ♪'],
      [7, 'Mentari terbit pertama di ufuk Timur'],
      [14, 'Burung Cenderawasih menari penuh syukur'],
      [21, 'Mari bergandeng tangan rayakan persatuan'],
    ]),
  },
  {
    slug: 'bintang-malam-pop-indonesia',
    title: 'Bintang di Atas Panggung (Pop Indonesia)',
    artistName: 'Orkes Nusantara GENVAR',
    albumTitle: 'Satu Dunia, Sejuta Irama',
    categorySlug: 'pop-indonesia',
    countryCode: 'ID',
    regionLabel: 'Nasional',
    bpm: 114,
    musicalKey: 'C Major',
    durationSec: 120,
    coverUrl: KARAOKE_IMG,
    synthPreset: 'pop_groove',
    isFeaturedToday: true,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 1680,
    likesCount: 510,
    lyricsJson: makeLyrics([
      [0, '♪ Piano Pop & Clean Electric Guitar ♪'],
      [6, 'Kita melangkah di bawah langit penuh bintang'],
      [13, 'Setiap mimpi punya nada yang kan dikenang'],
      [21, 'Bernyanyilah keras jangan takut bermimpi'],
      [29, 'Reff: Satu dunia sejuta musik bersinar hari ini'],
      [37, 'Bersama GENVAR panggung hiburan tak kan berhenti'],
    ]),
  },
  {
    slug: 'tokyo-city-neon-pop',
    title: 'Tokyo Horizon 86 (Pop Internasional)',
    artistName: 'Kuroshio City Synth',
    albumTitle: 'Tokyo Neon Horizon',
    categorySlug: 'pop-internasional',
    countryCode: 'JP',
    regionLabel: 'Tokyo, Jepang',
    bpm: 120,
    musicalKey: 'F Major',
    durationSec: 115,
    coverUrl: DJ_IMG,
    synthPreset: 'edm_festival',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 1120,
    likesCount: 340,
    lyricsJson: makeLyrics([
      [0, '♪ City Pop Analog Brass & Funk Bass ♪'],
      [8, 'Neon lights reflecting across the midnight bay'],
      [16, 'Dancing through the rhythm until the break of day'],
      [24, 'One world of music shining bright tonight'],
    ]),
  },
  {
    slug: 'thunder-stage-rock',
    title: 'Api Semangat Nusantara (Arena Rock)',
    artistName: 'Orkes Nusantara GENVAR',
    albumTitle: 'Satu Dunia, Sejuta Irama',
    categorySlug: 'rock',
    countryCode: 'GB',
    regionLabel: 'Arena Stage',
    bpm: 132,
    musicalKey: 'E Minor',
    durationSec: 110,
    coverUrl: INST_IMG,
    synthPreset: 'rock_drive',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 740,
    likesCount: 220,
    lyricsJson: makeLyrics([
      [0, '♪ Power Chord Guitar & Heavy Stadium Drums ♪'],
      [8, 'Nyalakan api semangat di dadamu sekarang'],
      [16, 'Taklukkan rintangan jadilah sang pemenang'],
    ]),
  },
  {
    slug: 'midnight-rhodes-jazz',
    title: 'Blue Velvet Lounge (Smooth Jazz)',
    artistName: 'Nara Midnight Jazz',
    albumTitle: 'Jakarta Midnight Sessions',
    categorySlug: 'jazz',
    countryCode: 'US',
    regionLabel: 'New York & Jakarta',
    bpm: 94,
    musicalKey: 'Bb Major7',
    durationSec: 128,
    coverUrl: INST_IMG,
    synthPreset: 'jazz_rhodes',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 830,
    likesCount: 290,
    lyricsJson: makeLyrics([
      [0, '♪ Warm Rhodes Piano, Walking Bass & Brush Snare ♪'],
      [10, 'Smooth saxophone drifting across the lounge'],
      [20, 'Take a breath and let the golden chords unfold'],
    ]),
  },
  {
    slug: 'pantai-tropis-reggae',
    title: 'Mentari Pantai Tropis (Reggae)',
    artistName: 'Orkes Nusantara GENVAR',
    albumTitle: 'Satu Dunia, Sejuta Irama',
    categorySlug: 'reggae',
    countryCode: 'BR',
    regionLabel: 'Kepulauan Tropis',
    bpm: 86,
    musicalKey: 'A Major',
    durationSec: 108,
    coverUrl: HERO_IMG,
    synthPreset: 'reggae_skank',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 620,
    likesCount: 190,
    lyricsJson: makeLyrics([
      [0, '♪ Off-Beat Skank Guitar & Deep Island Bass ♪'],
      [8, 'Angin laut berhembus damai di tepi pantai'],
      [16, 'Senyum persahabatan menyapa tanpa henti'],
    ]),
  },
  {
    slug: 'metro-flow-hiphop',
    title: 'Metro Skyline Flow (Hip-Hop / R&B)',
    artistName: 'DJ Genvar Bass',
    albumTitle: 'Jakarta Midnight Sessions',
    categorySlug: 'hip-hop',
    countryCode: 'US',
    regionLabel: 'Urban Global',
    bpm: 95,
    musicalKey: 'C Minor',
    durationSec: 100,
    coverUrl: DJ_IMG,
    synthPreset: 'hiphop_trap',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: true,
    isKaraokeReady: true,
    playsCount: 910,
    likesCount: 275,
    lyricsJson: makeLyrics([
      [0, '♪ 808 Sub Kick & Crisp Hi-Hat Rolls ♪'],
      [8, 'Bangkit dari nol bangun kerajaan karya'],
      [16, 'Suara kreator muda bergema ke seluruh dunia'],
    ]),
  },
  {
    slug: 'symphony-horizon-klasik',
    title: 'Simfoni Cakrawala (Musik Klasik)',
    artistName: 'Nara Midnight Jazz',
    albumTitle: 'Jakarta Midnight Sessions',
    categorySlug: 'musik-klasik',
    countryCode: 'GB',
    regionLabel: 'Orkestra Konser',
    bpm: 76,
    musicalKey: 'C Major',
    durationSec: 135,
    coverUrl: INST_IMG,
    synthPreset: 'classical_strings',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: false,
    isKaraokeReady: false,
    playsCount: 530,
    likesCount: 215,
    lyricsJson: makeLyrics([
      [0, '♪ String Ensemble & Grand Concert Piano ♪'],
      [15, 'Gerakan Pertama: Fajar Keemasan'],
      [35, 'Gerakan Kedua: Harmoni Nusantara Abadi'],
    ]),
  },
  {
    slug: 'doa-damai-religi',
    title: 'Cahaya Syukur (Musik Religi)',
    artistName: 'Al-Noor Serenity',
    albumTitle: 'Ketenangan Hati & Malam',
    categorySlug: 'musik-religi',
    countryCode: 'SA',
    regionLabel: 'Religi Internasional',
    bpm: 82,
    musicalKey: 'D Hijaz',
    durationSec: 120,
    coverUrl: HERO_IMG,
    synthPreset: 'sunda_kecapi',
    isFeaturedToday: false,
    isEditorPick: true,
    isTrending: false,
    isKaraokeReady: true,
    playsCount: 1050,
    likesCount: 410,
    lyricsJson: makeLyrics([
      [0, '♪ Oud Akustik & Rebana Damai ♪'],
      [9, 'Dalam hening malam hati bersujud syukur'],
      [18, 'Memohon berkah dan kedamaian semesta'],
    ]),
  },
  {
    slug: 'hujan-malam-tidur-nyenyak',
    title: 'Embunan Bintang (Pengantar Tidur 432Hz)',
    artistName: 'Solana Acoustic',
    albumTitle: 'Ketenangan Hati & Malam',
    categorySlug: 'musik-pengantar-tidur',
    countryCode: 'ES',
    regionLabel: 'Relaksasi Malam',
    bpm: 64,
    musicalKey: 'F Major',
    durationSec: 180,
    coverUrl: KARAOKE_IMG,
    synthPreset: 'sleep_ambient',
    isFeaturedToday: false,
    isEditorPick: false,
    isTrending: false,
    isKaraokeReady: false,
    playsCount: 1340,
    likesCount: 490,
    lyricsJson: makeLyrics([
      [0, '♪ Gelombang Sine Hangat & Lonceng Angin Lembut ♪'],
      [20, 'Tarik napas dalam, lepaskan semua lelah'],
      [40, 'Biarkan nada lembut menuntun istirahat malam'],
    ]),
  },
];

const SEED_INSTRUMENTS = [
  { slug: 'piano', name: 'Piano', family: 'keyboard', originLabel: 'Internasional', description: 'Grand Piano 2 oktaf responsif dengan nada polifonik jernih dan tombol sustain.', sortOrder: 1 },
  { slug: 'keyboard', name: 'Keyboard', family: 'keyboard', originLabel: 'Modern Studio', description: 'Electric Keyboard serbaguna dengan warna suara bright stage.', sortOrder: 2 },
  { slug: 'gitar', name: 'Gitar', family: 'string', originLabel: 'Akustik & Elektrik', description: '6 senar interaktif (E A D G B E) + tombol chord instan.', sortOrder: 3 },
  { slug: 'gitar-bass', name: 'Gitar Bass', family: 'string', originLabel: 'Modern Groove', description: '4 senar bass dalam (E1–G2) untuk groove dangdut, jazz, dan funk.', sortOrder: 4 },
  { slug: 'drum', name: 'Drum', family: 'percussion', originLabel: 'Studio Kit', description: 'Drum Kit lengkap: Kick, Snare, Hi-Hat, Tom 1, Tom 2, Crash, Ride.', sortOrder: 5 },
  { slug: 'kendang', name: 'Kendang', family: 'percussion', originLabel: 'Nusantara', description: 'Kendang Dangdut & Sunda: Tak, Dung, Plak, Ketipung & Kempul.', sortOrder: 6 },
  { slug: 'seruling', name: 'Seruling', family: 'wind', originLabel: 'Nusantara', description: 'Seruling bambu bernapas lembut dengan vibrato alami.', sortOrder: 7 },
  { slug: 'biola', name: 'Biola', family: 'string', originLabel: 'Klasik & Orkestra', description: 'Gesekan senar ekspresif untuk melodi klasik dan balada.', sortOrder: 8 },
  { slug: 'saxophone', name: 'Saxophone', family: 'wind', originLabel: 'Jazz & Pop', description: 'Reed brass hangat berkarakter jazzy dan ekspresif.', sortOrder: 9 },
  { slug: 'angklung', name: 'Angklung', family: 'traditional', originLabel: 'Jawa Barat · Indonesia', description: 'Instrumen bambu goyang warisan UNESCO dengan harmonik oktaf ganda.', sortOrder: 10 },
  { slug: 'gamelan', name: 'Gamelan', family: 'traditional', originLabel: 'Jawa & Bali · Indonesia', description: 'Bilahan logam pelog/slendro (Saron, Bonang, Gender) autentik.', sortOrder: 11 },
  { slug: 'gong', name: 'Gong', family: 'traditional', originLabel: 'Nusantara & Asia', description: 'Gong Agung dalam beresonansi panjang untuk penutup gatra & pesta.', sortOrder: 12 },
  { slug: 'ukulele', name: 'Ukulele', family: 'string', originLabel: 'Kepulauan Pasifik & Keroncong', description: '4 senar G C E A ceria untuk iringan akustik santai.', sortOrder: 13 },
  { slug: 'organ', name: 'Organ', family: 'keyboard', originLabel: 'Klasik & Gospel', description: 'Tonewheel & Pipe Organ dengan harmonik drawbar kaya.', sortOrder: 14 },
  { slug: 'synthesizer', name: 'Synthesizer', family: 'electronic', originLabel: 'EDM & Studio', description: 'Synth polifonik filter-sweep bertenaga untuk EDM & remix.', sortOrder: 15 },
  { slug: 'alat-musik-tradisional-negara', name: 'Alat Musik Tradisional Negara', family: 'traditional', originLabel: 'Kolintang, Sasando, Koto, Oud, Sitar', description: 'Koleksi suara khas lintas negara: Sasando NTT, Koto Jepang, Oud Arab, dan Sitar India.', sortOrder: 16 },
];

let musicBootstrapped = false;

export async function ensureMusicBootstrap(): Promise<void> {
  if (musicBootstrapped) return;
  try {
    const existingSettings = await db.select().from(musicSiteSettings).limit(1);
    if (existingSettings.length === 0) {
      await db.insert(musicSiteSettings).values({
        brandName: 'GENVAR MUSIC WORLD',
        slogan: 'Satu Dunia, Sejuta Musik, Satu Panggung Hiburan.',
        parentCompany: 'PT GENVAR WORLD',
        primaryColor: '#D97706',
        accentColor: '#0284C7',
        heroBannerUrl: HERO_IMG,
        logoUrl: '',
        defaultAudioQuality: 'high',
        customIconsJson: {},
      });
    }

    const existingCats = await db.select().from(musicCategories).limit(1);
    if (existingCats.length === 0) {
      for (const cat of SEED_CATEGORIES) {
        await db.insert(musicCategories).values(cat).onConflictDoNothing();
      }
    }

    const existingCountries = await db.select().from(musicCountries).limit(1);
    if (existingCountries.length === 0) {
      for (const c of SEED_COUNTRIES) {
        await db.insert(musicCountries).values(c).onConflictDoNothing();
      }
    }

    const existingArtists = await db.select().from(musicArtists).limit(1);
    if (existingArtists.length === 0) {
      for (const a of SEED_ARTISTS) {
        await db.insert(musicArtists).values(a);
      }
    }

    const existingAlbums = await db.select().from(musicAlbums).limit(1);
    if (existingAlbums.length === 0) {
      const artistsRows = await db.select().from(musicArtists);
      for (const alb of SEED_ALBUMS) {
        const matched = artistsRows.find((a) => a.name === alb.artistName);
        await db.insert(musicAlbums).values({
          ...alb,
          artistId: matched ? matched.id : null,
        });
      }
    }

    const existingTracks = await db.select().from(musicTracks).limit(1);
    if (existingTracks.length === 0) {
      for (const t of SEED_TRACKS) {
        await db
          .insert(musicTracks)
          .values({
            ...t,
            audioUrl: '',
            licenseStatus: 'official_studio',
            licenseOwner: 'PT GENVAR WORLD Studio (Lisensi Resmi Internal)',
            allowOffline: true,
          })
          .onConflictDoNothing();
      }
    }

    const existingPlaylists = await db.select().from(musicPlaylists).limit(1);
    if (existingPlaylists.length === 0) {
      const trackRows = await db.select().from(musicTracks).orderBy(asc(musicTracks.id));
      const ids = trackRows.map((t) => t.id);
      const djIds = trackRows
        .filter((t) => ['dj-jedag-jedug', 'dj-slow', 'pop-internasional', 'hip-hop'].includes(t.categorySlug))
        .map((t) => t.id);
      const regionIds = trackRows
        .filter((t) => t.categorySlug.startsWith('musik-'))
        .map((t) => t.id);
      const chillIds = trackRows
        .filter((t) => ['musik-pengantar-tidur', 'musik-religi', 'jazz', 'musik-klasik'].includes(t.categorySlug))
        .map((t) => t.id);

      await db.insert(musicPlaylists).values([
        {
          title: 'Hits Pilihan GENVAR Hari Ini',
          description: 'Kurasi utama lagu terbaik lintas genre dan panggung karaoke.',
          ownerName: 'Kurator PT GENVAR WORLD',
          countryCode: 'ID',
          isPublic: true,
          isOfficial: true,
          trackIdsJson: ids.slice(0, 6),
          coverUrl: HERO_IMG,
        },
        {
          title: 'Nusantara Vibes: Sunda, Jawa, Bali & Papua',
          description: 'Harmoni musik daerah Indonesia dari Barat hingga Timur.',
          ownerName: 'Kurator Budaya GENVAR',
          countryCode: 'ID',
          isPublic: true,
          isOfficial: true,
          trackIdsJson: regionIds,
          coverUrl: INST_IMG,
        },
        {
          title: 'DJ Party & Jedag-Jedug Arena',
          description: 'Mix tempo cepat siap disco light dan beat matching.',
          ownerName: 'DJ Genvar Bass',
          countryCode: 'ID',
          isPublic: true,
          isOfficial: true,
          trackIdsJson: djIds,
          coverUrl: DJ_IMG,
        },
        {
          title: 'Santai Malam & Pengantar Tidur',
          description: 'Jazz lembut, religi, klasik, dan ambient relaksasi.',
          ownerName: 'Kurator GENVAR Lounge',
          countryCode: 'ID',
          isPublic: true,
          isOfficial: true,
          trackIdsJson: chillIds,
          coverUrl: KARAOKE_IMG,
        },
      ]);
    }

    const existingInstruments = await db.select().from(musicInstruments).limit(1);
    if (existingInstruments.length === 0) {
      for (const inst of SEED_INSTRUMENTS) {
        await db.insert(musicInstruments).values(inst).onConflictDoNothing();
      }
    }

    musicBootstrapped = true;
  } catch (err) {
    console.error('GENVAR MUSIC bootstrap warning:', err);
  }
}

export function validateSafeMediaUrl(rawUrl: string): { ok: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, normalized: '' };
  if (trimmed.startsWith('/src/assets/images/')) return { ok: true, normalized: trimmed };
  if (/^data:(audio|video|image)\/[a-zA-Z0-9.+-]+;base64,/.test(trimmed)) {
    return { ok: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { ok: false, normalized: '', error: 'Hanya protokol http/https atau asset resmi yang diizinkan.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '169.254.169.254'
    ) {
      return { ok: false, normalized: '', error: 'Alamat host internal/privat tidak diperbolehkan.' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '', error: 'Format URL media tidak valid.' };
  }
}

export function slugifyMusicText(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'item'
  );
}
