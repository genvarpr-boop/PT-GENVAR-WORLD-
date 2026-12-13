import { Router } from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  playstationCatalog,
  playstationFavorites,
  playstationHistory,
  playstationPlayerProfiles,
} from '../db/schema.ts';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { logActivity } from '../db/users.ts';

export const playstationRouter = Router();

export interface ConsoleSpecInfo {
  id: 'PS1' | 'PS2' | 'PS3' | 'PS4' | 'PS5';
  name: string;
  era: string;
  cpuGpu: string;
  browserPlayStatus: string;
  legalMethod: string;
  compatibilitySummary: string;
  setupSteps: string[];
  officialLinks: Array<{ label: string; url: string }>;
}

export const CONSOLE_SPECS: ConsoleSpecInfo[] = [
  {
    id: 'PS1',
    name: 'PlayStation 1 (PSX)',
    era: 'Generasi 5 · 1994',
    cpuGpu: 'MIPS R3000A 33.9 MHz · 32-bit · 2 MB RAM',
    browserPlayStatus: 'Aktif: Mini-Game Browser + Validasi File Game Milik Pengguna',
    legalMethod: 'HTML5 Browser Arcade & File Dump Milik Sendiri (.bin / .cue / .iso / .chd / .pbp)',
    compatibilitySummary:
      'GENVAR PLAYSTATION HUB menyediakan game arcade/homebrew 32-bit siap main langsung di browser, serta pemeriksa & loader file game PS1 legal milik Anda sendiri (tanpa ROM/BIOS bajakan).',
    setupSteps: [
      'Pilih game berlabel "Playable di Browser" untuk bermain langsung memakai DualTouch, Bluetooth Gamepad, atau Keyboard.',
      'Untuk memainkan backup CD PS1 milik Anda sendiri, pilih tab "Muat File Game" (.bin/.cue/.iso/.pbp/.chd) untuk memvalidasi format ISO9660/PBP secara lokal di perangkat Anda.',
      'Untuk core emulator penuh (DuckStation / RetroArch WebAssembly), gunakan dump BIOS & game legal milik pribadi Anda.',
    ],
    officialLinks: [
      { label: 'DuckStation (Official Open-Source PS1)', url: 'https://www.duckstation.org/' },
      { label: 'RetroArch Web / Multi-System', url: 'https://www.retroarch.com/' },
    ],
  },
  {
    id: 'PS2',
    name: 'PlayStation 2 (PS2)',
    era: 'Generasi 6 · 2000',
    cpuGpu: 'Emotion Engine 294 MHz · Graphics Synthesizer · 32 MB RDRAM',
    browserPlayStatus: 'Aktif: Demo Balap/Aksi Browser + Pemeriksa ISO/CHD Milik Pengguna',
    legalMethod: 'Browser Interactive Arcade + Backup ISO/CHD Legal Milik Sendiri',
    compatibilitySummary:
      'Game arcade PS2-style 60 FPS dapat langsung dimainkan di browser. Untuk ISO/CHD game PS2 fisik milik Anda sendiri, disarankan menjalankan via PCSX2 / AetherSX2 dengan BIOS legal hasil dump konsol milik pribadi.',
    setupSteps: [
      'Klik tombol PLAY pada game berlabel "Playable di Browser" seperti Neon Drift Circuit PS2 Edition.',
      'Jika Anda memiliki file backup .iso atau .chd milik pribadi, muat di panel pemeriksa file lokal untuk memverifikasi header ISO9660 dan rekomendasi profil PCSX2.',
      'Hubungkan controller DualShock / DualSense Bluetooth atau aktifkan Virtual Touch Controller di layar sentuh.',
    ],
    officialLinks: [
      { label: 'PCSX2 Official Emulator', url: 'https://pcsx2.net/' },
      { label: 'Play! Open-Source PS2 Project', url: 'https://purei.org/' },
    ],
  },
  {
    id: 'PS3',
    name: 'PlayStation 3 (PS3)',
    era: 'Generasi 7 · 2006',
    cpuGpu: 'Cell Broadband Engine 3.2 GHz (SPE) · RSX Reality Synthesizer',
    browserPlayStatus: 'Showcase Browser + Panduan Resmi RPCS3 / Streaming Konsol',
    legalMethod: 'RPCS3 Desktop Resmi (untuk Blu-Ray Backup Legal) & PlayStation Plus Cloud (Wilayah Resmi)',
    compatibilitySummary:
      'Arsitektur Cell Broadband Engine PS3 belum dapat diemulasi secara penuh di sandbox browser WebAssembly. GENVAR PLAYSTATION HUB menyediakan showcase interaktif browser serta panduan lengkap instalasi emulator resmi RPCS3 untuk PC.',
    setupSteps: [
      'Gunakan demo Cyber Sentinel Tactical Showcase langsung di browser untuk menguji respons tombol PS3 dan analog L3/R3.',
      'Untuk memainkan disk game PS3 legal milik pribadi di PC/Mac, unduh emulator open-source resmi RPCS3 dan firmware resmi dari PlayStation.com.',
      'Tidak disediakan file ROM/PKG bajakan atau bypass lisensi PSN.',
    ],
    officialLinks: [
      { label: 'RPCS3 Official PS3 Emulator', url: 'https://rpcs3.net/' },
      { label: 'PlayStation Official System Software', url: 'https://www.playstation.com/en-us/support/hardware/ps3/system-software/' },
    ],
  },
  {
    id: 'PS4',
    name: 'PlayStation 4 (PS4)',
    era: 'Generasi 8 · 2013',
    cpuGpu: 'AMD Jaguar 8-Core x86-64 · Radeon GCN 1.84 TFLOPS · 8 GB GDDR5',
    browserPlayStatus: 'Terintegrasi dengan PS Remote Play Resmi Sony',
    legalMethod: 'PS Remote Play Resmi (Streaming Konsol PS4 Pribadi) + Browser Showcase',
    compatibilitySummary:
      'Game PS4 komersial tidak berjalan sebagai emulator browser. Gunakan integrasi PS Remote Play resmi untuk melakukan streaming langsung dari konsol PS4 Anda ke Android, iPhone, iPad, Windows, atau Mac.',
    setupSteps: [
      'Pastikan konsol PS4 Anda menyala atau dalam Rest Mode dan terhubung ke jaringan Wi-Fi/LAN berkecepatan minimal 15 Mbps.',
      'Aktifkan "Enable Remote Play" pada menu Settings > Remote Play Connection Settings di PS4.',
      'Klik tombol "Buka PS Remote Play Resmi" pada katalog PS4 atau pasang aplikasi PS Remote Play di HP/Komputer, lalu pasangkan DualShock 4 via Bluetooth.',
    ],
    officialLinks: [
      { label: 'PS Remote Play Resmi Sony', url: 'https://remoteplay.dl.playstation.net/remoteplay/' },
      { label: 'Panduan Remote Play PS4 Resmi', url: 'https://www.playstation.com/en-us/remote-play/' },
    ],
  },
  {
    id: 'PS5',
    name: 'PlayStation 5 (PS5)',
    era: 'Generasi 9 · 2020',
    cpuGpu: 'AMD Zen 2 8-Core · RDNA 2 10.28 TFLOPS Ray Tracing · 16 GB GDDR6 · Ultra SSD',
    browserPlayStatus: 'Terintegrasi dengan PS Remote Play Resmi + DualSense Adaptive Layout',
    legalMethod: 'PS Remote Play Resmi (Streaming Konsol PS5 Pribadi hingga 1080p HDR) + Browser Showcase',
    compatibilitySummary:
      'Mendukung peluncuran protokol resmi PS Remote Play (psremoteplay://), deteksi Bluetooth DualSense via Web Gamepad API, serta showcase interaktif 60 FPS langsung di browser PT GENVAR WORLD.',
    setupSteps: [
      'Di konsol PS5 Anda, buka Settings > System > Remote Play > aktifkan "Enable Remote Play".',
      'Sambungkan controller DualSense Anda via Bluetooth (tahan tombol Create + tombol PS hingga lampu berkedip) atau USB-C.',
      'Klik "Buka PS Remote Play Resmi" untuk terhubung langsung ke konsol PS5 Anda di rumah atau dari jaringan eksternal.',
    ],
    officialLinks: [
      { label: 'PS Remote Play Resmi Sony (PS5)', url: 'https://www.playstation.com/en-us/remote-play/' },
      { label: 'Dukungan DualSense Bluetooth Resmi', url: 'https://www.playstation.com/en-us/support/hardware/pair-dualsense-controller-bluetooth/' },
    ],
  },
];

