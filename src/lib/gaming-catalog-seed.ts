import fs from 'fs';
import path from 'path';
import { db, pool } from '../db/index.ts';
import {
  gameCategories,
  gameCodes,
  gamePlatforms,
  games,
  gamingStatistics,
  gamingTournaments,
} from '../db/schema.ts';

export const GAMING_CATEGORIES_SEED = [
  { slug: 'action', name: 'Action Games', description: 'Aksi petualangan klasik & modern (PS1–PS5, PC)', sortOrder: 1 },
  { slug: 'racing', name: 'Racing Games', description: 'Balap sirkuit, drift, dan off-road lintas generasi', sortOrder: 2 },
  { slug: 'sports', name: 'Football & Sports', description: 'Sepak bola, basket, gulat, tenis, dan tinju', sortOrder: 3 },
  { slug: 'fighting', name: 'Fighting Games', description: 'Duel bela diri kompetitif arcade & konsol', sortOrder: 4 },
  { slug: 'adventure', name: 'Adventure Games', description: 'Platformer 3D dan petualangan dunia terbuka', sortOrder: 5 },
  { slug: 'shooting', name: 'Shooting Games', description: 'FPS/TPS taktis, battle royale, dan arena shooter', sortOrder: 6 },
  { slug: 'arcade', name: 'Arcade & Classic', description: 'Game retro klasik & arcade playable langsung', sortOrder: 7 },
  { slug: 'mobile_pc', name: 'Mobile & PC Gaming', description: 'Katalog Android, PC, Browser, Cloud, Multiplayer & Online', sortOrder: 8 },
];

export const GAMING_PLATFORMS_SEED = [
  {
    code: 'PS1',
    name: 'PlayStation 1 (PSX)',
    generationLabel: 'Generasi 5 (1994)',
    emulatorEngine: 'Browser Canvas Engine + DuckStation / RetroArch User File Loader (.bin/.cue/.iso/.pbp)',
    compatibilityStatus: 'browser_and_user_file',
    legalGuidance: 'Game arcade GENVAR langsung main di browser; file disk PS1 wajib hasil backup pribadi Anda.',
    officialUrl: 'https://www.duckstation.org/',
    sortOrder: 1,
  },
  {
    code: 'PS2',
    name: 'PlayStation 2 (PS2)',
    generationLabel: 'Generasi 6 (2000)',
    emulatorEngine: 'Browser Interactive 60 FPS + PCSX2 / AetherSX2 User ISO/CHD Verifier',
    compatibilityStatus: 'browser_and_user_file',
    legalGuidance: 'Mendukung demo balap/aksi di browser serta pemeriksa ISO/CHD pribadi untuk PCSX2 dengan BIOS legal.',
    officialUrl: 'https://pcsx2.net/',
    sortOrder: 2,
  },
  {
    code: 'PS3',
    name: 'PlayStation 3 (PS3)',
    generationLabel: 'Generasi 7 (2006)',
    emulatorEngine: 'RPCS3 Official Desktop Emulator & Browser Controller Showcase',
    compatibilityStatus: 'desktop_emulator_or_showcase',
    legalGuidance: 'Emulasi penuh prosesor Cell PS3 belum berjalan native di browser; gunakan RPCS3 resmi di PC.',
    officialUrl: 'https://rpcs3.net/',
    sortOrder: 3,
  },
  {
    code: 'PS4',
    name: 'PlayStation 4 (PS4)',
    generationLabel: 'Generasi 8 (2013)',
    emulatorEngine: 'PS Remote Play Resmi Sony (psremoteplay://) + Browser Showcase',
    compatibilityStatus: 'remote_play_official',
    legalGuidance: 'Hubungkan ke konsol PS4 pribadi Anda via aplikasi PS Remote Play resmi Sony.',
    officialUrl: 'https://www.playstation.com/en-us/remote-play/',
    sortOrder: 4,
  },
  {
    code: 'PS5',
    name: 'PlayStation 5 (PS5)',
    generationLabel: 'Generasi 9 (2020)',
    emulatorEngine: 'PS Remote Play Resmi + DualSense Bluetooth Web Gamepad API',
    compatibilityStatus: 'remote_play_official',
    legalGuidance: 'Membutuhkan konsol PS5 asli dan aplikasi PS Remote Play resmi untuk streaming game komersial PS5.',
    officialUrl: 'https://www.playstation.com/en-us/remote-play/',
    sortOrder: 5,
  },
  {
    code: 'PS6',
    name: 'PlayStation 6 (PS6)',
    generationLabel: 'Next-Gen Upcoming',
    emulatorEngine: 'Portal Kesiapan Next-Gen (Belum Dirilis Resmi oleh Sony Interactive Entertainment)',
    compatibilityStatus: 'upcoming_not_available',
    legalGuidance: 'Konsol PlayStation 6 dan SDK resminya belum dirilis ke publik; tidak ada emulator atau tombol main palsu.',
    officialUrl: 'https://www.playstation.com/',
    sortOrder: 6,
  },
  {
    code: 'Browser',
    name: 'Browser Instant Play',
    generationLabel: 'WebGL / HTML5 60 FPS',
    emulatorEngine: 'GENVAR Native Browser Engine (Touch + Keyboard + Gamepad)',
    compatibilityStatus: 'playable_browser',
    legalGuidance: 'Siap dimainkan langsung di Chrome, Safari iPhone, Android, dan Desktop tanpa instalasi.',
    officialUrl: '',
    sortOrder: 7,
  },
  {
    code: 'PC',
    name: 'PC Windows Gaming',
    generationLabel: 'Desktop Native',
    emulatorEngine: 'Official Store Launchers & Cross-Platform Hub',
    compatibilityStatus: 'official_store_or_launcher',
    legalGuidance: 'Menautkan ke launcher resmi pengembang/penerbit tanpa crack atau distribusi ilegal.',
    officialUrl: 'https://store.steampowered.com/',
    sortOrder: 8,
  },
  {
    code: 'Android',
    name: 'Android & iOS Mobile',
    generationLabel: 'Mobile Touch & Gamepad',
    emulatorEngine: 'Google Play / App Store Official & Web Playable Bridge',
    compatibilityStatus: 'official_store_or_browser',
    legalGuidance: 'Mendukung controller virtual layar sentuh GENVAR dan launcher aplikasi resmi.',
    officialUrl: 'https://play.google.com/store',
    sortOrder: 9,
  },
  {
    code: 'Cloud',
    name: 'Cloud & Multiplayer Hub',
    generationLabel: 'Low-Latency Online',
    emulatorEngine: 'WebRTC Live Stream & Server-Authoritative Multiplayer Rooms',
    compatibilityStatus: 'cloud_room_ready',
    legalGuidance: 'Ruang multiplayer real-time WebSocket dan streaming resmi di dalam PT GENVAR WORLD.',
    officialUrl: '',
    sortOrder: 10,
  },
];

