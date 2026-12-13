import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { db, pool } from '../db/index.ts';
import {
  megaModuleConfigs,
  sportsChannels,
  sportsClubs,
  sportsCompetitions,
  sportsMatches,
  sportsNetworkSettings,
  sportsNews,
  sportsVideos,
} from '../db/schema.ts';

let sportsBootstrapPromise: Promise<void> | null = null;

export const SPORTS_HERO_BANNER =
  '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg';

export const SPORTS_ALLOWED_QUALITIES = ['HD', 'Full HD', '4K', '8K'] as const;

export const SPORTS_CURATED_SOURCE_LABEL =
  'Jadwal & Klasemen Resmi Terkurasi (Database GJTV Sports)';

export function isValidSportsMediaUrl(raw: unknown): boolean {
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

export function sanitizeSportsQualityList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ['HD', 'Full HD'];
  const valid = raw
    .map((v) => String(v).trim())
    .filter((v): v is (typeof SPORTS_ALLOWED_QUALITIES)[number] =>
      (SPORTS_ALLOWED_QUALITIES as readonly string[]).includes(v)
    );
  return valid.length ? Array.from(new Set(valid)) : ['HD', 'Full HD'];
}

export function slugifySportsText(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `item-${Date.now()}`
  );
}

const DEFAULT_CHANNELS = [
  {
    slug: 'gjtv-football',
    name: 'GJTV Football HD',
    sportCategory: 'Football',
    channelNumber: 'CH 01',
    description:
      'Kanal utama sepak bola nasional & dunia: Liga Indonesia, Liga Inggris, La Liga, Serie A, Bundesliga, UCL, dan Piala Dunia.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Menunggu penyambungan URL siaran resmi berlisensi dari Admin Control Center.',
    qualityOptionsJson: ['HD', 'Full HD', '4K', '8K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Football Center Live Studio & Tactical Preview',
    nextProgram: 'Super Big Match Liga Indonesia — Analisis Pra-Pertandingan',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 1,
  },
  {
    slug: 'gjtv-basketball',
    name: 'GJTV Basketball Arena',
    sportCategory: 'Basketball',
    channelNumber: 'CH 02',
    description:
      'Liputan bola basket profesional IBL, kompetisi Asia, EuroLeague, serta analisis taktik NBA.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Siaran langsung aktif setelah URL stream berlisensi resmi dihubungkan admin.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Basketball Tactics & Playbook Weekly',
    nextProgram: 'IBL Championship Highlight Reel',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 2,
  },
  {
    slug: 'gjtv-badminton',
    name: 'GJTV Badminton Court',
    sportCategory: 'Badminton',
    channelNumber: 'CH 03',
    description:
      'Pusat bulu tangkis Indonesia & BWF World Tour, Piala Thomas, Uber, Sudirman, dan pembinaan pelatnas.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Hubungkan feed BWF/siaran resmi pemegang hak siar untuk aktivasi siaran langsung.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Indonesia Badminton Heritage & Teknik Smash',
    nextProgram: 'BWF Super 1000 Court Preview',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 3,
  },
  {
    slug: 'gjtv-volleyball',
    name: 'GJTV Volleyball Pro',
    sportCategory: 'Volleyball',
    channelNumber: 'CH 04',
    description:
      'Siaran bola voli Proliga Indonesia, VNL internasional, serta voli pantai Asia Pasifik.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Siaran langsung memerlukan tautan stream resmi terverifikasi admin.',
    qualityOptionsJson: ['HD', 'Full HD'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Proliga & Voli Dunia — Spotlight Pemain',
    nextProgram: 'Analisis Formasi & Blok Pertahanan Modern',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 4,
  },
  {
    slug: 'gjtv-tennis',
    name: 'GJTV Tennis Grand Slam',
    sportCategory: 'Tennis',
    channelNumber: 'CH 05',
    description:
      'Liputan turnamen tenis ATP, WTA, Grand Slam, statistik servis, dan profil petenis dunia.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Terbuka untuk URL feed resmi pemegang hak siar turnamen tenis.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Grand Slam Tactical Court Review',
    nextProgram: 'ATP/WTA Weekly Ranking Breakdown',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 5,
  },
  {
    slug: 'gjtv-motorsport',
    name: 'GJTV Motorsport GP',
    sportCategory: 'Motorsport',
    channelNumber: 'CH 06',
    description:
      'Sirkuit Mandalika, MotoGP, Formula 1, WorldSBK, telemetri balapan, dan kabar tim pabrikan.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Gunakan URL stream resmi penyelenggara atau mitra penyiaran berlisensi.',
    qualityOptionsJson: ['HD', 'Full HD', '4K', '8K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Mandalika & Paddock Engineering Briefing',
    nextProgram: 'Race Strategy & Tire Degradation Report',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 6,
  },
  {
    slug: 'gjtv-boxing',
    name: 'GJTV Combat & Boxing',
    sportCategory: 'Boxing',
    channelNumber: 'CH 07',
    description:
      'Tinju dunia, kejuaraan bela diri profesional, profil petinju Indonesia, dan dokumenter pelatihan.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Siaran tarung resmi membutuhkan tautan hak siar berlisensi dari admin.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Championship Weigh-In & Ring Breakdown',
    nextProgram: 'Legenda Tinju Dunia — Dokumenter Khusus',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 7,
  },
  {
    slug: 'gjtv-esports',
    name: 'GJTV Esports Arena',
    sportCategory: 'Esports',
    channelNumber: 'CH 08',
    description:
      'Turnamen esports internasional, liga Mobile & PC, analisis draft tim, dan panggung arena global.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Admin dapat menyematkan URL YouTube Official Esports Broadcast atau HLS berlisensi.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Global Esports Meta & Draft Room',
    nextProgram: 'Southeast Asia Champions Spotlight',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 8,
  },
  {
    slug: 'gjtv-athletics',
    name: 'GJTV Athletics World',
    sportCategory: 'Athletics',
    channelNumber: 'CH 09',
    description:
      'Cabang atletik Olimpiade, maraton internasional, renang, senam, dan pemecahan rekor dunia.',
    streamUrl: '',
    streamType: 'unconnected',
    licenseNote:
      'Siaran langsung aktif apabila kanal dihubungkan ke feed resmi.',
    qualityOptionsJson: ['HD', 'Full HD', '4K'],
    isLive: false,
    isEnabled: true,
    currentProgram: 'Track & Field Sports Science Lab',
    nextProgram: 'Road to Global Games — Profil Atlet Nusantara',
    thumbnailUrl: SPORTS_HERO_BANNER,
    sortOrder: 9,
  },
];

const DEFAULT_COMPETITIONS = [
  {
    slug: 'liga-indonesia',
    name: 'Liga Indonesia',
    region: 'Indonesia',
    season: '2026/2027',
    focusType: 'league',
    summary:
      'Kompetisi kasta tertinggi sepak bola profesional Indonesia dengan liputan khusus duel klasik, statistik tim, dan pembinaan talenta Nusantara.',
    standingsJson: [
      { pos: 1, team: 'Persib Bandung', p: 24, w: 16, d: 5, l: 3, gd: '+24', pts: 53 },
      { pos: 2, team: 'Persija Jakarta', p: 24, w: 15, d: 5, l: 4, gd: '+19', pts: 50 },
      { pos: 3, team: 'Borneo FC', p: 24, w: 14, d: 6, l: 4, gd: '+16', pts: 48 },
      { pos: 4, team: 'Persebaya Surabaya', p: 24, w: 13, d: 6, l: 5, gd: '+11', pts: 45 },
      { pos: 5, team: 'Bali United', p: 24, w: 12, d: 5, l: 7, gd: '+8', pts: 41 },
      { pos: 6, team: 'PSM Makassar', p: 24, w: 11, d: 7, l: 6, gd: '+6', pts: 40 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 1,
  },
  {
    slug: 'persib-bandung-hub',
    name: 'Persib Bandung',
    region: 'Bandung, Indonesia',
    season: '2026/2027',
    focusType: 'club',
    summary:
      'Hub resmi informasi Maung Bandung: jadwal laga kandang GBLA, rekor head-to-head klasik, komposisi skuad, dan berita klub.',
    standingsJson: [
      { pos: 1, team: 'Persib Bandung', p: 24, w: 16, d: 5, l: 3, gd: '+24', pts: 53 },
      { pos: 2, team: 'Persija Jakarta', p: 24, w: 15, d: 5, l: 4, gd: '+19', pts: 50 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 2,
  },
  {
    slug: 'persija-jakarta-hub',
    name: 'Persija Jakarta',
    region: 'Jakarta, Indonesia',
    season: '2026/2027',
    focusType: 'club',
    summary:
      'Hub resmi informasi Macan Kemayoran: jadwal pertandingan Jakarta International Stadium / GBK, statistik lini serang, dan susunan pemain.',
    standingsJson: [
      { pos: 2, team: 'Persija Jakarta', p: 24, w: 15, d: 5, l: 4, gd: '+19', pts: 50 },
      { pos: 1, team: 'Persib Bandung', p: 24, w: 16, d: 5, l: 3, gd: '+24', pts: 53 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 3,
  },
  {
    slug: 'liga-inggris',
    name: 'Liga Inggris',
    region: 'Inggris',
    season: '2026/2027',
    focusType: 'league',
    summary:
      'English Premier League — intensitas tinggi dari Anfield, Emirates, Etihad, hingga Old Trafford dengan statistik performa lengkap.',
    standingsJson: [
      { pos: 1, team: 'Liverpool', p: 28, w: 20, d: 5, l: 3, gd: '+36', pts: 65 },
      { pos: 2, team: 'Arsenal', p: 28, w: 18, d: 7, l: 3, gd: '+31', pts: 61 },
      { pos: 3, team: 'Manchester City', p: 28, w: 17, d: 6, l: 5, gd: '+25', pts: 57 },
      { pos: 4, team: 'Chelsea', p: 28, w: 15, d: 7, l: 6, gd: '+18', pts: 52 },
      { pos: 5, team: 'Aston Villa', p: 28, w: 15, d: 5, l: 8, gd: '+11', pts: 50 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 4,
  },
  {
    slug: 'liga-spanyol',
    name: 'Liga Spanyol',
    region: 'Spanyol',
    season: '2026/2027',
    focusType: 'league',
    summary:
      'La Liga EA Sports — penguasaan bola teknis, duel El Clasico Real Madrid vs FC Barcelona, dan persaingan papan atas Iberia.',
    standingsJson: [
      { pos: 1, team: 'Real Madrid', p: 27, w: 19, d: 5, l: 3, gd: '+34', pts: 62 },
      { pos: 2, team: 'FC Barcelona', p: 27, w: 19, d: 3, l: 5, gd: '+37', pts: 60 },
      { pos: 3, team: 'Atletico Madrid', p: 27, w: 16, d: 7, l: 4, gd: '+22', pts: 55 },
      { pos: 4, team: 'Athletic Club', p: 27, w: 14, d: 8, l: 5, gd: '+16', pts: 50 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 5,
  },
  {
    slug: 'liga-italia',
    name: 'Liga Italia',
    region: 'Italia',
    season: '2026/2027',
    focusType: 'league',
    summary:
      'Serie A — disiplin taktik pertahanan Italia, Derby della Madonnina, serta kebangkitan klub bersejarah di San Siro dan Olimpico.',
    standingsJson: [
      { pos: 1, team: 'Inter Milan', p: 28, w: 19, d: 6, l: 3, gd: '+35', pts: 63 },
      { pos: 2, team: 'Napoli', p: 28, w: 18, d: 6, l: 4, gd: '+23', pts: 60 },
      { pos: 3, team: 'AC Milan', p: 28, w: 16, d: 7, l: 5, gd: '+19', pts: 55 },
      { pos: 4, team: 'Juventus', p: 28, w: 14, d: 10, l: 4, gd: '+17', pts: 52 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 6,
  },
  {
    slug: 'liga-jerman',
    name: 'Liga Jerman',
    region: 'Jerman',
    season: '2026/2027',
    focusType: 'league',
    summary:
      'Bundesliga — pressing cepat, atmosfer stadion penuh sesak di Allianz Arena dan Signal Iduna Park, serta Der Klassiker.',
    standingsJson: [
      { pos: 1, team: 'Bayern Munich', p: 25, w: 19, d: 4, l: 2, gd: '+48', pts: 61 },
      { pos: 2, team: 'Bayer Leverkusen', p: 25, w: 16, d: 7, l: 2, gd: '+27', pts: 55 },
      { pos: 3, team: 'Borussia Dortmund', p: 25, w: 14, d: 5, l: 6, gd: '+15', pts: 47 },
      { pos: 4, team: 'RB Leipzig', p: 25, w: 13, d: 6, l: 6, gd: '+14', pts: 45 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 7,
  },
  {
    slug: 'liga-champions',
    name: 'Liga Champions',
    region: 'Eropa (UEFA)',
    season: '2026/2027',
    focusType: 'cup',
    summary:
      'UEFA Champions League — panggung klub elite Eropa dalam format liga fase modern menuju partai final.',
    standingsJson: [
      { pos: 1, team: 'Liverpool', p: 8, w: 7, d: 0, l: 1, gd: '+14', pts: 21 },
      { pos: 2, team: 'FC Barcelona', p: 8, w: 6, d: 1, l: 1, gd: '+15', pts: 19 },
      { pos: 3, team: 'Real Madrid', p: 8, w: 6, d: 0, l: 2, gd: '+11', pts: 18 },
      { pos: 4, team: 'Inter Milan', p: 8, w: 5, d: 2, l: 1, gd: '+9', pts: 17 },
      { pos: 5, team: 'Bayern Munich', p: 8, w: 5, d: 1, l: 2, gd: '+10', pts: 16 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 8,
  },
  {
    slug: 'piala-dunia',
    name: 'Piala Dunia',
    region: 'Global (FIFA)',
    season: '2026/2027',
    focusType: 'international',
    summary:
      'FIFA World Cup & Kualifikasi Internasional — perjalanan tim nasional lintas benua termasuk kiprah Timnas Indonesia.',
    standingsJson: [
      { pos: 1, team: 'Argentina', p: 12, w: 9, d: 1, l: 2, gd: '+18', pts: 28 },
      { pos: 2, team: 'Prancis', p: 6, w: 5, d: 1, l: 0, gd: '+11', pts: 16 },
      { pos: 3, team: 'Spanyol', p: 6, w: 5, d: 1, l: 0, gd: '+12', pts: 16 },
      { pos: 4, team: 'Timnas Indonesia (Kualifikasi Asia)', p: 8, w: 3, d: 3, l: 2, gd: '+1', pts: 12 },
    ],
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
    sortOrder: 9,
  },
];

const DEFAULT_CLUBS = [
  {
    slug: 'persib-bandung',
    name: 'Persib Bandung',
    shortName: 'PERSIB',
    country: 'Indonesia',
    competitionSlug: 'persib-bandung-hub',
    foundedYear: '1933',
    stadiumName: 'Stadion Gelora Bandung Lautan Api (GBLA)',
    coachName: 'Bojan Hodak',
    primaryColor: '#1D4ED8',
    secondaryColor: '#FFFFFF',
    squadSummaryJson: [
      'GK · Kevin Mendoza',
      'DF · Nick Kuipers',
      'DF · Gustavo Franca',
      'MF · Marc Klok (C)',
      'MF · Tyronne del Pino',
      'FW · Ciro Alves',
      'FW · David da Silva',
    ],
    clubHistory:
      'Didirikan tahun 1933 di Bandung, Persib dikenal sebagai Maung Bandung dengan basis pendukung Bobotoh dan tradisi juara sejak era Perserikatan hingga Liga 1 modern.',
    isFeatured: true,
  },
  {
    slug: 'persija-jakarta',
    name: 'Persija Jakarta',
    shortName: 'PERSIJA',
    country: 'Indonesia',
    competitionSlug: 'persija-jakarta-hub',
    foundedYear: '1928',
    stadiumName: 'Jakarta International Stadium (JIS)',
    coachName: 'Carlos Pena',
    primaryColor: '#DC2626',
    secondaryColor: '#F59E0B',
    squadSummaryJson: [
      'GK · Andritany Ardhiyasa',
      'DF · Rizky Ridho (C)',
      'DF · Ondrej Kudela',
      'MF · Maciej Gajos',
      'MF · Rayhan Hannan',
      'FW · Ryo Matsumura',
      'FW · Gustavo Almeida',
    ],
    clubHistory:
      'Lahir pada 28 November 1928 sebagai Voetbalbond Indonesische Jacatra (VIJ), Persija adalah salah satu klub pendiri PSSI dengan julukan Macan Kemayoran.',
    isFeatured: true,
  },
  {
    slug: 'liverpool',
    name: 'Liverpool FC',
    shortName: 'LIV',
    country: 'Inggris',
    competitionSlug: 'liga-inggris',
    foundedYear: '1892',
    stadiumName: 'Anfield Stadium',
    coachName: 'Arne Slot',
    primaryColor: '#B91C1C',
    secondaryColor: '#FBBF24',
    squadSummaryJson: [
      'GK · Alisson Becker',
      'DF · Virgil van Dijk (C)',
      'DF · Ibrahima Konate',
      'MF · Alexis Mac Allister',
      'MF · Dominik Szoboszlai',
      'FW · Mohamed Salah',
      'FW · Cody Gakpo',
    ],
    clubHistory:
      'Klub tersukses Inggris di panggung Eropa dengan enam gelar Piala/Liga Champions Eropa dan filosofi permainan intensitas tinggi di Anfield.',
    isFeatured: true,
  },
  {
    slug: 'real-madrid',
    name: 'Real Madrid CF',
    shortName: 'RMA',
    country: 'Spanyol',
    competitionSlug: 'liga-spanyol',
    foundedYear: '1902',
    stadiumName: 'Estadio Santiago Bernabeu',
    coachName: 'Carlo Ancelotti',
    primaryColor: '#1E3A8A',
    secondaryColor: '#F59E0B',
    squadSummaryJson: [
      'GK · Thibaut Courtois',
      'DF · Antonio Rudiger',
      'MF · Jude Bellingham',
      'MF · Federico Valverde',
      'FW · Vinicius Junior',
      'FW · Kylian Mbappe',
      'FW · Rodrygo Goes',
    ],
    clubHistory:
      'Pemegang rekor gelar Liga Champions UEFA terbanyak sepanjang masa dan kekuatan utama sepak bola Spanyol sejak awal abad ke-20.',
    isFeatured: true,
  },
  {
    slug: 'inter-milan',
    name: 'FC Internazionale Milano',
    shortName: 'INT',
    country: 'Italia',
    competitionSlug: 'liga-italia',
    foundedYear: '1908',
    stadiumName: 'Stadio Giuseppe Meazza (San Siro)',
    coachName: 'Simone Inzaghi',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0F172A',
    squadSummaryJson: [
      'GK · Yann Sommer',
      'DF · Alessandro Bastoni',
      'MF · Nicolo Barella',
      'MF · Hakan Calhanoglu',
      'FW · Lautaro Martinez (C)',
      'FW · Marcus Thuram',
    ],
    clubHistory:
      'Nerazzurri adalah satu-satunya klub Italia yang meraih treble bersejarah (Serie A, Coppa Italia, Liga Champions) dan konsisten bersaing di level Eropa.',
    isFeatured: true,
  },
  {
    slug: 'bayern-munich',
    name: 'FC Bayern Munchen',
    shortName: 'FCB',
    country: 'Jerman',
    competitionSlug: 'liga-jerman',
    foundedYear: '1900',
    stadiumName: 'Allianz Arena',
    coachName: 'Vincent Kompany',
    primaryColor: '#DC2626',
    secondaryColor: '#FFFFFF',
    squadSummaryJson: [
      'GK · Manuel Neuer',
      'DF · Dayot Upamecano',
      'MF · Joshua Kimmich',
      'MF · Jamal Musiala',
      'FW · Harry Kane',
      'FW · Michael Olise',
    ],
    clubHistory:
      'Klub raksasa Bundesliga asal Bavaria yang mendominasi kompetisi domestik Jerman dan mengoleksi enam trofi Liga Champions Eropa.',
    isFeatured: true,
  },
  {
    slug: 'timnas-indonesia',
    name: 'Tim Nasional Indonesia',
    shortName: 'IDN',
    country: 'Indonesia',
    competitionSlug: 'piala-dunia',
    foundedYear: '1930',
    stadiumName: 'Stadion Utama Gelora Bung Karno',
    coachName: 'Tim Kepelatihan Nasional PSSI',
    primaryColor: '#B91C1C',
    secondaryColor: '#FFFFFF',
    squadSummaryJson: [
      'GK · Maarten Paes',
      'DF · Jay Idzes (C)',
      'DF · Rizky Ridho',
      'DF · Calvin Verdonk',
      'MF · Thom Haye',
      'MF · Marselino Ferdinan',
      'FW · Ragnar Oratmangoen',
    ],
    clubHistory:
      'Skuad Garuda kebanggaan seluruh rakyat Indonesia yang terus mencatat kemajuan di kualifikasi internasional dan kompetisi Asia.',
    isFeatured: true,
  },
];

const DEFAULT_MATCHES = [
  {
    slug: 'persib-vs-persija-liga-indonesia',
    competitionSlug: 'liga-indonesia',
    sportCategory: 'Football',
    homeTeam: 'Persib Bandung',
    awayTeam: 'Persija Jakarta',
    homeScore: 2,
    awayScore: 1,
    matchStatus: 'FT',
    kickoffAt: '2026-11-22 19:00 WIB',
    venue: 'Stadion GBLA, Bandung',
    statsJson: {
      possessionHome: 54,
      possessionAway: 46,
      shotsHome: 15,
      shotsAway: 11,
      cornersHome: 7,
      cornersAway: 4,
    },
    lineupsJson: {
      homeXI: [
        '1. Kevin Mendoza (GK)',
        '2. Nick Kuipers',
        '4. Gustavo Franca',
        '12. Henhen Herdiana',
        '56. Rezaldi Hehanussa',
        '23. Marc Klok (C)',
        '11. Dedi Kusnandar',
        '10. Tyronne del Pino',
        '77. Ciro Alves',
        '7. Beckham Putra',
        '19. David da Silva',
      ],
      awayXI: [
        '26. Andritany Ardhiyasa (GK)',
        '74. Rizky Ridho (C)',
        '17. Ondrej Kudela',
        '23. Hansamu Yama',
        '11. Firza Andika',
        '10. Maciej Gajos',
        '19. Hanif Sjahbandi',
        '7. Ryo Matsumura',
        '78. Witan Sulaeman',
        '25. Riko Simanjuntak',
        '70. Gustavo Almeida',
      ],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'persija-vs-persebaya-upcoming',
    competitionSlug: 'persija-jakarta-hub',
    sportCategory: 'Football',
    homeTeam: 'Persija Jakarta',
    awayTeam: 'Persebaya Surabaya',
    homeScore: null,
    awayScore: null,
    matchStatus: 'SCHEDULED',
    kickoffAt: '2026-11-29 19:00 WIB',
    venue: 'Jakarta International Stadium',
    statsJson: {},
    lineupsJson: {
      homeXI: ['Andritany', 'Rizky Ridho', 'Kudela', 'Maciej Gajos', 'Ryo Matsumura', 'Gustavo Almeida'],
      awayXI: ['Ernando Ari', 'Slavko Damjanovic', 'Francisco Rivera', 'Bruno Moreira', 'Flavio Silva'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'persib-vs-borneo-upcoming',
    competitionSlug: 'persib-bandung-hub',
    sportCategory: 'Football',
    homeTeam: 'Persib Bandung',
    awayTeam: 'Borneo FC',
    homeScore: null,
    awayScore: null,
    matchStatus: 'SCHEDULED',
    kickoffAt: '2026-11-30 15:30 WIB',
    venue: 'Stadion GBLA, Bandung',
    statsJson: {},
    lineupsJson: {
      homeXI: ['Kevin Mendoza', 'Nick Kuipers', 'Marc Klok', 'Tyronne del Pino', 'Ciro Alves', 'David da Silva'],
      awayXI: ['Nadeo Argawinata', 'Christophe Nduwarugira', 'Kei Hirose', 'Stefano Lilipaly', 'Leo Gaucho'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'liverpool-vs-arsenal-epl',
    competitionSlug: 'liga-inggris',
    sportCategory: 'Football',
    homeTeam: 'Liverpool',
    awayTeam: 'Arsenal',
    homeScore: 2,
    awayScore: 2,
    matchStatus: 'FT',
    kickoffAt: '2026-11-24 23:30 WIB',
    venue: 'Anfield, Liverpool',
    statsJson: {
      possessionHome: 51,
      possessionAway: 49,
      shotsHome: 13,
      shotsAway: 12,
      cornersHome: 6,
      cornersAway: 5,
    },
    lineupsJson: {
      homeXI: ['Alisson', 'Alexander-Arnold', 'Konate', 'Van Dijk', 'Robertson', 'Gravenberch', 'Mac Allister', 'Szoboszlai', 'Salah', 'Diaz', 'Gakpo'],
      awayXI: ['Raya', 'White', 'Saliba', 'Gabriel', 'Timber', 'Rice', 'Partey', 'Odegaard', 'Saka', 'Martinelli', 'Havertz'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'real-madrid-vs-barcelona-laliga',
    competitionSlug: 'liga-spanyol',
    sportCategory: 'Football',
    homeTeam: 'Real Madrid',
    awayTeam: 'FC Barcelona',
    homeScore: null,
    awayScore: null,
    matchStatus: 'SCHEDULED',
    kickoffAt: '2026-12-01 03:00 WIB',
    venue: 'Santiago Bernabeu, Madrid',
    statsJson: {},
    lineupsJson: {
      homeXI: ['Courtois', 'Carvajal', 'Militao', 'Rudiger', 'Mendy', 'Valverde', 'Tchouameni', 'Bellingham', 'Rodrygo', 'Mbappe', 'Vinicius Jr'],
      awayXI: ['Ter Stegen', 'Kounde', 'Cubarsi', 'Inigo Martinez', 'Balde', 'Casado', 'Pedri', 'Olmo', 'Lamine Yamal', 'Raphinha', 'Lewandowski'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'inter-vs-ac-milan-serie-a',
    competitionSlug: 'liga-italia',
    sportCategory: 'Football',
    homeTeam: 'Inter Milan',
    awayTeam: 'AC Milan',
    homeScore: 1,
    awayScore: 1,
    matchStatus: 'FT',
    kickoffAt: '2026-11-23 02:45 WIB',
    venue: 'San Siro, Milan',
    statsJson: {
      possessionHome: 55,
      possessionAway: 45,
      shotsHome: 14,
      shotsAway: 10,
      cornersHome: 8,
      cornersAway: 3,
    },
    lineupsJson: {
      homeXI: ['Sommer', 'Pavard', 'Acerbi', 'Bastoni', 'Dumfries', 'Barella', 'Calhanoglu', 'Mkhitaryan', 'Dimarco', 'Thuram', 'Lautaro'],
      awayXI: ['Maignan', 'Emerson', 'Tomori', 'Pavlovic', 'Theo Hernandez', 'Fofana', 'Reijnders', 'Pulisic', 'Loftus-Cheek', 'Leao', 'Morata'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'bayern-vs-dortmund-bundesliga',
    competitionSlug: 'liga-jerman',
    sportCategory: 'Football',
    homeTeam: 'Bayern Munich',
    awayTeam: 'Borussia Dortmund',
    homeScore: 3,
    awayScore: 1,
    matchStatus: 'FT',
    kickoffAt: '2026-11-24 00:30 WIB',
    venue: 'Allianz Arena, Munich',
    statsJson: {
      possessionHome: 61,
      possessionAway: 39,
      shotsHome: 19,
      shotsAway: 8,
      cornersHome: 9,
      cornersAway: 2,
    },
    lineupsJson: {
      homeXI: ['Neuer', 'Laimer', 'Upamecano', 'Kim', 'Davies', 'Kimmich', 'Pavlovic', 'Olise', 'Musiala', 'Coman', 'Kane'],
      awayXI: ['Kobel', 'Ryerson', 'Anton', 'Schlotterbeck', 'Bensebaini', 'Can', 'Sabitzer', 'Brandt', 'Malen', 'Gittens', 'Guirassy'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'ucl-real-madrid-vs-liverpool',
    competitionSlug: 'liga-champions',
    sportCategory: 'Football',
    homeTeam: 'Real Madrid',
    awayTeam: 'Liverpool',
    homeScore: null,
    awayScore: null,
    matchStatus: 'SCHEDULED',
    kickoffAt: '2026-12-04 03:00 WIB',
    venue: 'Santiago Bernabeu, Madrid',
    statsJson: {},
    lineupsJson: {
      homeXI: ['Courtois', 'Rudiger', 'Valverde', 'Bellingham', 'Vinicius Jr', 'Mbappe'],
      awayXI: ['Alisson', 'Van Dijk', 'Konate', 'Mac Allister', 'Salah', 'Gakpo'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
  {
    slug: 'worldcup-indonesia-vs-japan',
    competitionSlug: 'piala-dunia',
    sportCategory: 'Football',
    homeTeam: 'Timnas Indonesia',
    awayTeam: 'Jepang',
    homeScore: null,
    awayScore: null,
    matchStatus: 'SCHEDULED',
    kickoffAt: '2026-12-10 19:00 WIB',
    venue: 'Stadion Utama Gelora Bung Karno, Jakarta',
    statsJson: {},
    lineupsJson: {
      homeXI: ['Maarten Paes', 'Jay Idzes', 'Rizky Ridho', 'Calvin Verdonk', 'Thom Haye', 'Marselino Ferdinan', 'Ragnar Oratmangoen'],
      awayXI: ['Zion Suzuki', 'Ko Itakura', 'Takehiro Tomiyasu', 'Wataru Endo', 'Takefusa Kubo', 'Kaoru Mitoma', 'Ayase Ueda'],
    },
    dataSourceLabel: SPORTS_CURATED_SOURCE_LABEL,
  },
];

const DEFAULT_NEWS = [
  {
    slug: 'persib-bandung-kokoh-puncak-liga-indonesia',
    category: 'Latest',
    competitionSlug: 'persib-bandung-hub',
    title: 'Persib Bandung Perkuat Posisi Puncak Usai Kemenangan Taktis di GBLA',
    summary:
      'Kombinasi lini tengah Marc Klok dan efektivitas serangan Ciro Alves serta David da Silva membawa Maung Bandung mengamankan tiga poin penting di hadapan Bobotoh.',
    body: 'Persib Bandung menunjukkan kematangan organisasi permainan sepanjang 90 menit di Stadion Gelora Bandung Lautan Api. Penguasaan ruang tengah yang disiplin membuat Maung Bandung mampu menjaga konsistensi poin sekaligus mempersiapkan diri menghadapi rangkaian jadwal padat kompetisi domestik dan regional.',
    authorName: 'Tim Liputan Sepak Bola GJTV',
    sourceName: 'GJTV Sports Desk / Media Resmi Liga Indonesia',
    sourceUrl: 'https://ligaindonesiabaru.com',
    imageUrl: SPORTS_HERO_BANNER,
    publishedAt: '2026-11-26',
    isPublished: true,
  },
  {
    slug: 'persija-jakarta-siapkan-rotasi-lini-serang-jis',
    category: 'Analysis',
    competitionSlug: 'persija-jakarta-hub',
    title: 'Analisis Taktik Persija Jakarta: Transisi Cepat dan Kekuatan Rizky Ridho di Lini Belakang',
    summary:
      'Macan Kemayoran memperlihatkan peningkatan rasio operan progresif dari lini belakang serta agresivitas sayap di Jakarta International Stadium.',
    body: 'Pelatih Persija Jakarta menaruh fokus besar pada keseimbangan tiga bek dan transisi vertikal cepat. Kehadiran Rizky Ridho bersama Ondrej Kudela menjadi pondasi stabil yang memberi keleluasaan bagi Ryo Matsumura serta Gustavo Almeida menekan pertahanan lawan.',
    authorName: 'Analis Taktik GJTV Sports',
    sourceName: 'GJTV Tactical Lab',
    sourceUrl: 'https://persija.id',
    imageUrl: SPORTS_HERO_BANNER,
    publishedAt: '2026-11-25',
    isPublished: true,
  },
  {
    slug: 'bursa-transfer-musim-dingin-liga-inggris-spanyol',
    category: 'Transfer',
    competitionSlug: 'liga-inggris',
    title: 'Pemantauan Bursa Transfer Eropa: Klub Premier League dan La Liga Incar Gelandang Box-to-Box',
    summary:
      'Menjelang jendela transfer awal tahun, sejumlah klub papan atas Inggris dan Spanyol memantau talenta muda dengan metrik pressing dan retensi bola tinggi.',
    body: 'Laporan resmi klub dan analis pasar pemain menunjukkan pergeseran strategi rekrutmen menuju pemain serba bisa yang sanggup bermain di dua hingga tiga posisi. Klub-klub Premier League dan La Liga memprioritaskan kedalaman skuad untuk menghadapi jadwal Liga Champions.',
    authorName: 'Koresponden Eropa GJTV',
    sourceName: 'UEFA & Premier League Official Media Releases',
    sourceUrl: 'https://www.premierleague.com',
    imageUrl: SPORTS_HERO_BANNER,
    publishedAt: '2026-11-24',
    isPublished: true,
  },
  {
    slug: 'wawancara-eksklusif-pembinaan-akademi-indonesia',
    category: 'Interview',
    competitionSlug: 'piala-dunia',
    title: 'Wawancara Khusus: Menyiapkan Generasi Baru Atlet Nusantara Menuju Panggung Piala Dunia',
    summary:
      'Pembina akademi olahraga nasional menekankan pentingnya sport science, nutrisi terukur, dan jam terbang kompetisi internasional sejak usia muda.',
    body: 'Dalam perbincangan bersama GJTV Sports Network, para pelatih pembinaan menekankan bahwa standar internasional tidak hanya soal teknik dasar, melainkan ketahanan mental, pemulihan fisik berbasis data, serta kedisiplinan taktik modern.',
    authorName: 'Redaksi Wawancara GJTV',
    sourceName: 'GJTV Sports Exclusive Interview',
    sourceUrl: 'https://www.pssi.org',
    imageUrl: SPORTS_HERO_BANNER,
    publishedAt: '2026-11-23',
    isPublished: true,
  },
  {
    slug: 'liga-champions-persaingan-ketat-klasemen-eropa',
    category: 'International',
    competitionSlug: 'liga-champions',
    title: 'Liga Champions Eropa Memasuki Fase Krusial: Selisih Gol Menentukan Tiket Delapan Besar',
    summary:
      'Format liga tunggal membuat setiap menit pertandingan di Liga Champions bernilai tinggi karena menentukan kelolosan otomatis ke babak gugur.',
    body: 'Liverpool, FC Barcelona, Real Madrid, Inter Milan, dan Bayern Munich bersaing ketat di papan atas klasemen fase liga UEFA Champions League. Setiap laga tandang kini diperlakukan seperti partai final demi menghindari jalur play-off tambahan.',
    authorName: 'Desk Olahraga Internasional GJTV',
    sourceName: 'UEFA Champions League Official News',
    sourceUrl: 'https://www.uefa.com',
    imageUrl: SPORTS_HERO_BANNER,
    publishedAt: '2026-11-22',
    isPublished: true,
  },
];

const DEFAULT_VIDEOS = [
  {
    slug: 'highlight-persib-vs-persija-gbla',
    videoType: 'Highlight',
    sportCategory: 'Football',
    competitionSlug: 'liga-indonesia',
    title: 'Highlight Resmi: Persib Bandung vs Persija Jakarta — Duel Klasik Liga Indonesia',
    description:
      'Rangkuman peluang berbahaya, gol penentu, dan atmosfer stadion GBLA dalam laga klasik penuh gengsi.',
    videoUrl: '',
    thumbnailUrl: SPORTS_HERO_BANNER,
    durationLabel: '06:45',
    qualityLabel: '4K',
    isLicensed: false,
    licenseNote: 'Menantikan tautan video VOD berlisensi resmi yang diunggah admin.',
    allowDownload: false,
    viewsCount: 0,
  },
  {
    slug: 'dokumenter-sejarah-sepak-bola-nusantara',
    videoType: 'Documentary',
    sportCategory: 'Football',
    competitionSlug: 'piala-dunia',
    title: 'Dokumenter GJTV: Perjalanan Sepak Bola Indonesia dari 1930 hingga Era Modern',
    description:
      'Liputan dokumenter mendalam mengenai tonggak sejarah klub pendiri, stadion bersejarah, dan semangat suporter di berbagai kota.',
    videoUrl: '',
    thumbnailUrl: SPORTS_HERO_BANNER,
    durationLabel: '28:15',
    qualityLabel: 'Full HD',
    isLicensed: false,
    licenseNote: 'Video dokumenter siap diputar setelah admin menautkan URL media berlisensi.',
    allowDownload: false,
    viewsCount: 0,
  },
  {
    slug: 'full-match-replay-european-classics',
    videoType: 'Full Match',
    sportCategory: 'Football',
    competitionSlug: 'liga-champions',
    title: 'Arsip Rekaman Pertandingan Penuh: Duel Taktik Papan Atas Eropa',
    description:
      'Rekaman pertandingan 90 menit penuh disertai data penguasaan bola dan transisi pertahanan-serangan.',
    videoUrl: '',
    thumbnailUrl: SPORTS_HERO_BANNER,
    durationLabel: '94:00',
    qualityLabel: '4K',
    isLicensed: false,
    licenseNote: 'Unduhan & pemutaran penuh aktif jika admin menyetel sumber video berlisensi.',
    allowDownload: false,
    viewsCount: 0,
  },
  {
    slug: 'highlight-badminton-indonesia-arena',
    videoType: 'Highlight',
    sportCategory: 'Badminton',
    competitionSlug: 'liga-indonesia',
    title: 'Highlight Bulu Tangkis: Reli Panjang & Pertahanan Baja Atlet Indonesia',
    description:
      'Kompilasi teknik netting dan reli cepat turnamen bulu tangkis internasional.',
    videoUrl: '',
    thumbnailUrl: SPORTS_HERO_BANNER,
    durationLabel: '05:20',
    qualityLabel: 'Full HD',
    isLicensed: false,
    licenseNote: 'Menunggu URL video resmi dari Admin Control Center.',
    allowDownload: false,
    viewsCount: 0,
  },
];

async function runMigrationDdlIfNeeded(): Promise<void> {
  const regRes = await pool.query<{ tbl: string | null }>(
    `SELECT to_regclass('public.sports_channels')::text AS tbl`
  );
  if (regRes.rows[0]?.tbl) return;

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261127_021_gjtv_sports_network.sql'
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

export async function ensureSportsNetworkBootstrap(): Promise<void> {
  if (sportsBootstrapPromise) return sportsBootstrapPromise;
  sportsBootstrapPromise = (async () => {
    try {
      await runMigrationDdlIfNeeded();

      await db
        .insert(sportsNetworkSettings)
        .values({
          moduleKey: 'gjtv_sports',
          brandName: 'GJTV SPORTS NETWORK',
          subtitle: 'INTERNATIONAL SPORTS BROADCASTING',
          tagline: 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.',
          logoUrl: '',
          heroBannerUrl: SPORTS_HERO_BANNER,
          smartTvEnabled: true,
          chromecastEnabled: true,
          updatedByEmail: '',
        })
        .onConflictDoNothing({ target: sportsNetworkSettings.moduleKey });

      for (const ch of DEFAULT_CHANNELS) {
        await db
          .insert(sportsChannels)
          .values(ch)
          .onConflictDoNothing({ target: sportsChannels.slug });
      }

      for (const comp of DEFAULT_COMPETITIONS) {
        await db
          .insert(sportsCompetitions)
          .values(comp)
          .onConflictDoNothing({ target: sportsCompetitions.slug });
      }

      for (const club of DEFAULT_CLUBS) {
        await db
          .insert(sportsClubs)
          .values(club)
          .onConflictDoNothing({ target: sportsClubs.slug });
      }

      for (const match of DEFAULT_MATCHES) {
        await db
          .insert(sportsMatches)
          .values(match)
          .onConflictDoNothing({ target: sportsMatches.slug });
      }

      for (const item of DEFAULT_NEWS) {
        await db
          .insert(sportsNews)
          .values(item)
          .onConflictDoNothing({ target: sportsNews.slug });
      }

      for (const video of DEFAULT_VIDEOS) {
        await db
          .insert(sportsVideos)
          .values(video)
          .onConflictDoNothing({ target: sportsVideos.slug });
      }

      try {
        await db
          .insert(megaModuleConfigs)
          .values({
            slug: 'gjtv_sports',
            name: 'GJTV SPORTS NETWORK',
            tagline: 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.',
            description:
              'International Sports Broadcasting Center — Live TV HD/4K/8K, Football Center (Liga Indonesia, Persib Bandung, Persija Jakarta, EPL, La Liga, Serie A, Bundesliga, UCL, World Cup), Match Center, News, Video VOD & Smart TV.',
            categoryGroup: 'Penyiaran & Olahraga',
            iconKey: 'tv',
            primaryColor: '#1D4ED8',
            accentColor: '#10B981',
            sortOrder: 80,
            isEnabled: true,
            isCorePermanent: true,
            subcategoriesJson: [
              'Sports Live TV (HD/4K/8K)',
              'Football Center & Liga Indonesia',
              'Live Match Center',
              'Sports News & Analysis',
              'Sports Video & 9 Channels',
              'Smart TV Mode',
            ],
          })
          .onConflictDoNothing({ target: megaModuleConfigs.slug });
      } catch (cfgErr) {
        console.warn('[SPORTS_NETWORK] Skipping megaModuleConfigs seed:', cfgErr);
      }
    } catch (err) {
      console.error('[SPORTS_NETWORK] Bootstrap error:', err);
    }
  })();

  return sportsBootstrapPromise;
}