const SEED_CATALOG = [
  {
    slug: 'ps1-retro-ridge-velocity',
    consoleGen: 'PS1',
    title: 'Retro Ridge Velocity (32-Bit Edition)',
    genre: 'Racing',
    releaseYear: '1997 / GENVAR Arcade',
    publisher: 'GENVAR Arcade Lab',
    description:
      'Balapan sirkuit malam 32-bit yang berjalan langsung di browser dengan dukungan penuh Virtual DualTouch, keyboard, dan Bluetooth gamepad.',
    coverUrl: '/src/assets/images/ps_retro_racing_cover_1795058098251.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'neon_drift_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Dapat langsung dimainkan di browser (60 FPS Canvas + Web Audio) atau muat file .bin/.cue PS1 legal Anda sendiri.',
    officialUrl: '',
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: 'ps1-starfighter-orbit',
    consoleGen: 'PS1',
    title: 'Starfighter Orbit 1998',
    genre: 'Action',
    releaseYear: '1998 / GENVAR Arcade',
    publisher: 'GENVAR Arcade Lab',
    description:
      'Aksi tempur luar angkasa klasik bergaya PS1 dengan perisai energi, tembakan cepat, dan wave boss.',
    coverUrl: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'retro_orbit_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Langsung aktif di browser. Mendukung seluruh tombol D-Pad, Analog Kiri, X, O, Kotak, Segitiga, L1/R1.',
    officialUrl: '',
    isFeatured: false,
    sortOrder: 2,
  },
  {
    slug: 'ps1-crystal-tactics-chronicles',
    consoleGen: 'PS1',
    title: 'Crystal Grid Chronicles',
    genre: 'RPG',
    releaseYear: '1999 / GENVAR Arcade',
    publisher: 'GENVAR RPG Studio',
    description:
      'Petualangan taktis berbasis grid terinspirasi RPG klasik PlayStation 1 dengan sistem serangan, guard, dan pemulihan.',
    coverUrl: '/src/assets/images/ps_hub_game_icon_1795058099049.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'rpg_quest_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Playable penuh di browser. Gunakan D-Pad untuk bergerak, X untuk serang, Kotak untuk bertahan, dan Segitiga untuk skill.',
    officialUrl: '',
    isFeatured: false,
    sortOrder: 3,
  },
  {
    slug: 'ps1-user-iso-loader',
    consoleGen: 'PS1',
    title: 'Muat Disk / Backup PS1 Milik Sendiri',
    genre: 'Adventure',
    releaseYear: '1994–2006',
    publisher: 'User-Owned Media Loader',
    description:
      'Alat pemeriksa lokal untuk file game PS1 milik Anda sendiri (.bin, .cue, .iso, .chd, .pbp) beserta panduan DuckStation/RetroArch.',
    coverUrl: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
    playMode: 'user_rom_compatible',
    playableEngineKey: 'user_file_loader',
    compatibilityStatus: 'user_file_required',
    compatibilityNote: 'Membutuhkan file backup sah milik Anda sendiri. Tidak menyediakan ROM atau BIOS berhak cipta.',
    officialUrl: 'https://www.duckstation.org/',
    isFeatured: false,
    sortOrder: 4,
  },
  {
    slug: 'ps2-neon-drift-circuit',
    consoleGen: 'PS2',
    title: 'Neon Drift Circuit: Midnight GT',
    genre: 'Racing',
    releaseYear: '2004 / GENVAR Arcade',
    publisher: 'GENVAR Motorsports Interactive',
    description:
      'Simulator balap jalanan berkecepatan tinggi dengan efek nitro biru elektrik, kontrol analog presisi, dan audio mesin interaktif.',
    coverUrl: '/src/assets/images/ps_retro_racing_cover_1795058098251.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'neon_drift_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Playable langsung di browser dengan dukungan DualSense/DualShock Bluetooth & layar sentuh.',
    officialUrl: '',
    isFeatured: true,
    sortOrder: 5,
  },
  {
    slug: 'ps2-cyber-sentinel-arena',
    consoleGen: 'PS2',
    title: 'Cyber Sentinel: Tactical Sector 07',
    genre: 'Action',
    releaseYear: '2005 / GENVAR Arcade',
    publisher: 'GENVAR Interactive',
    description:
      'Game aksi arena futuristik twin-stick! Gerakkan karakter dengan Analog Kiri dan arahkan tembakan menggunakan Analog Kanan.',
    coverUrl: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'cyber_arena_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Mendukung Analog Kiri & Kanan secara simultan langsung di browser HP & PC.',
    officialUrl: '',
    isFeatured: true,
    sortOrder: 6,
  },
  {
    slug: 'ps2-user-iso-pcsx2-bridge',
    consoleGen: 'PS2',
    title: 'Validator ISO/CHD PS2 & Panduan PCSX2',
    genre: 'Fighting',
    releaseYear: '2000–2013',
    publisher: 'PCSX2 Official Ecosystem',
    description:
      'Verifikasi ukuran dan header ISO9660 untuk backup game PS2 legal milik Anda sebelum dijalankan pada PCSX2 desktop.',
    coverUrl: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
    playMode: 'user_rom_compatible',
    playableEngineKey: 'user_file_loader',
    compatibilityStatus: 'user_file_required',
    compatibilityNote: 'Membutuhkan ISO/CHD pribadi & BIOS hasil dump konsol PS2 milik sendiri via PCSX2 resmi.',
    officialUrl: 'https://pcsx2.net/',
    isFeatured: false,
    sortOrder: 7,
  },
  {
    slug: 'ps3-cell-arena-showcase',
    consoleGen: 'PS3',
    title: 'GENVAR Orbital Command (PS3 Showcase)',
    genre: 'Action',
    releaseYear: '2011 / Web Showcase',
    publisher: 'GENVAR Lab',
    description:
      'Showcase aksi sci-fi interaktif di browser dengan uji penuh DualShock 3 / Sixaxis, R2/L2 trigger, dan mode HD.',
    coverUrl: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'cyber_arena_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Mini-demo interaktif browser. Judul disk komersial PS3 dijalankan melalui RPCS3 desktop resmi.',
    officialUrl: '',
    isFeatured: false,
    sortOrder: 8,
  },
  {
    slug: 'ps3-rpcs3-official-bridge',
    consoleGen: 'PS3',
    title: 'RPCS3 Official Desktop Emulator & Setup',
    genre: 'Adventure',
    releaseYear: '2006–2017',
    publisher: 'RPCS3 Open-Source Project',
    description:
      'Akses panduan instalasi resmi RPCS3 beserta daftar kompatibilitas untuk game Blu-Ray PS3 milik Anda sendiri di PC.',
    coverUrl: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
    playMode: 'desktop_emulator_bridge',
    playableEngineKey: '',
    compatibilityStatus: 'external_emulator',
    compatibilityNote: 'Emulasi penuh PS3 Cell processor tidak tersedia di browser; gunakan aplikasi desktop resmi RPCS3.',
    officialUrl: 'https://rpcs3.net/',
    isFeatured: true,
    sortOrder: 9,
  },
  {
    slug: 'ps4-remote-play-connect',
    consoleGen: 'PS4',
    title: 'PS4 Remote Play Official Launch',
    genre: 'Sports',
    releaseYear: '2013–Sekarang',
    publisher: 'Sony Interactive Entertainment (Official Client)',
    description:
      'Hubungkan HP Android, iPhone, atau PC Anda ke konsol PlayStation 4 pribadi menggunakan aplikasi PS Remote Play resmi.',
    coverUrl: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
    playMode: 'ps_remote_play',
    playableEngineKey: '',
    compatibilityStatus: 'remote_play_required',
    compatibilityNote: 'Memerlukan konsol PS4 pribadi yang aktif dan aplikasi PS Remote Play resmi.',
    officialUrl: 'https://www.playstation.com/en-us/remote-play/',
    isFeatured: true,
    sortOrder: 10,
  },
  {
    slug: 'ps4-midnight-touring-demo',
    consoleGen: 'PS4',
    title: 'Midnight Touring Cup (Browser Test Drive)',
    genre: 'Racing',
    releaseYear: '2018 / Web Arcade',
    publisher: 'GENVAR Arcade Lab',
    description:
      'Uji kemampuan DualShock 4 Bluetooth & touch overlay dengan game balap interaktif yang langsung berjalan di browser.',
    coverUrl: '/src/assets/images/ps_retro_racing_cover_1795058098251.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'neon_drift_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Demo interaktif asli GENVAR yang berjalan di browser; untuk game PS4 asli gunakan PS Remote Play.',
    officialUrl: '',
    isFeatured: false,
    sortOrder: 11,
  },
  {
    slug: 'ps5-remote-play-dualsense',
    consoleGen: 'PS5',
    title: 'PS5 Remote Play & DualSense Bridge',
    genre: 'Action',
    releaseYear: '2020–Sekarang',
    publisher: 'Sony Interactive Entertainment (Official Client)',
    description:
      'Streaming game PS5 asli Anda hingga resolusi 1080p melalui PS Remote Play resmi dengan panduan pairing Bluetooth DualSense.',
    coverUrl: '/src/assets/images/ps_hub_hero_banner_1795058097721.jpg',
    playMode: 'ps_remote_play',
    playableEngineKey: '',
    compatibilityStatus: 'remote_play_required',
    compatibilityNote: 'Memerlukan konsol PS5 asli dan aplikasi PS Remote Play resmi (psremoteplay://). Tidak melakukan pembajakan atau bypass PSN.',
    officialUrl: 'https://www.playstation.com/en-us/remote-play/',
    isFeatured: true,
    sortOrder: 12,
  },
  {
    slug: 'ps5-dualsense-arena-showcase',
    consoleGen: 'PS5',
    title: 'Sentinel Sector 07 (DualSense Interactive Showcase)',
    genre: 'Fighting',
    releaseYear: '2025 / GENVAR Interactive',
    publisher: 'GENVAR Next-Gen Lab',
    description:
      'Arena tempur 60 FPS yang dibuat khusus untuk menguji DualSense Bluetooth, getaran haptik, D-Pad, L1/R1, L2/R2, L3/R3, dan layar sentuh.',
    coverUrl: '/src/assets/images/ps_cyber_arena_cover_1795058097831.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'cyber_arena_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Dapat langsung dimainkan di browser sebagai showcase kontrol DualSense dan layar sentuh GENVAR.',
    officialUrl: '',
    isFeatured: true,
    sortOrder: 13,
  },
  {
    slug: 'ps5-galactic-horizon-rpg',
    consoleGen: 'PS5',
    title: 'Aether Crystal Tactics (Next-Gen Grid)',
    genre: 'RPG',
    releaseYear: '2025 / GENVAR Interactive',
    publisher: 'GENVAR RPG Studio',
    description:
      'Game strategi taktis RPG langsung di browser dengan dukungan navigasi D-Pad, Analog, serta tombol aksi PlayStation lengkap.',
    coverUrl: '/src/assets/images/ps_hub_game_icon_1795058099049.jpg',
    playMode: 'browser_playable',
    playableEngineKey: 'rpg_quest_ps',
    compatibilityStatus: 'playable_browser',
    compatibilityNote: 'Playable langsung di browser untuk melatih kontrol taktis & RPG sebelum bermain via PS Remote Play.',
    officialUrl: '',
    isFeatured: false,
    sortOrder: 14,
  },
];