const COVERS = {
  hero: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
  icon: '/src/assets/images/ps_hub_game_icon_1795058099049.jpg',
  racing: '/src/assets/images/ps_retro_racing_cover_1795058098251.jpg',
  action: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
  sports: '/src/assets/images/gaming_football_stadium_cover_1795103955896.jpg',
  fighting: '/src/assets/images/gaming_fighting_dojo_cover_1795103956853.jpg',
  adventure: '/src/assets/images/gaming_arcade_adventure_cover_1795103956910.jpg',
};

type GameSeedSpec = {
  title: string;
  categorySlug: string;
  consoleGen: string;
  releaseYear: string;
  developer: string;
  platformList: string;
  coverUrl: string;
  playMode: 'browser' | 'user_file' | 'rpcs3' | 'remote_play' | 'upcoming' | 'official_store';
  engineKey?: string;
  gameIdCode: string;
  defaultGameCode?: string;
  officialUrl?: string;
  note: string;
  multiplayer?: boolean;
  featured?: boolean;
};

const ALL_REQUESTED_GAMES: GameSeedSpec[] = [
  // GENVAR Instant Playable Flagships across Genres
  {
    title: 'Neon Drift Circuit: Midnight GT',
    categorySlug: 'racing',
    consoleGen: 'PS2',
    releaseYear: '2026',
    developer: 'GENVAR Motorsports Lab',
    platformList: 'Browser, Android, iOS, Windows, PS2 Arcade',
    coverUrl: COVERS.racing,
    playMode: 'browser',
    engineKey: 'neon_drift_ps',
    gameIdCode: 'GNV-RACE-001',
    defaultGameCode: 'NITRO-MAX-2026',
    note: 'Langsung dapat dimainkan di browser 60 FPS dengan Virtual Controller, Keyboard, dan Gamepad Bluetooth.',
    multiplayer: true,
    featured: true,
  },
  {
    title: 'Cyber Sentinel: Tactical Sector 07',
    categorySlug: 'shooting',
    consoleGen: 'PS5',
    releaseYear: '2026',
    developer: 'GENVAR Tactical Studio',
    platformList: 'Browser, Android, iOS, Windows, PS5 Showcase',
    coverUrl: COVERS.action,
    playMode: 'browser',
    engineKey: 'cyber_arena_ps',
    gameIdCode: 'GNV-SHT-007',
    defaultGameCode: 'SHIELD-PULSE-R1',
    note: 'Twin-stick shooter 60 FPS aktif di browser (Analog Kiri bergerak, Analog Kanan/R2 menembak).',
    multiplayer: true,
    featured: true,
  },
  {
    title: 'GENVAR Super Striker Cup',
    categorySlug: 'sports',
    consoleGen: 'PS4',
    releaseYear: '2026',
    developer: 'GENVAR Sports Interactive',
    platformList: 'Browser, Android, iOS, Windows',
    coverUrl: COVERS.sports,
    playMode: 'browser',
    engineKey: 'football_arena_ps',
    gameIdCode: 'GNV-FUT-011',
    defaultGameCode: 'TURBO-KICK-X',
    note: 'Game sepak bola arcade 2D langsung main di browser! Dribble dengan D-Pad/Analog, tendang dengan X/R2.',
    multiplayer: true,
    featured: true,
  },
  {
    title: 'Shadow Dojo: Cyber Martial Clash',
    categorySlug: 'fighting',
    consoleGen: 'PS3',
    releaseYear: '2026',
    developer: 'GENVAR Combat Lab',
    platformList: 'Browser, Android, iOS, Windows',
    coverUrl: COVERS.fighting,
    playMode: 'browser',
    engineKey: 'dojo_fighter_ps',
    gameIdCode: 'GNV-FGT-003',
    defaultGameCode: 'COMBO-FURY-TRI',
    note: 'Duel arena bela diri langsung di browser melawan AI dojo! Pukulan (□), Tendangan (✕), Tangkis (L1), Jurus (△).',
    multiplayer: true,
    featured: true,
  },
  {
    title: 'Crystal Grid Chronicles (32-Bit RPG)',
    categorySlug: 'adventure',
    consoleGen: 'PS1',
    releaseYear: '2026',
    developer: 'GENVAR RPG Studio',
    platformList: 'Browser, Android, iOS, Windows, PS1 Arcade',
    coverUrl: COVERS.adventure,
    playMode: 'browser',
    engineKey: 'rpg_quest_ps',
    gameIdCode: 'GNV-ADV-009',
    defaultGameCode: 'CRYSTAL-HEAL-99',
    note: 'Petualangan dungeon kristal klasik PS1 siap dimainkan di browser dengan dukungan Save & Load state.',
    featured: true,
  },
  {
    title: 'Starfighter Orbit Arcade 1998',
    categorySlug: 'arcade',
    consoleGen: 'PS1',
    releaseYear: '1998 / 2026',
    developer: 'GENVAR Arcade Division',
    platformList: 'Browser, Android, Windows',
    coverUrl: COVERS.icon,
    playMode: 'browser',
    engineKey: 'retro_orbit_ps',
    gameIdCode: 'GNV-ARC-198',
    defaultGameCode: 'UP-UP-DOWN-X',
    note: 'Tembak-menembak arcade retro klasik langsung berjalan di browser dengan Web Audio synth.',
    featured: true,
  },

  // A. ACTION GAMES
  { title: 'GTA III', categorySlug: 'action', consoleGen: 'PS2', releaseYear: '2001', developer: 'DMA Design / Rockstar', platformList: 'PS2, PC, Android, iOS', coverUrl: COVERS.action, playMode: 'user_file', gameIdCode: 'SLUS-20062', note: 'Membutuhkan file backup ISO/CHD PS2 milik Anda sendiri (PCSX2) atau versi resmi Rockstar Games.' },
  { title: 'GTA Vice City', categorySlug: 'action', consoleGen: 'PS2', releaseYear: '2002', developer: 'Rockstar North', platformList: 'PS2, PC, Android, iOS', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SLUS-20552', note: 'Kompatibel via file dump ISO/CHD PS2 pribadi Anda atau edisi resmi di PC/Mobile.' },
  { title: 'GTA San Andreas', categorySlug: 'action', consoleGen: 'PS2', releaseYear: '2004', developer: 'Rockstar North', platformList: 'PS2, PS3, PS4, PC, Android', coverUrl: COVERS.action, playMode: 'user_file', gameIdCode: 'SLUS-20946', note: 'Gunakan Loader File Game PS2 milik pribadi atau PS Remote Play untuk edisi PS4/PS5.' },
  { title: 'God of War', categorySlug: 'action', consoleGen: 'PS2', releaseYear: '2005', developer: 'Santa Monica Studio', platformList: 'PS2, PS3, PS4, PS5', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SCUS-97399', note: 'PS2 mendukung file ISO/CHD milik pengguna di PCSX2; versi PS4/PS5 via PS Remote Play resmi.' },
  { title: 'Devil May Cry', categorySlug: 'action', consoleGen: 'PS2', releaseYear: '2001', developer: 'Capcom', platformList: 'PS2, PS3, PS4, PC', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SLUS-20216', note: 'Kompatibel dengan backup ISO PS2 pribadi Anda atau HD Collection resmi.' },
  { title: 'Resident Evil', categorySlug: 'action', consoleGen: 'PS1', releaseYear: '1996', developer: 'Capcom', platformList: 'PS1, PS3, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SLUS-00170', note: 'Mendukung format .bin/.cue/.pbp PS1 milik Anda sendiri via DuckStation / RetroArch.' },
  { title: 'Metal Gear Solid', categorySlug: 'action', consoleGen: 'PS1', releaseYear: '1998', developer: 'Konami', platformList: 'PS1, PS3, PS5, PC', coverUrl: COVERS.action, playMode: 'user_file', gameIdCode: 'SLUS-00594', note: 'Pemeriksa format .bin/.cue PS1 siap memvalidasi backup CD asli milik Anda.' },
  { title: 'Tomb Raider', categorySlug: 'action', consoleGen: 'PS1', releaseYear: '1996', developer: 'Core Design / Crystal Dynamics', platformList: 'PS1, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SLUS-00152', note: 'Dukungan file CD PS1 pribadi & integrasi PS Remote Play untuk edisi modern.' },

  // B. RACING GAMES
  { title: 'Need for Speed', categorySlug: 'racing', consoleGen: 'PS1', releaseYear: '1996', developer: 'Electronic Arts', platformList: 'PS1, PC', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SLUS-00204', note: 'Muat file backup PS1 pribadi Anda (.bin/.cue/.iso) untuk cek kompatibilitas DuckStation.' },
  { title: 'Need for Speed Underground', categorySlug: 'racing', consoleGen: 'PS2', releaseYear: '2003', developer: 'EA Black Box', platformList: 'PS2, PC', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SLUS-20811', note: 'Mendukung verifikasi ISO/CHD PS2 milik pengguna untuk PCSX2.' },
  { title: 'Need for Speed Most Wanted', categorySlug: 'racing', consoleGen: 'PS2', releaseYear: '2005', developer: 'EA Black Box', platformList: 'PS2, PS3, PC', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SLUS-21267', note: 'Cek header ISO PS2 Anda secara lokal atau gunakan edisi PC resmi.' },
  { title: 'Gran Turismo', categorySlug: 'racing', consoleGen: 'PS5', releaseYear: '1997–2024', developer: 'Polyphony Digital', platformList: 'PS1, PS2, PS3, PS4, PS5', coverUrl: COVERS.racing, playMode: 'remote_play', gameIdCode: 'PPSA-01317', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Gran Turismo 7 (PS4/PS5) dijalankan via PS Remote Play resmi Sony dari konsol Anda.' },
  { title: 'MotoGP', categorySlug: 'racing', consoleGen: 'PS4', releaseYear: '2000–2025', developer: 'Milestone / Namco', platformList: 'PS2, PS3, PS4, PS5, PC', coverUrl: COVERS.racing, playMode: 'remote_play', gameIdCode: 'CUSA-40120', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Mainkan seri PS4/PS5 via PS Remote Play resmi dengan controller DualSense/DualShock.' },
  { title: 'Downhill Domination', categorySlug: 'racing', consoleGen: 'PS2', releaseYear: '2003', developer: 'Incognito Entertainment', platformList: 'PS2', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SCUS-97177', note: 'Mendukung validasi file ISO/CHD PS2 legal milik Anda untuk PCSX2.' },
  { title: 'Crash Team Racing', categorySlug: 'racing', consoleGen: 'PS1', releaseYear: '1999', developer: 'Naughty Dog', platformList: 'PS1, PS4, PS5', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SCUS-94426', note: 'Versi PS1 mendukung file pribadi (.bin/.cue); CTR Nitro-Fueled tersedia via PS Remote Play.' },
  { title: 'Burnout', categorySlug: 'racing', consoleGen: 'PS2', releaseYear: '2001–2008', developer: 'Criterion Games', platformList: 'PS2, PS3, PS4, PC', coverUrl: COVERS.racing, playMode: 'user_file', gameIdCode: 'SLUS-20307', note: 'Verifikasi ISO PS2 lokal atau mainkan edisi resmi PC/PS4 via Remote Play.' },

  // C. FOOTBALL & SPORTS
  { title: 'Winning Eleven', categorySlug: 'sports', consoleGen: 'PS2', releaseYear: '2000–2007', developer: 'Konami', platformList: 'PS1, PS2', coverUrl: COVERS.sports, playMode: 'user_file', gameIdCode: 'SLPM-66374', note: 'Dukungan file backup pribadi PS1/PS2 dengan tata letak Virtual DualTouch lengkap.' },
  { title: 'Pro Evolution Soccer', categorySlug: 'sports', consoleGen: 'PS3', releaseYear: '2008–2021', developer: 'Konami', platformList: 'PS2, PS3, PS4, PC', coverUrl: COVERS.sports, playMode: 'rpcs3', gameIdCode: 'BLES-01930', officialUrl: 'https://rpcs3.net/', note: 'Edisi PS3 kompatibel via RPCS3 desktop resmi dengan dump disk legal.' },
  { title: 'FIFA', categorySlug: 'sports', consoleGen: 'PS4', releaseYear: '1994–2023', developer: 'EA Sports', platformList: 'PS1–PS5, PC', coverUrl: COVERS.sports, playMode: 'remote_play', gameIdCode: 'CUSA-31873', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Hubungkan ke konsol PS4/PS5 Anda melalui integrasi resmi PS Remote Play.' },
  { title: 'eFootball', categorySlug: 'sports', consoleGen: 'PS5', releaseYear: '2021–2026', developer: 'Konami', platformList: 'PS4, PS5, PC, Android, iOS', coverUrl: COVERS.sports, playMode: 'remote_play', gameIdCode: 'PPSA-03074', officialUrl: 'https://www.konami.com/efootball/', note: 'Tersedia resmi gratis di PlayStation Store, Steam, Google Play, dan PS Remote Play.', multiplayer: true },
  { title: 'NBA', categorySlug: 'sports', consoleGen: 'PS5', releaseYear: '2025', developer: '2K Sports', platformList: 'PS4, PS5, PC', coverUrl: COVERS.sports, playMode: 'remote_play', gameIdCode: 'PPSA-21004', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Streaming konsol PS4/PS5 resmi melalui PS Remote Play.', multiplayer: true },
  { title: 'WWE', categorySlug: 'sports', consoleGen: 'PS4', releaseYear: '2024', developer: 'Visual Concepts / 2K', platformList: 'PS2, PS3, PS4, PS5, PC', coverUrl: COVERS.fighting, playMode: 'remote_play', gameIdCode: 'CUSA-42881', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Dukungan PS Remote Play untuk PS4/PS5 dan file ISO pribadi untuk seri PS2 klasik.' },
  { title: 'Tennis', categorySlug: 'sports', consoleGen: 'PS3', releaseYear: '2011', developer: 'Sega / 2K', platformList: 'PS1, PS2, PS3, PS4, PS5', coverUrl: COVERS.sports, playMode: 'rpcs3', gameIdCode: 'BLUS-30692', officialUrl: 'https://rpcs3.net/', note: 'Jalankan seri PS3 via RPCS3 resmi atau game sepak bola/olahraga arcade di browser.' },
  { title: 'Boxing', categorySlug: 'sports', consoleGen: 'PS3', releaseYear: '2011', developer: 'EA Sports / Steel City', platformList: 'PS2, PS3, PS5, PC', coverUrl: COVERS.fighting, playMode: 'rpcs3', gameIdCode: 'BLUS-30608', officialUrl: 'https://rpcs3.net/', note: 'Kompatibel dengan RPCS3 resmi untuk judul tinju PS3 pribadi Anda.' },

  // D. FIGHTING GAMES
  { title: 'Tekken', categorySlug: 'fighting', consoleGen: 'PS1', releaseYear: '1995', developer: 'Namco', platformList: 'PS1, PS4, PS5', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SLUS-00006', note: 'Gunakan pemeriksaan file .bin/.cue PS1 milik Anda sendiri atau PS Plus Classics resmi.' },
  { title: 'Tekken 3', categorySlug: 'fighting', consoleGen: 'PS1', releaseYear: '1998', developer: 'Namco', platformList: 'PS1', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SLUS-00402', note: 'Klasik PS1 siap dipasangkan dengan file disk pribadi Anda di DuckStation/RetroArch.' },
  { title: 'Tekken 5', categorySlug: 'fighting', consoleGen: 'PS2', releaseYear: '2005', developer: 'Namco', platformList: 'PS2, PS3', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SLUS-21059', note: 'Validasi ISO/CHD PS2 Anda secara lokal untuk dijalankan di PCSX2.' },
  { title: 'Street Fighter', categorySlug: 'fighting', consoleGen: 'PS5', releaseYear: '1987–2024', developer: 'Capcom', platformList: 'PS1–PS5, PC', coverUrl: COVERS.fighting, playMode: 'remote_play', gameIdCode: 'PPSA-02632', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Street Fighter 6 (PS4/PS5) melalui PS Remote Play resmi atau Steam.', multiplayer: true },
  { title: 'Mortal Kombat', categorySlug: 'fighting', consoleGen: 'PS5', releaseYear: '1992–2024', developer: 'NetherRealm Studios', platformList: 'PS1–PS5, PC', coverUrl: COVERS.fighting, playMode: 'remote_play', gameIdCode: 'PPSA-07570', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Didukung melalui PS Remote Play resmi dari konsol PS5/PS4 milik Anda.', multiplayer: true },
  { title: 'Dragon Ball', categorySlug: 'fighting', consoleGen: 'PS5', releaseYear: '2005–2025', developer: 'Bandai Namco', platformList: 'PS2, PS3, PS4, PS5, PC', coverUrl: COVERS.fighting, playMode: 'remote_play', gameIdCode: 'PPSA-15220', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Seri PS2 via file ISO pribadi; seri PS4/PS5 via PS Remote Play resmi.', multiplayer: true },
  { title: 'King of Fighters', categorySlug: 'fighting', consoleGen: 'PS4', releaseYear: '1994–2024', developer: 'SNK', platformList: 'PS1–PS5, PC, Android', coverUrl: COVERS.fighting, playMode: 'remote_play', gameIdCode: 'CUSA-27319', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Mainkan di PS4/PS5 Remote Play atau uji duel dojo di GENVAR Browser Arcade.' },
  { title: 'Soulcalibur', categorySlug: 'fighting', consoleGen: 'PS2', releaseYear: '1998–2018', developer: 'Project Soul / Bandai Namco', platformList: 'PS2, PS3, PS4, PC', coverUrl: COVERS.fighting, playMode: 'user_file', gameIdCode: 'SLUS-20643', note: 'Seri PS2 menggunakan ISO/CHD milik pengguna di PCSX2; seri PS4 via Remote Play.' },

  // E. ADVENTURE GAMES
  { title: 'Crash Bandicoot', categorySlug: 'adventure', consoleGen: 'PS1', releaseYear: '1996', developer: 'Naughty Dog', platformList: 'PS1, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SCUS-94900', note: 'Pemeriksa format .bin/.cue PS1 lokal + kompatibel dengan DualTouch D-Pad.' },
  { title: 'Spyro', categorySlug: 'adventure', consoleGen: 'PS1', releaseYear: '1998', developer: 'Insomniac Games', platformList: 'PS1, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SCUS-94228', note: 'Validasi file disk PS1 milik sendiri atau mainkan Reignited Trilogy via PS Remote Play.' },
  { title: 'Ratchet & Clank', categorySlug: 'adventure', consoleGen: 'PS5', releaseYear: '2002–2023', developer: 'Insomniac Games', platformList: 'PS2, PS3, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'remote_play', gameIdCode: 'PPSA-01473', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Rift Apart di PS5 terhubung via PS Remote Play resmi; seri PS2 via PCSX2 file pribadi.' },
  { title: 'Jak and Daxter', categorySlug: 'adventure', consoleGen: 'PS2', releaseYear: '2001', developer: 'Naughty Dog', platformList: 'PS2, PS3, PS4, PS5', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SCUS-97124', note: 'Mendukung verifikasi ISO PS2 pribadi untuk emulator PCSX2.' },
  { title: 'Sly Cooper', categorySlug: 'adventure', consoleGen: 'PS2', releaseYear: '2002', developer: 'Sucker Punch', platformList: 'PS2, PS3, PS4, PS5', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SCUS-97198', note: 'Mendukung validasi disk PS2 milik pengguna & PS Remote Play untuk rilisan PS4/PS5.' },
  { title: 'Prince of Persia', categorySlug: 'adventure', consoleGen: 'PS2', releaseYear: '2003–2024', developer: 'Ubisoft', platformList: 'PS2, PS3, PS4, PS5, PC', coverUrl: COVERS.adventure, playMode: 'user_file', gameIdCode: 'SLUS-20743', note: 'Seri klasik PS2 via PCSX2 file pribadi; The Lost Crown PS4/PS5 via PS Remote Play.' },

  // F. SHOOTING GAMES
  { title: 'Call of Duty', categorySlug: 'shooting', consoleGen: 'PS5', releaseYear: '2003–2025', developer: 'Activision', platformList: 'PS2–PS5, PC, Android, iOS', coverUrl: COVERS.action, playMode: 'remote_play', gameIdCode: 'PPSA-07950', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Gunakan PS Remote Play resmi untuk PS4/PS5 atau launcher resmi Battle.net / Steam / Mobile.', multiplayer: true },
  { title: 'Battlefield', categorySlug: 'shooting', consoleGen: 'PS5', releaseYear: '2002–2024', developer: 'DICE / Electronic Arts', platformList: 'PS3, PS4, PS5, PC', coverUrl: COVERS.action, playMode: 'remote_play', gameIdCode: 'PPSA-01464', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Mainkan melalui konsol PS4/PS5 Remote Play resmi atau EA App resmi di PC.', multiplayer: true },
  { title: 'Counter-Strike', categorySlug: 'shooting', consoleGen: 'PC', releaseYear: '2000–2026', developer: 'Valve', platformList: 'PC, PS3 (CS:GO Classic)', coverUrl: COVERS.action, playMode: 'official_store', gameIdCode: 'STEAM-730', officialUrl: 'https://store.steampowered.com/app/730/CounterStrike_2/', note: 'Tautan resmi ke Steam Counter-Strike 2. Tidak menggunakan server bajakan.', multiplayer: true },
  { title: 'PUBG', categorySlug: 'shooting', consoleGen: 'Android', releaseYear: '2017–2026', developer: 'Krafton', platformList: 'Android, iOS, PS4, PS5, PC', coverUrl: COVERS.action, playMode: 'official_store', gameIdCode: 'PUBG-OFFICIAL', officialUrl: 'https://play.google.com/store/apps/details?id=com.tencent.ig', note: 'Aplikasi resmi PUBG Mobile / PUBG: Battlegrounds di Google Play, App Store, dan PSN.', multiplayer: true },
  { title: 'Free Fire', categorySlug: 'shooting', consoleGen: 'Android', releaseYear: '2017–2026', developer: 'Garena', platformList: 'Android, iOS', coverUrl: COVERS.action, playMode: 'official_store', gameIdCode: 'GARENA-FF', officialUrl: 'https://play.google.com/store/apps/details?id=com.dts.freefireth', note: 'Akses resmi Garena Free Fire melalui Google Play Store & App Store.', multiplayer: true },
  { title: 'Fortnite', categorySlug: 'shooting', consoleGen: 'PS5', releaseYear: '2017–2026', developer: 'Epic Games', platformList: 'PS4, PS5, PC, Android, Cloud', coverUrl: COVERS.action, playMode: 'official_store', gameIdCode: 'EPIC-FN', officialUrl: 'https://www.fortnite.com/', note: 'Bermain gratis secara resmi melalui Epic Games, PlayStation Store, atau Xbox Cloud Gaming.', multiplayer: true },

  // G. ARCADE & CLASSIC
  { title: 'Pac-Man', categorySlug: 'arcade', consoleGen: 'Browser', releaseYear: '1980 / Arcade Classic', developer: 'Bandai Namco', platformList: 'Browser, PS1–PS5, Android, PC', coverUrl: COVERS.icon, playMode: 'official_store', gameIdCode: 'ARC-PAC-80', officialUrl: 'https://www.bandainamcoent.com/', note: 'Klasik arcade resmi; tersedia versi HTML5 Crystal Labyrinth di GENVAR Arcade.' },
  { title: 'Tetris', categorySlug: 'arcade', consoleGen: 'Browser', releaseYear: '1984 / Classic', developer: 'The Tetris Company', platformList: 'Browser, PS4, PS5, Android, PC', coverUrl: COVERS.icon, playMode: 'official_store', gameIdCode: 'ARC-TET-84', officialUrl: 'https://tetris.com/play-tetris', note: 'Tautan bermain gratis resmi di Tetris.com atau PS Remote Play untuk Tetris Effect.' },
  { title: 'Bomberman', categorySlug: 'arcade', consoleGen: 'PS1', releaseYear: '1997', developer: 'Hudson Soft / Konami', platformList: 'PS1, PS4, PS5, PC', coverUrl: COVERS.icon, playMode: 'user_file', gameIdCode: 'SLUS-00677', note: 'Mendukung file disk PS1 milik pribadi dan mode multiplayer lokal.' },
  { title: 'Metal Slug', categorySlug: 'arcade', consoleGen: 'PS2', releaseYear: '1996–2008', developer: 'SNK', platformList: 'PS1, PS2, PS4, PC, Android', coverUrl: COVERS.action, playMode: 'user_file', gameIdCode: 'SLUS-21550', note: 'Dukungan file backup PS1/PS2 pribadi Anda atau Metal Slug Anthology resmi.' },
  { title: 'Galaga', categorySlug: 'arcade', consoleGen: 'Browser', releaseYear: '1981', developer: 'Namco', platformList: 'Browser, PS4, PC', coverUrl: COVERS.icon, playMode: 'browser', engineKey: 'retro_orbit_ps', gameIdCode: 'ARC-GAL-81', note: 'Mainkan mode Starfighter Orbit Arcade yang terinspirasi shooter luar angkasa klasik langsung di browser!' },
  { title: 'Contra', categorySlug: 'arcade', consoleGen: 'PS1', releaseYear: '1987–2024', developer: 'Konami', platformList: 'PS1, PS4, PS5, PC', coverUrl: COVERS.action, playMode: 'user_file', gameIdCode: 'SLUS-00288', note: 'Kompatibel dengan file pribadi PS1 atau Contra Operation Galuga resmi.' },
  { title: 'Sonic', categorySlug: 'arcade', consoleGen: 'PS5', releaseYear: '1991–2025', developer: 'Sega', platformList: 'PS2–PS5, PC, Android', coverUrl: COVERS.racing, playMode: 'remote_play', gameIdCode: 'PPSA-08543', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Judul Sonic modern PS4/PS5 via PS Remote Play resmi atau Steam resmi.' },
  { title: 'Super Mario', categorySlug: 'arcade', consoleGen: 'Cloud', releaseYear: '1985–2024', developer: 'Nintendo (Resmi Eksklusif Nintendo)', platformList: 'Nintendo Switch, Android/iOS (Mario Run)', coverUrl: COVERS.adventure, playMode: 'official_store', gameIdCode: 'NTD-MARIO-RUN', officialUrl: 'https://supermariorun.com/', note: 'Katalog referensi & tautan resmi Super Mario Run (Android/iOS). Game konsol Nintendo resmi hanya tersedia di perangkat Nintendo berlisensi.' },

  // H. MOBILE & PC GAMING + PS6 NEXT-GEN
  { title: 'Android Games Center', categorySlug: 'mobile_pc', consoleGen: 'Android', releaseYear: '2026', developer: 'Google Play & GENVAR Touch Lab', platformList: 'Android 9+, Tablet', coverUrl: COVERS.icon, playMode: 'official_store', gameIdCode: 'MOB-AND-01', officialUrl: 'https://play.google.com/store/games', note: 'Integrasi controller Bluetooth & layar sentuh GENVAR untuk game Android resmi.', multiplayer: true },
  { title: 'PC Games Launcher Hub', categorySlug: 'mobile_pc', consoleGen: 'PC', releaseYear: '2026', developer: 'Steam / Epic / GENVAR Desktop', platformList: 'Windows 10/11, Linux, macOS', coverUrl: COVERS.hero, playMode: 'official_store', gameIdCode: 'PC-HUB-01', officialUrl: 'https://store.steampowered.com/', note: 'Akses legal katalog PC Steam/Epic dengan dukungan penuh DualSense & Xbox Gamepad.', multiplayer: true },
  { title: 'Browser Games Instant Suite', categorySlug: 'mobile_pc', consoleGen: 'Browser', releaseYear: '2026', developer: 'PT GENVAR WORLD', platformList: 'Browser Desktop & Mobile', coverUrl: COVERS.action, playMode: 'browser', engineKey: 'cyber_arena_ps', gameIdCode: 'WEB-INS-01', note: 'Langsung main di browser tanpa download tambahan menggunakan HTML5 60 FPS.', multiplayer: true },
  { title: 'Cloud Games Streaming Bridge', categorySlug: 'mobile_pc', consoleGen: 'Cloud', releaseYear: '2026', developer: 'GENVAR & Sony Remote Play', platformList: 'Browser, Android, iOS, PC', coverUrl: COVERS.hero, playMode: 'remote_play', gameIdCode: 'CLD-STR-01', officialUrl: 'https://www.playstation.com/en-us/remote-play/', note: 'Integrasi PS Remote Play resmi dan streaming ruang multiplayer GENVAR.', multiplayer: true },
  { title: 'Multiplayer Games Arena', categorySlug: 'mobile_pc', consoleGen: 'Cloud', releaseYear: '2026', developer: 'PT GENVAR WORLD', platformList: 'WebSocket Real-Time Rooms', coverUrl: COVERS.fighting, playMode: 'browser', engineKey: 'dojo_fighter_ps', gameIdCode: 'MP-ARENA-01', note: 'Buat room publik/privat dan tantang teman secara real-time di tab Multiplayer!', multiplayer: true },
  { title: 'Online Games Esports Hub', categorySlug: 'mobile_pc', consoleGen: 'Cloud', releaseYear: '2026', developer: 'PT GENVAR WORLD', platformList: 'WebSocket Leaderboard & Turnamen', coverUrl: COVERS.sports, playMode: 'browser', engineKey: 'football_arena_ps', gameIdCode: 'ONL-ESP-01', note: 'Ikuti turnamen resmi GENVAR WORLD dan kumpulkan Rank Points di Leaderboard!', multiplayer: true },
  {
    title: 'PlayStation 6 (PS6) Next-Gen Readiness Hub',
    categorySlug: 'mobile_pc',
    consoleGen: 'PS6',
    releaseYear: 'Akan Datang (Resmi Belum Dirilis)',
    developer: 'Sony Interactive Entertainment',
    platformList: 'PS6 (Upcoming Console)',
    coverUrl: COVERS.hero,
    playMode: 'upcoming',
    gameIdCode: 'PS6-NEXTGEN-WAIT',
    officialUrl: 'https://www.playstation.com/',
    note: 'Status jujur: Konsol PlayStation 6 belum dirilis resmi oleh Sony Interactive Entertainment. Tidak ada emulator atau tombol main palsu sampai SDK/layanan resmi tersedia.',
  },
];

const INITIAL_CODES = [
  {
    gameTitle: 'Neon Drift Circuit: Midnight GT',
    platform: 'PS2 / Browser',
    externalGameId: 'GNV-RACE-001',
    codeType: 'GENVAR Arcade Boost',
    codeValue: 'NITRO-MAX-2026',
    description: 'Tekan tombol O (Circle) saat balapan untuk mengaktifkan efek kecepatan Nitro Neon Biru.',
    compatibilityStatus: 'Compatible (Browser Engine)',
  },
  {
    gameTitle: 'Crystal Grid Chronicles',
    platform: 'PS1 / Browser',
    externalGameId: 'GNV-ADV-009',
    codeType: 'Tactical Action Key',
    codeValue: 'UP + DOWN + SQUARE (Shield Guard)',
    description: 'Aktifkan perisai energi taktis menggunakan tombol Kotak (□) atau L1 di dalam game.',
    compatibilityStatus: 'Compatible (Browser Engine)',
  },
  {
    gameTitle: 'GTA San Andreas',
    platform: 'PS2',
    externalGameId: 'SLUS-20946',
    codeType: 'Classic Offline Cheat',
    codeValue: 'R1, R2, L1, X, LEFT, DOWN, RIGHT, UP, LEFT, DOWN, RIGHT, UP',
    description: 'Kode klasik offline versi PS2 (kesehatan penuh, armor, dan uang dalam mode single-player).',
    compatibilityStatus: 'Compatible (PS2 Offline / PCSX2)',
  },
  {
    gameTitle: 'Tekken 3',
    platform: 'PS1',
    externalGameId: 'SLUS-00402',
    codeType: 'Classic Offline Practice',
    codeValue: 'Arcade Mode Clear · Unlock Bonus Characters',
    description: 'Selesaikan Arcade Mode di file backup PS1 Anda untuk membuka karakter rahasia secara sah.',
    compatibilityStatus: 'Compatible (PS1 Offline / DuckStation)',
  },
];

// Security check for Game Code Center & Live Chat
const PROHIBITED_CODE_PATTERNS: RegExp[] = [
  /hack\s*(account|akun|psn|email|bank|wallet)/i,
  /steal|curi\s*(data|akun|password|token|session)/i,
  /phishing|keylogger|trojan|malware|ransomware/i,
  /bypass\s*(psn|license|lisensi|auth|login|security|drm|otp)/i,
  /sql\s*injection|drop\s+table|<script/i,
  /ddos|bruteforce|credential\s*stuffing|carding/i,
  /aimbot\s*online|wallhack\s*online|ban\s*evasion/i,
];

export function inspectGamingInputSafety(texts: string[]): { ok: true } | { ok: false; reason: string } {
  const combined = texts.join(' \n ');
  for (const pat of PROHIBITED_CODE_PATTERNS) {
    if (pat.test(combined)) {
      return {
        ok: false,
        reason:
          'Ditolak oleh sistem keamanan GENVAR GAMING: kode pembobolan akun, pencurian data, bypass lisensi/PSN, atau manipulasi layanan online dilarang keras.',
      };
    }
  }
  return { ok: true };
}

let gamingSeeded = false;
export async function ensureGamingBootstrap() {
  if (gamingSeeded) return;

  try {
    const reg = await pool.query(`SELECT to_regclass('public.games') AS tbl`);
    if (!reg.rows?.[0]?.tbl) {
      for (const relPath of [
        'supabase/migrations/20261118_003_genvar_playstation_hub.sql',
        'supabase/migrations/20261119_004_genvar_gaming_platform.sql',
      ]) {
        const sqlPath = path.resolve(process.cwd(), relPath);
        if (fs.existsSync(sqlPath)) {
          await pool.query(fs.readFileSync(sqlPath, 'utf8'));
        }
      }
    }
  } catch (schemaErr) {
    console.warn('[GENVAR GAMING] Schema check notice:', schemaErr instanceof Error ? schemaErr.message : schemaErr);
  }

  const catCheck = await db.select({ id: gameCategories.id }).from(gameCategories).limit(1);
  if (!catCheck.length) {
    for (const c of GAMING_CATEGORIES_SEED) {
      await db.insert(gameCategories).values(c).onConflictDoNothing();
    }
  }

  const platCheck = await db.select({ id: gamePlatforms.id }).from(gamePlatforms).limit(1);
  if (!platCheck.length) {
    for (const p of GAMING_PLATFORMS_SEED) {
      await db.insert(gamePlatforms).values(p).onConflictDoNothing();
    }
  }

  const gameCheck = await db.select({ id: games.id }).from(games).limit(1);
  if (!gameCheck.length) {
    let idx = 1;
    for (const item of ALL_REQUESTED_GAMES) {
      const slug = item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') + `-${item.consoleGen.toLowerCase()}`;

      const emulatorType =
        item.playMode === 'browser'
          ? 'browser_canvas_60fps'
          : item.playMode === 'user_file'
          ? item.consoleGen === 'PS1'
            ? 'duckstation_user_file'
            : 'pcsx2_user_file'
          : item.playMode === 'rpcs3'
          ? 'rpcs3_desktop_official'
          : item.playMode === 'remote_play'
          ? 'ps_remote_play_official'
          : item.playMode === 'upcoming'
          ? 'upcoming_next_gen'
          : 'official_store_launcher';

      const compatibilityStatus =
        item.playMode === 'browser'
          ? 'playable_browser'
          : item.playMode === 'user_file'
          ? 'user_file_required'
          : item.playMode === 'rpcs3'
          ? 'external_emulator'
          : item.playMode === 'remote_play'
          ? 'remote_play_required'
          : item.playMode === 'upcoming'
          ? 'upcoming_not_available'
          : 'official_store_available';

      await db
        .insert(games)
        .values({
          slug,
          gameIdCode: item.gameIdCode,
          title: item.title,
          logoUrl: COVERS.icon,
          coverUrl: item.coverUrl,
          description: item.note,
          categorySlug: item.categorySlug,
          consoleGen: item.consoleGen,
          releaseYear: item.releaseYear,
          developer: item.developer,
          platformList: item.platformList,
          allowedFileFormats:
            item.consoleGen === 'PS1'
              ? '.bin,.cue,.iso,.pbp,.chd'
              : item.consoleGen === 'PS2'
              ? '.iso,.chd,.bin'
              : 'Official Client / Licensed Store',
          officialUrl: item.officialUrl || '',
          emulatorType,
          defaultGameCode: item.defaultGameCode || '',
          playableEngineKey: item.engineKey || '',
          compatibilityStatus,
          compatibilityNote: item.note,
          supportsMultiplayer: Boolean(item.multiplayer),
          isPublished: true,
          isFeatured: Boolean(item.featured),
          sortOrder: idx++,
          createdByEmail: 'system@genvarworld.com',
        })
        .onConflictDoNothing();
    }
  }

  const codeCheck = await db.select({ id: gameCodes.id }).from(gameCodes).limit(1);
  if (!codeCheck.length) {
    for (const c of INITIAL_CODES) {
      await db.insert(gameCodes).values({
        gameTitle: c.gameTitle,
        platform: c.platform,
        externalGameId: c.externalGameId,
        codeType: c.codeType,
        codeValue: c.codeValue,
        description: c.description,
        compatibilityStatus: c.compatibilityStatus,
        isVerified: true,
        createdByEmail: 'system@genvarworld.com',
      });
    }
  }

  const tournCheck = await db.select({ id: gamingTournaments.id }).from(gamingTournaments).limit(1);
  if (!tournCheck.length) {
    await db.insert(gamingTournaments).values([
      {
        title: 'GENVAR World Neon Drift Championship',
        gameTitle: 'Neon Drift Circuit: Midnight GT',
        consoleGen: 'PS2 / Browser',
        maxSlots: 32,
        prizeInfo: '1.500 Rank Points & Lencana Juara PT GENVAR WORLD',
        status: 'open',
      },
      {
        title: 'GENVAR Cyber Sentinel Arena Cup',
        gameTitle: 'Cyber Sentinel: Tactical Sector 07',
        consoleGen: 'PS5 / Browser',
        maxSlots: 16,
        prizeInfo: '1.200 Rank Points & Siaran Utama Live Gaming Center',
        status: 'open',
      },
    ]);
  }

  const today = new Date().toISOString().slice(0, 10);
  await db
    .insert(gamingStatistics)
    .values({ metricDate: today, totalLaunches: 0, totalMatches: 0, totalStreams: 0, peakOnlinePlayers: 1 })
    .onConflictDoNothing();

  gamingSeeded = true;
}