let psCatalogSeeded = false;
async function ensurePlayStationBootstrap() {
  if (!psCatalogSeeded) {
    const existing = await db.select({ id: playstationCatalog.id }).from(playstationCatalog).limit(1);
    if (!existing.length) {
      for (const item of SEED_CATALOG) {
        await db.insert(playstationCatalog).values(item).onConflictDoNothing();
      }
    }
    psCatalogSeeded = true;
  }
}

// Public catalog + console specs + Remote Play requirements
playstationRouter.get('/bootstrap', async (_req, res) => {
  try {
    await ensurePlayStationBootstrap();
    const catalog = await db
      .select()
      .from(playstationCatalog)
      .orderBy(asc(playstationCatalog.sortOrder), asc(playstationCatalog.id));

    res.json({
      hubName: 'GENVAR PLAYSTATION HUB',
      ownerCompany: 'PT GENVAR WORLD',
      consoles: CONSOLE_SPECS,
      catalog,
      remotePlayInfo: {
        protocolUrl: 'psremoteplay://',
        officialWebUrl: 'https://www.playstation.com/en-us/remote-play/',
        downloadUrl: 'https://remoteplay.dl.playstation.net/remoteplay/',
        supportedPlatforms: ['Android 9+', 'iOS / iPadOS 14+', 'Windows 10/11', 'macOS'],
        legalNotice:
          'GENVAR PLAYSTATION HUB hanya menyediakan game interaktif browser resmi, pemeriksa file backup milik pengguna sendiri (tanpa ROM/BIOS bajakan), serta tautan resmi Sony PS Remote Play dan emulator open-source resmi.',
      },
    });
  } catch (error) {
    console.error('PlayStation bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat katalog GENVAR PLAYSTATION HUB.' });
  }
});

// Authenticated player state (profile, favorites, history)
playstationRouter.get('/player', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

    let profiles = await db
      .select()
      .from(playstationPlayerProfiles)
      .where(eq(playstationPlayerProfiles.userId, req.dbUser.id))
      .limit(1);

    if (!profiles.length) {
      const defaultTag = (req.dbUser.displayName || 'PLAYER')
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .toUpperCase()
        .slice(0, 18);
      profiles = await db
        .insert(playstationPlayerProfiles)
        .values({
          userId: req.dbUser.id,
          gamerTag: defaultTag || 'GENVAR_PLAYER',
          favoriteConsole: 'PS5',
        })
        .returning();
    }

    const [favorites, history] = await Promise.all([
      db
        .select()
        .from(playstationFavorites)
        .where(eq(playstationFavorites.userId, req.dbUser.id))
        .orderBy(desc(playstationFavorites.createdAt)),
      db
        .select()
        .from(playstationHistory)
        .where(eq(playstationHistory.userId, req.dbUser.id))
        .orderBy(desc(playstationHistory.playedAt))
        .limit(40),
    ]);

    res.json({
      profile: profiles[0],
      favorites,
      history,
    });
  } catch (error) {
    console.error('PlayStation player fetch error:', error);
    res.status(500).json({ error: 'Gagal memuat profil pemain PlayStation.' });
  }
});

// Update player gamerTag, favorite console & controller settings
playstationRouter.put('/player/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });

    const b = req.body || {};
    const gamerTag = String(b.gamerTag || req.dbUser.displayName || 'GENVAR_PLAYER')
      .trim()
      .slice(0, 32);
    const favoriteConsole = ['PS1', 'PS2', 'PS3', 'PS4', 'PS5'].includes(String(b.favoriteConsole))
      ? String(b.favoriteConsole)
      : 'PS5';

    const cfg = b.controllerConfigJson || {};
    const sanitizedConfig = {
      buttonScale: Math.min(140, Math.max(70, Number(cfg.buttonScale) || 100)),
      opacity: Math.min(100, Math.max(25, Number(cfg.opacity) || 85)),
      layoutMode: (['compact', 'standard', 'wide'].includes(String(cfg.layoutMode))
        ? String(cfg.layoutMode)
        : 'standard') as 'compact' | 'standard' | 'wide',
      vibrationEnabled: cfg.vibrationEnabled !== false,
      soundEnabled: cfg.soundEnabled !== false,
      volume: Math.min(100, Math.max(0, Number(cfg.volume) ?? 75)),
      videoQuality: (['low', 'auto', 'high', 'fps60'].includes(String(cfg.videoQuality))
        ? String(cfg.videoQuality)
        : 'auto') as 'low' | 'auto' | 'high' | 'fps60',
    };

    const existing = await db
      .select()
      .from(playstationPlayerProfiles)
      .where(eq(playstationPlayerProfiles.userId, req.dbUser.id))
      .limit(1);

    let saved;
    if (existing.length) {
      const [updated] = await db
        .update(playstationPlayerProfiles)
        .set({
          gamerTag,
          favoriteConsole,
          controllerConfigJson: sanitizedConfig,
          updatedAt: new Date(),
        })
        .where(eq(playstationPlayerProfiles.userId, req.dbUser.id))
        .returning();
      saved = updated;
    } else {
      const [created] = await db
        .insert(playstationPlayerProfiles)
        .values({
          userId: req.dbUser.id,
          gamerTag,
          favoriteConsole,
          controllerConfigJson: sanitizedConfig,
        })
        .returning();
      saved = created;
    }

    res.json({ profile: saved });
  } catch (error) {
    console.error('Update PlayStation profile error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan kontrol & profil pemain.' });
  }
});

// Toggle favorite game
playstationRouter.post('/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const gameSlug = String(req.body?.gameSlug || '').trim().slice(0, 120);
    const consoleGen = String(req.body?.consoleGen || 'PS5').trim();
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!gameSlug || !title) {
      return res.status(400).json({ error: 'Game tidak valid.' });
    }

    const existing = await db
      .select()
      .from(playstationFavorites)
      .where(
        and(
          eq(playstationFavorites.userId, req.dbUser.id),
          eq(playstationFavorites.gameSlug, gameSlug)
        )
      )
      .limit(1);

    if (existing.length) {
      await db
        .delete(playstationFavorites)
        .where(eq(playstationFavorites.id, existing[0].id));
      return res.json({ favorited: false, gameSlug });
    }

    const [created] = await db
      .insert(playstationFavorites)
      .values({
        userId: req.dbUser.id,
        gameSlug,
        consoleGen,
        title,
      })
      .returning();

    res.status(201).json({ favorited: true, favorite: created });
  } catch (error) {
    console.error('Toggle PlayStation favorite error:', error);
    res.status(500).json({ error: 'Gagal memperbarui daftar game favorit.' });
  }
});

// Record play history
playstationRouter.post('/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const gameSlug = String(req.body?.gameSlug || '').trim().slice(0, 120);
    const consoleGen = String(req.body?.consoleGen || 'PS5').trim();
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const launchMode = String(req.body?.launchMode || 'browser_playable').trim();
    const durationSeconds = Math.max(0, Math.min(86400, Math.round(Number(req.body?.durationSeconds) || 0)));

    if (!gameSlug || !title) {
      return res.status(400).json({ error: 'Data riwayat game tidak valid.' });
    }

    const [entry] = await db
      .insert(playstationHistory)
      .values({
        userId: req.dbUser.id,
        gameSlug,
        consoleGen,
        title,
        launchMode,
        durationSeconds,
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user!.email || '',
      'PS_HUB_LAUNCH',
      'PlayStation Hub',
      `${consoleGen}: ${title} (${launchMode})`
    );

    res.status(201).json({ entry });
  } catch (error) {
    console.error('Record PlayStation history error:', error);
    res.status(500).json({ error: 'Gagal menyimpan riwayat permainan.' });
  }
});
